// Fitur Clan (pengganti Pet): rumus level/XP, tingkat badge, dan semua operasi Firebase.
// Struktur data:
//   clans/{cid}                 -> data clan (xp, treasury, members, dst.)
//   clanMembers/{cid}/{uid}     -> anggota (nama, foto, peran, donasi, status harian)
//   clanReq/{cid}/{uid}         -> permintaan gabung untuk clan "Undangan"
//   userClan/{uid}              -> id clan yang diikuti user
//   users/{uid}/koin            -> saldo Crystal (sama dengan toko lain)
import { getFirebase } from '@/lib/firebase-client';

// open = langsung masuk, invite = Persetujuan (ajukan, ketua menerima), closed = Undangan (tidak terima pengajuan)
export type JoinMode = 'open' | 'invite' | 'closed';
export type Clan = {
  id: string; name: string; tag: string; emblem: number; color: number; owner: string;
  xp: number; treasury: number; members: number; minLevel: number; join: JoinMode;
  createdAt: number; announce: string; pin?: string; pinBy?: string;
};
export type Role = 'leader' | 'vice' | 'admiral' | 'officer' | 'member';
export const ROLES: Record<Role, { label: string; bonus: number; color: string; bg: string; desc: string }> = {
  leader: { label: 'LEADER', bonus: 0.25, color: '#2a1d00', bg: '#f5b800', desc: 'Pemilik clan. Atur peran anggota, pengumuman, mode gabung, review request, dan kick.' },
  vice: { label: 'VICE LEADER', bonus: 0.2, color: '#ffffff', bg: '#8b5cf6', desc: 'Wakil leader yang membantu menjaga clan tetap rapi.' },
  admiral: { label: 'ADMIRAL', bonus: 0.15, color: '#2a1600', bg: '#f08a3a', desc: 'Pengurus senior untuk membantu member dan menjaga aktivitas clan.' },
  officer: { label: 'OFFICER', bonus: 0.1, color: '#032a2a', bg: '#2dd4bf', desc: 'Pengurus harian yang membantu menjaga suasana clan.' },
  member: { label: 'MEMBER', bonus: 0, color: '#e6ecf2', bg: '#5b6b7a', desc: 'Member utama clan. Fokus ikut aktivitas, donasi, dan naik bareng clan.' },
};
export const ROLE_ORDER: Role[] = ['leader', 'vice', 'admiral', 'officer', 'member'];
// Hak akses: makin kecil angka rank, makin tinggi jabatan
export const RANK: Record<Role, number> = { leader: 0, vice: 1, admiral: 2, officer: 3, member: 4 };
export const canReview = (r: Role) => RANK[r] <= 3; // terima/tolak permintaan gabung
export const canEditClan = (r: Role) => r === 'leader' || r === 'vice'; // pengumuman, mode gabung, emblem/warna, gacha
export const canGacha = canEditClan;
export const canManage = (actor: Role, target: Role) => actor !== 'member' && RANK[actor] < RANK[target];
export const assignable = (actor: Role): Role[] => ROLE_ORDER.filter((r) => r !== 'leader' && RANK[r] > RANK[actor]);
export type Member = {
  uid: string; name: string; photo: string; role: Role; joinedAt: number;
  donated: number; lv: number; dDay: string; dAmt: number; cDay: string; wKey: string; wAmt: number;
};
export type Me = { uid: string; name: string; photo: string };

export const CREATE_COST = 1000;
export const DAILY_CAP = 1000;
export const DONATE_STEPS = [10, 50, 100, 500];

// ───────── palet & emblem ─────────
export const CLAN_COLORS: { main: string; light: string; dark: string }[] = [
  { main: '#2f86f0', light: '#8cc8ff', dark: '#14305e' },
  { main: '#8b5cc8', light: '#c7a6ff', dark: '#2d1b4e' },
  { main: '#c8324a', light: '#ff9aa8', dark: '#4a1220' },
  { main: '#1f9d6b', light: '#7ce3b8', dark: '#0c3a29' },
  { main: '#d99a12', light: '#ffd66b', dark: '#4a3406' },
  { main: '#d6439a', light: '#ffa0d6', dark: '#4a1236' },
  { main: '#4b5f72', light: '#a9bccd', dark: '#1b242d' },
  { main: '#0f9488', light: '#6fe3d5', dark: '#06322e' },
];
// Nama & urutan tampil di halaman Buat Clan (indeks warna lama 0–5 tetap, jadi clan lama tidak berubah)
export const COLOR_NAMES = ['Sky Blue', 'Lavender', 'Crimson', 'Forest Green', 'Amber', 'Rose', 'Slate', 'Teal'];
export const COLOR_ORDER = [0, 3, 1, 6, 7, 2, 4, 5];
export const EMBLEM_COUNT = 12;
// Emblem bergaya blok/item (indeks 4+). Emblem lama 0–3 tetap ada untuk clan yang sudah dibuat.
export const EMBLEM_CHOICES: { k: number; name: string }[] = [
  { k: 4, name: 'Wooden Sword' }, { k: 5, name: 'Grass Block' }, { k: 6, name: 'Crafting Table' }, { k: 7, name: 'Cobblestone' },
  { k: 8, name: 'Wooden Pickaxe' }, { k: 9, name: 'Diamond' }, { k: 10, name: 'Torch' }, { k: 11, name: 'TNT' },
];
export const EMBLEM_RING = ['#f0803a', '#f2b82a', '#3b6fe0', '#e0509c'];

// ───────── level & XP ─────────
// Naik dari level L ke L+1 butuh 150 x L x L XP.
export const needFor = (lv: number) => 150 * lv * lv;
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let rem = Math.max(0, Math.floor(xp) || 0);
  while (level < 999 && rem >= needFor(level)) { rem -= needFor(level); level++; }
  return { level, into: rem, need: needFor(level) };
}
export const memberCap = (level: number) => 25 + 11 * level;

// ───────── tingkat badge ─────────
export const TIER_AT = { wings: 100, crown: 200, halo: 275 };
export function tierOf(level: number): { name: string; wings: boolean; crown: boolean; halo: boolean; next: { name: string; at: number } | null } {
  const wings = level >= TIER_AT.wings, crown = level >= TIER_AT.crown, halo = level >= TIER_AT.halo;
  const name = halo ? 'Halo' : crown ? 'Mahkota' : wings ? 'Sayap' : 'Polos';
  const next = halo ? null : crown ? { name: 'Halo', at: TIER_AT.halo } : wings ? { name: 'Mahkota', at: TIER_AT.crown } : { name: 'Sayap', at: TIER_AT.wings };
  return { name, wings, crown, halo, next };
}

// ───────── donasi & klaim harian ─────────
export const GRADES = [
  { g: 'I', min: 0, bonus: 0.2 },
  { g: 'II', min: 300, bonus: 0.3 },
  { g: 'III', min: 600, bonus: 0.4 },
  { g: 'IV', min: 1000, bonus: 0.5 },
];
export function gradeOf(donatedToday: number) {
  let i = 0;
  for (let k = 0; k < GRADES.length; k++) if (donatedToday >= GRADES[k].min) i = k;
  const cur = GRADES[i], nx = GRADES[i + 1] || null;
  return { cur, next: nx, left: nx ? nx.min - donatedToday : 0 };
}
export const claimReward = (clanLevel: number, donatedToday: number, roleBonus = 0) => Math.round(Math.max(50, clanLevel * 3) * (1 + gradeOf(donatedToday).cur.bonus + roleBonus));
export const claimTarget = (reward: number) => Math.ceil(reward * 0.8);

export const dayKey = (t = Date.now()) => {
  const d = new Date(t + 7 * 3600000); // hari mengikuti WIB
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
};

// Minggu mulai hari Senin (WIB)
export const weekKey = (t = Date.now()) => {
  const d = new Date(t + 7 * 3600000);
  const back = (d.getUTCDay() + 6) % 7;
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back));
  return m.getUTCFullYear() + '-' + String(m.getUTCMonth() + 1).padStart(2, '0') + '-' + String(m.getUTCDate()).padStart(2, '0');
};

export const nf = (n: number) => Math.round(Number(n) || 0).toLocaleString('id-ID');
export function xpShort(n: number) {
  const v = Math.max(0, Number(n) || 0);
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace('.', ',') + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1).replace('.', ',') + 'K';
  return String(Math.round(v));
}

// ───────── pembaca data ─────────
const toClan = (id: string, v: any): Clan => ({
  id,
  name: String(v?.name || 'Clan'),
  tag: String(v?.tag || '').toUpperCase(),
  emblem: Number(v?.emblem) || 0,
  color: Number(v?.color) || 0,
  owner: String(v?.owner || ''),
  xp: Number(v?.xp) || 0,
  treasury: Number(v?.treasury) || 0,
  members: Math.max(0, Number(v?.members) || 0),
  minLevel: Number(v?.minLevel) || 1,
  join: v?.join === 'invite' ? 'invite' : v?.join === 'closed' ? 'closed' : 'open',
  createdAt: Number(v?.createdAt) || 0,
  announce: String(v?.announce || ''),
  pin: String(v?.pin || ''),
  pinBy: String(v?.pinBy || ''),
});

// ───────── title clan di samping nama (chat, komentar, profil) ─────────
export type ClanTagInfo = { id: string; tag: string; emblem: number; color: number; level: number };
const TAG_TTL = 120000;
const userTagCache = new Map<string, { t: number; p: Promise<ClanTagInfo | null> }>();
const clanTagCache = new Map<string, { t: number; p: Promise<ClanTagInfo | null> }>();
export const clearClanTagCache = () => { userTagCache.clear(); clanTagCache.clear(); };

function clanTagById(db: any, cid: string): Promise<ClanTagInfo | null> {
  const hit = clanTagCache.get(cid);
  if (hit && Date.now() - hit.t < TAG_TTL) return hit.p;
  const p = (async () => {
    try {
      const c = await loadClan(db, cid);
      return c ? { id: c.id, tag: c.tag, emblem: c.emblem, color: c.color, level: levelOf(c.xp).level } : null;
    } catch { clanTagCache.delete(cid); return null; }
  })();
  clanTagCache.set(cid, { t: Date.now(), p });
  return p;
}

export function clanTagOf(uid: string): Promise<ClanTagInfo | null> {
  if (!uid) return Promise.resolve(null);
  const hit = userTagCache.get(uid);
  if (hit && Date.now() - hit.t < TAG_TTL) return hit.p;
  const p = (async () => {
    try {
      const { db } = await fb();
      const cid = await myClanId(db, uid);
      return cid ? await clanTagById(db, cid) : null;
    } catch { userTagCache.delete(uid); return null; }
  })();
  userTagCache.set(uid, { t: Date.now(), p });
  return p;
}

export async function fb(): Promise<{ auth: any; db: any }> { return getFirebase(); }

export async function myLevel(db: any, uid: string): Promise<number> {
  try { const v = (await db.ref('users/' + uid + '/level').get()).val(); return Math.max(1, Number(v) || 1); } catch { return 1; }
}
export async function myClanId(db: any, uid: string): Promise<string> {
  try { const v = (await db.ref('userClan/' + uid).get()).val(); return typeof v === 'string' ? v : ''; } catch { return ''; }
}
export async function loadClan(db: any, id: string): Promise<Clan | null> {
  const v = (await db.ref('clans/' + id).get()).val();
  return v ? toClan(id, v) : null;
}
export async function loadMembers(db: any, id: string): Promise<Member[]> {
  const v = (await db.ref('clanMembers/' + id).get()).val() || {};
  return Object.keys(v).map((uid): Member => ({
    uid, name: String(v[uid]?.name || 'User'), photo: String(v[uid]?.photo || ''),
    role: (ROLE_ORDER as string[]).includes(v[uid]?.role) ? (v[uid].role as Role) : 'member', joinedAt: Number(v[uid]?.joinedAt) || 0,
    donated: Number(v[uid]?.donated) || 0, lv: Number(v[uid]?.lv) || 1,
    dDay: String(v[uid]?.dDay || ''), dAmt: Number(v[uid]?.dAmt) || 0, cDay: String(v[uid]?.cDay || ''),
    wKey: String(v[uid]?.wKey || ''), wAmt: Number(v[uid]?.wAmt) || 0,
  })).sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || b.donated - a.donated);
}
export type SortBy = 'xp' | 'members' | 'createdAt';
export async function topClans(db: any, by: SortBy, n = 100): Promise<Clan[]> {
  const snap = await db.ref('clans').orderByChild(by).limitToLast(n).get();
  const out: Clan[] = [];
  snap.forEach((c: any) => { out.push(toClan(String(c.key), c.val())); });
  return out.sort((a, b) => b[by] - a[by] || b.xp - a.xp);
}
export async function rankOf(db: any, id: string): Promise<number> {
  const top = await topClans(db, 'xp', 100);
  const i = top.findIndex((c) => c.id === id);
  return i < 0 ? 0 : i + 1; // 0 = di luar 100 besar
}

// ───────── operasi ─────────
type R = { ok: boolean; msg?: string };
const fail = (msg: string): R => ({ ok: false, msg });

async function spend(db: any, uid: string, amount: number): Promise<boolean> {
  const res = await db.ref('users/' + uid + '/koin').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur >= amount ? cur - amount : undefined));
  return !!res.committed && typeof res.snapshot.val() === 'number';
}
const refund = (db: any, uid: string, amount: number) => db.ref('users/' + uid + '/koin').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + amount).catch(() => {});

export async function crystalOf(db: any, uid: string): Promise<number> {
  try { const v = (await db.ref('users/' + uid + '/koin').get()).val(); return typeof v === 'number' ? v : 0; } catch { return 0; }
}

export async function createClan(db: any, me: Me, lv: number, f: { name: string; tag: string; emblem: number; color: number; join?: JoinMode; minLevel?: number }): Promise<R & { id?: string }> {
  clearClanTagCache();
  const name = f.name.trim().replace(/\s+/g, ' ');
  const tag = f.tag.trim().toUpperCase();
  if (name.length < 3 || name.length > 20) return fail('Nama clan 3–20 huruf');
  if (!/^[A-Z0-9]{2,4}$/.test(tag)) return fail('Tag 2–4 huruf/angka');
  if (await myClanId(db, me.uid)) return fail('Kamu sudah punya clan');
  if (!(await spend(db, me.uid, CREATE_COST))) return fail('Crystal kurang (butuh ' + nf(CREATE_COST) + ')');
  try {
    const ref = db.ref('clans').push();
    const id = String(ref.key);
    const now = Date.now();
    await ref.set({ name, tag, emblem: f.emblem, color: f.color, owner: me.uid, xp: 0, treasury: 0, members: 1, minLevel: Math.min(999, Math.max(1, Math.floor(Number(f.minLevel)) || 1)), join: f.join || 'open', createdAt: now, announce: '' });
    await db.ref('clanMembers/' + id + '/' + me.uid).set({ name: me.name, photo: me.photo, role: 'leader', joinedAt: now, donated: 0, lv, dDay: '', dAmt: 0, cDay: '' });
    await db.ref('userClan/' + me.uid).set(id);
    return { ok: true, id };
  } catch {
    await refund(db, me.uid, CREATE_COST);
    return fail('Gagal membuat clan, Crystal dikembalikan');
  }
}

async function addMember(db: any, me: Me, lv: number, clan: Clan): Promise<R> {
  const cap = memberCap(levelOf(clan.xp).level);
  const res = await db.ref('clans/' + clan.id + '/members').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur < cap ? cur + 1 : undefined));
  if (!res.committed) return fail('Clan sudah penuh');
  try {
    await db.ref('clanMembers/' + clan.id + '/' + me.uid).set({ name: me.name, photo: me.photo, role: 'member', joinedAt: Date.now(), donated: 0, lv, dDay: '', dAmt: 0, cDay: '' });
    await db.ref('userClan/' + me.uid).set(clan.id);
    return { ok: true };
  } catch {
    await db.ref('clans/' + clan.id + '/members').transaction((cur: any) => Math.max(0, (Number(cur) || 1) - 1)).catch(() => {});
    return fail('Gagal bergabung, coba lagi');
  }
}

export async function joinClan(db: any, me: Me, lv: number, clan: Clan): Promise<R> {
  clearClanTagCache();
  if (await myClanId(db, me.uid)) return fail('Kamu sudah ada di clan');
  if (lv < clan.minLevel) return fail('Level minimal ' + nf(clan.minLevel));
  if (clan.join === 'closed') return fail('Clan ini hanya menerima undangan');
  if (clan.join === 'invite') {
    await db.ref('clanReq/' + clan.id + '/' + me.uid).set({ name: me.name, photo: me.photo, lv, t: Date.now() });
    return { ok: true, msg: 'Permintaan gabung terkirim ke ketua' };
  }
  const r = await addMember(db, me, lv, clan);
  return r.ok ? { ok: true, msg: 'Berhasil bergabung' } : r;
}

export async function loadRequests(db: any, id: string): Promise<{ uid: string; name: string; photo: string; lv: number }[]> {
  const v = (await db.ref('clanReq/' + id).get()).val() || {};
  return Object.keys(v).map((uid) => ({ uid, name: String(v[uid]?.name || 'User'), photo: String(v[uid]?.photo || ''), lv: Number(v[uid]?.lv) || 1 }));
}

// Ketua menerima permintaan: anggota dicatat, lalu userClan milik pemohon diisi.
export async function acceptRequest(db: any, clan: Clan, r: { uid: string; name: string; photo: string; lv: number }): Promise<R> {
  clearClanTagCache();
  const cap = memberCap(levelOf(clan.xp).level);
  const res = await db.ref('clans/' + clan.id + '/members').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur < cap ? cur + 1 : undefined));
  if (!res.committed) return fail('Clan sudah penuh');
  try {
    if (await myClanId(db, r.uid)) { await db.ref('clanReq/' + clan.id + '/' + r.uid).remove(); await db.ref('clans/' + clan.id + '/members').transaction((c: any) => Math.max(0, (Number(c) || 1) - 1)); return fail('Dia sudah masuk clan lain'); }
    await db.ref('clanMembers/' + clan.id + '/' + r.uid).set({ name: r.name, photo: r.photo, role: 'member', joinedAt: Date.now(), donated: 0, lv: r.lv, dDay: '', dAmt: 0, cDay: '' });
    await db.ref('userClan/' + r.uid).set(clan.id);
    await db.ref('clanReq/' + clan.id + '/' + r.uid).remove();
    return { ok: true };
  } catch {
    await db.ref('clanMembers/' + clan.id + '/' + r.uid).remove().catch(() => {});
    await db.ref('clans/' + clan.id + '/members').transaction((c: any) => Math.max(0, (Number(c) || 1) - 1)).catch(() => {});
    return fail('Gagal menerima (cek Rules Firebase sudah dipublish), coba lagi');
  }
}
export async function setRole(db: any, clan: Clan, uid: string, role: Role, actor: Role, target: Role): Promise<R> {
  if (uid === clan.owner || role === 'leader') return fail('Peran Leader tidak bisa diubah di sini');
  if (!canManage(actor, target) || !assignable(actor).includes(role)) return fail('Peranmu tidak punya izin untuk ini');
  try { await db.ref('clanMembers/' + clan.id + '/' + uid + '/role').set(role); return { ok: true, msg: 'Peran diubah ke ' + ROLES[role].label }; }
  catch { return fail('Gagal mengubah peran'); }
}
export async function kickMember(db: any, clan: Clan, uid: string, actor: Role, target: Role): Promise<R> {
  if (uid === clan.owner) return fail('Leader tidak bisa dikeluarkan');
  if (!canManage(actor, target)) return fail('Peranmu tidak punya izin untuk ini');
  clearClanTagCache();
  try {
    await db.ref('clanMembers/' + clan.id + '/' + uid).remove();
    await db.ref('userClan/' + uid).remove();
    await db.ref('clans/' + clan.id + '/members').transaction((c: any) => Math.max(0, (Number(c) || 1) - 1));
    return { ok: true, msg: 'Anggota dikeluarkan' };
  } catch { return fail('Gagal mengeluarkan anggota'); }
}
export const rejectRequest = (db: any, id: string, uid: string) => db.ref('clanReq/' + id + '/' + uid).remove();

export async function leaveClan(db: any, uid: string, clan: Clan): Promise<R> {
  clearClanTagCache();
  try {
    if (clan.owner === uid) {
      const ms = (await loadMembers(db, clan.id)).filter((m) => m.uid !== uid);
      if (ms.length) {
        const heir = ms.sort((a, b) => b.donated - a.donated)[0];
        await db.ref('clanMembers/' + clan.id + '/' + heir.uid + '/role').set('leader'); // dulu, selagi masih Leader
        await db.ref('clans/' + clan.id + '/owner').set(heir.uid);
      } else {
        await db.ref('clanMembers/' + clan.id + '/' + uid).remove();
        await db.ref('userClan/' + uid).remove();
        await db.ref('clans/' + clan.id).remove();
        return { ok: true, msg: 'Clan dibubarkan' };
      }
    }
    await db.ref('clanMembers/' + clan.id + '/' + uid).remove();
    await db.ref('userClan/' + uid).remove();
    await db.ref('clans/' + clan.id + '/members').transaction((c: any) => Math.max(0, (Number(c) || 1) - 1));
    return { ok: true, msg: 'Kamu keluar dari clan' };
  } catch { return fail('Gagal keluar, coba lagi'); }
}

export async function donate(db: any, uid: string, clan: Clan, m: Member, amount: number, noCap = false): Promise<R & { clan?: Partial<Clan>; dAmt?: number }> {
  const today = dayKey();
  const already = m.dDay === today ? m.dAmt : 0;
  const amt = Math.floor(amount);
  if (!(amt > 0)) return fail('Isi jumlah donasi');
  if (!noCap && already + amt > DAILY_CAP) return fail('Batas donasi harian ' + nf(DAILY_CAP));
  if (!(await spend(db, uid, amt))) return fail('Crystal kurang');
  try {
    const cx = await db.ref('clans/' + clan.id + '/xp').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + amt);
    await db.ref('clans/' + clan.id + '/treasury').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + amt);
    const mref = db.ref('clanMembers/' + clan.id + '/' + uid);
    const wk = weekKey();
    await mref.update({ donated: m.donated + amt, dDay: today, dAmt: already + amt, wKey: wk, wAmt: (m.wKey === wk ? m.wAmt : 0) + amt });
    return { ok: true, msg: '+' + nf(amt) + ' XP untuk clan', clan: { xp: Number(cx.snapshot.val()) || clan.xp + amt, treasury: clan.treasury + amt }, dAmt: already + amt };
  } catch {
    await refund(db, uid, amt);
    return fail('Gagal donasi, Crystal dikembalikan');
  }
}

export async function claimDaily(db: any, uid: string, clan: Clan, m: Member): Promise<R & { reward?: number }> {
  const today = dayKey();
  if (m.cDay === today) return fail('Sudah diklaim hari ini');
  const done = m.dDay === today ? m.dAmt : 0;
  const reward = claimReward(levelOf(clan.xp).level, done, ROLES[m.role].bonus);
  const need = claimTarget(reward);
  if (done < need) return fail('Donasi dulu ' + nf(need - done) + ' lagi');
  try {
    const flag = await db.ref('clanMembers/' + clan.id + '/' + uid + '/cDay').transaction((cur: any) => (cur === today ? undefined : today));
    if (!flag.committed) return fail('Sudah diklaim hari ini');
    await db.ref('users/' + uid + '/koin').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + reward);
    return { ok: true, reward, msg: '+' + nf(reward) + ' Crystal' };
  } catch { return fail('Gagal klaim, coba lagi'); }
}

// Tiap level yang naik sejak terakhir sinkron = +1 XP clan (1 level = 1 XP).
export async function syncLevel(db: any, uid: string, clan: Clan, m: Member): Promise<number> {
  const lv = await myLevel(db, uid);
  if (lv <= m.lv) return 0;
  const gain = lv - m.lv;
  try {
    await db.ref('clanMembers/' + clan.id + '/' + uid + '/lv').set(lv);
    await db.ref('clans/' + clan.id + '/xp').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + gain);
    return gain;
  } catch { return 0; }
}

export async function saveSettings(db: any, id: string, s: { announce: string; join: JoinMode; minLevel: number; pin?: string; pinBy?: string }): Promise<R> {
  try {
    const up: any = { announce: s.announce.slice(0, 600), join: s.join, minLevel: Math.max(1, Math.min(9999, Math.floor(s.minLevel) || 1)) };
    if (typeof s.pin === 'string') { up.pin = s.pin.slice(0, 200); up.pinBy = s.pin ? String(s.pinBy || '').slice(0, 40) : ''; }
    for (const k of Object.keys(up)) await db.ref('clans/' + id + '/' + k).set(up[k]); // per kolom, supaya Vice Leader juga lolos Rules
    return { ok: true, msg: 'Pengaturan tersimpan' };
  } catch { return fail('Gagal menyimpan'); }
}

// ───────── Dev Tools: atur level clan (khusus Developer, harus anggota clan itu — sesuai rules clans/$cid/xp) ─────────
export const xpForLevel = (lv: number) => { let x = 0; for (let k = 1; k < Math.min(999, Math.max(1, Math.floor(lv))); k++) x += needFor(k); return x; };
export async function devSetClanLevel(db: any, clan: Clan, level: number): Promise<R & { xp?: number }> {
  try {
    const lv = Math.max(1, Math.min(999, Math.floor(level) || 1));
    const xp = xpForLevel(lv);
    await db.ref('clans/' + clan.id + '/xp').set(xp);
    clearClanTagCache();
    return { ok: true, msg: 'Level clan jadi Lv ' + lv, xp };
  } catch { return { ok: false, msg: 'Gagal ubah level (kamu harus anggota clan ini)' }; }
}

// ───────── gacha clan (emblem & warna) ─────────
// Data: clans/{cid}/gacha -> { pityL, pityM, owned: { e{k}: jumlah, c{k}: jumlah }, hist: { id: {...} } }
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export const RARITY: { k: Rarity; l: string; p: number; c: string }[] = [
  { k: 'common', l: 'Common', p: 60, c: '#c9ced6' },
  { k: 'rare', l: 'Rare', p: 25, c: '#5aa9ff' },
  { k: 'epic', l: 'Epic', p: 10, c: '#b07cff' },
  { k: 'legendary', l: 'Legendary', p: 4, c: '#f5b800' },
  { k: 'mythic', l: 'Mythic', p: 1, c: '#ff4d7a' },
];
export const GACHA_COST = { one: 400, ten: 3600 };
export const PITY = { leg: 500, myth: 2000 };
const EMB_POOL: Record<Rarity, number[]> = { common: [4, 5, 7], rare: [6, 8, 10], epic: [9], legendary: [11], mythic: [0, 1, 2, 3] };
const COL_POOL: Record<Rarity, number[]> = { common: [0, 6], rare: [3, 7], epic: [1, 4], legendary: [2], mythic: [5] };
export const rarityOf = (kind: 'emblem' | 'color', k: number): Rarity => {
  const pool = kind === 'emblem' ? EMB_POOL : COL_POOL;
  return (RARITY.find((r) => pool[r.k].includes(k))?.k) || 'common';
};
export type GachaKind = 'emblem' | 'color';
export type Pull = { kind: GachaKind; k: number; rarity: Rarity; dup: boolean };
export type GachaHist = { id: string; t: number; n: number; kind: GachaKind; best: Rarity; dup: number; by: string };
export type GachaState = { pityL: number; pityM: number; owned: { emblem: number[]; color: number[] }; hist: GachaHist[] };

export async function loadGacha(db: any, clan: Clan): Promise<GachaState> {
  const v = (await db.ref('clans/' + clan.id + '/gacha').get()).val() || {};
  const own = v.owned || {};
  const pick = (p: string) => Object.keys(own).filter((x) => x[0] === p && Number(own[x]) > 0).map((x) => Number(x.slice(1)));
  const emblem = Array.from(new Set([clan.emblem, ...pick('e')]));
  const color = Array.from(new Set([clan.color, ...pick('c')]));
  const hist: GachaHist[] = Object.keys(v.hist || {}).map((id): GachaHist => ({ id, t: Number(v.hist[id]?.t) || 0, n: Number(v.hist[id]?.n) || 1, kind: (v.hist[id]?.kind === 'color' ? 'color' : 'emblem') as GachaKind, best: (v.hist[id]?.best || 'common') as Rarity, dup: Number(v.hist[id]?.dup) || 0, by: String(v.hist[id]?.by || '') })).sort((a, b) => b.t - a.t).slice(0, 10);
  return { pityL: Number(v.pityL) || 0, pityM: Number(v.pityM) || 0, owned: { emblem, color }, hist };
}

function rollRarity(pityL: number, pityM: number, forceRare: boolean): Rarity {
  const r = Math.random() * 100;
  let res: Rarity = r < 1 ? 'mythic' : r < 5 ? 'legendary' : r < 15 ? 'epic' : r < 40 ? 'rare' : 'common';
  if (pityM + 1 >= PITY.myth) return 'mythic';
  if (pityL + 1 >= PITY.leg && res !== 'mythic' && res !== 'legendary') res = 'legendary';
  if (forceRare && res === 'common') res = 'rare';
  return res;
}

export async function pullGacha(db: any, clan: Clan, me: Me, kind: GachaKind, n: 1 | 10, role: Role): Promise<R & { pulls?: Pull[]; treasury?: number; state?: GachaState }> {
  if (!canGacha(role)) return fail('Hanya Leader dan Vice Leader yang bisa pull gacha');
  const cost = n === 10 ? GACHA_COST.ten : GACHA_COST.one;
  const sp = await db.ref('clans/' + clan.id + '/treasury').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur >= cost ? cur - cost : undefined));
  if (!sp.committed) return fail('Treasury clan kurang (butuh ' + nf(cost) + ')');
  try {
    const st = await loadGacha(db, clan);
    let { pityL, pityM } = st;
    const have = new Set((kind === 'emblem' ? st.owned.emblem : st.owned.color).map(String));
    const pool = kind === 'emblem' ? EMB_POOL : COL_POOL;
    const pulls: Pull[] = [];
    for (let i = 0; i < n; i++) {
      let rar = rollRarity(pityL, pityM, n === 10 && i === 9 && !pulls.some((p) => p.rarity !== 'common'));
      if (!pool[rar].length) rar = 'common';
      const k = pool[rar][Math.floor(Math.random() * pool[rar].length)];
      const dup = have.has(String(k));
      have.add(String(k));
      pulls.push({ kind, k, rarity: rar, dup });
      if (rar === 'mythic') { pityL = 0; pityM = 0; } else if (rar === 'legendary') { pityL = 0; pityM++; } else { pityL++; pityM++; }
    }
    const up: any = { pityL, pityM };
    const own = (await db.ref('clans/' + clan.id + '/gacha/owned').get()).val() || {};
    const cnt: Record<string, number> = {};
    for (const p of pulls) { const key = (kind === 'emblem' ? 'e' : 'c') + p.k; cnt[key] = (cnt[key] || 0) + 1; }
    for (const key of Object.keys(cnt)) up['owned/' + key] = (Number(own[key]) || 0) + cnt[key];
    const best = RARITY.map((r) => r.k).reverse().find((r) => pulls.some((p) => p.rarity === r)) || 'common';
    const hid = db.ref('clans/' + clan.id + '/gacha/hist').push().key;
    up['hist/' + hid] = { t: Date.now(), n, kind, best, dup: pulls.filter((p) => p.dup).length, by: me.name.slice(0, 30) };
    await db.ref('clans/' + clan.id + '/gacha').update(up);
    const state = await loadGacha(db, clan);
    return { ok: true, pulls, treasury: Number(sp.snapshot.val()) || 0, state };
  } catch {
    await db.ref('clans/' + clan.id + '/treasury').transaction((cur: any) => (typeof cur === 'number' ? cur : 0) + cost).catch(() => {});
    return fail('Gagal pull, treasury dikembalikan');
  }
}

export async function applyLook(db: any, clan: Clan, kind: GachaKind, k: number, role: Role): Promise<R> {
  if (!canGacha(role)) return fail('Hanya Leader dan Vice Leader yang bisa mengganti');
  try { await db.ref('clans/' + clan.id + '/' + kind).set(k); clearClanTagCache(); return { ok: true, msg: kind === 'emblem' ? 'Emblem dipakai' : 'Warna dipakai' }; }
  catch { return fail('Gagal memakai, coba lagi'); }
}
