// QRIS Saweria dengan nominal pas (library tidak resmi `qris-saweria`). Dipakai server saja.
// Kalau library gagal / Saweria berubah, pemanggil otomatis balik ke alur nominal unik.
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function lib(): Promise<any> {
  const m: any = await import('qris-saweria');
  return m?.default || m;
}

export async function createSaweriaQr(username: string, amount: number, email: string): Promise<{ qrString: string; txId: string }> {
  const l = await lib();
  const out = await withTimeout(l.createPaymentQr(username, amount, email, `/tmp/qris-${Date.now()}.png`, false), 12000);
  const qrString = Array.isArray(out) ? out[0] : out?.qrString;
  const txId = Array.isArray(out) ? out[1] : out?.transactionId;
  if (!qrString || !txId) throw new Error('QR kosong');
  return { qrString: String(qrString), txId: String(txId) };
}

export async function saweriaPaid(txId: string): Promise<boolean> {
  const l = await lib();
  const fn = l.paidStatus || l.checkPaidStatus;
  if (typeof fn !== 'function') return false;
  return !!(await withTimeout(fn(txId), 8000));
}
