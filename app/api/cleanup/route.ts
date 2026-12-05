import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { currentSeason } from '@/lib/season';
import { syncSultan } from '@/lib/sultan';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Pembersih otomatis supaya Firebase tidak cepat penuh. Dipanggil terjadwal (Vercel Cron harian, lihat vercel.json).
// Auth sama seperti /api/push/cron: header `Authorization: Bearer <CRON_SECRET>` atau `?key=<CRON_SECRET>`.
//
// 1) Chat global: pesan yang lebih tua dari CHAT_MAX_AGE_DAYS dihapus, TAPI CHAT_KEEP_LAST pesan terbaru
//    di tiap channel selalu disisakan, jadi chat tidak pernah kosong total walaupun sepi berminggu-minggu.
// 2) Leaderboard: musim lama dihapus, yang disisakan SEASONS_KEEP musim terakhir (musim berjalan + sebelumnya).
//    Baris leaderboard menyimpan nama + foto tiap user, jadi kalau dibiarkan akan bertambah terus tiap musim.

const CHANNELS = ['ch1', 'ch2', 'ch3', 'rekrut']; // sama dengan CHANNELS di app/chat/page.tsx
const CHAT_MAX_AGE_DAYS = 7;
const CHAT_KEEP_LAST = 100; // harus >= 60 (halaman chat membaca 60 pesan terakhir)
const PAGE = 400;           // pesan yang dibaca per putaran
const MAX_PAGES = 10;       // batas putaran per channel per eksekusi (maks 4000 pesan sekali jalan)
const SEASONS_KEEP = 3;     // musim berjalan + 2 musim sebelumnya

async function pruneChannel(db: ReturnType<typeof adminDb>, ch: string, cutoff: number): Promise<number> {
  const ref = db.ref(`chatGlobal/${ch}`);
  // Kunci push Firebase berurutan menurut waktu dibuat, jadi tidak perlu index tambahan.
  const newest = await ref.orderByKey().limitToLast(CHAT_KEEP_LAST).get();
  const keys: string[] = [];
  newest.forEach((c) => { keys.push(String(c.key)); });
  if (keys.length < CHAT_KEEP_LAST) return 0; // pesan masih sedikit, tidak ada yang dihapus
  const boundary = keys[0]; // pesan tertua dari yang dilindungi (ikut dilindungi)

  let deleted = 0;
  for (let p = 0; p < MAX_PAGES; p++) {
    const page = await ref.orderByKey().endAt(boundary).limitToFirst(PAGE).get();
    const upd: Record<string, null> = {};
    let scanned = 0;
    let hitNew = false;
    page.forEach((c) => {
      const k = String(c.key);
      if (k === boundary) return;
      scanned++;
      const w = Number(c.val()?.waktu) || 0;
      if (w >= cutoff) { hitNew = true; return; }
      upd[k] = null;
    });
    const n = Object.keys(upd).length;
    if (n) { await ref.update(upd); deleted += n; }
    if (!n || hitNew || scanned < PAGE - 1) break; // sudah sampai pesan yang masih baru / habis
  }
  return deleted;
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const u = new URL(req.url);
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || u.searchParams.get('key') || '';
  if (!secret || given !== secret) return NextResponse.json({ success: false, message: 'Tidak diizinkan' }, { status: 401 });

  const db = adminDb();
  const cutoff = Date.now() - CHAT_MAX_AGE_DAYS * 86400000;
  const out: { chat: Record<string, number>; seasonsRemoved: number[]; errors: string[] } = { chat: {}, seasonsRemoved: [], errors: [] };

  for (const ch of CHANNELS) {
    try { out.chat[ch] = await pruneChannel(db, ch, cutoff); }
    catch (e: any) { out.errors.push(`chat ${ch}: ${e?.message || e}`); }
  }

  try {
    const cur = currentSeason().id;
    const newestToDelete = cur - SEASONS_KEEP; // id <= ini dihapus
    for (let id = Math.max(1, newestToDelete - 11); id <= newestToDelete; id++) {
      await db.ref(`leaderboard/s${id}`).remove();
      out.seasonsRemoved.push(id);
    }
  } catch (e: any) { out.errors.push(`leaderboard: ${e?.message || e}`); }

  // 3) Gelar Sultan (Top 1 papan Premium) disinkronkan juga tiap hari
  let sultan: unknown = null;
  try { sultan = await syncSultan(db, true); } catch (e: any) { out.errors.push(`sultan: ${e?.message || e}`); }

  return NextResponse.json({ success: true, ...out, sultan });
}
