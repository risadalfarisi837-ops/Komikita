// QRIS Saweria dengan nominal pas, langsung lewat endpoint backend Saweria (tanpa library, tanpa dependency baru).
// Endpoint ini tidak resmi: kalau Saweria mengubahnya, pemanggil otomatis balik ke alur nominal unik.
// Env opsional: SAWERIA_USER_ID (ID akun Saweria, kalau pencarian otomatis dari halaman profil gagal).
const BASE = 'https://saweria.co';
const BACKEND = 'https://backend.saweria.co';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36';

let cachedId: { username: string; id: string } | null = null;

async function tfetch(url: string, init: RequestInit = {}, ms = 10000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}

async function userId(username: string): Promise<string> {
  const env = (process.env.SAWERIA_USER_ID || '').trim();
  if (env) return env;
  if (cachedId && cachedId.username === username) return cachedId.id;
  const r = await tfetch(`${BASE}/${encodeURIComponent(username)}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error('profil Saweria ' + r.status);
  const html = await r.text();
  const m = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('data profil Saweria tidak ditemukan');
  const id = JSON.parse(m[1])?.props?.pageProps?.data?.id;
  if (!id) throw new Error('ID Saweria kosong');
  cachedId = { username, id: String(id) };
  return cachedId.id;
}

export async function createSaweriaQr(username: string, amount: number, email: string): Promise<{ qrString: string; txId: string }> {
  const id = await userId(username);
  const r = await tfetch(`${BACKEND}/donations/${id}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: BASE, 'User-Agent': UA },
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
  const j: any = await r.json().catch(() => null);
  if (!r.ok) throw new Error('buat QR Saweria ' + r.status);
  const qrString = j?.data?.qr_string;
  const txId = j?.data?.id;
  if (!qrString || !txId) throw new Error('QR kosong');
  return { qrString: String(qrString), txId: String(txId) };
}

// Saweria mengosongkan qr_string setelah donasi dibayar
export async function saweriaPaid(txId: string): Promise<boolean> {
  const r = await tfetch(`${BACKEND}/donations/qris/${encodeURIComponent(txId)}`, { headers: { origin: BASE, 'User-Agent': UA } }, 8000);
  if (!r.ok) return false;
  const j: any = await r.json().catch(() => null);
  return j?.data?.qr_string === '';
}
