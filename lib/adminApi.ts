// Pembantu route /api/admin/* (server saja): cek sesi, catat log, balasan JSON tanpa cache.
import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { sessionFrom } from '@/lib/adminSession';

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Pemeriksaan kedua di dalam route (selain middleware). Mengembalikan nama admin, atau Response error yang langsung dikirim. */
export async function guard(req: Request): Promise<{ user: string } | Response> {
  const user = await sessionFrom(req);
  if (!user) return json({ error: 'Belum login' }, 401);
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'FIREBASE_SERVICE_ACCOUNT belum diisi di Vercel' }, 503);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || '';
    if (origin) {
      let oh = '';
      try { oh = new URL(origin).host; } catch { /* origin rusak */ }
      if (oh !== host) return json({ error: 'Asal permintaan tidak diizinkan' }, 403);
    }
  }
  return { user };
}

export async function logAction(user: string, action: string, detail: string) {
  try { await adminDb().ref('adminLog').push({ t: Date.now(), u: user, a: action, d: detail.slice(0, 300) }); } catch { /* log gagal tidak boleh menggagalkan aksi */ }
}

export const UID_RE = /^[A-Za-z0-9_-]{6,128}$/;
export const wibDay = (t: number) => new Date(t + 7 * 3600_000).toISOString().slice(0, 10);
