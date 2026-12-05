import { useUserStats } from './store';
import { currentSeason, EXP_PER_CHAPTER, READ_MIN_GAP_MS } from './season';
import { setPremiumCache } from './premium';

declare global { interface Window { firebase: any; _fbReady: boolean; } }

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDOVdnkjnjTfNMMIBT68WPOMGPH6MGbakI",
  authDomain: "komikita-11c46.firebaseapp.com",
  databaseURL: "https://komikita-11c46-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "komikita-11c46",
  storageBucket: "komikita-11c46.firebasestorage.app",
  messagingSenderId: "1001217731870",
  appId: "1:1001217731870:web:2343f4c4aa06496cfcad0f",
  measurementId: "G-LE9NQH23YR"
};

// Muat satu skrip. Skrip yang gagal/timeout dibuang supaya bisa dicoba lagi (dulu: tidak pernah selesai → spinner abadi).
function loadScript(src: string, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    const t = setTimeout(() => { s.remove(); reject(new Error('timeout ' + src)); }, timeoutMs);
    s.src = src;
    s.onload = () => { clearTimeout(t); resolve(); };
    s.onerror = () => { clearTimeout(t); s.remove(); reject(new Error('gagal memuat ' + src)); };
    document.head.appendChild(s);
  });
}

// Satu promise bersama untuk semua pemanggil (BottomNav, Profil, dll) supaya skrip tidak dimuat dobel.
// Urutan wajib: app dulu, baru auth + database (kalau auth jalan duluan, window.firebase.auth tidak ada).
let fbLoading: Promise<void> | null = null;
function loadFirebaseCDN(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window._fbReady) return Promise.resolve();
  if (!fbLoading) {
    const base = 'https://www.gstatic.com/firebasejs/10.14.0/';
    fbLoading = (async () => {
      await loadScript(base + 'firebase-app-compat.js');
      await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-database-compat.js')]);
      if (!window.firebase?.auth || !window.firebase?.database) throw new Error('firebase tidak lengkap');
      window._fbReady = true;
    })().catch((e) => { fbLoading = null; throw e; });
  }
  return fbLoading;
}

export async function getFirebase() {
  let err: any;
  for (let i = 0; i < 3; i++) {
    try {
      await loadFirebaseCDN();
      if (!window.firebase.apps.length) window.firebase.initializeApp(FIREBASE_CONFIG);
      return { auth: window.firebase.auth(), db: window.firebase.database() };
    } catch (e) { err = e; await new Promise((r) => setTimeout(r, 700 * (i + 1))); }
  }
  throw err;
}

export async function getUser(): Promise<any> {
  const { auth } = await getFirebase();
  if (auth.currentUser) return auth.currentUser;
  return new Promise((resolve) => {
    const un = auth.onAuthStateChanged((u: any) => { un(); resolve(u); });
  });
}

export interface Row { uid: string; name: string; photo: string; points: number; chapters: number; streak: number; night: number; t: number }

// Akun yang tidak aktif selama ini dianggap off: disembunyikan dari peringkat dan (kalau Developer yang buka) dihapus dari leaderboard.
export const ACTIVE_DAYS = 14;

// Kirim skor musim ini ke Firebase (hanya kalau sudah login).
// Poin total = poin baca chapter (lokal) + bonus dari Panel Developer (tersimpan di Firebase).
export async function pushSeasonScore(): Promise<void> {
  try {
    const user = await getUser();
    if (!user) return;
    const { db } = await getFirebase();
    const cur = currentSeason().id;
    let s = useUserStats.getState().season;
    if (s.id !== cur) {
      useUserStats.setState({ season: { ...s, id: cur, points: 0, chapters: 0, night: 0, read: [], bonus: 0 } });
      s = useUserStats.getState().season;
    }
    const ref = db.ref(`leaderboard/s${cur}/${user.uid}`);
    const bonus = Number((await ref.child('bonus').get()).val()) || 0;
    if (bonus !== (s.bonus || 0)) {
      useUserStats.setState({ season: { ...s, bonus } });
    }
    if (s.points <= 0 && bonus <= 0) return;
    let name: string = user.displayName || 'User';
    let photo: string = user.photoURL || '';
    let prem = 0;
    try {
      const prof = (await db.ref(`users/${user.uid}`).get()).val();
      const pu = Number(prof?.premiumUntil) || 0;
      setPremiumCache(pu > Date.now() || (prof?.role === 'Komikita Premium' && !pu), pu);
      prem = pu;
      if (prof?.displayName) name = prof.displayName;
      if (prof?.photoURL) photo = prof.photoURL;
    } catch {}
    await ref.update({
      name, photo, points: s.points + bonus, chapters: s.chapters, streak: s.streak, night: s.night, prem, t: Date.now(),
    });
    // Catat poin baca per hari (untuk papan Pembaca 30D / 7D). Dihitung dari selisih sejak sinkron terakhir.
    try {
      const lk = `rkLast:${cur}:${user.uid}`;
      const raw = localStorage.getItem(lk);
      const nowPts = s.points;
      if (raw === null) localStorage.setItem(lk, String(nowPts));
      else if (nowPts > Number(raw)) {
        const d = new Date();
        const ymd = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
        await ref.child('daily/' + ymd).transaction((c: any) => (Number(c) || 0) + (nowPts - Number(raw)));
        localStorage.setItem(lk, String(nowPts));
      } else if (nowPts < Number(raw)) localStorage.setItem(lk, String(nowPts));
    } catch { /* aturan Firebase belum mengizinkan / offline: lewati */ }
  } catch {}
}

// 100 teratas musim ini
export async function fetchTop(seasonId: number): Promise<Row[]> {
  const { db } = await getFirebase();
  const snap = await db.ref(`leaderboard/s${seasonId}`).orderByChild('points').limitToLast(100).get();
  const rows: Row[] = [];
  snap.forEach((c: any) => {
    const v = c.val() || {};
    rows.push({ uid: String(c.key), name: v.name || 'User', photo: v.photo || '', points: Number(v.points) || 0, chapters: Number(v.chapters) || 0, streak: Number(v.streak) || 0, night: Number(v.night) || 0, t: Number(v.t) || 0 });
  });
  const cutoff = Date.now() - ACTIVE_DAYS * 86400000;
  const active = rows.filter((r) => r.t >= cutoff);
  const stale = rows.filter((r) => r.t < cutoff);
  if (stale.length) {
    try {
      const user = await getUser();
      if (user && (await db.ref(`users/${user.uid}/role`).get()).val() === 'Developer') {
        const upd: Record<string, null> = {};
        stale.forEach((r) => { upd[`leaderboard/s${seasonId}/${r.uid}`] = null; });
        await db.ref().update(upd);
      }
    } catch {}
  }
  return active.sort((a, b) => b.points - a.points).slice(0, 100);
}

// Tambah EXP ke profil Firebase (users/<uid>) supaya Level di Profil ikut naik saat baca chapter.
// Rumus level sama dengan Profil: 200 EXP per level.
const EXP_PER_LEVEL = 200;
export async function addProfileExp(amount: number): Promise<void> {
  try {
    const user = await getUser();
    if (!user) return;
    const { db } = await getFirebase();
    const base = db.ref(`users/${user.uid}`);
    // Hanya menyentuh anak exp dan level. Jangan menulis seluruh node users/<uid>: itu sempat
    // mengosongkan premiumUntil sesaat di perangkat dan memicu animasi "Premium aktif!" berulang.
    const lvl = Math.max(1, Number((await base.child('level').get()).val()) || 1);
    // Transaksi supaya dua chapter yang dibuka berdekatan tidak saling menimpa (EXP hilang).
    const tx = await base.child('exp').transaction((cur: any) => (cur !== null && Number.isFinite(Number(cur)) ? Number(cur) : (lvl - 1) * EXP_PER_LEVEL) + amount);
    const exp = Number(tx.snapshot.val());
    if (tx.committed && Number.isFinite(exp)) await base.child('level').set(Math.floor(exp / EXP_PER_LEVEL) + 1);
  } catch (e) { console.error('[addProfileExp] gagal menambah EXP', e); }
}

// EXP baca: tiap kali chapter apa pun dibuka (termasuk baca ulang). Jeda 30 dtk per chapter supaya
// muat ulang/dobel-render tidak menghitung dua kali.
const lastReadExp = new Map<string, number>();
export function addReadExp(chapterUrl: string): void {
  const t = Date.now();
  if (t - (lastReadExp.get(chapterUrl) || 0) < 30000) return;
  lastReadExp.set(chapterUrl, t);
  void addProfileExp(EXP_PER_CHAPTER);
  // Animasi "+EXP" di layar (lihat components/ExpPop.tsx)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('kc-exp', { detail: { amount: EXP_PER_CHAPTER } }));
}

// Anti-farming: izinkan hadiah baca (XP musim + EXP) hanya kalau sudah lewat READ_MIN_GAP_MS sejak chapter terakhir yang dihitung.
// Waktunya disimpan di localStorage supaya muat ulang atau buka banyak tab tidak membuka celah. Panggil sekali tepat sebelum memberi hadiah.
export function takeReadReward(): boolean {
  if (typeof window === 'undefined') return false;
  const K = 'kc-last-read-reward';
  const now = Date.now();
  try {
    const last = Number(localStorage.getItem(K)) || 0;
    if (now - last < READ_MIN_GAP_MS && now >= last) return false;
    localStorage.setItem(K, String(now));
  } catch { /* penyimpanan diblokir: tetap lanjut, batas dwell di halaman chapter yang menjaga */ }
  return true;
}
