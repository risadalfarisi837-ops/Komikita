// Push notification (FCM Web) sisi klien. Token dikirim ke /api/push/subscribe dan disimpan di server.
// Butuh env NEXT_PUBLIC_FIREBASE_VAPID_KEY (Firebase Console > Project settings > Cloud Messaging > Web Push certificates).
const MSG_SCRIPT = 'https://www.gstatic.com/firebasejs/10.14.0/firebase-messaging-compat.js';
const VAPID = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || '';
const K_TOKEN = 'komiku-push-token';

export type PushPrefs = { chapter: boolean; reply: boolean; news: boolean };

export function pushSupported() {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

function loadMessagingScript(): Promise<void> {
  const w = window as any;
  if (w.firebase?.messaging) return Promise.resolve();
  w.__fbScripts = w.__fbScripts || {};
  if (w.__fbScripts[MSG_SCRIPT]) return w.__fbScripts[MSG_SCRIPT];
  const p = new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = MSG_SCRIPT;
    s.onload = () => resolve();
    s.onerror = () => { delete w.__fbScripts[MSG_SCRIPT]; s.remove(); reject(new Error('Gagal memuat modul notifikasi')); };
    document.head.appendChild(s);
  });
  w.__fbScripts[MSG_SCRIPT] = p;
  return p;
}

async function getToken(): Promise<string> {
  if (!VAPID) throw new Error('Kunci push belum diatur (NEXT_PUBLIC_FIREBASE_VAPID_KEY)');
  const { getFirebase } = await import('./firebase-client');
  await getFirebase(); // memastikan firebase app sudah diinisialisasi
  await loadMessagingScript();
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const messaging = (window as any).firebase.messaging();
  const token: string = await messaging.getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg });
  if (!token) throw new Error('Token notifikasi kosong');
  return token;
}

async function post(body: unknown, method = 'POST') {
  const r = await fetch('/api/push/subscribe', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Server menolak pendaftaran notifikasi');
}

/** Minta izin, ambil token, daftarkan ke server. Mengembalikan 'ok' atau alasan gagal. */
export async function enablePush(prefs: PushPrefs, favs: string[]): Promise<'ok' | 'denied' | 'unsupported' | 'error'> {
  if (!pushSupported()) return 'unsupported';
  try {
    const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (perm !== 'granted') return 'denied';
    const token = await getToken();
    await post({ token, prefs, favs });
    localStorage.setItem(K_TOKEN, token);
    return 'ok';
  } catch {
    return 'error';
  }
}

/** Sinkronkan preferensi dan daftar favorit ke server (dipanggil otomatis saat berubah). */
export async function syncPush(prefs: PushPrefs, favs: string[]) {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const token = localStorage.getItem(K_TOKEN);
  if (!token) return;
  if (!prefs.chapter && !prefs.reply && !prefs.news) { await disablePush(); return; }
  try { await post({ token, prefs, favs }); } catch {}
}

export async function disablePush() {
  const token = localStorage.getItem(K_TOKEN);
  if (!token) return;
  try { await post({ token }, 'DELETE'); } catch {}
  localStorage.removeItem(K_TOKEN);
}
