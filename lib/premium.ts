// Status Premium yang disimpan di perangkat supaya poin musim bisa langsung dihitung saat baca chapter.
// Sumber aslinya tetap Firebase (users/{uid}/role dan premiumUntil); cache ini diperbarui setiap
// halaman Premium dibuka dan setiap skor dikirim ke leaderboard.
export const PREMIUM_POINT_MULT = 1.3; // poin musim +30%
const KEY = 'komiku-premium-until';

// until: 0 = aktif tanpa batas waktu, >0 = aktif sampai waktu itu (ms)
export function setPremiumCache(active: boolean, until = 0) {
  try {
    if (!active) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(until || -1));
  } catch {}
}

export function isPremiumCached(): boolean {
  try {
    const v = Number(localStorage.getItem(KEY));
    if (!v) return false;
    return v === -1 || v > Date.now();
  } catch { return false; }
}

export const premiumMult = () => (isPremiumCached() ? PREMIUM_POINT_MULT : 1);

// Role premium yang tampil sebagai centang biru
// Sultan = gelar otomatis untuk Top 1 papan Premium (dipasang server lewat /api/sultan), tetap dihitung Premium
export const isPremiumRole = (role?: string) => role === 'Komikita Premium' || role === 'Wibu Premium' || role === 'Sultan';

// Role yang boleh memakai Panel (tambah Crystal/Gems ke akun sendiri): Teman & Maou
export const isPanelRole = (role?: string) => role === 'Teman' || role === 'Maou';

// Staff: Developer (akses penuh) & Admin (moderasi komentar saja, tanpa akses level/premium/crystal)
export const isStaffRole = (role?: string) => role === 'Developer' || role === 'Admin';

// Jenis nama berefek di game Mancing: dev / admin / premium (kosong = pemain biasa)
export type NameRole = '' | 'dev' | 'admin' | 'premium';
export function nameRoleOf(role?: string, premiumUntil?: number): NameRole {
  if (role === 'Developer') return 'dev';
  if (role === 'Admin') return 'admin';
  if (isPremiumRole(role) && (!premiumUntil || premiumUntil > Date.now())) return 'premium';
  return '';
}
export const cleanNameRole = (v: unknown): NameRole => (v === 'dev' || v === 'admin' || v === 'premium' ? v : '');
