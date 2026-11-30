import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import { settleSaweria } from '@/lib/saweriaSettle';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Webhook donasi Saweria. URL rahasia: https://DOMAIN/api/saweria/<SAWERIA_SECRET>
// Donasi dicocokkan dengan pesanan pending lewat nominal unik, lalu hadiah masuk otomatis.
// Env: SAWERIA_SECRET (wajib), SAWERIA_STREAM_KEY (opsional, untuk cek tanda tangan HMAC), FIREBASE_SERVICE_ACCOUNT.
export async function POST(req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  if (!process.env.SAWERIA_SECRET || secret !== process.env.SAWERIA_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const body = await req.text();
  let p: any = {};
  try { p = JSON.parse(body); } catch { /* payload bukan JSON, tetap dicatat */ }

  // tanda tangan (opsional): HMAC-SHA256(version + id + amount_raw + donator_name + donator_email) dengan stream key
  const streamKey = process.env.SAWERIA_STREAM_KEY;
  if (streamKey) {
    const sig = req.headers.get('saweria-callback-signature') || '';
    const msg = `${p.version ?? ''}${p.id ?? ''}${p.amount_raw ?? ''}${p.donator_name ?? ''}${p.donator_email ?? ''}`;
    const expect = createHmac('sha256', streamKey).update(msg).digest('hex');
    if (sig.length !== expect.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) {
      return NextResponse.json({ ok: false, error: 'invalid signature' }, { status: 403 });
    }
  }

  const db = adminDb();
  const amount = Number(p.amount_raw ?? p.amount ?? p.etc?.amount_to_display);
  const donationId = String(p.id ?? '');
  let result: any = { ok: false, reason: 'error' };
  try {
    result = await settleSaweria(db, donationId, amount);
  } catch (e: any) {
    result = { ok: false, reason: 'error', detail: String(e?.message || e) };
  }
  try { await db.ref('saweriaLogs').push({ at: Date.now(), amount: Number.isFinite(amount) ? amount : null, donationId, result, body: body.slice(0, 3000) }); } catch { /* abaikan */ }

  // selalu 200 supaya Saweria tidak mengulang kirim; hasil pencocokan ada di saweriaLogs
  return NextResponse.json({ ok: true, matched: !!result.ok });
}
