// Kirim push untuk pengumuman Dev/Admin dari profil (node `pengumuman/*`). Server saja.
import { adminDb, adminMessaging } from '@/lib/firebase-admin';

type Sub = { token: string; prefs?: { news?: boolean } };

/** Kirim ke semua perangkat yang menyalakan "Berita dan info". Satu pengumuman hanya terkirim sekali. */
export async function pushAnnouncement(id: string, p: { judul?: string; isi?: string }): Promise<{ sent: number; removed: number; skipped?: boolean }> {
  const db = adminDb();
  // Tandai dulu secara atomik: kalau sudah ada (dari push instan atau cron), lewati supaya tidak dobel.
  const mark = await db.ref(`pushState/announced/${id}`).transaction((c: any) => (c ? undefined : Date.now()));
  if (!mark.committed) return { sent: 0, removed: 0, skipped: true };

  try {
    const subsObj = ((await db.ref('pushTokens').get()).val() || {}) as Record<string, Sub>;
    const subs = Object.entries(subsObj).filter(([, s]) => s && s.token && s.prefs?.news);
    if (!subs.length) return { sent: 0, removed: 0 };

    const title = String(p.judul || '').trim().slice(0, 80) || 'Pengumuman dari Dev';
    const body = String(p.isi || '').replace(/\s+/g, ' ').trim().slice(0, 180);
    const data = { title, body, url: '/profile', tag: 'ann-' + id.slice(-10) };

    let sent = 0;
    const dead = new Set<string>();
    const messaging = adminMessaging();
    for (let i = 0; i < subs.length; i += 500) {
      const batch = subs.slice(i, i + 500);
      const res = await messaging.sendEach(batch.map(([, s]) => ({
        token: s.token,
        data,
        webpush: { headers: { Urgency: 'high', TTL: '86400' } },
      })));
      res.responses.forEach((r, j) => {
        if (r.success) sent++;
        else {
          const c = r.error?.code || '';
          if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') dead.add(batch[j][0]);
        }
      });
    }
    if (dead.size) {
      const rm: Record<string, null> = {};
      dead.forEach((k) => { rm[k] = null; });
      await db.ref('pushTokens').update(rm);
    }
    return { sent, removed: dead.size };
  } catch (e) {
    // gagal total: buka tandanya lagi supaya cron bisa mencoba ulang
    try { await db.ref(`pushState/announced/${id}`).remove(); } catch { /* abaikan */ }
    throw e;
  }
}
