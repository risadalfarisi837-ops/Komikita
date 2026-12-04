import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { adminDb, adminMessaging } from '@/lib/firebase-admin';
import { getDetail } from '@/lib/komikIndo';
import { pushAnnouncement } from '@/lib/pushAnnounce';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Dipanggil terjadwal (Vercel Cron atau cron eksternal). Mengecek chapter baru untuk komik yang difavoritkan
// pelanggan push dan pengumuman baru di `notifikasi/info`, lalu mengirim notifikasi lewat FCM.
// Auth: header `Authorization: Bearer <CRON_SECRET>` (Vercel Cron mengirimnya otomatis) atau `?key=<CRON_SECRET>`.

const MAX_LINKS = 80;      // batas komik yang dicek per eksekusi
const CONCURRENCY = 5;
const sha = (s: string) => createHash('sha1').update(s).digest('hex');

type Sub = { token: string; prefs?: { chapter?: boolean; news?: boolean }; favs?: string[] };
type Msg = { token: string; data: Record<string, string> };

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const u = new URL(req.url);
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || u.searchParams.get('key') || '';
  if (!secret || given !== secret) return NextResponse.json({ success: false, message: 'Tidak diizinkan' }, { status: 401 });

  const db = adminDb();
  const subsObj = ((await db.ref('pushTokens').get()).val() || {}) as Record<string, Sub>;
  const subs = Object.entries(subsObj).filter(([, s]) => s && s.token);
  if (!subs.length) return NextResponse.json({ success: true, subscribers: 0, sent: 0 });

  const msgs: Msg[] = [];

  // 1) Chapter baru di komik favorit
  const chapterSubs = subs.filter(([, s]) => s.prefs?.chapter);
  const watchers = new Map<string, string[]>(); // link -> token[]
  for (const [, s] of chapterSubs) for (const l of s.favs || []) {
    const a = watchers.get(l) || []; a.push(s.token); watchers.set(l, a);
  }
  const links = [...watchers.keys()].sort((a, b) => watchers.get(b)!.length - watchers.get(a)!.length).slice(0, MAX_LINKS);
  const stateRef = db.ref('pushState/manga');
  const updates: Record<string, { n: number; t: string }> = {};
  let checked = 0, failed = 0;

  for (let i = 0; i < links.length; i += CONCURRENCY) {
    await Promise.all(links.slice(i, i + CONCURRENCY).map(async (link) => {
      try {
        const d: any = await getDetail(link);
        const chs: { title: string }[] = d?.chapters || [];
        if (!chs.length) { failed++; return; }
        checked++;
        const k = sha(link);
        const prev = (await stateRef.child(k).get()).val() as { n: number } | null;
        updates[k] = { n: chs.length, t: chs[0].title };
        if (prev && chs.length > prev.n) {
          const judul = d?.title || 'Komik favoritmu';
          const baru = chs.length - prev.n;
          for (const token of watchers.get(link) || []) {
            msgs.push({ token, data: {
              title: judul,
              body: baru > 1 ? `${baru} chapter baru, terbaru: ${chs[0].title}` : `${chs[0].title} sudah rilis`,
              url: `/manga?url=${encodeURIComponent(link)}`,
              tag: 'ch-' + k.slice(0, 12),
            } });
          }
        }
      } catch { failed++; }
    }));
  }
  if (Object.keys(updates).length) await stateRef.update(updates);

  // 2) Pengumuman baru
  const newsRef = db.ref('pushState/newsAt');
  const lastNews = Number((await newsRef.get()).val()) || 0;
  const info = ((await db.ref('notifikasi/info').get()).val() || {}) as Record<string, any>;
  const items = Object.values(info).filter((x) => x && Number(x.waktu) > 0).sort((a, b) => Number(b.waktu) - Number(a.waktu));
  if (items.length) {
    const newest = Number(items[0].waktu);
    if (lastNews && newest > lastNews) {
      const fresh = items.filter((x) => Number(x.waktu) > lastNews);
      const first = fresh[0];
      for (const [, s] of subs) if (s.prefs?.news) {
        msgs.push({ token: s.token, data: {
          title: first.judul || 'Info Komikita',
          body: fresh.length > 1 ? `${first.isi || ''} (+${fresh.length - 1} info lain)`.slice(0, 180) : String(first.isi || '').slice(0, 180),
          url: '/notifikasi',
          tag: 'news',
        } });
      }
    }
    if (newest !== lastNews) await newsRef.set(newest); // pertama kali hanya dicatat, jangan banjir notifikasi
  }

  // 2b) Pengumuman Dev/Admin dari profil (`pengumuman`): biasanya sudah dikirim instan lewat /api/push/announce,
  // ini cadangan kalau saat itu gagal. Yang sudah terkirim ditandai, jadi tidak dobel.
  let annSent = 0;
  try {
    const annRef = db.ref('pushState/annAt');
    const lastAnn = Number((await annRef.get()).val()) || 0;
    const posts = ((await db.ref('pengumuman').limitToLast(20).get()).val() || {}) as Record<string, any>;
    const list = Object.entries(posts).filter(([, x]) => x && Number(x.waktu) > 0).sort((a, b) => Number(b[1].waktu) - Number(a[1].waktu));
    if (list.length) {
      const newest = Number(list[0][1].waktu);
      if (lastAnn && newest > lastAnn) {
        const fresh = list.filter(([, x]) => Number(x.waktu) > lastAnn).slice(0, 3).reverse();
        for (const [pid, x] of fresh) { const r = await pushAnnouncement(pid, x); annSent += r.sent; }
      }
      if (newest !== lastAnn) await annRef.set(newest); // pertama kali hanya dicatat
    }
  } catch { /* cadangan saja: jangan gagalkan cron */ }

  // 3) Kirim, lalu buang token yang sudah mati
  let sent = 0;
  const dead = new Set<string>();
  const messaging = adminMessaging();
  for (let i = 0; i < msgs.length; i += 500) {
    const batch = msgs.slice(i, i + 500);
    const res = await messaging.sendEach(batch.map((m) => ({
      token: m.token,
      data: m.data,
      webpush: { headers: { Urgency: 'high', TTL: '86400' } },
    })));
    res.responses.forEach((r, j) => {
      if (r.success) sent++;
      else {
        const c = r.error?.code || '';
        if (c === 'messaging/registration-token-not-registered' || c === 'messaging/invalid-registration-token') dead.add(batch[j].token);
      }
    });
  }
  if (dead.size) {
    const rm: Record<string, null> = {};
    for (const [k, s] of subs) if (dead.has(s.token)) rm[k] = null;
    await db.ref('pushTokens').update(rm);
  }

  return NextResponse.json({ success: true, subscribers: subs.length, checked, failed, sent, announcementsSent: annSent, removed: dead.size });
}
