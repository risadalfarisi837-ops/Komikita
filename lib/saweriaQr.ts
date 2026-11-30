// QRIS Saweria dengan nominal pas, langsung lewat endpoint backend Saweria (tanpa library, tanpa dependency baru).
// Endpoint ini tidak resmi: kalau Saweria mengubahnya, pemanggil otomatis balik ke alur nominal unik.
// Env opsional: SAWERIA_USER_ID (ID akun Saweria / UUID, kalau pencarian otomatis dari username gagal).
const BASE = 'https://saweria.co';
const BACKEND = 'https://backend.saweria.co';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

let cachedId: { username: string; id: string } | null = null;

async function tfetch(url: string, init: RequestInit = {}, ms = 10000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}

// ID akun dicari lewat beberapa cara, karena Saweria beberapa kali mengubah halaman profilnya.
// Kalau semuanya gagal: isi env SAWERIA_USER_ID dengan ID akun (lihat /api/saweria-test).
export async function saweriaUserId(username: string): Promise<string> {
  const env = (process.env.SAWERIA_USER_ID || '').trim();
  if (env) return env;
  if (cachedId && cachedId.username === username) return cachedId.id;
  const errs: string[] = [];
  const keep = (id: string) => { cachedId = { username, id }; return id; };
  const u = encodeURIComponent(username);

  // 1) endpoint backend profil
  try {
    const r = await tfetch(`${BACKEND}/users/${u}`, { headers: { origin: BASE, 'User-Agent': UA } }, 8000);
    if (r.ok) {
      const j: any = await r.json().catch(() => null);
      const id = j?.data?.id || j?.id;
      if (id) return keep(String(id));
      errs.push('backend tanpa id');
    } else errs.push('backend ' + r.status);
  } catch (e: any) { errs.push('backend ' + String(e?.message || e)); }

  // 2) halaman profil: __NEXT_DATA__ (lama) atau data RSC/JSON yang tertanam (baru)
  try {
    const r = await tfetch(`${BASE}/${u}`, { headers: { 'User-Agent': UA, 'Accept-Language': 'id-ID,id;q=0.9' } });
    if (!r.ok) errs.push('profil ' + r.status);
    else {
      const html = await r.text();
      const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
      if (m) {
        try { const id = JSON.parse(m[1])?.props?.pageProps?.data?.id; if (id) return keep(String(id)); } catch { /* lanjut */ }
      }
      const flat = html.replace(/\\"/g, '"');
      const un = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const a = new RegExp(`"id"\\s*:\\s*"(${UUID.source})"[^{}]{0,600}?"username"\\s*:\\s*"${un}"`, 'i').exec(flat);
      if (a) return keep(a[1]);
      const b = new RegExp(`"username"\\s*:\\s*"${un}"[^{}]{0,600}?"id"\\s*:\\s*"(${UUID.source})"`, 'i').exec(flat);
      if (b) return keep(b[1]);
      const c = new RegExp(`donations/(${UUID.source})`, 'i').exec(flat);
      if (c) return keep(c[1]);
      errs.push('ID tidak ada di halaman profil');
    }
  } catch (e: any) { errs.push('profil ' + String(e?.message || e)); }

  throw new Error('ID Saweria tidak ketemu (' + errs.join('; ') + ')');
}

export async function createSaweriaQr(username: string, amount: number, email: string): Promise<{ qrString: string; txId: string }> {
  const id = await saweriaUserId(username);
  const r = await tfetch(`${BACKEND}/donations/${id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', origin: BASE, referer: `${BASE}/${encodeURIComponent(username)}`, 'User-Agent': UA },
    body: JSON.stringify({
      agree: true,
      notUnderage: true,
      amount,
      currency: 'IDR',
      customer_info: { first_name: 'Komikita', email, phone: '' },
      message: 'Top up Komikita',
      payment_type: 'qris',
      vote: '',
    }),
  });
  const txt = await r.text();
  let j: any = null;
  try { j = JSON.parse(txt); } catch { /* bukan JSON (mis. halaman blokir Cloudflare) */ }
  if (!r.ok) throw new Error(`buat QR Saweria ${r.status}: ${txt.replace(/\s+/g, ' ').slice(0, 200)}`);
  const qrString = j?.data?.qr_string;
  const txId = j?.data?.id;
  if (!qrString || !txId) throw new Error('QR kosong: ' + txt.replace(/\s+/g, ' ').slice(0, 200));
  return { qrString: String(qrString), txId: String(txId) };
}

// Saweria mengosongkan qr_string setelah donasi dibayar
export async function saweriaPaid(txId: string): Promise<boolean> {
  const r = await tfetch(`${BACKEND}/donations/qris/${encodeURIComponent(txId)}`, { headers: { origin: BASE, 'User-Agent': UA } }, 8000);
  if (!r.ok) return false;
  const j: any = await r.json().catch(() => null);
  return j?.data?.qr_string === '';
}
