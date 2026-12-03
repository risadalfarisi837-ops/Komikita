// Menandai order top up lunas dan menambah saldo SEKALI saja. Dipakai notifikasi Midtrans dan cek status dari game.
import { WALLET_FIELD } from '@/lib/topupPacks';
import { PROMO_PACKS, rewardText } from '@/lib/promoPacks';
import { getPremiumPlan } from '@/lib/premiumPlans';
import { sanitizeRods } from '@/lib/fishing';

const rp = (n: number) => 'Rp ' + Number(n).toLocaleString('id-ID');
const addTo = (db: any, path: string, n: number) => db.ref(path).transaction((c: any) => (typeof c === 'number' ? c : Number(c) || 0) + n);
const inbox = (db: any, uid: string, jenis: string, judul: string, isi: string) => db.ref(`users/${uid}/inbox`).push().set({ jenis, judul, waktu: Date.now(), isi });

// Hadiah per jenis pesanan. Melempar error kalau data pesanan tidak valid.
async function grant(db: any, orderId: string, order: any) {
  const uid = String(order.uid || '');
  if (!uid) throw new Error('uid kosong');
  const now = Date.now();
  const kind = order.kind || 'topup';
  if (kind === 'promo') {
    const pack = (PROMO_PACKS as any)[order.pack];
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
    await inbox(db, uid, 'promo_ok', `${pack.nama} diterima!`, `Pembayaran ${rp(order.rupiah)} diterima. Hadiah ${rewardText(pack)} sudah masuk ke akunmu. Terima kasih sudah mendukung Komikita!`);
    return;
  }
  if (kind === 'premium') {
    const plan = getPremiumPlan(String(order.plan));
    if (!plan) throw new Error('paket premium tidak dikenal');
    const u = (await db.ref('users/' + uid).get()).val() || {};
    const from = ['Komikita Premium', 'Wibu Premium', 'Admin', 'Developer'].includes(u.role) && Number(u.premiumUntil) > now ? Number(u.premiumUntil) : now;
    const until = from + plan.hari * 86400000;
    const upd: Record<string, any> = { [`users/${uid}/premiumUntil`]: until, [`users/${uid}/premiumPlan`]: plan.id, [`topups/${orderId}/until`]: until };
    if (u.role !== 'Developer' && u.role !== 'Admin') upd[`users/${uid}/role`] = 'Komikita Premium';
    await db.ref().update(upd);
    await addTo(db, `users/${uid}/koin`, plan.crystal);
    await inbox(db, uid, 'premium_ok', 'Premium aktif!', `Pembayaran ${rp(order.rupiah)} diterima. Premium ${plan.nama} aktif sampai ${new Date(until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}. Bonus ${plan.crystal.toLocaleString('id-ID')} Crystal sudah masuk. Terima kasih sudah mendukung Komikita!`);
    return;
  }
  const field = WALLET_FIELD[order.currency as 'gems' | 'crystal'];
  const total = Number(order.amount) + Number(order.bonus);
  if (!field || !Number.isFinite(total) || total <= 0) throw new Error('bad order');
  await addTo(db, `users/${uid}/${field}`, total);
}

export type SettleStatus = 'paid' | 'failed' | 'pending';
export interface GatewayResult { state: SettleStatus; amount?: number }

// Menandai order lunas dan memberi hadiah SEKALI saja. Dipakai notifikasi Midtrans dan cek status dari game.
export async function settleOrder(db: any, orderId: string, n: GatewayResult): Promise<{ status: SettleStatus; http?: number; error?: string }> {
  const ref = db.ref('topups/' + orderId);
  const snap = await ref.get();
  if (!snap.exists()) return { status: 'pending' };
  const order = snap.val();
  if (order.status === 'paid') return { status: 'paid' };
  if (order.status === 'failed') return { status: 'failed' };

  // nominal harus ada dan sama dengan yang kita simpan (harga dari server)
  if (n.state === 'paid' && (n.amount == null || Number(n.amount) !== Number(order.rupiah))) return { status: 'pending', http: 400, error: 'amount mismatch' };
  if (n.amount != null && Number(n.amount) !== Number(order.rupiah)) return { status: 'pending', http: 400, error: 'amount mismatch' };

  if (n.state === 'failed') {
    await ref.update({ status: 'failed' });
    return { status: 'failed' };
  }
  if (n.state !== 'paid') return { status: 'pending' };

  // tandai lunas sekali saja (transaksi atomik), baru beri hadiah
  const flip = await ref.transaction((cur: any) => {
    if (cur === null) return cur;
    if (cur.status !== 'pending') return; // sudah diproses, batalkan
    return { ...cur, status: 'paid', paidAt: Date.now() };
  });
  if (!flip.committed || flip.snapshot.val()?.status !== 'paid') return { status: 'paid' }; // sudah diproses di tempat lain

  try {
    await grant(db, orderId, order);
  } catch {
    await ref.update({ status: 'pending' }); // gagal beri hadiah: kembalikan supaya bisa dicoba lagi
    return { status: 'pending', http: 500, error: 'credit failed' };
  }
  return { status: 'paid' };
}
