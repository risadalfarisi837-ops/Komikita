// Gacha Rod Legenda (bayar Gems): isi peti, peluang, dan pity. Hadiah non-rod memakai item yang sama dengan Baju Limited.
import type { LimitedItem, LimitedRarity } from './limitedGacha';

export const ROD_BANNER_PRICE = { one: 500, five: 2500 } as const; // Gems (5x = 5 x harga 1x)
export const ROD_MYTHIC_PITY = 30;                                // Mythic dijamin paling lambat di peti ke-30
export const ROD_DUP_REFUND = 250;                                // rod dobel -> Gems balik

// weight dalam persen (total 100). Rod = 18%, selain rod = 82%.
export const ROD_BANNER_POOL: LimitedItem[] = [
  { key: 'nagaemas', name: 'Rod Naga Emas', rarity: 'Mythic', weight: 1.5, qty: 1, rod: true },
  { key: 'kraken', name: 'Rod Kraken', rarity: 'Mythic', weight: 1.5, qty: 1, rod: true },
  { key: 'mustika', name: 'Rod Mustika Abadi', rarity: 'Legendary', weight: 5, qty: 1, rod: true },
  { key: 'bintang', name: 'Rod Bintang Jatuh', rarity: 'Epic', weight: 5, qty: 1, rod: true },
  { key: 'petir', name: 'Rod Petir', rarity: 'Epic', weight: 5, qty: 1, rod: true },
  { key: 'star', name: 'Debu Bintang', rarity: 'Epic', weight: 4, qty: 5 },
  { key: 'squid', name: 'Cumi', rarity: 'Rare', weight: 8, qty: 10 },
  { key: 'glow', name: 'Umpan Glow', rarity: 'Rare', weight: 8, qty: 10 },
  { key: 'cricket', name: 'Jangkrik Emas', rarity: 'Rare', weight: 8, qty: 10 },
  { key: 'crystal', name: 'Wibugem', rarity: 'Common', weight: 18, qty: 10, crystal: 10 },
  { key: 'worm', name: 'Cacing', rarity: 'Common', weight: 18, qty: 20 },
  { key: 'shrimp', name: 'Udang', rarity: 'Common', weight: 18, qty: 10 },
];

const RANK: LimitedRarity[] = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];

/** Satu tarikan. pity = jumlah peti sejak Mythic terakhir. min hanya untuk Dev Tools. */
export function rollRodBanner(pity: number, rnd: () => number = Math.random, min: LimitedRarity | '' = ''): { item: LimitedItem; pity: number } {
  const mythics = ROD_BANNER_POOL.filter((i) => i.rarity === 'Mythic');
  let item = mythics[0];
  if (pity + 1 >= ROD_MYTHIC_PITY) {
    item = mythics[Math.min(mythics.length - 1, Math.floor(rnd() * mythics.length))];
  } else {
    const pool = min ? ROD_BANNER_POOL.filter((i) => RANK.indexOf(i.rarity) >= RANK.indexOf(min)) : ROD_BANNER_POOL;
    const total = pool.reduce((a, i) => a + i.weight, 0);
    let r = rnd() * total;
    item = pool[pool.length - 1];
    for (const i of pool) { if (r < i.weight) { item = i; break; } r -= i.weight; }
  }
  return { item, pity: item.rarity === 'Mythic' ? 0 : pity + 1 };
}

export function sanitizeRodBanner(raw: unknown): number {
  const r = raw && typeof raw === 'object' ? (raw as { pity?: unknown }) : {};
  return typeof r.pity === 'number' && Number.isFinite(r.pity) ? Math.min(ROD_MYTHIC_PITY - 1, Math.max(0, Math.floor(r.pity))) : 0;
}
