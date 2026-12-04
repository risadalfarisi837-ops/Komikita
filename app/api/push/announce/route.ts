import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { authUid, isDevRole } from '@/lib/wallet';
import { pushAnnouncement } from '@/lib/pushAnnounce';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Dipanggil dari profil tepat setelah Dev/Admin memposting pengumuman, supaya notifikasi masuk seketika
// (tidak menunggu cron). Hanya pembuat posting yang role-nya Developer/Admin yang boleh memicu.
export async function POST(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return NextResponse.json({ success: false, message: 'Server belum dikonfigurasi' }, { status: 503 });
    const uid = await authUid(req);
    if (!uid) return NextResponse.json({ success: false, message: 'Sesi login tidak valid' }, { status: 401 });

    const body = await req.json().catch(() => ({} as any));
    const id = String(body?.id || '');
    if (!/^[-\w]{6,40}$/.test(id)) return NextResponse.json({ success: false, message: 'ID tidak valid' }, { status: 400 });

    const db = adminDb();
    const role = (await db.ref(`users/${uid}/role`).get()).val();
    if (!isDevRole(role)) return NextResponse.json({ success: false, message: 'Khusus Developer/Admin' }, { status: 403 });

    const post = (await db.ref(`pengumuman/${id}`).get()).val();
    if (!post || post.uid !== uid) return NextResponse.json({ success: false, message: 'Pengumuman tidak ditemukan' }, { status: 404 });
    if (Date.now() - Number(post.waktu || 0) > 10 * 60 * 1000) return NextResponse.json({ success: false, message: 'Pengumuman terlalu lama' }, { status: 400 });

    const r = await pushAnnouncement(id, post);
    return NextResponse.json({ success: true, ...r });
  } catch (e: any) {
    return NextResponse.json({ success: false, message: e?.message || 'Gagal mengirim' }, { status: 500 });
  }
}
