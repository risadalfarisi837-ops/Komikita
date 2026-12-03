// Midtrans Core API: QRIS dinamis nominal pas + cek status. Tanpa dependency baru.
// Env: MIDTRANS_SERVER_KEY, MIDTRANS_IS_PRODUCTION (opsional: true/false), MIDTRANS_QRIS_ACQUIRER (opsional, default gopay).
const UA = 'Komikita/1.0';

export const midtransKey = () => (process.env.MIDTRANS_SERVER_KEY || '').trim();
// Sandbox/produksi: otomatis dari awalan kunci (SB-), atau paksa lewat env MIDTRANS_IS_PRODUCTION=true/false
// (kunci server model baru dengan izin khusus bisa saja tidak diawali SB-).
const isSandbox = (k: string) => {
  const e = (process.env.MIDTRANS_IS_PRODUCTION || '').trim().toLowerCase();
  if (e === 'true') return false;
  if (e === 'false') return true;
  return k.startsWith('SB-');
};
const apiBase = (k: string) => (isSandbox(k) ? 'https://api.sandbox.midtrans.com' : 'https://api.midtrans.com');
const auth = (k: string) => 'Basic ' + Buffer.from(k + ':').toString('base64');

async function tfetch(url: string, init: RequestInit = {}, ms = 12000): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}

export async function midtransQris(orderId: string, amount: number, name: string, email: string): Promise<{ qrString: string; txId: string }> {
  const key = midtransKey();
  const r = await tfetch(`${apiBase(key)}/v2/charge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: auth(key), 'User-Agent': UA },
    body: JSON.stringify({
      payment_type: 'qris',
      transaction_details: { order_id: orderId, gross_amount: amount },
      item_details: [{ id: 'komikita', price: amount, quantity: 1, name: name.slice(0, 50) }],
      customer_details: { first_name: 'Komikita', email },
      qris: { acquirer: (process.env.MIDTRANS_QRIS_ACQUIRER || 'gopay').trim() },
      custom_expiry: { expiry_duration: 15, unit: 'minute' },
    }),
  });
  const j: any = await r.json().catch(() => null);
  const code = String(j?.status_code || r.status);
  if (!r.ok || !code.startsWith('2') || !j?.qr_string) throw new Error(`Midtrans ${code}: ${String(j?.status_message || 'QR kosong').slice(0, 160)}`);
  return { qrString: String(j.qr_string), txId: String(j.transaction_id || '') };
}

export type MidState = { state: 'paid' | 'failed' | 'pending'; amount?: number };

// transaction_status Midtrans -> status internal
export function midtransState(ts: string, fraud?: string): 'paid' | 'failed' | 'pending' {
  if (ts === 'settlement' || (ts === 'capture' && (!fraud || fraud === 'accept'))) return 'paid';
  if (ts === 'expire' || ts === 'cancel' || ts === 'deny' || ts === 'failure') return 'failed';
  return 'pending';
}

export async function midtransStatus(orderId: string): Promise<MidState> {
  const key = midtransKey();
  const r = await tfetch(`${apiBase(key)}/v2/${encodeURIComponent(orderId)}/status`, { headers: { Accept: 'application/json', Authorization: auth(key), 'User-Agent': UA } }, 8000);
  const j: any = await r.json().catch(() => null);
  if (!j || !j.transaction_status) return { state: 'pending' }; // 404 = belum tercatat
  const amount = Number(j.gross_amount);
  return { state: midtransState(String(j.transaction_status), j.fraud_status), amount: Number.isFinite(amount) ? amount : undefined };
}
