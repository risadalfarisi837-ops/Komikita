// Umpan Gratis harian di Toko mancing.

/** Kunci hari untuk Umpan Gratis harian. */
// Hari mengikuti WIB (UTC+7), sama dengan server (/api/econ)
export const dayKey = (ts = Date.now()) => {
  const d = new Date(ts + 7 * 3600000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
};

export const FREE_BAIT = { id: 'cacing', qty: 10 } as const;
