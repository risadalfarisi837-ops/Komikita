// Pemanggil /api/giveaway dari tampilan. Hari Premium dihitung dan disimpan server.
import { getFirebase } from './firebase-client';

export async function giveawayCall(body: Record<string, unknown>): Promise<any> {
  const { auth } = await getFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error('Login dulu');
  const token = await user.getIdToken();
  const res = await fetch('/api/giveaway', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.status) throw new Error(data.error || 'Terjadi kesalahan, coba lagi');
  return data;
}
