// Cuaca dunia Mancing + mutasi ikan (murni logika, tanpa tampilan).
// Jadwal cuaca dihitung dari jam server sehingga SAMA untuk semua pemain, tanpa database.

export type WeatherId = 'cerah' | 'hujan' | 'salju' | 'pelangi' | 'aurora';
export type MutationId = 'kilat' | 'beku' | 'pelangi' | 'aurora';

export interface WeatherInfo {
  id: WeatherId;
  label: string;
  icon: string;
  color: string;
  mutation?: MutationId;
  hint: string;
}

export const WEATHER: Record<WeatherId, WeatherInfo> = {
  cerah: { id: 'cerah', label: 'Cerah', icon: '☀️', color: '#ffe27a', hint: 'Langit cerah' },
  hujan: { id: 'hujan', label: 'Hujan', icon: '🌧️', color: '#8fc3f0', mutation: 'kilat', hint: 'Hujan turun, ikan bisa bermutasi Kilat' },
  salju: { id: 'salju', label: 'Salju', icon: '❄️', color: '#dff3ff', mutation: 'beku', hint: 'Salju turun, ikan bisa bermutasi Beku' },
  pelangi: { id: 'pelangi', label: 'Pelangi', icon: '🌈', color: '#ffb3e6', mutation: 'pelangi', hint: 'Pelangi muncul, ikan bisa bermutasi Pelangi' },
  aurora: { id: 'aurora', label: 'Aurora', icon: '🌌', color: '#7dffc8', mutation: 'aurora', hint: 'Aurora menyala, ikan bisa bermutasi Aurora' },
};

export interface MutationInfo {
  id: MutationId;
  label: string;
  icon: string;
  color: string;
  mult: number; // pengali harga jual
  chance: number; // peluang dasar saat cuacanya aktif
}

export const MUTATIONS: Record<MutationId, MutationInfo> = {
  kilat: { id: 'kilat', label: 'Kilat', icon: '⚡', color: '#ffe94a', mult: 1.6, chance: 0.16 },
  beku: { id: 'beku', label: 'Beku', icon: '❄️', color: '#bfe9ff', mult: 2, chance: 0.2 },
  pelangi: { id: 'pelangi', label: 'Pelangi', icon: '🌈', color: '#ff9ad5', mult: 3, chance: 0.2 },
  aurora: { id: 'aurora', label: 'Aurora', icon: '🌌', color: '#6dffc0', mult: 4, chance: 0.14 },
};

export const isMutation = (v: unknown): v is MutationId => typeof v === 'string' && v in MUTATIONS;

export const WEATHER_SLOT_MS = 5 * 60 * 1000; // tiap 5 menit cuaca bisa berganti

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function baseKind(n: number): WeatherId {
  const r = rng(Math.imul(n, 2654435761) ^ 0x9e3779b9)();
  if (r < 0.46) return 'cerah';
  if (r < 0.7) return 'hujan';
  if (r < 0.87) return 'salju';
  if (r < 0.93) return 'pelangi';
  return 'aurora';
}

export function weatherSlot(n: number): WeatherId {
  const k = baseKind(n);
  // setelah hujan, cerah sering berubah jadi pelangi
  if (k === 'cerah' && baseKind(n - 1) === 'hujan' && rng(Math.imul(n, 40503) ^ 0x1234567)() < 0.6) return 'pelangi';
  return k;
}

export interface WeatherNow {
  id: WeatherId;
  /** 0..1 posisi di dalam slot (untuk fade masuk/keluar) */
  k: number;
  /** sisa milidetik */
  left: number;
}

export function weatherAt(nowMs: number): WeatherNow {
  const n = Math.floor(nowMs / WEATHER_SLOT_MS);
  const into = nowMs - n * WEATHER_SLOT_MS;
  return { id: weatherSlot(n), k: into / WEATHER_SLOT_MS, left: WEATHER_SLOT_MS - into };
}

/** Peluang mutasi untuk satu tangkapan. luck = bonus hoki joran (0..3). */
export function rollMutation(w: WeatherId, luck: number, rnd: () => number = Math.random): MutationId | null {
  const m = WEATHER[w].mutation;
  if (!m) return null;
  const p = Math.min(0.6, MUTATIONS[m].chance * (1 + 0.25 * Math.max(0, Math.min(3, luck))));
  return rnd() < p ? m : null;
}
