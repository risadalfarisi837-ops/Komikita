// Ekonomi di sisi server (dipakai route /api/econ). Semua penambahan Crystal (koin) dan item mancing
// (joran, umpan, level joran, gaya, paket pemula, hadiah, misi, cek-in, klaim clan) lewat sini,
// jadi pemain tidak bisa mengarang saldo dari HP. Fungsi menerima `db` (Firebase Admin) supaya bisa dites dengan database tiruan.
import { randomBytes } from 'crypto';
import {
  BAITS_BY_ID, DEFAULT_ROD, GACHA_DUPLICATE_REFUND, GACHA_PITY, GACHA_PRICE, ROD_MAX_LV, RODS_BY_ID, SPECIES_BY_ID,
  clampRodLv, fishPrice, masteryBonus, nextPity, newId, powerNeed, rodAt, rodUpgradeCost, rollGacha, sanitizeBaits, sanitizeRodLv, sanitizeRods,
} from './fishing';
import type { BagItem, Rarity } from './fishing';
import { isMutation } from './weather';
import { GAYA_DUP_REFUND, GAYA_PRICE, rollGaya, sanitizeGaya } from './gayaGacha';
import type { GayaDrop } from './gayaGacha';
import { sanitizeSkills, skillBonus } from './fishingSkills';
import { CHECKIN_REWARD, MISSIONS } from './missionDefs';
import { DAILY_CAP, ROLE_BONUS, claimReward, claimTarget, dayKey, levelOf, weekKey } from './clanMath';
import type { LimitedRarity } from './limitedGacha';

export type Db = any;
export interface Ctx { now?: number; rnd?: () => number }
export interface Result { s: number; b: Record<string, any> }

const FREE_BAIT = { id: 'cacing', qty: 10 } as const; // sama dengan FREE_BAIT di lib/promoPacks
const STARTER_CRYSTAL = 600;                          // sama dengan paket pemula di halaman mancing
const BAG_READ_MAX = 300;
const LIMITED_RARITIES: LimitedRarity[] = ['Mythic', 'Legendary', 'Epic', 'Rare', 'Common'];
const GACHA_RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine', 'secret'];

const ok = (b: Record<string, any>): Result => ({ s: 200, b: { status: 'ok', ...b } });
const st = (status: string, b: Record<string, any> = {}): Result => ({ s: 200, b: { status, ...b } });
const bad = (error: string, s = 400): Result => ({ s, b: { error } });

export const secureRnd = () => randomBytes(4).readUInt32BE(0) / 4294967296;
export const isDevRole = (role: unknown) => role === 'Developer' || role === 'Admin';
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const rd = async (db: Db, path: string) => (await db.ref(path).get()).val();

async function addTo(db: Db, path: string, n: number): Promise<number | null> {
  const r = await db.ref(path).transaction((c: any) => (typeof c === 'number' ? c : Number(c) || 0) + n);
  const v = r.snapshot.val();
  return typeof v === 'number' ? v : null;
}
/** Kurangi Crystal kalau cukup. null = saldo kurang. */
async function spendKoin(db: Db, uid: string, cost: number): Promise<number | null> {
  if (!(cost > 0)) return num(await rd(db, `users/${uid}/koin`));
  const r = await db.ref(`users/${uid}/koin`).transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
  const v = r.snapshot.val();
  return r.committed && typeof v === 'number' ? v : null;
}
const refund = (db: Db, uid: string, n: number) => (n > 0 ? addTo(db, `users/${uid}/koin`, n).catch(() => null) : Promise.resolve(null));
const crystalOf = async (db: Db, uid: string) => num(await rd(db, `users/${uid}/koin`));

/** Tambah EXP profil (200 EXP = 1 level, sama dengan Profil). Mengembalikan EXP & level baru. */
async function addExpTo(db: Db, uid: string, n: number): Promise<{ exp: number; level: number } | null> {
  if (!(n > 0)) return null;
  const lvl = Math.max(1, num(await rd(db, `users/${uid}/level`), 1));
  const r = await db.ref(`users/${uid}/exp`).transaction((c: any) => (typeof c === 'number' && Number.isFinite(c) ? c : (lvl - 1) * 200) + n);
  const exp = r.snapshot.val();
  if (typeof exp !== 'number') return null;
  const level = Math.floor(exp / 200) + 1;
  await db.ref(`users/${uid}/level`).set(level);
  return { exp, level };
}

/** Kunci per akun supaya dua permintaan tidak jalan bersamaan. */
async function lockUser(db: Db, uid: string, now: number, ms = 15000): Promise<null | (() => Promise<void>)> {
  const ref = db.ref(`gachaLock/${uid}`);
  const r = await ref.transaction((c: any) => (typeof c === 'number' && now - c >= 0 && now - c < ms ? undefined : now));
  if (!r.committed) return null;
  return async () => { try { await ref.set(null); } catch { /* kunci kedaluwarsa sendiri */ } };
}

/** Baca isi tas tanpa batas BAG_MAX (tas bisa diperbesar). Hanya ikan valid; yang rusak dibuang. */
function readBag(raw: unknown): BagItem[] {
  const arr: unknown[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw as object) : [];
  const out: BagItem[] = [];
  for (const it of arr) {
    const o = it as { id?: unknown; s?: unknown; w?: unknown; m?: unknown };
    if (!o || typeof o.s !== 'string' || !SPECIES_BY_ID[o.s] || typeof o.w !== 'number' || !(o.w > 0)) continue;
    const item: BagItem = { id: typeof o.id === 'string' ? o.id : newId(), s: o.s, w: o.w };
    if (isMutation(o.m)) item.m = o.m;
    out.push(item);
    if (out.length >= BAG_READ_MAX) break;
  }
  return out;
}

// ───────── jual ikan ─────────
async function opSell(db: Db, uid: string, body: any): Promise<Result> {
  const want = new Set<string>((Array.isArray(body?.ids) ? body.ids : []).filter((x: unknown) => typeof x === 'string').slice(0, BAG_READ_MAX));
  if (!want.size) return bad('Tidak ada ikan dipilih');
  const f = (await rd(db, `users/${uid}/fishing`)) || {};
  const rods = sanitizeRods(f.rods);
  const eq = typeof f.equippedRod === 'string' && rods.includes(f.equippedRod) && RODS_BY_ID[f.equippedRod] ? f.equippedRod : DEFAULT_ROD;
  const rod = rodAt(RODS_BY_ID[eq], sanitizeRodLv(f.rodLv)[eq]);
  const bonus = rod.money + skillBonus(sanitizeSkills(f.skills)).money + masteryBonus(num(f.xp)).money;
  const maxPower = Math.max(1, ...rods.map((id) => RODS_BY_ID[id].power));

  let total = 0;
  let removed: BagItem[] = [];
  let paid: BagItem[] = [];
  let rejected = 0;
  const res = await db.ref(`users/${uid}/fishing/bag`).transaction((cur: any) => {
    // Panggilan pertama sering null (data tas belum ada di cache server). Mengembalikan undefined di sini membatalkan
    // transaksi sebelum data asli sempat dibaca, jadi jual ikan selalu gagal. Kembalikan null supaya Firebase mengulang
    // dengan isi tas yang sebenarnya.
    if (cur === null || cur === undefined) return null;
    total = 0; removed = []; paid = []; rejected = 0;
    const keep: BagItem[] = [];
    for (const it of readBag(cur)) {
      if (!want.has(it.id)) { keep.push(it); continue; }
      const sp = SPECIES_BY_ID[it.s];
      // data palsu: berat di luar rentang spesies, atau ikan yang butuh joran lebih kuat dari yang dimiliki -> dibuang, tidak dibayar
      const fake = it.w < sp.min - 0.0006 || it.w > sp.max + 0.006 || powerNeed(sp.rarity) > maxPower;
      removed.push(it);
      if (fake) { rejected++; continue; }
      paid.push(it);
      total += fishPrice(sp, it.w, bonus, it.m);
    }
    if (!removed.length) return undefined;
    return keep;
  });
  if (!res.committed || !removed.length) return st('tidak', { crystal: await crystalOf(db, uid) });
  const removedIds = removed.map((r) => r.id);
  if (total <= 0) return ok({ total: 0, sold: 0, rejected, removed: removedIds, crystal: await crystalOf(db, uid) });
  try {
    const crystal = await addTo(db, `users/${uid}/koin`, total);
    return ok({ total, sold: paid.length, rejected, removed: removedIds, crystal });
  } catch {
    // Crystal gagal masuk: kembalikan ikan ke tas
    await db.ref(`users/${uid}/fishing/bag`).transaction((cur: any) => [...readBag(cur), ...paid]).catch(() => {});
    return bad('Gagal menjual, coba lagi', 500);
  }
}

// ───────── toko joran & umpan ─────────
async function addRod(db: Db, uid: string, id: string): Promise<boolean> {
  const r = await db.ref(`users/${uid}/fishing/rods`).transaction((cur: any) => {
    const l = sanitizeRods(cur);
    return l.includes(id) ? undefined : [...l, id];
  });
  return !!r.committed;
}

async function opBuyRod(db: Db, uid: string, body: any): Promise<Result> {
  const id = String(body?.id || '');
  const r = RODS_BY_ID[id];
  if (!r || (r.gachaOnly && !r.monthly) || r.price <= 0) return st('gagal');
  if (sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)).includes(id)) return st('sudah');
  const left = await spendKoin(db, uid, r.price);
  if (left === null) return st('kurang');
  try {
    if (!(await addRod(db, uid, id))) { await refund(db, uid, r.price); return st('sudah', { crystal: await crystalOf(db, uid) }); }
  } catch { await refund(db, uid, r.price); return st('gagal'); }
  return ok({ crystal: left, rods: sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)) });
}

async function opBuyBait(db: Db, uid: string, body: any): Promise<Result> {
  const id = String(body?.id || '');
  const qty = Number(body?.qty);
  const b = BAITS_BY_ID[id];
  if (!b || !Number.isInteger(qty) || qty < 1 || qty > 100) return st('gagal');
  const cost = b.price * qty;
  const left = await spendKoin(db, uid, cost);
  if (left === null) return st('kurang');
  try {
    const r = await db.ref(`users/${uid}/fishing/baits/${id}`).transaction((c: any) => Math.min(9999, num(c) + qty));
    return ok({ crystal: left, baits: sanitizeBaits({ [id]: r.snapshot.val() }) });
  } catch { await refund(db, uid, cost); return st('gagal'); }
}

async function opUpgradeRod(db: Db, uid: string, body: any): Promise<Result> {
  const id = String(body?.id || '');
  const r = RODS_BY_ID[id];
  if (!r || !sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)).includes(id)) return st('gagal');
  const lv = clampRodLv(await rd(db, `users/${uid}/fishing/rodLv/${id}`));
  if (lv >= ROD_MAX_LV) return st('maks');
  const cost = rodUpgradeCost(r, lv);
  const left = await spendKoin(db, uid, cost);
  if (left === null) return st('kurang');
  try {
    const t = await db.ref(`users/${uid}/fishing/rodLv/${id}`).transaction((c: any) => (clampRodLv(c) > lv ? undefined : lv + 1));
    if (!t.committed) { await refund(db, uid, cost); return st('gagal', { crystal: await crystalOf(db, uid) }); }
  } catch { await refund(db, uid, cost); return st('gagal'); }
  return ok({ crystal: left, rodLv: lv + 1 });
}

// ───────── gacha Crystal ─────────
async function opGacha(db: Db, uid: string, body: any, x: Required<Ctx>, dev: boolean): Promise<Result> {
  const free = !!body?.free && dev;
  const min: Rarity | '' = dev && GACHA_RARITIES.includes(body?.min) ? body.min : '';
  const target = dev && typeof body?.rod === 'string' && RODS_BY_ID[body.rod] ? body.rod : '';
  const f = (await rd(db, `users/${uid}/fishing`)) || {};
  const pity = Math.min(GACHA_PITY - 1, Math.max(0, Math.floor(num(f.pity))));
  const owned = sanitizeRods(f.rods);
  const cost = free ? 0 : GACHA_PRICE;
  const left = await spendKoin(db, uid, cost);
  if (left === null) return st('kurang');
  const rod = rollGacha(x.rnd, pity, min, target);
  const duplicate = owned.includes(rod.id);
  const np = nextPity(rod, pity);
  try {
    await db.ref(`users/${uid}/fishing/pity`).set(np);
    let crystal = left;
    if (duplicate) crystal = (await addTo(db, `users/${uid}/koin`, GACHA_DUPLICATE_REFUND)) ?? left;
    else await addRod(db, uid, rod.id);
    return ok({ rodId: rod.id, duplicate, pity: np, crystal, rods: sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)) });
  } catch { await refund(db, uid, cost); return st('gagal'); }
}

async function opGaya(db: Db, uid: string, body: any, x: Required<Ctx>, dev: boolean): Promise<Result> {
  const n = Number(body?.n);
  if (n !== 1 && n !== 5) return bad('Permintaan tidak valid');
  const free = !!body?.free && dev;
  const min: LimitedRarity | '' = dev && LIMITED_RARITIES.includes(body?.min) ? body.min : '';
  const cost = free ? 0 : n === 5 ? GAYA_PRICE.five : GAYA_PRICE.one;
  const cur = sanitizeGaya(await rd(db, `users/${uid}/fishing/gaya`));
  const left = await spendKoin(db, uid, cost);
  if (left === null) return st('kurang');
  const owned = [...cur.owned];
  let pity = cur.pity;
  let back = 0;
  const drops: GayaDrop[] = [];
  for (let i = 0; i < n; i++) {
    const r = rollGaya(pity, x.rnd, min);
    pity = r.pity;
    const d = r.drop;
    if (owned.includes(d.id)) { d.duplicate = true; d.refund = GAYA_DUP_REFUND[d.rarity as 'Epic' | 'Rare' | 'Common'] ?? 15; back += d.refund; }
    else owned.push(d.id);
    drops.push(d);
  }
  try {
    await db.ref(`users/${uid}/fishing/gaya`).set({ owned, pity });
    const crystal = back > 0 ? (await addTo(db, `users/${uid}/koin`, back)) ?? left : left;
    return ok({ drops, gaya: { owned, pity }, crystal });
  } catch { await refund(db, uid, cost); return st('gagal'); }
}

// ───────── paket pemula, umpan harian, Dev ─────────
async function opStarter(db: Db, uid: string): Promise<Result> {
  const flag = await db.ref(`users/${uid}/fishing/starter`).transaction((c: any) => (c ? undefined : true));
  if (!flag.committed) return st('sudah');
  try {
    await addRod(db, uid, 'fiber');
    const crystal = await addTo(db, `users/${uid}/koin`, STARTER_CRYSTAL);
    return ok({ crystal, rods: sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)) });
  } catch { await db.ref(`users/${uid}/fishing/starter`).set(null).catch(() => {}); return st('gagal'); }
}

async function opFreeBait(db: Db, uid: string, x: Required<Ctx>): Promise<Result> {
  const today = dayKey(x.now);
  const flag = await db.ref(`users/${uid}/fishing/freeBait`).transaction((c: any) => (c === today ? undefined : today));
  if (!flag.committed) return st('sudah', { day: today });
  try {
    const r = await db.ref(`users/${uid}/fishing/baits/${FREE_BAIT.id}`).transaction((c: any) => Math.min(9999, num(c) + FREE_BAIT.qty));
    return ok({ day: today, id: FREE_BAIT.id, qty: num(r.snapshot.val()) });
  } catch { await db.ref(`users/${uid}/fishing/freeBait`).set(null).catch(() => {}); return st('gagal'); }
}

async function opDevGive(db: Db, uid: string, body: any, role: unknown): Promise<Result> {
  const kind = String(body?.kind || '');
  if (kind === 'crystal') {
    if (!isDevRole(role) && role !== 'Teman' && role !== 'Maou') return bad('Tidak diizinkan', 403);
    const n = Math.min(1e9, Math.floor(Number(body?.n)));
    if (!Number.isFinite(n) || n <= 0) return bad('Jumlah tidak valid');
    return ok({ crystal: await addTo(db, `users/${uid}/koin`, n) });
  }
  if (kind === 'rod') {
    if (!isDevRole(role)) return bad('Tidak diizinkan', 403);
    const id = String(body?.id || '');
    if (!RODS_BY_ID[id]) return st('gagal');
    await addRod(db, uid, id);
    return ok({ rods: sanitizeRods(await rd(db, `users/${uid}/fishing/rods`)) });
  }
  return bad('Operasi tidak dikenal');
}

// ───────── misi, cek-in, hadiah ─────────
// Catatan: kemajuan misi (jumlah chapter dibaca) dicatat di perangkat, server hanya menjamin hadiah sekali per periode dengan nilai tetap.
async function opMission(db: Db, uid: string, body: any, x: Required<Ctx>): Promise<Result> {
  const m = MISSIONS.find((k) => k.id === body?.id);
  if (!m) return bad('Misi tidak dikenal');
  const key = `${m.scope === 'd' ? dayKey(x.now) : weekKey(x.now)}_${m.id}`;
  if (await rd(db, `users/${uid}/missions/${key}`)) return st('sudah');
  const flag = await db.ref(`walletState/${uid}/missions/${key}`).transaction((c: any) => (c ? undefined : x.now));
  if (!flag.committed) return st('sudah');
  try {
    const crystal = m.crystal ? await addTo(db, `users/${uid}/koin`, m.crystal) : await crystalOf(db, uid);
    const token = m.token ? await addTo(db, `users/${uid}/token`, m.token) : num(await rd(db, `users/${uid}/token`));
    const xp = await addExpTo(db, uid, m.exp || 0).catch(() => null);
    return ok({ crystal, token, exp: xp?.exp, level: xp?.level, got: { crystal: m.crystal || 0, token: m.token || 0, exp: xp ? m.exp || 0 : 0 } });
  } catch { await db.ref(`walletState/${uid}/missions/${key}`).set(null).catch(() => {}); return st('gagal'); }
}

async function opCheckin(db: Db, uid: string, x: Required<Ctx>): Promise<Result> {
  const wk = weekKey(x.now);
  const idx = (new Date(x.now + 7 * 3600000).getUTCDay() + 6) % 7; // Senin = 0 (WIB)
  const r = CHECKIN_REWARD[idx];
  if (await rd(db, `users/${uid}/checkin/${wk}/${idx}`)) return st('sudah', { idx, week: wk });
  const flag = await db.ref(`walletState/${uid}/checkin/${wk}_${idx}`).transaction((c: any) => (c ? undefined : x.now));
  if (!flag.committed) return st('sudah', { idx, week: wk });
  try {
    const crystal = r.c ? await addTo(db, `users/${uid}/koin`, r.c) : await crystalOf(db, uid);
    const token = r.t ? await addTo(db, `users/${uid}/token`, r.t) : num(await rd(db, `users/${uid}/token`));
    const xp = await addExpTo(db, uid, r.e || 0).catch(() => null);
    await db.ref(`users/${uid}/checkin/${wk}/${idx}`).set(x.now); // untuk tampilan
    return ok({ crystal, token, exp: xp?.exp, level: xp?.level, idx, week: wk, got: { crystal: r.c || 0, token: r.t || 0, exp: xp ? r.e || 0 : 0 } });
  } catch { await db.ref(`walletState/${uid}/checkin/${wk}_${idx}`).set(null).catch(() => {}); return st('gagal'); }
}

async function opGiftClaim(db: Db, uid: string, body: any, x: Required<Ctx>): Promise<Result> {
  const id = String(body?.id || '');
  if (!/^[\w-]{1,64}$/.test(id)) return bad('Hadiah tidak valid');
  const g = await rd(db, `users/${uid}/gifts/${id}`);
  // jumlah hanya bisa ditulis Developer (rules), jadi aman dibaca dari sini
  if (!g || g.type !== 'koin' || !(Number(g.amount) > 0)) return st('tidak');
  if (g.claimed === true) return st('sudah');
  const amount = Math.min(1e9, Math.floor(Number(g.amount)));
  const flag = await db.ref(`walletState/${uid}/giftsClaimed/${id}`).transaction((c: any) => (c ? undefined : x.now));
  if (!flag.committed) return st('sudah');
  try {
    const crystal = await addTo(db, `users/${uid}/koin`, amount);
    await db.ref(`users/${uid}/gifts/${id}`).update({ claimed: true, claimedAt: x.now }).catch(() => {});
    return ok({ crystal, amount });
  } catch { await db.ref(`walletState/${uid}/giftsClaimed/${id}`).set(null).catch(() => {}); return st('gagal'); }
}

// ───────── clan ─────────
async function clanOf(db: Db, uid: string) {
  const cid = await rd(db, `userClan/${uid}`);
  if (typeof cid !== 'string' || !cid) return null;
  const [clan, member] = await Promise.all([rd(db, `clans/${cid}`), rd(db, `clanMembers/${cid}/${uid}`)]);
  if (!clan || !member) return null;
  return { cid, clan, member };
}

async function opClanDonate(db: Db, uid: string, body: any, x: Required<Ctx>, dev: boolean): Promise<Result> {
  const amt = Math.floor(Number(body?.amount));
  if (!(amt > 0) || amt > 1e9) return st('gagal', { msg: 'Isi jumlah donasi' });
  const c = await clanOf(db, uid);
  if (!c) return st('gagal', { msg: 'Kamu belum masuk clan' });
  const noCap = !!body?.noCap && dev;
  const today = dayKey(x.now);
  const recRef = db.ref(`walletState/${uid}/clanDonate`);
  // jatah harian dipesan dulu secara atomik
  const rec = await recRef.transaction((cur: any) => {
    const done = cur && cur.day === today ? num(cur.amt) : 0;
    if (!noCap && done + amt > DAILY_CAP) return undefined;
    return { day: today, amt: done + amt };
  });
  if (!rec.committed) return st('batas', { cap: DAILY_CAP });
  const dAmt = num(rec.snapshot.val()?.amt);
  const undoRec = () => recRef.transaction((cur: any) => (cur && cur.day === today ? { day: today, amt: Math.max(0, num(cur.amt) - amt) } : cur)).catch(() => {});
  const left = await spendKoin(db, uid, amt);
  if (left === null) { await undoRec(); return st('kurang'); }
  try {
    const cx = await db.ref(`clans/${c.cid}/xp`).transaction((cur: any) => num(cur) + amt);
    const tr = await db.ref(`clans/${c.cid}/treasury`).transaction((cur: any) => num(cur) + amt);
    const wk = weekKey(x.now);
    const m = c.member;
    await db.ref(`clanMembers/${c.cid}/${uid}`).update({
      donated: num(m.donated) + amt, dDay: today, dAmt, wKey: wk, wAmt: (m.wKey === wk ? num(m.wAmt) : 0) + amt,
    });
    return ok({ crystal: left, dAmt, clan: { xp: num(cx.snapshot.val()), treasury: num(tr.snapshot.val()) } });
  } catch { await refund(db, uid, amt); await undoRec(); return st('gagal'); }
}

async function opClanClaim(db: Db, uid: string, x: Required<Ctx>): Promise<Result> {
  const c = await clanOf(db, uid);
  if (!c) return st('gagal', { msg: 'Kamu belum masuk clan' });
  const today = dayKey(x.now);
  const rec = await rd(db, `walletState/${uid}/clanDonate`);
  const done = rec && rec.day === today ? num(rec.amt) : 0; // donasi dihitung server, bukan data di perangkat
  const role: keyof typeof ROLE_BONUS = c.clan.owner === uid ? 'leader' : c.member.role in ROLE_BONUS ? c.member.role : 'member';
  const reward = claimReward(levelOf(num(c.clan.xp)).level, done, ROLE_BONUS[role]);
  const need = claimTarget(reward);
  if (done < need) return st('donasi', { need: need - done });
  const flag = await db.ref(`walletState/${uid}/clanClaim`).transaction((cur: any) => (cur === today ? undefined : today));
  if (!flag.committed) return st('sudah');
  try {
    const crystal = await addTo(db, `users/${uid}/koin`, reward);
    await db.ref(`clanMembers/${c.cid}/${uid}/cDay`).set(today).catch(() => {});
    return ok({ crystal, reward });
  } catch { await db.ref(`walletState/${uid}/clanClaim`).set(null).catch(() => {}); return st('gagal'); }
}

// ───────── pintu masuk ─────────
export async function econ(db: Db, uid: string, body: any, ctx: Ctx = {}): Promise<Result> {
  const x: Required<Ctx> = { now: ctx.now ?? Date.now(), rnd: ctx.rnd ?? secureRnd };
  const op = String(body?.op || '');
  const release = await lockUser(db, uid, x.now);
  if (!release) return { s: 429, b: { status: 'gagal', error: 'Masih memproses, coba lagi sebentar' } };
  try {
    const role = await rd(db, `users/${uid}/role`);
    const dev = isDevRole(role);
    switch (op) {
      case 'sell': return await opSell(db, uid, body);
      case 'buyRod': return await opBuyRod(db, uid, body);
      case 'buyBait': return await opBuyBait(db, uid, body);
      case 'upgradeRod': return await opUpgradeRod(db, uid, body);
      case 'gacha': return await opGacha(db, uid, body, x, dev);
      case 'gaya': return await opGaya(db, uid, body, x, dev);
      case 'starter': return await opStarter(db, uid);
      case 'freeBait': return await opFreeBait(db, uid, x);
      case 'devGive': return await opDevGive(db, uid, body, role);
      case 'mission': return await opMission(db, uid, body, x);
      case 'checkin': return await opCheckin(db, uid, x);
      case 'giftClaim': return await opGiftClaim(db, uid, body, x);
      case 'clanDonate': return await opClanDonate(db, uid, body, x, dev);
      case 'clanClaim': return await opClanClaim(db, uid, x);
      default: return bad('Operasi tidak dikenal');
    }
  } finally {
    await release();
  }
}
