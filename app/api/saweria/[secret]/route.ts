import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  if (!process.env.SAWERIA_SECRET || secret !== process.env.SAWERIA_SECRET) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const body = await req.text();
  console.log('SAWERIA_PAYLOAD', body);
  return NextResponse.json({ ok: true });
}
