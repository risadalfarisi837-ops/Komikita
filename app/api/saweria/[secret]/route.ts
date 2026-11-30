import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  if (!process.env.SAWERIA_SECRET || secret !== process.env.SAWERIA_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const body = await req.text();
  console.log('SAWERIA_PAYLOAD', body);
  try {
    await adminDb().ref('saweriaLogs').push({ at: Date.now(), body: body.slice(0, 5000) });
  } catch {}
  return NextResponse.json({ ok: true });
}
