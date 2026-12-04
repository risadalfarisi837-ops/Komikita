// Mode performa (HP kentang). 'auto' = deteksi dari HP, 'low' = hemat, 'high' = normal.
// Dipakai game Mancing (resolusi, FPS, efek berat) dan CSS situs (blur/backdrop-filter).
export type PerfMode = 'auto' | 'low' | 'high';
export type PerfTier = 'low' | 'mid' | 'high';

const KEY = 'komikita-perf';
export const PERF_LABEL: Record<PerfMode, string> = { auto: 'Otomatis', low: 'Hemat', high: 'Normal' };

export function getPerfMode(): PerfMode {
  try { const v = localStorage.getItem(KEY); if (v === 'low' || v === 'high' || v === 'auto') return v; } catch { /* abaikan */ }
  return 'auto';
}

export function perfTier(): PerfTier {
  if (typeof window === 'undefined') return 'high';
  const m = getPerfMode();
  if (m === 'low') return 'low';
  if (m === 'high') return 'high';
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = n.hardwareConcurrency || 8;
  const mem = n.deviceMemory || 8;
  if (n.connection?.saveData || cores <= 4 || mem <= 3) return 'low';
  if (cores <= 6 || mem <= 4) return 'mid';
  return 'high';
}

export function applyPerf() {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.perf = perfTier();
}

export function setPerfMode(m: PerfMode) {
  try { localStorage.setItem(KEY, m); } catch { /* abaikan */ }
  applyPerf();
}

// Pengaturan khusus game: batas resolusi kanvas, batas FPS, dan efek berat (bayangan/filter/vignette).
export function gamePerf() {
  const t = perfTier();
  return t === 'low' ? { dpr: 1.5, fps: 30, lowFx: true } : t === 'mid' ? { dpr: 2, fps: 45, lowFx: false } : { dpr: 2.5, fps: 60, lowFx: false };
}
