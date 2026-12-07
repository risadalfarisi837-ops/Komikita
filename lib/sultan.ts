// Gelar SULTAN = pengguna Top 1 papan Premium (All Time). Dipasang SERVER lewat role "Sultan" di users/<uid>/role,
// jadi tampilannya (nama emas pekat, pil SULTAN, centang) langsung sama di semua halaman.
// Aturan:
//  - Kandidat diambil dari kolom `prem` leaderboard musim ini, tapi urutan & masa aktif Premium DICEK ULANG dari
//    users/<uid>/premiumUntil (kolom leaderboard ditulis klien sendiri, jadi tidak dipercaya mentah-mentah).
//  - Developer tidak ikut (sama seperti papan). Kalau Top 1 punya role khusus (Admin/Streamer/Teman/Maou/Malaikat),
//    role-nya TIDAK ditimpa; gelar Sultan dipasang sebagai penanda terpisah users/<uid>/sultan = true (pil SULTAN
//    tampil di samping role-nya). Penanda ini hanya bisa ditulis server (lihat firebase-rules.json).
//  - Saat Top 1 berganti, pemegang lama dikembalikan ke role Premium-nya (atau Member kalau Premium sudah habis).
//  - Status disimpan di `sultanState` (tidak ada di firebase-rules, jadi klien tidak bisa membaca/menulis; admin SDK bisa).
import type { Database } from 'firebase-admin/database';
import { currentSeason } from '@/lib/season';

const THROTTLE_MS = 5 * 60 * 1000; // pemanggilan dari aplikasi dibatasi 1x tiap 5 menit
const SPECIAL = ['Developer', 'Admin', 'Streamer', 'Teman', 'Maou', 'Malaikat'];
const BASE_PREMIUM = ['Komikita Premium', 'Wibu Premium'];

export type SultanResult = { skipped?: boolean; uid: string | null; changed?: boolean };

export async function syncSultan(db: Database, force = false): Promise<SultanResult> {
  const now = Date.now();
  const stRef = db.ref('sultanState');
  const st = (await stRef.get()).val() || {};
  if (!force && now - (Number(st.checkedAt) || 0) < THROTTLE_MS) return { skipped: true, uid: st.uid || null };

  const snap = await db.ref(`leaderboard/s${currentSeason().id}`).orderByChild('prem').limitToLast(30).get();
  const cands: string[] = [];
  snap.forEach((c) => { cands.push(String(c.key)); });
  const rows = await Promise.all(cands.map(async (uid) => {
    const [r, p] = await Promise.all([db.ref(`users/${uid}/role`).get(), db.ref(`users/${uid}/premiumUntil`).get()]);
    return { uid, role: String(r.val() || 'Member'), until: Number(p.val()) || 0 };
  }));
  const ranked = rows.filter((r) => r.role !== 'Developer' && r.until > now).sort((a, b) => b.until - a.until);
  const top = ranked[0] || null;

  const prevUid = st.uid ? String(st.uid) : '';
  const newUid = top ? top.uid : '';
  const topSpecial = !!top && SPECIAL.includes(top.role);
  const upd: Record<string, unknown> = {};
  let prevRole = String(st.prevRole || 'Komikita Premium');

  // pemegang lama turun tahta
  if (prevUid && prevUid !== newUid) {
    const [r, p] = await Promise.all([db.ref(`users/${prevUid}/role`).get(), db.ref(`users/${prevUid}/premiumUntil`).get()]);
    upd[`users/${prevUid}/sultan`] = null;
    if (r.val() === 'Sultan') {
      const aktif = (Number(p.val()) || 0) > now;
      upd[`users/${prevUid}/role`] = aktif ? (BASE_PREMIUM.includes(prevRole) ? prevRole : 'Komikita Premium') : 'Member';
    }
  }
  // pemegang baru naik tahta
  if (newUid && top) {
    upd[`users/${newUid}/sultan`] = topSpecial ? true : null;
    if (topSpecial) { /* role khusus dibiarkan; gelar lewat penanda sultan */ }
    else if (top.role !== 'Sultan') { upd[`users/${newUid}/role`] = 'Sultan'; prevRole = top.role; }
    else if (newUid !== prevUid) prevRole = 'Komikita Premium';
  }

  upd['sultanState'] = { uid: newUid, prevRole, since: newUid === prevUid && st.since ? st.since : now, checkedAt: now };
  await db.ref().update(upd);
  return { uid: newUid || null, changed: newUid !== prevUid };
}
