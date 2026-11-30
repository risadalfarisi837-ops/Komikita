import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import { settleOrder } from '@/lib/topupSettle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Callback pembayaran dari Duitku (POST x-www-form-urlencoded). Saldo ditambah sekali saja per order (lihat lib/topupSettle.ts).
export async function POST(req: Request) {
  const merchantCode = process.env.DUITKU_MERCHANT_CODE;
  const apiKey = process.env.DUITKU_API_KEY;
  if (!merchantCode || !apiKey) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  let n: Record<string, string> = {};
  const raw = await req.text();
  try { n = JSON.parse(raw); } catch { n = Object.fromEntries(new URLSearchParams(raw)); }
  if (!n || typeof n.merchantOrderId !== 'string') return NextResponse.json({ error: 'bad request' }, { status: 400 });

  // cek tanda tangan Duitku: MD5(merchantCode + amount + merchantOrderId + apiKey)
  const expect = createHash('md5').update(merchantCode + String(n.amount) + String(n.merchantOrderId) + apiKey).digest('hex');
  const got = String(n.signature || '');
  if (n.merchantCode !== merchantCode || got.length !== expect.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expect))) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 403 });
  }

  try {
    const code = String(n.resultCode);
    const state = code === '00' ? 'paid' : code === '01' ? 'failed' : 'pending';
    const r = await settleOrder(adminDb(), n.merchantOrderId, { state, amount: Number(n.amount) });
    if (r.http && r.error) return NextResponse.json({ error: r.error }, { status: r.http });
    return NextResponse.json({ ok: true, status: r.status });
  } catch {
    return NextResponse.json({ error: 'server error' }, { status: 500 });
  }
}
