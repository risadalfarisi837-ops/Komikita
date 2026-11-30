import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import { settleOrder } from '@/lib/topupSettle';
import { midtransKey, midtransState } from '@/lib/midtrans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Notifikasi pembayaran Midtrans. Isi di dashboard Midtrans > Settings > Configuration > Payment Notification URL:
//   https://DOMAIN-KAMU/api/topup/midtrans
// Saldo juga masuk lewat cek status dari game, jadi ini cadangan kalau pemain menutup layar.
export async function POST(req: Request) {
  const key = midtransKey();
  if (!key) return NextResponse.json({ error: 'not configured' }, { status: 503 });
  const n: any = await req.json().catch(() => null);
  if (!n || typeof n.order_id !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 });

  // tanda tangan: SHA512(order_id + status_code + gross_amount + serverKey)
  const expect = createHash('sha512').update(String(n.order_id) + String(n.status_code) + String(n.gross_amount) + key).digest('hex');
  const got = String(n.signature_key || '');
  if (got.length !== expect.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expect))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 403 });
  }

  try {
    const state = midtransState(String(n.transaction_status), n.fraud_status);
    const amount = Number(n.gross_amount);
    const r = await settleOrder(adminDb(), n.order_id, { state, amount: Number.isFinite(amount) ? amount : undefined });
    if (r.http && r.error) return NextResponse.json({ error: r.error }, { status: r.http });
    return NextResponse.json({ ok: true, status: r.status });
  } catch {
    return NextResponse.json({ error: 'server error' }, { status: 500 });
  }
}
