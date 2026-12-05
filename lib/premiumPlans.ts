// Paket Komikita Premium. Harga (rupiah), lama aktif, dan bonus Crystal ada di sini supaya halaman Premium
// dan panel Developer (persetujuan pesanan) memakai angka yang sama. Ubah harga cukup di file ini.
export type PremiumPlanId = '1bulan' | '3bulan' | '6bulan' | '12bulan';

export interface PremiumPlan {
  id: PremiumPlanId;
  nama: string;
  bulan: number;
  hari: number;
  harga: number;
  crystal: number;
  best?: boolean;
}

export const PREMIUM_PLANS: PremiumPlan[] = [
  { id: '1bulan', nama: '1 Bulan', bulan: 1, hari: 30, harga: 5000, crystal: 3000 },
  { id: '3bulan', nama: '3 Bulan', bulan: 3, hari: 90, harga: 12000, crystal: 9000 },
  { id: '6bulan', nama: '6 Bulan', bulan: 6, hari: 180, harga: 22000, crystal: 18000, best: true },
  { id: '12bulan', nama: '12 Bulan', bulan: 12, hari: 360, harga: 40000, crystal: 36000 },
];

export const getPremiumPlan = (id: string) => PREMIUM_PLANS.find((p) => p.id === id);

// Persen hemat dibanding membeli paket 1 bulan berulang kali
export function hematPersen(p: PremiumPlan): number {
  const dasar = PREMIUM_PLANS[0].harga * p.bulan;
  return Math.max(0, Math.round((1 - p.harga / dasar) * 100));
}
