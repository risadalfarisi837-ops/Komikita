import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { findPack } from '@/lib/topupPacks';
import { PROMO_PACKS, isPromoPackId, rewardText } from '@/lib/promoPacks';
import { getPremiumPlan } from '@/lib/premiumPlans';
import { midtransKey, midtransQris } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Buat transaksi (top up Gems/Crystal, Paket Promo, atau Premium) lewat Midtrans QRIS.
// Harga dan isi pesanan selalu ditentukan server, bukan klien. Pesanan disimpan di topups/{orderId}
// (hanya server yang bisa menulis; aturan Firebase menolak tulis dari klien).
export async function POST(req: Request) {
  try {
    if (!midtransKey()) return json({ error: 'Penyedia pembayaran belum diisi di server (MIDTRANS_SERVER_KEY)', code: 'no_gateway' }, 503);
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'FIREBASE_SERVICE_ACCOUNT belum diisi di server', code: 'no_firebase_admin' }, 503);

    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Belum login' }, 401);
    let uid = '';
    let email = '';
    try { const d = await adminAuth().verifyIdToken(token); uid = d.uid; email = d.email || ''; } catch { return json({ error: 'Sesi login tidak valid' }, 401); }

    const body: any = await req.json().catch(() => ({}));
    const kind: 'topup' | 'promo' | 'premium' = body?.kind === 'promo' ? 'promo' : body?.kind === 'premium' ? 'premium' : 'topup';

    let rupiah = 0;
    let label = '';
    let record: Record<string, unknown> = {};
    if (kind === 'topup') {
      const pack = findPack(body?.currency, body?.packId);
      if (!pack) return json({ error: 'Paket tidak ditemukan' }, 400);
      const currency = body.currency as 'gems' | 'crystal';
      rupiah = pack.rupiah;
      label = `${(pack.amount + pack.bonus).toLocaleString('id-ID')} ${currency === 'gems' ? 'Gems' : 'Crystal'}`;
      record = { currency, packId: pack.id, amount: pack.amount, bonus: pack.bonus };
    } else if (kind === 'promo') {
      if (!isPromoPackId(body?.packId)) return json({ error: 'Paket promo tidak ditemukan' }, 400);
      const pk = PROMO_PACKS[body.packId as keyof typeof PROMO_PACKS];
      rupiah = pk.rupiah;
      label = `${pk.nama} (${rewardText(pk)})`;
      record = { pack: pk.id };
    } else {
      const plan = getPremiumPlan(String(body?.planId || ''));
      if (!plan) return json({ error: 'Paket premium tidak ditemukan' }, 400);
      rupiah = plan.harga;
      label = `Komikita Premium ${plan.nama}`;
      record = { plan: plan.id };
    }

    const orderId = `TU-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
    const ref = adminDb().ref('topups/' + orderId);
    await ref.set({ uid, kind, ...record, rupiah, status: 'pending', createdAt: Date.now(), via: 'midtrans' });
    try {
      const q = await midtransQris(orderId, rupiah, label, email || 'user@komikita.app');
      await ref.update({ method: 'midtrans-qris', reference: q.txId });
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=${encodeURIComponent(q.qrString)}`;
      return json({ orderId, qrUrl, redirectUrl: '', rupiah, provider: 'midtrans', expiresIn: 15 * 60 });
    } catch (e: any) {
      await ref.update({ status: 'failed' });
      console.error('midtrans gagal:', String(e?.message || e));
      return json({ error: 'QRIS belum bisa dibuat, coba lagi nanti', code: 'midtrans_failed' }, 502);
    }
  } catch {
    return json({ error: 'Terjadi kesalahan server', code: 'server' }, 500);
  }
}
