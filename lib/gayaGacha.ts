// Gacha Gaya (Crystal): koleksi gaya karakter. Tiap gaya punya 13 warna (satu tarikan = satu gaya + satu warna),
// kecuali gaya "Baju" (Tengah Malam) yang cuma punya satu warna. Isi peti, peluang, dan pity.
// Item yang dimiliki tersimpan di users/{uid}/fishing/gaya dan terbuka di Lemari > Baju > Gaya.
import type { LimitedItem, LimitedRarity } from './limitedGacha';

export const GAYA_PRICE = { one: 350, five: 1750 } as const; // Crystal (5x = 5 x harga 1x)
export const GAYA_PITY = 15;                                  // Epic dijamin paling lambat di peti ke-15
export const GAYA_DUP_REFUND = { Epic: 120, Rare: 40, Common: 15 } as const; // item dobel -> Crystal balik
// peluang per rarity (persen, total 100); dibagi rata ke semua item di rarity itu
export const GAYA_RATE: Record<'Epic' | 'Rare' | 'Common', number> = { Epic: 5, Rare: 25, Common: 70 };

export type GayaRarity = 'Epic' | 'Rare' | 'Common';
export type GayaShape = 'kemeja' | 'jas' | 'jubah' | 'kostum' | 'ponco' | 'overall' | 'rompi' | 'syal' | 'ransel' | 'celana';
export type GayaBadgeKind = 'luck' | 'night' | 'fish' | 'xp' | 'mut';

export const GAYA_COLORS = [
  { n: 'Merah', c: '#d84a4a' }, { n: 'Jingga', c: '#ee8a2c' }, { n: 'Kuning', c: '#e8c53a' }, { n: 'Hijau', c: '#3fa24a' },
  { n: 'Tosca', c: '#2fb8a8' }, { n: 'Biru', c: '#2f6fd0' }, { n: 'Nila', c: '#4a4fc4' }, { n: 'Ungu', c: '#8a5ad0' },
  { n: 'Pink', c: '#e87aa8' }, { n: 'Putih', c: '#eeeeee' }, { n: 'Abu', c: '#8a909c' }, { n: 'Hitam', c: '#2b2f3e' }, { n: 'Coklat', c: '#8a5a38' },
] as const;
export const GAYA_COLOR_COUNT = GAYA_COLORS.length;

export interface GayaStyle {
  key: string;
  name: string;
  rarity: GayaRarity;
  shape: GayaShape;
  /** true = 13 warna; false = satu warna saja (gaya "Baju"). */
  colors: boolean;
  /** Warna tetap (hanya gaya Baju) dan warna aksen untuk ikon & karakter. */
  main: string;
  accent: string;
  badge?: GayaBadgeKind;
}

const E = 'Epic' as const, R = 'Rare' as const, C = 'Common' as const;
const col = (key: string, name: string, rarity: GayaRarity, shape: GayaShape, accent: string, badge?: GayaBadgeKind): GayaStyle =>
  ({ key, name, rarity, shape, colors: true, main: '#888888', accent, badge });
const baju = (key: string, name: string, shape: GayaShape, main: string, accent: string): GayaStyle =>
  ({ key, name, rarity: E, shape, colors: false, main, accent });

export const GAYA_STYLES: GayaStyle[] = [
  // Epic (urutan mengikuti tampilan referensi): 13 warna dan gaya "Baju" (Tengah Malam) berselang-seling
  col('duyung', 'Kostum Duyung', E, 'kostum', '#ffd98a', 'luck'),
  col('ponco', 'Ponco', E, 'ponco', '#ffd98a'),
  col('kelana', 'Jubah Kelana', E, 'jubah', '#e8d29a'),
  baju('syal', 'Syal Angin Tengah Malam', 'syal', '#3a4252', '#f6eee0'),
  baju('ransel', 'Ransel Tengah Malam', 'ransel', '#4a4034', '#e8c53a'),
  baju('kelasi', 'Kelasi Tengah Malam', 'kemeja', '#4a4e5a', '#f6eee0'),
  col('kapten', 'Jas Kapten', E, 'jas', '#f2c94c', 'luck'),
  baju('bajaklaut', 'Bajak Laut Tengah Malam', 'jas', '#4a4e5a', '#c62a2a'),
  baju('jeans', 'Jeans Skinny Tengah Malam', 'celana', '#3a4a6a', '#cfd6e2'),
  baju('rompiapung', 'Rompi Apung Tengah Malam', 'rompi', '#4a4e5a', '#ee8a2c'),
  col('ninja', 'Ninja', E, 'kemeja', '#c9ced8', 'night'),
  col('samurai', 'Samurai', E, 'kostum', '#f2c94c', 'fish'),
  col('ronin', 'Ronin', E, 'kemeja', '#d8b878'),
  baju('karategi', 'Karategi Tengah Malam', 'kemeja', '#4a4e5a', '#f6eee0'),
  baju('koki', 'Koki Tengah Malam', 'jas', '#d8d8d4', '#4a4e5a'),
  baju('montir', 'Montir Tengah Malam', 'overall', '#4a4e5a', '#8a5a38'),
  col('pemadam', 'Pemadam', E, 'overall', '#f2c94c'),
  col('asongan', 'Asongan', E, 'ponco', '#9cc86a'),
  col('penyelam', 'Penyelam', E, 'overall', '#f2c94c', 'mut'),
  col('raja', 'Jubah Raja', E, 'jubah', '#f6eee0', 'luck'),
  col('chino', 'Kemeja Chino', E, 'kemeja', '#f6eee0'),
  col('pemanah', 'Pemanah', E, 'kemeja', '#c8a96a'),
  col('paladin', 'Paladin', E, 'jas', '#cfd6e2', 'xp'),
  baju('barbar', 'Barbar Tengah Malam', 'ponco', '#5a5448', '#c8b88a'),
  baju('pramuka', 'Pramuka Tengah Malam', 'kemeja', '#1b2030', '#f2c94c'),
  baju('koboi', 'Koboi Tengah Malam', 'rompi', '#6a4a30', '#c62a2a'),
  // Rare, 13 warna
  col('flanel', 'Kemeja Flanel', R, 'kemeja', '#f6eee0'),
  col('hoodie', 'Hoodie', R, 'jas', '#f6eee0'),
  col('denim', 'Jaket Denim', R, 'jas', '#cfe6ff'),
  col('batik', 'Kemeja Batik', R, 'kemeja', '#e8c15a'),
  col('piyama', 'Piyama', R, 'overall', '#ffffff'),
  col('kimono', 'Kimono Santai', R, 'kostum', '#f6eee0'),
  // Common, 13 warna
  col('oblong', 'Kaos Oblong', C, 'kemeja', '#ffffff'),
  col('singlet', 'Singlet', C, 'rompi', '#ffffff'),
  col('kotak', 'Kemeja Kotak', C, 'kemeja', '#2b2f3e'),
  col('sweter', 'Sweter', C, 'jas', '#ffffff'),
  col('parasut', 'Jaket Parasut', C, 'jubah', '#ffffff'),
];
export const GAYA_BY_KEY: Record<string, GayaStyle> = Object.fromEntries(GAYA_STYLES.map((s) => [s.key, s]));
export const gayaIndex = (key: string) => GAYA_STYLES.findIndex((s) => s.key === key);

/** Id item yang dimiliki: 'ninja.5' (gaya + indeks warna) atau 'pramuka' (gaya satu warna). */
export const gayaId = (key: string, ci: number) => (GAYA_BY_KEY[key]?.colors ? `${key}.${ci}` : key);
export function parseGayaId(id: string): { style: GayaStyle; ci: number } | null {
  const [k, c] = id.split('.');
  const style = GAYA_BY_KEY[k];
  if (!style) return null;
  if (!style.colors) return c === undefined ? { style, ci: 0 } : null;
  const ci = Number(c);
  return Number.isInteger(ci) && ci >= 0 && ci < GAYA_COLOR_COUNT ? { style, ci } : null;
}
export const gayaColorCount = (s: GayaStyle) => (s.colors ? GAYA_COLOR_COUNT : 1);
export const gayaItemName = (s: GayaStyle, ci: number) => (s.colors ? `${s.name} (${GAYA_COLORS[ci].n})` : s.name);
export const gayaMainColor = (s: GayaStyle, ci: number) => (s.colors ? GAYA_COLORS[ci].c : s.main);

export const GAYA_TOTAL = GAYA_STYLES.reduce((a, s) => a + gayaColorCount(s), 0);
export const gayaCountOf = (r: GayaRarity) => GAYA_STYLES.filter((s) => s.rarity === r).reduce((a, s) => a + gayaColorCount(s), 0);
/** "1 in N" tiap item pada rarity itu. */
export const gayaOneIn = (r: GayaRarity) => Math.round((100 / GAYA_RATE[r]) * gayaCountOf(r));

export type GayaDrop = LimitedItem & { style: string; ci: number; id: string; duplicate?: boolean; refund?: number };

const RANK: LimitedRarity[] = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];

/** Satu tarikan. pity = jumlah peti sejak Epic terakhir. min hanya untuk Dev Tools. */
export function rollGaya(pity: number, rnd: () => number = Math.random, min: LimitedRarity | '' = ''): { drop: GayaDrop; pity: number } {
  const force = pity + 1 >= GAYA_PITY;
  const rarities = (['Epic', 'Rare', 'Common'] as GayaRarity[]).filter((r) => !min || RANK.indexOf(r) >= RANK.indexOf(min));
  let rarity: GayaRarity = 'Epic';
  if (!force) {
    const total = rarities.reduce((a, r) => a + GAYA_RATE[r], 0);
    let x = rnd() * total;
    rarity = rarities[rarities.length - 1];
    for (const r of rarities) { if (x < GAYA_RATE[r]) { rarity = r; break; } x -= GAYA_RATE[r]; }
  }
  // pilih item secara rata di dalam rarity (tiap warna dihitung satu item)
  const styles = GAYA_STYLES.filter((s) => s.rarity === rarity);
  let n = Math.floor(rnd() * gayaCountOf(rarity));
  let style = styles[styles.length - 1], ci = 0;
  for (const s of styles) {
    const c = gayaColorCount(s);
    if (n < c) { style = s; ci = n; break; }
    n -= c;
  }
  const drop: GayaDrop = {
    key: style.key, name: gayaItemName(style, ci), rarity, weight: GAYA_RATE[rarity] / gayaCountOf(rarity), qty: 1,
    unique: true, style: style.key, ci, id: gayaId(style.key, ci),
  };
  return { drop, pity: rarity === 'Epic' ? 0 : pity + 1 };
}

export function sanitizeGaya(raw: unknown): { owned: string[]; pity: number } {
  const r = raw && typeof raw === 'object' ? (raw as { owned?: unknown; pity?: unknown }) : {};
  const arr: unknown[] = Array.isArray(r.owned) ? r.owned : r.owned && typeof r.owned === 'object' ? Object.values(r.owned as object) : [];
  const owned = Array.from(new Set(arr.filter((k): k is string => typeof k === 'string' && !!parseGayaId(k))));
  const pity = typeof r.pity === 'number' && Number.isFinite(r.pity) ? Math.min(GAYA_PITY - 1, Math.max(0, Math.floor(r.pity))) : 0;
  return { owned, pity };
}

/** Warna celana di ikon gaya. 'same' = senada dengan warna utama; selain itu warna tetap (default abu). */
const PANTS: Record<string, string> = {
  duyung: 'same', ninja: 'same', samurai: 'same', penyelam: 'same', piyama: 'same', kimono: 'same',
  ponco: '#7b6a58', kelana: '#4a6a9a', kapten: '#1c1c24', ronin: '#9a9aa0', pemadam: '#7a7f8a', asongan: '#d8c088',
  raja: '#4a6a9a', chino: '#d8c8a0', pemanah: '#6a6e7a', paladin: '#7a7f8a', barbar: '#5a5a58',
  syal: '#4a6a9a', ransel: '#3a3e4a', kelasi: '#6a6a6e', bajaklaut: '#6a4a40', jeans: 'main', rompiapung: '#7a8090',
  karategi: '#6a6a6e', koki: '#8a8a8a', montir: '#5a5a60', pramuka: '#14182a', koboi: '#2a3a6a',
};
export const gayaPants = (s: GayaStyle, main: string): string => {
  const v = PANTS[s.key] ?? '#6b717e';
  return v === 'main' ? main : v;
};
