import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { settleOrder } from '@/lib/topupSettle';
import { midtransKey, midtransStatus } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// Dicek dari game setiap beberapa detik setelah QRIS tampil. Menanyakan status ke Midtrans lalu memberi hadiah
// kalau sudah lunas, jadi top up tetap masuk walau notifikasi Midtrans belum diatur.
export async function GET(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT || !midtransKey()) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    let uid = '';
    try { uid = (await adminAuth().verifyIdToken(token)).uid; } catch { return json({ error: 'Sesi login tidak valid' }, 401); }

    const orderId = new URL(req.url).searchParams.get('orderId') || '';
    if (!/^TU-[a-z0-9-]+$/i.test(orderId)) return json({ error: 'Order tidak valid' }, 400);

    const db = adminDb();
    const order = (await db.ref('topups/' + orderId).get()).val();
    if (!order || order.uid !== uid) return json({ error: 'Order tidak ditemukan' }, 404);
    if (order.status === 'paid' || order.status === 'failed') return json({ status: order.status });

    const m = await midtransStatus(orderId);
    const r = await settleOrder(db, orderId, m);
    return json({ status: r.status });
  } catch {
    return json({ status: 'pending' });
  }
}
