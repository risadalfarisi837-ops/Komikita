import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';

export const dynamic = 'force-dynamic';

const keyOf = (token: string) => createHash('sha1').update(token).digest('hex');
const bad = (m: string, status = 400) => NextResponse.json({ success: false, message: m }, { status });

// Simpan atau perbarui pendaftaran push: { token, prefs: {chapter,reply,news}, favs: string[] }
export async function POST(req: Request) {
  let b: any;
  try { b = await req.json(); } catch { return bad('Body tidak valid'); }
  const token = typeof b?.token === 'string' ? b.token : '';
  if (token.length < 50 || token.length > 4096) return bad('Token tidak valid');

  const prefs = {
    chapter: !!b?.prefs?.chapter,
    reply: !!b?.prefs?.reply,
    news: !!b?.prefs?.news,
  };
  const favs: string[] = (Array.isArray(b?.favs) ? b.favs : [])
    .filter((x: unknown): x is string => typeof x === 'string' && x.length < 400 && /^https?:\/\//.test(x))
    .slice(0, 50);

  try {
    await adminDb().ref(`pushTokens/${keyOf(token)}`).update({ token, prefs, favs, updatedAt: Date.now() });
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return bad(e?.message || 'Gagal menyimpan', 500);
  }
}

// Berhenti berlangganan: { token }
export async function DELETE(req: Request) {
  let b: any;
  try { b = await req.json(); } catch { return bad('Body tidak valid'); }
  const token = typeof b?.token === 'string' ? b.token : '';
  if (!token) return bad('Token tidak valid');
  try {
    await adminDb().ref(`pushTokens/${keyOf(token)}`).remove();
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return bad(e?.message || 'Gagal menghapus', 500);
  }
}
