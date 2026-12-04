// Cache di Firebase Realtime Database (path cache/manga/<kunci>), hanya diakses server lewat Admin SDK.
// Klien tidak bisa membacanya karena firebase-rules.json tidak membuka path "cache".
// Alurnya: data masih segar -> kembalikan dari database; kadaluarsa -> ambil dari sumber lalu simpan;
// sumber gagal -> pakai data lama; database tidak tersedia -> langsung ke sumber seperti sebelumnya.
import type { Reference } from 'firebase-admin/database';
import { adminDb } from '@/lib/firebase-admin';

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  let ref: Reference | null = null;
  let old: T | undefined;
  let hasOld = false;
  try {
    ref = adminDb().ref('cache/manga/' + key);
    const v = (await ref.get()).val() as { at?: number; json?: string } | null;
    if (v && typeof v.at === 'number' && typeof v.json === 'string') {
      old = JSON.parse(v.json) as T;
      hasOld = true;
      if (Date.now() - v.at < ttlMs) return old;
    }
  } catch {
    ref = null;
  }
  try {
    const data = await load();
    if (ref) {
      // disimpan sebagai teks JSON supaya array kosong / nilai null tidak hilang di RTDB
      try { await ref.set({ at: Date.now(), json: JSON.stringify(data) }); } catch {}
    }
    return data;
  } catch (e) {
    if (hasOld) return old as T;
    throw e;
  }
}
