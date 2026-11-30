import { NextResponse } from 'next/server';
import { randomBytes, createHash } from 'crypto';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { findPack } from '@/lib/topupPacks';
import { PROMO_PACKS, isPromoPackId, rewardText } from '@/lib/promoPacks';
import { getPremiumPlan } from '@/lib/premiumPlans';
import { createSaweriaQr } from '@/lib/saweriaQr';
import { midtransKey, midtransQris } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const md5 = (s: string) => createHash('md5').update(s).digest('hex');

// Buat transaksi (top up Gems/Crystal, Paket Promo, atau Premium) lewat Duitku (API v2 inquiry). Harga diambil dari server, bukan dari klien.
// Utama: QRIS (kode QR tampil di game). Cadangan: halaman bayar Duitku (paymentUrl).
export async function POST(req: Request) {
  try {
    const merchantCode = process.env.DUITKU_MERCHANT_CODE;
    const apiKey = process.env.DUITKU_API_KEY;
    // Pilihan penyedia: PAYMENT_PROVIDER = midtrans | saweria | duitku. Kosong = otomatis (Duitku kalau kuncinya ada, lalu Midtrans, lalu Saweria)
    const provider = (process.env.PAYMENT_PROVIDER || '').trim().toLowerCase();
    const saweriaUser = (process.env.SAWERIA_USERNAME || '').trim();
    const hasDuitku = !!merchantCode && !!apiKey;
    const useMidtrans = !!midtransKey() && (provider === 'midtrans' || (provider !== 'saweria' && provider !== 'duitku' && !hasDuitku));
    const useSaweria = !useMidtrans && !!saweriaUser && (provider === 'saweria' || !hasDuitku);
    if (!useMidtrans && !useSaweria && !hasDuitku) return json({ error: 'Penyedia pembayaran belum diisi di server (MIDTRANS_SERVER_KEY atau DUITKU_*)', code: 'no_gateway' }, 503);
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'FIREBASE_SERVICE_ACCOUNT belum diisi di server', code: 'no_firebase_admin' }, 503);

    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Belum login' }, 401);
    let uid = '';
    let email = '';
    let uname = '';
    try { const d = await adminAuth().verifyIdToken(token); uid = d.uid; email = d.email || ''; uname = String((d as any).name || ''); } catch { return json({ error: 'Sesi login tidak valid' }, 401); }

    const body: any = await req.json().catch(() => ({}));
    const kind: 'topup' | 'promo' | 'premium' = body?.kind === 'promo' ? 'promo' : body?.kind === 'premium' ? 'premium' : 'topup';

    // harga & isi pesanan selalu ditentukan server, bukan klien
    let rupiah = 0;
    let label = '';
    let currency: 'gems' | 'crystal' | undefined;
    let record: Record<string, unknown> = {};
    if (kind === 'topup') {
      const pack = findPack(body?.currency, body?.packId);
      if (!pack) return json({ error: 'Paket tidak ditemukan' }, 400);
      currency = body.currency as 'gems' | 'crystal';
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

    if (useMidtrans) {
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
        return json({ error: 'QRIS belum bisa dibuat, coba lagi nanti', code: 'midtrans_failed', detail: String(e?.message || e).slice(0, 160) }, 502);
      }
    }

    if (useSaweria) {
      const db = adminDb();
      const COLL = { topup: 'topupOrders', promo: 'promoOrders', premium: 'premiumOrders' } as const;
      const tag = kind === 'topup' ? 'T' : kind === 'promo' ? 'P' : 'M';
      const sid = `SW${tag}-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
      const mk = (total: number, extra: Record<string, unknown> = {}) => {
        const data: Record<string, unknown> = { uid, name: uname || email || uid, status: 'pending', createdAt: Date.now(), amount: total, rupiah, ...extra };
        if (kind === 'topup') Object.assign(data, { currency, packId: (record as any).packId, gain: Number((record as any).amount) + Number((record as any).bonus) });
        else if (kind === 'promo') Object.assign(data, { pack: (record as any).pack });
        else Object.assign(data, { plan: (record as any).plan });
        return data;
      };

      // Utama: QRIS Saweria nominal pas, tampil di dalam game (matikan dengan env SAWERIA_QR=off)
      let qrError = '';
      if (process.env.SAWERIA_QR !== 'off' && rupiah >= 1000) {
        try {
          const q = await createSaweriaQr(saweriaUser, rupiah, email || 'user@komikita.app');
          await db.ref(`${COLL[kind]}/${sid}`).set(mk(rupiah, { via: 'saweria-qr', saweriaTx: q.txId }));
          const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=${encodeURIComponent(q.qrString)}`;
          return json({ orderId: sid, qrUrl, redirectUrl: '', rupiah, provider: 'saweria-qr', expiresIn: 15 * 60, expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString() });
        } catch (e: any) { qrError = String(e?.message || e).slice(0, 160); console.error('saweria-qr gagal, pakai nominal unik:', qrError); }
      }

      // Cadangan: nominal unik (harga + 100..999) dicocokkan lewat webhook Saweria
      const used = new Set<number>();
      const since = Date.now() - 25 * 60 * 60 * 1000;
      for (const c of Object.values(COLL)) {
        const snap = await db.ref(c).orderByChild('status').equalTo('pending').get();
        snap.forEach((x: any) => { const o = x.val() || {}; if (Number(o.createdAt || 0) > since) used.add(Number(o.amount)); });
      }
      const free: number[] = [];
      for (let k = 100; k <= 999; k++) if (!used.has(rupiah + k)) free.push(rupiah + k);
      if (!free.length) return json({ error: 'Terlalu banyak pesanan, coba lagi beberapa menit', code: 'busy' }, 503);
      const total = free[Math.floor(Math.random() * free.length)];
      await db.ref(`${COLL[kind]}/${sid}`).set(mk(total));
      return json({ orderId: sid, qrUrl: '', redirectUrl: `https://saweria.co/${encodeURIComponent(saweriaUser)}`, rupiah: total, provider: 'saweria', qrError });
    }

    if (!merchantCode || !apiKey) return json({ error: 'DUITKU_MERCHANT_CODE / DUITKU_API_KEY belum diisi di server', code: 'no_duitku' }, 503);
    const orderId = `TU-${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`;
    const ref = adminDb().ref('topups/' + orderId);
    await ref.set({ uid, kind, ...record, rupiah, status: 'pending', createdAt: Date.now() });

    const prod = process.env.DUITKU_IS_PRODUCTION === 'true';
    const host = prod ? 'https://passport.duitku.com' : 'https://sandbox.duitku.com';
    const origin = new URL(req.url).origin;
    const method = process.env.DUITKU_QRIS_METHOD || 'SP'; // kode metode QRIS di akun Duitku kamu (cek di dashboard)

    const inquiry = async (paymentMethod: string) => {
      const res = await fetch(`${host}/webapi/api/merchant/v2/inquiry`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantCode,
          paymentAmount: rupiah,
          paymentMethod,
          merchantOrderId: orderId,
          productDetails: label.slice(0, 200),
          email: email || 'user@komikita.app',
          customerVaName: 'Komikita',
          callbackUrl: process.env.DUITKU_CALLBACK_URL || `${origin}/api/topup/webhook`,
          returnUrl: `${origin}${kind === 'premium' ? '/premium' : '/komikstore/mancing'}?order_id=${orderId}`,
          signature: md5(merchantCode + orderId + rupiah + apiKey),
          expiryPeriod: 15,
        }),
      });
      const data: any = await res.json().catch(() => ({}));
      return { ok: res.ok, data };
    };

    const { ok, data } = await inquiry(method);
    if (!ok || String(data?.statusCode) !== '00' || (!data?.qrString && !data?.paymentUrl)) {
      await ref.update({ status: 'failed' });
      const msg = String(data?.statusMessage || data?.Message || '');
      return json({ error: msg ? `Duitku: ${msg}` : 'Gagal membuat pembayaran', code: 'duitku_failed' }, 502);
    }
    await ref.update({ method, reference: data.reference || '' });
    // QR digambar dari qrString (tanpa library tambahan)
    const qrUrl = data.qrString ? `https://api.qrserver.com/v1/create-qr-code/?size=300x300&margin=0&data=${encodeURIComponent(data.qrString)}` : '';
    return json({ orderId, qrUrl, redirectUrl: data.paymentUrl || '', rupiah, expiresIn: 15 * 60 });
  } catch {
    return json({ error: 'Terjadi kesalahan server', code: 'server' }, 500);
  }
}
