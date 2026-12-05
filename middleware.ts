import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { sessionFrom } from '@/lib/adminSession';

// Pembatas request untuk /api/manga/*, /api/img, dan /api/topup/create (per IP, jendela 60 detik).
// Catatan: hitungan disimpan di memori tiap instance serverless, jadi ini pagar "kasar" yang menahan
// lonjakan dari satu IP; untuk batas yang ketat lintas-instance, tambahkan aturan rate limit di Vercel Firewall.
const WINDOW_MS = 60_000;
const LIMIT_API = 120; // request per menit per IP untuk /api/manga/*
const LIMIT_IMG = 300; // request per menit per IP untuk /api/img (satu chapter bisa puluhan gambar)
const LIMIT_WALLET = 40; // klaim dan gacha per menit per IP (/api/wallet, /api/gacha)
const LIMIT_TOPUP = 15; // pembuatan order pembayaran per menit per IP (/api/topup/create)

const hits = new Map<string, { n: number; t: number }>();

function clientIp(req: NextRequest) {
  return req.headers.get('x-real-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'anon';
}

// Pagar halaman & API Admin: wajib punya cookie sesi hasil login nama + password (/admin/login).
// Route /api/admin/* juga memeriksa ulang sesi sendiri, jadi ini lapis pertama saja.
async function adminGate(req: NextRequest, path: string) {
  const isApi = path.startsWith('/api/');
  if (isApi && req.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ error: 'Akses dari situs lain tidak diizinkan' }, { status: 403 });
  }
  if (path === '/api/admin/login') return NextResponse.next();
  const user = await sessionFrom(req);
  let res: NextResponse;
  if (path === '/admin/login') {
    if (user) { const u = req.nextUrl.clone(); u.pathname = '/admin'; res = NextResponse.redirect(u); } else res = NextResponse.next();
  } else if (user) {
    res = NextResponse.next();
  } else if (isApi) {
    res = NextResponse.json({ error: 'Belum login' }, { status: 401 });
  } else {
    const u = req.nextUrl.clone(); u.pathname = '/admin/login'; u.search = '';
    res = NextResponse.redirect(u);
  }
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return res;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path === '/admin' || path.startsWith('/admin/') || path.startsWith('/api/admin')) return adminGate(req, path);
  // Blokir pemakaian dari situs lain lewat browser (hotlink). Permintaan dari aplikasi sendiri
  // bertanda same-origin; yang tidak punya header ini (aplikasi lama/curl) tetap diizinkan tapi dibatasi.
  if (req.headers.get('sec-fetch-site') === 'cross-site') {
    return NextResponse.json({ success: false, message: 'Akses dari situs lain tidak diizinkan' }, { status: 403 });
  }

  const kind = path.startsWith('/api/img') ? 'i' : path.startsWith('/api/topup') ? 't' : path.startsWith('/api/wallet') || path.startsWith('/api/gacha') ? 'w' : 'a';
  const key = kind + ':' + clientIp(req);
  const limit = kind === 'i' ? LIMIT_IMG : kind === 't' ? LIMIT_TOPUP : kind === 'w' ? LIMIT_WALLET : LIMIT_API;
  const now = Date.now();

  if (hits.size > 5000) {
    for (const [k, v] of hits) if (now - v.t > WINDOW_MS) hits.delete(k);
    if (hits.size > 5000) hits.clear();
  }

  const h = hits.get(key);
  if (!h || now - h.t > WINDOW_MS) {
    hits.set(key, { n: 1, t: now });
    return NextResponse.next();
  }
  h.n++;
  if (h.n > limit) {
    const retry = Math.max(1, Math.ceil((WINDOW_MS - (now - h.t)) / 1000));
    return NextResponse.json(
      { success: false, message: 'Terlalu banyak permintaan, coba lagi sebentar lagi' },
      { status: 429, headers: { 'Retry-After': String(retry) } },
    );
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin', '/admin/:path*', '/api/admin/:path*', '/api/manga/:path*', '/api/img', '/api/topup/create', '/api/wallet', '/api/gacha', '/api/push/subscribe'] };
