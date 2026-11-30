import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Halaman cek QRIS Saweria: buka  /api/saweria-test?key=<SAWERIA_SECRET>
// Menampilkan di langkah mana pembuatan QR gagal (profil Saweria, ID akun, atau pembuatan donasi Rp1.000).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36';

export async function GET(req: NextRequest) {
  const key = new URL(req.url).searchParams.get('key') || '';
  if (!process.env.SAWERIA_SECRET || key !== process.env.SAWERIA_SECRET) return NextResponse.json({ ok: false }, { status: 401 });
  const username = (process.env.SAWERIA_USERNAME || '').trim();
  const out: Record<string, unknown> = { username, provider: process.env.PAYMENT_PROVIDER || null, qrOff: process.env.SAWERIA_QR === 'off' };
  try {
    let id = (process.env.SAWERIA_USER_ID || '').trim();
    out.idFromEnv = !!id;
    if (!id) {
      const r = await fetch(`https://saweria.co/${encodeURIComponent(username)}`, { headers: { 'User-Agent': UA }, cache: 'no-store' });
      const html = await r.text();
      out.profileStatus = r.status;
      out.profileLength = html.length;
      out.profileStart = html.replace(/\s+/g, ' ').slice(0, 160);
      const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
      out.hasNextData = !!m;
      if (m) { try { id = String(JSON.parse(m[1])?.props?.pageProps?.data?.id || ''); } catch { out.parseError = true; } }
    }
    out.userIdFound = !!id;
    if (id) {
      const r = await fetch(`https://backend.saweria.co/donations/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', origin: 'https://saweria.co', 'User-Agent': UA },
        body: JSON.stringify({ agree: true, notUnderage: true, amount: 1000, currency: 'IDR', customer_info: { first_name: 'Komikita', email: 'user@komikita.app', phone: '' }, message: 'Tes Komikita', payment_type: 'qris', vote: '' }),
        cache: 'no-store',
      });
      const txt = await r.text();
      out.createStatus = r.status;
      out.createBody = txt.slice(0, 300);
      try { const j = JSON.parse(txt); out.hasQr = !!j?.data?.qr_string; out.txId = j?.data?.id || null; } catch { /* bukan JSON */ }
    }
  } catch (e: any) {
    out.error = String(e?.message || e);
  }
  return NextResponse.json(out);
}
