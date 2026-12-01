// Gacha Natal (banner "Natal Bagi Kado"): isi peti, peluang, dan pity. Dibayar pakai Gems.
import type { LimitedItem, LimitedRarity } from './limitedGacha';

export const NATAL_PRICE = { one: 500, ten: 4000 } as const; // Gems (10x hemat 20%)
export const NATAL_PITY = 1000;                              // Mythic dijamin paling lambat di peti ke-1.000
export const NATAL_DUP_REFUND = { Mythic: 800, Epic: 150, Rare: 50 } as const; // item dobel -> Gems balik

export type NatalGroup = 'rod' | 'baju' | 'aksesoris' | 'akuarium' | 'lain';
export type NatalKind = 'rod' | 'outfit' | 'acc' | 'aqua' | 'item';
export type NatalBonusKind = 'power' | 'luck' | 'xp' | 'gem' | 'crystal' | 'fish' | 'spark' | 'mut' | 'lure';
export interface NatalItem extends LimitedItem { group: NatalGroup; kind: NatalKind; bonus?: [NatalBonusKind, string][] }
export type NatalDrop = NatalItem & { duplicate?: boolean; refund?: number };

// weight dalam persen (total 100). Rod 0,03% | Baju & gaya 3,03% | Aksesoris & pet 17,7% | Akuarium 17,07% | sisanya umpan & hadiah.
export const NATAL_POOL: NatalItem[] = [
  { key: 'lonceng', name: 'Rod Lonceng Emas', rarity: 'Mythic', weight: 0.03, qty: 1, rod: true, group: 'rod', kind: 'rod',
    bonus: [['power', '9'], ['luck', '+305%'], ['fish', '+265%'], ['spark', '+245%'], ['lure', '+56%'], ['gem', '+325%'], ['mut', '+200%']] },
  { key: 'kado', name: 'Kurir Kado', rarity: 'Mythic', weight: 0.03, qty: 1, outfit: true, group: 'baju', kind: 'outfit',
    bonus: [['gem', '+500%'], ['luck', '+100%'], ['xp', '+60%'], ['mut', '+200%']] },
  { key: 'matagula', name: 'Mata Gula Salju', rarity: 'Epic', weight: 3, qty: 1, group: 'baju', kind: 'acc' },
  { key: 'rusa', name: 'Rusa Mager', rarity: 'Mythic', weight: 0.03, qty: 1, group: 'aksesoris', kind: 'acc',
    bonus: [['luck', '+75%'], ['xp', '+55%'], ['crystal', '+25%'], ['fish', '+20%'], ['mut', '+150%']] },
  { key: 'tanduk', name: 'Tanduk Kue', rarity: 'Epic', weight: 3, qty: 1, group: 'aksesoris', kind: 'acc',
    bonus: [['luck', '+35%'], ['xp', '+15%'], ['spark', '+12%'], ['mut', '+50%']] },
  { key: 'karung', name: 'Karung Kado', rarity: 'Epic', weight: 3, qty: 1, group: 'aksesoris', kind: 'acc',
    bonus: [['luck', '+15%'], ['xp', '+15%'], ['crystal', '+35%'], ['fish', '+15%'], ['mut', '+50%']] },
  { key: 'hidung', name: 'Hidung Ceri', rarity: 'Rare', weight: 11.67, qty: 1, group: 'aksesoris', kind: 'acc',
    bonus: [['luck', '+15%'], ['xp', '+30%'], ['lure', '+8%'], ['mut', '+50%']] },
  { key: 'tkj', name: 'Teluk Kue Jahe', rarity: 'Mythic', weight: 0.03, qty: 1, group: 'akuarium', kind: 'aqua' },
  { key: 'kolames', name: 'Kolam Es Mini', rarity: 'Epic', weight: 3, qty: 1, group: 'akuarium', kind: 'aqua' },
  { key: 'akulilin', name: 'Akuarium Lilin', rarity: 'Rare', weight: 14.04, qty: 1, group: 'akuarium', kind: 'aqua' },
  { key: 'star', name: 'Debu Bintang', rarity: 'Epic', weight: 6.17, qty: 5, group: 'lain', kind: 'item' },
  { key: 'squid', name: 'Cumi', rarity: 'Rare', weight: 11, qty: 10, group: 'lain', kind: 'item' },
  { key: 'glow', name: 'Umpan Glow', rarity: 'Rare', weight: 11, qty: 10, group: 'lain', kind: 'item' },
  { key: 'cricket', name: 'Jangkrik Emas', rarity: 'Rare', weight: 11, qty: 10, group: 'lain', kind: 'item' },
  { key: 'crystal', name: 'Wibugem', rarity: 'Common', weight: 7, qty: 10, crystal: 10, group: 'lain', kind: 'item' },
  { key: 'worm', name: 'Cacing', rarity: 'Common', weight: 8, qty: 20, group: 'lain', kind: 'item' },
  { key: 'shrimp', name: 'Udang', rarity: 'Common', weight: 8, qty: 10, group: 'lain', kind: 'item' },
];
export const NATAL_BY_KEY: Record<string, NatalItem> = Object.fromEntries(NATAL_POOL.map((i) => [i.key, i]));
// item yang dimiliki sekali saja (dobel -> Gems balik)
export const isNatalUnique = (i: NatalItem) => i.kind !== 'item';
export const NATAL_GROUPS: { g: NatalGroup; label: string }[] = [
  { g: 'rod', label: 'Rod' }, { g: 'baju', label: 'Baju & gaya' }, { g: 'aksesoris', label: 'Aksesoris & pet' }, { g: 'akuarium', label: 'Akuarium' }, { g: 'lain', label: 'Umpan & hadiah' },
];
export const natalGroupPct = (g: NatalGroup) => Math.round(NATAL_POOL.filter((i) => i.group === g).reduce((a, i) => a + i.weight, 0) * 100) / 100;

const RANK: LimitedRarity[] = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];

/** Satu tarikan. pity = jumlah peti sejak Mythic terakhir. min hanya untuk Dev Tools. */
export function rollNatal(pity: number, rnd: () => number = Math.random, min: LimitedRarity | '' = ''): { item: NatalItem; pity: number } {
  const mythics = NATAL_POOL.filter((i) => i.rarity === 'Mythic');
  let item = mythics[0];
  if (pity + 1 >= NATAL_PITY) {
    item = mythics[Math.min(mythics.length - 1, Math.floor(rnd() * mythics.length))];
  } else {
    const pool = min ? NATAL_POOL.filter((i) => RANK.indexOf(i.rarity) >= RANK.indexOf(min)) : NATAL_POOL;
    const total = pool.reduce((a, i) => a + i.weight, 0);
    let r = rnd() * total;
    item = pool[pool.length - 1];
    for (const i of pool) { if (r < i.weight) { item = i; break; } r -= i.weight; }
  }
  return { item, pity: item.rarity === 'Mythic' ? 0 : pity + 1 };
}

export function sanitizeNatal(raw: unknown): { owned: string[]; pity: number } {
  const r = raw && typeof raw === 'object' ? (raw as { owned?: unknown; pity?: unknown }) : {};
  const arr: unknown[] = Array.isArray(r.owned) ? r.owned : r.owned && typeof r.owned === 'object' ? Object.values(r.owned as object) : [];
  const owned = Array.from(new Set(arr.filter((k): k is string => typeof k === 'string' && !!NATAL_BY_KEY[k] && isNatalUnique(NATAL_BY_KEY[k]))));
  const pity = typeof r.pity === 'number' && Number.isFinite(r.pity) ? Math.min(NATAL_PITY - 1, Math.max(0, Math.floor(r.pity))) : 0;
  return { owned, pity };
}
