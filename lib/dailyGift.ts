// Hadiah Harian: aturan dipakai server (/api/wallet) dan tampilan (DailyGift). Hari dihitung WIB (UTC+7) di mana pun perangkatnya.
export const DAILY_GEMS = [5, 5, 5, 5, 10, 10, 20] as const;
export interface DailyState { day: string; streak: number }

const WIB_MS = 7 * 3600 * 1000;
/** Tanggal WIB (YYYY-MM-DD) dari timestamp */
export const wibDay = (ts = Date.now()) => new Date(ts + WIB_MS).toISOString().slice(0, 10);
/** Detik sampai tengah malam WIB berikutnya */
export const secondsToWibReset = (ts = Date.now()) => Math.max(0, Math.floor(((Math.floor((ts + WIB_MS) / 86400000) + 1) * 86400000 - WIB_MS - ts) / 1000));

/** Status streak untuk hari ini: sudah diklaim? streak yang masih hidup? posisi kartu hari ini (0..6) */
export function dailyInfo(d: DailyState, now = Date.now()) {
  const today = wibDay(now);
  const yest = wibDay(now - 86400000);
  const claimed = d.day === today;
  const alive = claimed || d.day === yest;
  const streak = alive ? Math.max(0, d.streak) : 0;
  const idx = claimed ? Math.max(0, streak - 1) % 7 : streak % 7;
  return { claimed, streak, idx, reward: DAILY_GEMS[idx] };
}
