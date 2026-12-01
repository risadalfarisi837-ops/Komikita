import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { settleOrder } from '@/lib/topupSettle';
import { saweriaPaid } from '@/lib/saweriaQr';
import { settleSaweria } from '@/lib/saweriaSettle';
import { midtransStatus } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });
const md5 = (s: string) => createHash('md5').update(s).digest('hex');

// Dicek dari game setiap beberapa detik setelah QRIS tampil. Menanyakan status ke Duitku lalu menambah saldo
// kalau sudah lunas, jadi top up tetap masuk walau URL callback belum diatur.
export async function GET(req: Request) {
  try {
    const merchantCode = process.env.DUITKU_MERCHANT_CODE;
    const apiKey = process.env.DUITKU_API_KEY;
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    let uid = '';
    try { uid = (await adminAuth().verifyIdToken(token)).uid; } catch { return json({ error: 'Sesi login tidak valid' }, 401); }

    const orderId = new URL(req.url).searchParams.get('orderId') || '';
    const db = adminDb();

    // Pesanan Saweria (SWT-/SWP-/SWM-): lunas kalau webhook sudah mencocokkan donasinya (status approved)
    const sw = /^SW([TPM])-[a-z0-9-]+$/i.exec(orderId);
    if (sw) {
      const coll = ({ T: 'topupOrders', P: 'promoOrders', M: 'premiumOrders' } as Record<string, string>)[sw[1].toUpperCase()];
      const o = (await db.ref(`${coll}/${orderId}`).get()).val();
      if (!o || o.uid !== uid) return json({ error: 'Order tidak ditemukan' }, 404);
      if (o.status === 'approved') return json({ status: 'paid' });
      if (o.status === 'rejected') return json({ status: 'failed' });
      const isQr = o.via === 'saweria-qr' && o.saweriaTx;
      if (isQr) {
        // QR nominal pas: tanya Saweria apakah sudah dibayar, lalu masukkan hadiah (webhook jadi cadangan)
        try {
          if (await saweriaPaid(String(o.saweriaTx))) await settleSaweria(db, String(o.saweriaTx), Number(o.amount));
        } catch { /* coba lagi di putaran berikutnya */ }
        const o2 = (await db.ref(`${coll}/${orderId}`).get()).val();
        if (o2?.status === 'approved') return json({ status: 'paid' });
      }
      return json({ status: Date.now() - Number(o.createdAt || 0) > (isQr ? 16 : 30) * 60 * 1000 ? 'failed' : 'pending' });
    }

    // Pesanan Midtrans (TU-..., via: midtrans): tanya Midtrans, lalu beri hadiah kalau sudah lunas
    if (/^TU-[a-z0-9-]+$/i.test(orderId)) {
      const mv = (await db.ref('topups/' + orderId).get()).val();
      if (mv && mv.via === 'midtrans') {
        if (mv.uid !== uid) return json({ error: 'Order tidak ditemukan' }, 404);
        if (mv.status === 'paid' || mv.status === 'failed') return json({ status: mv.status });
        const m = await midtransStatus(orderId);
        const r = await settleOrder(db, orderId, m);
        return json({ status: r.status });
      }
    }

    if (!merchantCode || !apiKey) return json({ error: 'Server belum dikonfigurasi' }, 503);
    if (!/^TU-[a-z0-9-]+$/i.test(orderId)) return json({ error: 'Order tidak valid' }, 400);
    const snap = await db.ref('topups/' + orderId).get();
    if (!snap.exists() || snap.val()?.uid !== uid) return json({ error: 'Order tidak ditemukan' }, 404);
    const cur = snap.val();
    if (cur.status === 'paid' || cur.status === 'failed') return json({ status: cur.status });

    const host = process.env.DUITKU_IS_PRODUCTION === 'true' ? 'https://passport.duitku.com' : 'https://sandbox.duitku.com';
    const res = await fetch(`${host}/webapi/api/merchant/transactionStatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ merchantCode, merchantOrderId: orderId, signature: md5(merchantCode + orderId + apiKey) }),
    });
    const n: any = await res.json().catch(() => null);
    if (!n || n.statusCode == null) return json({ status: 'pending' });
    // 00 = berhasil, 01 = menunggu, 02 = gagal/batal
    const code = String(n.statusCode);
    const state = code === '00' ? 'paid' : code === '02' ? 'failed' : 'pending';
    const r = await settleOrder(db, orderId, { state, amount: n.amount != null ? Number(n.amount) : undefined });
    return json({ status: r.status });
  } catch {
    return json({ status: 'pending' });
  }
}
