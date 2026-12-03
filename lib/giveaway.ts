// Giveaway Premium di Chat Global. Dipakai server (/api/giveaway) dan tampilan.
// Pembuat giveaway "membayar" dengan sisa hari Premiumnya, penonton mengklaim hari Premium gratis.
export const GV_DURASI = [1, 3, 7, 30] as const;          // hari Premium per hadiah
export const GV_JUMLAH = [5, 10, 20, 30, 50] as const;    // pilihan cepat jumlah hadiah
export const GV_MAX_JUMLAH = 50;
export const GV_MAX_PESAN = 100;
export const GV_COST_RATE = 1.5;     // biaya = hari x orang x 1,5 (7 hari x 10 orang = 105 hari)
export const GV_XP_PER_HARI = 10000; // bonus XP musim untuk pembuat (70 hari dibagikan = +700.000 XP)
export const GV_CHANNELS = ['ch1', 'ch2', 'ch3'] as const;
export const DAY_MS = 86400000;

export function gvSummary(hari: number, jumlah: number) {
  const total = hari * jumlah;
  return { total, cost: total * GV_COST_RATE, xp: total * GV_XP_PER_HARI };
}

export interface Giveaway {
  uid: string; hari: number; jumlah: number; sisa: number; teks: string; waktu: number; ch: string;
  claims?: Record<string, number>;
}
