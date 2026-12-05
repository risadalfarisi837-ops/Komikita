import { adminDb } from '@/lib/firebase-admin';
import { pushAnnouncement } from '@/lib/pushAnnounce';
import { guard, json, logAction } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const v = ((await adminDb().ref('pengumuman').limitToLast(30).get()).val() || {}) as Record<string, any>;
    const rows = Object.entries(v).map(([id, x]) => ({ id, judul: String(x.judul || ''), isi: String(x.isi || ''), waktu: Number(x.waktu) || 0, hasImage: !!x.gambar })).sort((a, b) => b.waktu - a.waktu);
    return json({ rows });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat pengumuman' }, 500);
  }
}

// Kirim pengumuman baru + push ke perangkat yang menyalakan "Berita dan info".
export async function POST(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const b = await req.json().catch(() => ({} as any));
    const isi = String(b?.isi || '').trim().slice(0, 1000);
    const judul = String(b?.judul || '').trim().slice(0, 100);
    if (!isi) return json({ error: 'Isi pengumuman belum diisi' }, 400);
    const data: Record<string, any> = { uid: (process.env.ADMIN_AUTHOR_UID || '').trim() || 'admin-panel', isi, waktu: Date.now() };
    if (judul) data.judul = judul;
    const ref = adminDb().ref('pengumuman').push();
    await ref.set(data);
    let push: any = null;
    try { push = await pushAnnouncement(String(ref.key), data); } catch { push = { error: true }; }
    await logAction(g.user, 'pengumuman', `kirim "${judul || isi.slice(0, 40)}"`);
    return json({ ok: true, id: ref.key, push });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal mengirim' }, 500);
  }
}

export async function DELETE(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const id = new URL(req.url).searchParams.get('id') || '';
    if (!/^[-\w]{6,40}$/.test(id)) return json({ error: 'ID tidak valid' }, 400);
    await adminDb().ref('pengumuman/' + id).remove();
    await logAction(g.user, 'pengumuman', 'hapus ' + id);
    return json({ ok: true });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal menghapus' }, 500);
  }
}
