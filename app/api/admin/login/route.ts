import { NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import { ADMIN_COOKIE, SESSION_MS, adminConfigured, adminPass, adminUser, signSession } from '@/lib/adminSession';
import { json, logAction } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FAIL = 5;
const LOCK_MS = 15 * 60_000;

const sha = (s: string) => createHash('sha256').update(s).digest();
const safeEq = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
const clientIp = (req: Request) => req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Batas percobaan salah per IP: disimpan di Firebase (adminLogin/*), cadangan di memori kalau Firebase gagal.
const mem = new Map<string, { n: number; last: number; until: number }>();

async function readLock(key: string): Promise<number> {
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      const v = (await adminDb().ref('adminLogin/' + key).get()).val();
      if (v && Number(v.until) > Date.now()) return Number(v.until);
      return 0;
    }
  } catch { /* pakai memori */ }
  const m = mem.get(key);
  return m && m.until > Date.now() ? m.until : 0;
}

async function addFail(key: string) {
  const bump = (c: any) => {
    const now = Date.now();
    const n = (c && now - Number(c.last) < LOCK_MS ? Number(c.n) || 0 : 0) + 1;
    return { n, last: now, until: n >= MAX_FAIL ? now + LOCK_MS : 0 };
  };
  try {
    if (process.env.FIREBASE_SERVICE_ACCOUNT) { await adminDb().ref('adminLogin/' + key).transaction(bump); return; }
  } catch { /* pakai memori */ }
  mem.set(key, bump(mem.get(key)));
}

async function clearFail(key: string) {
  mem.delete(key);
  try { if (process.env.FIREBASE_SERVICE_ACCOUNT) await adminDb().ref('adminLogin/' + key).remove(); } catch { /* abaikan */ }
}

export async function POST(req: Request) {
  if (!adminConfigured()) return json({ error: 'Login admin belum diatur: isi ADMIN_USER dan ADMIN_PASS (min. 8 karakter) di Vercel lalu redeploy.' }, 503);

  const origin = req.headers.get('origin');
  if (origin) {
    let oh = '';
    try { oh = new URL(origin).host; } catch { /* rusak */ }
    if (oh !== (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')) return json({ error: 'Asal permintaan tidak diizinkan' }, 403);
  }

  const key = createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 24);
  const until = await readLock(key);
  if (until) return json({ error: `Terlalu banyak percobaan salah. Coba lagi ${Math.max(1, Math.ceil((until - Date.now()) / 60000))} menit lagi.` }, 429);

  const body = await req.json().catch(() => ({} as any));
  const u = String(body?.username ?? '').trim().slice(0, 100);
  const p = String(body?.password ?? '').trim().slice(0, 200);

  // dua-duanya selalu dibandingkan (tanpa berhenti di tengah) supaya tidak bocor mana yang salah
  const okUser = safeEq(u, adminUser());
  const okPass = safeEq(p, adminPass());
  if (!(okUser && okPass)) {
    await addFail(key);
    await sleep(700);
    return json({ error: 'Nama atau password salah' }, 401);
  }

  await clearFail(key);
  const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  res.cookies.set(ADMIN_COOKIE, await signSession(adminUser()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: Math.floor(SESSION_MS / 1000),
  });
  if (process.env.FIREBASE_SERVICE_ACCOUNT) await logAction(adminUser(), 'login', 'masuk dashboard');
  return res;
}
