// Tes lokal untuk lib/econ.ts dengan database tiruan. Jalankan: npx tsx scripts/econ-test.ts
import assert from 'node:assert/strict';
import { econ } from '../lib/econ';
import { SPECIES } from '../lib/fishing';

function mockDb(init: any = {}) {
  const root: any = JSON.parse(JSON.stringify(init));
  const parts = (p: string) => p.split('/').filter(Boolean);
  const getAt = (p: string) => parts(p).reduce((o: any, k) => (o == null ? undefined : o[k]), root);
  const setAt = (p: string, v: any) => {
    const ks = parts(p);
    let o = root;
    ks.slice(0, -1).forEach((k) => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; });
    const last = ks[ks.length - 1];
    if (v === null || v === undefined) delete o[last]; else o[last] = JSON.parse(JSON.stringify(v));
  };
  const snap = (v: any) => ({ val: () => (v === undefined ? null : JSON.parse(JSON.stringify(v))) });
  return {
    root,
    ref: (p: string) => ({
      get: async () => snap(getAt(p)),
      set: async (v: any) => setAt(p, v),
      remove: async () => setAt(p, null),
      update: async (o: any) => { for (const [k, v] of Object.entries(o)) setAt(p + '/' + k, v); },
      transaction: async (fn: (c: any) => any) => {
        await Promise.resolve();
        const cur = getAt(p);
        const nv = fn(cur === undefined ? null : JSON.parse(JSON.stringify(cur)));
        if (nv === undefined) return { committed: false, snapshot: snap(cur) };
        setAt(p, nv);
        return { committed: true, snapshot: snap(getAt(p)) };
      },
    }),
  };
}

const sp = (id: string) => SPECIES.find((s) => s.id === id)!;
const NOW = Date.UTC(2026, 11, 3, 3, 0, 0); // Kamis 3 Des 2026, 10.00 WIB
const seq = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
let n = 0;
const t = async (name: string, fn: () => Promise<void>) => { await fn(); n++; console.log('ok  ' + name); };
const U = 'u1';
const user = (extra: any = {}) => ({ users: { [U]: { koin: 1000, role: 'Member', ...extra } } });

(async () => {
  await t('jual ikan: dibayar dari harga server, ikan keluar dari tas', async () => {
    const a = sp('layangbiru'), b = sp('maskuning');
    const db = mockDb(user({ fishing: { bag: [{ id: 'a', s: a.id, w: a.max }, { id: 'b', s: b.id, w: b.min }, { id: 'c', s: a.id, w: a.min }] } }));
    const r = await econ(db, U, { op: 'sell', ids: ['a', 'b'] }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(r.b.sold, 2);
    assert.equal(r.b.total, Math.round(a.price * 1.25) + Math.round(b.price * 0.75));
    assert.equal(db.root.users[U].koin, 1000 + r.b.total);
    assert.deepEqual(db.root.users[U].fishing.bag.map((x: any) => x.id), ['c']);
  });

  await t('jual ikan: data palsu ditolak (berat tidak wajar, ikan butuh joran kuat)', async () => {
    const a = sp('layangbiru'), s = sp('hiurahang');
    const db = mockDb(user({ fishing: { bag: [{ id: 'x', s: a.id, w: 9999 }, { id: 'y', s: s.id, w: s.max }, { id: 'z', s: a.id, w: a.min }] } }));
    const r = await econ(db, U, { op: 'sell', ids: ['x', 'y', 'z'] }, { now: NOW });
    assert.equal(r.b.rejected, 2); assert.equal(r.b.sold, 1);
    assert.equal(db.root.users[U].koin, 1000 + Math.round(a.price * 0.75));
  });

  await t('jual ikan: tas besar (lebih dari 45) tidak terpotong', async () => {
    const a = sp('layangbiru');
    const bag = Array.from({ length: 80 }, (_, i) => ({ id: 'f' + i, s: a.id, w: a.min }));
    const db = mockDb(user({ fishing: { bag } }));
    await econ(db, U, { op: 'sell', ids: ['f0'] }, { now: NOW });
    assert.equal(db.root.users[U].fishing.bag.length, 79);
  });

  await t('jual ikan: dua permintaan bersamaan hanya dibayar sekali', async () => {
    const a = sp('layangbiru');
    const db = mockDb(user({ fishing: { bag: [{ id: 'a', s: a.id, w: a.max }] } }));
    const [r1, r2] = await Promise.all([econ(db, U, { op: 'sell', ids: ['a'] }, { now: NOW }), econ(db, U, { op: 'sell', ids: ['a'] }, { now: NOW })]);
    assert.deepEqual([r1.s, r2.s].sort(), [200, 429]);
    assert.equal(db.root.users[U].koin, 1000 + Math.round(a.price * 1.25));
  });

  await t('toko joran: beli, saldo kurang, sudah punya, joran gacha ditolak', async () => {
    const db = mockDb(user());
    let r = await econ(db, U, { op: 'buyRod', id: 'fiber' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 700); assert.ok(r.b.rods.includes('fiber'));
    r = await econ(db, U, { op: 'buyRod', id: 'fiber' }, { now: NOW }); assert.equal(r.b.status, 'sudah'); assert.equal(db.root.users[U].koin, 700);
    r = await econ(db, U, { op: 'buyRod', id: 'emas' }, { now: NOW }); assert.equal(r.b.status, 'kurang'); assert.equal(db.root.users[U].koin, 700);
    r = await econ(db, U, { op: 'buyRod', id: 'naga' }, { now: NOW }); assert.equal(r.b.status, 'gagal');
    r = await econ(db, U, { op: 'buyRod', id: 'tidakada' }, { now: NOW }); assert.equal(r.b.status, 'gagal');
  });

  await t('umpan: harga x jumlah, batas jumlah, saldo kurang', async () => {
    const db = mockDb(user());
    let r = await econ(db, U, { op: 'buyBait', id: 'cacing', qty: 10 }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 950); assert.equal(db.root.users[U].fishing.baits.cacing, 10);
    for (const qty of [0, -1, 101, 1.5, 'x']) assert.equal((await econ(db, U, { op: 'buyBait', id: 'cacing', qty }, { now: NOW })).b.status, 'gagal');
    assert.equal((await econ(db, U, { op: 'buyBait', id: 'kristal', qty: 100 }, { now: NOW })).b.status, 'kurang');
    assert.equal(db.root.users[U].koin, 950);
  });

  await t('upgrade joran: harus punya, naik 1 level, berhenti di maks', async () => {
    const db = mockDb(user({ koin: 100000, fishing: { rods: ['default', 'fiber'] } }));
    assert.equal((await econ(db, U, { op: 'upgradeRod', id: 'karbon' }, { now: NOW })).b.status, 'gagal');
    let r = await econ(db, U, { op: 'upgradeRod', id: 'fiber' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(r.b.rodLv, 2); assert.equal(db.root.users[U].koin, 100000 - 700);
    for (let i = 0; i < 3; i++) await econ(db, U, { op: 'upgradeRod', id: 'fiber' }, { now: NOW });
    assert.equal(db.root.users[U].fishing.rodLv.fiber, 5);
    assert.equal((await econ(db, U, { op: 'upgradeRod', id: 'fiber' }, { now: NOW })).b.status, 'maks');
  });

  await t('gacha joran: bayar, joran baru masuk, dobel dapat refund, opsi dev diabaikan untuk Member', async () => {
    const db = mockDb(user({ koin: 5000 }));
    let r = await econ(db, U, { op: 'gacha', free: true, min: 'mythic', rod: 'sisik' }, { now: NOW, rnd: seq(0.0) });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 5000 - 500);
    assert.notEqual(r.b.rodId, 'sisik');
    const first = r.b.rodId;
    r = await econ(db, U, { op: 'gacha' }, { now: NOW, rnd: seq(0.0) });
    assert.equal(r.b.rodId, first); assert.equal(r.b.duplicate, true);
    assert.equal(db.root.users[U].koin, 5000 - 500 - 500 + 250);
  });

  await t('gacha joran: Developer boleh gratis dan pilih joran', async () => {
    const db = mockDb(user({ role: 'Developer' }));
    const r = await econ(db, U, { op: 'gacha', free: true, rod: 'sisik' }, { now: NOW });
    assert.equal(r.b.rodId, 'sisik'); assert.equal(db.root.users[U].koin, 1000);
  });

  await t('gacha joran: saldo kurang tidak mengubah apa pun', async () => {
    const db = mockDb(user({ koin: 100 }));
    const r = await econ(db, U, { op: 'gacha' }, { now: NOW });
    assert.equal(r.b.status, 'kurang'); assert.equal(db.root.users[U].koin, 100); assert.equal(db.root.users[U].fishing, undefined);
  });

  await t('gaya: harga 1x dan 5x, jumlah lain ditolak, hasil tersimpan', async () => {
    const db = mockDb(user({ koin: 5000 }));
    let r = await econ(db, U, { op: 'gaya', n: 5 }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(r.b.drops.length, 5);
    assert.ok(db.root.users[U].koin >= 5000 - 1750);
    assert.ok(db.root.users[U].fishing.gaya.owned.length >= 1);
    assert.equal((await econ(db, U, { op: 'gaya', n: 3 }, { now: NOW })).s, 400);
    const poor = mockDb(user({ koin: 349 }));
    assert.equal((await econ(poor, U, { op: 'gaya', n: 1 }, { now: NOW })).b.status, 'kurang');
  });

  await t('paket pemula: sekali saja; umpan harian: sekali per hari', async () => {
    const db = mockDb(user({ koin: 0 }));
    assert.equal((await econ(db, U, { op: 'starter' }, { now: NOW })).b.status, 'ok');
    assert.equal(db.root.users[U].koin, 600);
    assert.equal((await econ(db, U, { op: 'starter' }, { now: NOW })).b.status, 'sudah');
    assert.equal(db.root.users[U].koin, 600);
    assert.equal((await econ(db, U, { op: 'freeBait' }, { now: NOW })).b.status, 'ok');
    assert.equal((await econ(db, U, { op: 'freeBait' }, { now: NOW + 3600e3 })).b.status, 'sudah');
    assert.equal((await econ(db, U, { op: 'freeBait' }, { now: NOW + 86400e3 })).b.status, 'ok');
    assert.equal(db.root.users[U].fishing.baits.cacing, 20);
  });

  await t('devGive: Member ditolak, Teman hanya Crystal, Developer boleh joran', async () => {
    const m = mockDb(user());
    assert.equal((await econ(m, U, { op: 'devGive', kind: 'crystal', n: 999 }, { now: NOW })).s, 403);
    const tm = mockDb(user({ role: 'Teman' }));
    assert.equal((await econ(tm, U, { op: 'devGive', kind: 'crystal', n: 500 }, { now: NOW })).b.status, 'ok');
    assert.equal(tm.root.users[U].koin, 1500);
    assert.equal((await econ(tm, U, { op: 'devGive', kind: 'rod', id: 'naga' }, { now: NOW })).s, 403);
    const d = mockDb(user({ role: 'Developer' }));
    assert.equal((await econ(d, U, { op: 'devGive', kind: 'rod', id: 'naga' }, { now: NOW })).b.status, 'ok');
  });

  await t('misi: hadiah tetap dari server, sekali per periode, id palsu ditolak', async () => {
    const db = mockDb(user({ koin: 0 }));
    let r = await econ(db, U, { op: 'mission', id: 'd_read3' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 30);
    assert.equal((await econ(db, U, { op: 'mission', id: 'd_read3' }, { now: NOW })).b.status, 'sudah');
    assert.equal((await econ(db, U, { op: 'mission', id: 'd_read3' }, { now: NOW + 86400e3 })).b.status, 'ok');
    assert.equal((await econ(db, U, { op: 'mission', id: 'palsu', crystal: 99999 }, { now: NOW })).s, 400);
    r = await econ(db, U, { op: 'mission', id: 'd_comment' }, { now: NOW });
    assert.equal(db.root.users[U].token, 1);
    assert.equal(db.root.users[U].koin, 60);
  });

  await t('cek-in: hadiah sesuai hari (Kamis = 10), sekali sehari, hapus tanda di perangkat tidak menolong', async () => {
    const db = mockDb(user({ koin: 0 }));
    let r = await econ(db, U, { op: 'checkin' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(r.b.idx, 3); assert.equal(db.root.users[U].koin, 10);
    delete db.root.users[U].checkin;
    assert.equal((await econ(db, U, { op: 'checkin' }, { now: NOW })).b.status, 'sudah');
    assert.equal(db.root.users[U].koin, 10);
    r = await econ(db, U, { op: 'checkin' }, { now: NOW + 3 * 86400e3 }); // Minggu: 30 Crystal + 1 Token
    assert.equal(r.b.idx, 6); assert.equal(db.root.users[U].koin, 40); assert.equal(db.root.users[U].token, 1);
  });

  await t('hadiah: Crystal diklaim sekali walau tanda claimed dihapus; jenis lain dan palsu ditolak', async () => {
    const db = mockDb(user({ koin: 0, gifts: { g1: { type: 'koin', amount: 500, claimed: false }, g2: { type: 'level', amount: 5 }, g3: { claimed: false } } }));
    let r = await econ(db, U, { op: 'giftClaim', id: 'g1' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 500); assert.equal(db.root.users[U].gifts.g1.claimed, true);
    db.root.users[U].gifts.g1.claimed = false;
    assert.equal((await econ(db, U, { op: 'giftClaim', id: 'g1' }, { now: NOW })).b.status, 'sudah');
    assert.equal(db.root.users[U].koin, 500);
    db.root.users[U].gifts.g4 = { type: 'koin', amount: 777, claimed: true };
    assert.equal((await econ(db, U, { op: 'giftClaim', id: 'g4' }, { now: NOW })).b.status, 'sudah');
    assert.equal(db.root.users[U].koin, 500);
    assert.equal((await econ(db, U, { op: 'giftClaim', id: 'g2' }, { now: NOW })).b.status, 'tidak');
    assert.equal((await econ(db, U, { op: 'giftClaim', id: 'g3' }, { now: NOW })).b.status, 'tidak');
    assert.equal((await econ(db, U, { op: 'giftClaim', id: 'tidakada' }, { now: NOW })).b.status, 'tidak');
    assert.equal((await econ(db, U, { op: 'giftClaim', id: '../x' }, { now: NOW })).s, 400);
  });

  const clanDb = (extra: any = {}) => mockDb({
    users: { [U]: { koin: 3000, role: 'Member' } }, userClan: { [U]: 'c1' },
    clans: { c1: { owner: 'zz', xp: 0, treasury: 0, members: 3 } }, clanMembers: { c1: { [U]: { role: 'member', donated: 0, dDay: '', dAmt: 0, cDay: '' } } }, ...extra,
  });

  await t('clan: donasi memotong Crystal, menambah XP, ada batas harian', async () => {
    const db = clanDb();
    let r = await econ(db, U, { op: 'clanDonate', amount: 600 }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(db.root.users[U].koin, 2400); assert.equal(db.root.clans.c1.xp, 600); assert.equal(db.root.clanMembers.c1[U].dAmt, 600);
    r = await econ(db, U, { op: 'clanDonate', amount: 500 }, { now: NOW });
    assert.equal(r.b.status, 'batas'); assert.equal(db.root.users[U].koin, 2400);
    assert.equal((await econ(db, U, { op: 'clanDonate', amount: 400 }, { now: NOW })).b.status, 'ok');
    assert.equal((await econ(db, U, { op: 'clanDonate', amount: 10 }, { now: NOW + 86400e3 })).b.status, 'ok');
    assert.equal((await econ(db, U, { op: 'clanDonate', amount: -5 }, { now: NOW })).b.status, 'gagal');
  });

  await t('clan: donasi gagal karena saldo kurang tidak memakan jatah harian', async () => {
    const db = clanDb({ users: { [U]: { koin: 50, role: 'Member' } } });
    assert.equal((await econ(db, U, { op: 'clanDonate', amount: 100 }, { now: NOW })).b.status, 'kurang');
    assert.equal(db.root.walletState[U].clanDonate.amt, 0);
    assert.equal(db.root.clans.c1.xp, 0);
  });

  await t('clan: klaim harian butuh donasi menurut server (angka karangan di perangkat diabaikan), sekali sehari', async () => {
    const db = clanDb();
    db.root.clanMembers.c1[U].dDay = '2026-12-03'; db.root.clanMembers.c1[U].dAmt = 99999;
    let r = await econ(db, U, { op: 'clanClaim' }, { now: NOW });
    assert.equal(r.b.status, 'donasi');
    await econ(db, U, { op: 'clanDonate', amount: 100 }, { now: NOW });
    r = await econ(db, U, { op: 'clanClaim' }, { now: NOW });
    assert.equal(r.b.status, 'ok'); assert.equal(r.b.reward, Math.round(50 * 1.2)); // level 1: dasar 50, grade I +20%
    const k = db.root.users[U].koin;
    assert.equal((await econ(db, U, { op: 'clanClaim' }, { now: NOW })).b.status, 'sudah');
    assert.equal(db.root.users[U].koin, k);
  });

  await t('clan: tanpa clan ditolak; operasi tak dikenal ditolak', async () => {
    const db = mockDb(user());
    assert.equal((await econ(db, U, { op: 'clanDonate', amount: 10 }, { now: NOW })).b.status, 'gagal');
    assert.equal((await econ(db, U, { op: 'clanClaim' }, { now: NOW })).b.status, 'gagal');
    assert.equal((await econ(db, U, { op: 'hack' }, { now: NOW })).s, 400);
  });

  console.log(`\n${n} tes lolos`);
})().catch((e) => { console.error('GAGAL:', e); process.exit(1); });
