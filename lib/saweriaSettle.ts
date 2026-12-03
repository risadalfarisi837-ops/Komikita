// Pencocokan donasi Saweria dengan pesanan pending (topupOrders / promoOrders / premiumOrders), lalu hadiah
// ditambahkan otomatis dari server. (Tab Bayar di Panel Developer sudah dihapus, jadi pencocokan ini hanya lewat server.)
// Nominal unik (harga + 100..999) dipakai sebagai kunci pencocokan.
import { PROMO_PACKS, PROMO_TTL, rewardText } from '@/lib/promoPacks';
import { PREMIUM_PLANS } from '@/lib/premiumPlans';
import { WALLET_FIELD } from '@/lib/topupPacks';
import { sanitizeRods } from '@/lib/fishing';

type Kind = 'topup' | 'promo' | 'premium';
const COLL: Record<Kind, string> = { topup: 'topupOrders', promo: 'promoOrders', premium: 'premiumOrders' };

const PLAN_DAYS: Record<string, { nama: string; days: number; crystal: number }> = {
  mingguan: { nama: 'Mingguan', days: 7, crystal: 150 },
  bulanan: { nama: 'Bulanan', days: 30, crystal: 500 },
  tahunan: { nama: 'Tahunan', days: 365, crystal: 6000 },
  ...Object.fromEntries(PREMIUM_PLANS.map((p) => [p.id, { nama: p.nama, days: p.hari, crystal: p.crystal }])),
};

const rp = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID');
const addTo = (db: any, path: string, n: number) => db.ref(path).transaction((c: any) => (typeof c === 'number' ? c : Number(c) || 0) + n);

async function inbox(db: any, uid: string, jenis: string, judul: string, isi: string) {
  await db.ref(`users/${uid}/inbox`).push().set({ jenis, judul, waktu: Date.now(), isi });
}

export type SaweriaResult =
  | { ok: true; kind: Kind; orderId: string }
  | { ok: false; reason: 'bad_amount' | 'duplicate' | 'no_match' | 'ambiguous' | 'claim_lost' | 'error'; detail?: string };

export async function settleSaweria(db: any, donationId: string, amount: number): Promise<SaweriaResult> {
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: 'bad_amount' };

  // satu donasi hanya boleh dipakai sekali (Saweria bisa mengirim ulang webhook)
  if (donationId) {
    const seen = await db.ref('saweriaPaid/' + donationId.replace(/[.#$\[\]/]/g, '_')).transaction((c: any) => (c ? undefined : { at: Date.now(), amount }));
    if (!seen.committed) return { ok: false, reason: 'duplicate' };
  }

  const now = Date.now();
  const hits: { kind: Kind; id: string; o: any }[] = [];
  const txHits: { kind: Kind; id: string; o: any }[] = [];
  for (const kind of Object.keys(COLL) as Kind[]) {
    const snap = await db.ref(COLL[kind]).orderByChild('status').equalTo('pending').get();
    snap.forEach((c: any) => {
      const o = c.val() || {};
      // pesanan QR (nominal pas) dicocokkan lewat ID transaksi, bukan nominal, supaya tidak tertukar antar pengguna
      if (o.via === 'saweria-qr') { if (donationId && o.saweriaTx === donationId) txHits.push({ kind, id: String(c.key), o }); return; }
      if (Number(o.amount) === amount && now - Number(o.createdAt || 0) < PROMO_TTL + 10 * 60 * 1000) hits.push({ kind, id: String(c.key), o });
    });
  }
  const pick = txHits.length ? txHits : hits;
  if (pick.length === 0) return { ok: false, reason: 'no_match' };
  if (pick.length > 1) return { ok: false, reason: 'ambiguous', detail: pick.map((h) => h.id).join(',') }; // biar admin yang cocokkan manual
  const { kind, id, o } = pick[0];

  // rebut pesanan secara atomik: pending -> approved
  const flip = await db.ref(`${COLL[kind]}/${id}/status`).transaction((c: any) => (c === 'pending' ? 'approved' : undefined));
  if (!flip.committed) return { ok: false, reason: 'claim_lost' };
  const rollback = () => db.ref(`${COLL[kind]}/${id}/status`).set('pending');

  try {
    const uid = String(o.uid || '');
    if (!uid) throw new Error('uid kosong');
    await db.ref(`${COLL[kind]}/${id}`).update({ approvedAt: now, approvedBy: 'saweria', saweriaId: donationId || null });

    if (kind === 'topup') {
      const field = WALLET_FIELD[o.currency as 'gems' | 'crystal'];
      const gain = Number(o.gain) || 0;
      if (!field || gain <= 0) throw new Error('data top up tidak valid');
      await addTo(db, `users/${uid}/${field}`, gain);
      const nama = o.currency === 'gems' ? 'Gems' : 'Crystal';
      await inbox(db, uid, 'promo_ok', `Top up ${nama} diterima!`, `Pembayaran ${rp(amount)} diterima. ${gain.toLocaleString('id-ID')} ${nama} sudah masuk ke akunmu. Terima kasih sudah mendukung Komikita!`);
    } else if (kind === 'promo') {
      const pack = (PROMO_PACKS as any)[o.pack];
      if (!pack) throw new Error('paket promo tidak dikenal');
      const u = (await db.ref('users/' + uid).get()).val() || {};
      if (pack.gems) await addTo(db, `users/${uid}/gems`, pack.gems);
      if (pack.crystal) await addTo(db, `users/${uid}/koin`, pack.crystal);
      if (pack.rods?.length) {
        const owned = sanitizeRods(u.fishing?.rods);
        await db.ref(`users/${uid}/fishing/rods`).set([...owned, ...pack.rods.filter((r: string) => !owned.includes(r))]);
      }
      for (const [k, n] of Object.entries(pack.items || {})) await addTo(db, `users/${uid}/fishing/promoItems/${k}`, Number(n));
      await db.ref(`users/${uid}/fishing/promo/${pack.id}`).set(now);
      await inbox(db, uid, 'promo_ok', `${pack.nama} diterima!`, `Pembayaran ${rp(amount)} diterima. Hadiah ${rewardText(pack)} sudah masuk ke akunmu. Terima kasih sudah mendukung Komikita!`);
    } else {
      const plan = PLAN_DAYS[o.plan];
      if (!plan) throw new Error('paket premium tidak dikenal');
      const u = (await db.ref('users/' + uid).get()).val() || {};
      const from = ['Komikita Premium', 'Wibu Premium', 'Admin', 'Developer'].includes(u.role) && Number(u.premiumUntil) > now ? Number(u.premiumUntil) : now;
      const until = from + plan.days * 86400000;
      const upd: Record<string, any> = { [`users/${uid}/premiumUntil`]: until, [`users/${uid}/premiumPlan`]: o.plan, [`premiumOrders/${id}/until`]: until };
      if (u.role !== 'Developer' && u.role !== 'Admin') upd[`users/${uid}/role`] = 'Komikita Premium';
      await db.ref().update(upd);
      await addTo(db, `users/${uid}/koin`, plan.crystal);
      await inbox(db, uid, 'premium_ok', 'Premium aktif!', `Pembayaran ${rp(amount)} diterima. Premium ${plan.nama} aktif sampai ${new Date(until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}. Kamu juga dapat bonus ${plan.crystal.toLocaleString('id-ID')} Crystal. Terima kasih sudah mendukung Komikita!`);
    }
    return { ok: true, kind, orderId: id };
  } catch (e: any) {
    await rollback().catch(() => {});
    return { ok: false, reason: 'error', detail: String(e?.message || e) };
  }
}
