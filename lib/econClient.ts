// Pemanggil /api/econ dari tampilan (misi, cek-in, hadiah, clan). Transaksi Crystal dihitung dan disimpan server.
import { getFirebase } from './firebase-client';

export async function econCall(body: Record<string, unknown>): Promise<any> {
  const { auth } = await getFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login dulu');
  const token = await user.getIdToken();
  const res = await fetch('/api/econ', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.status) throw new Error(data.error || 'Terjadi kesalahan, coba lagi');
  return data;
}
