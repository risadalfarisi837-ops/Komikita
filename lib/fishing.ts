// Data & aturan game Mancing (murni logika, tanpa tampilan).
import { MUTATIONS, isMutation } from './weather';
import type { MutationId } from './weather';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'divine' | 'secret';
export type Shape = 'oval' | 'round' | 'long' | 'flat' | 'big' | 'shark';
export type Pattern = 'none' | 'stripes' | 'spots' | 'band';

export const RARITY: Record<Rarity, { label: string; color: string; weight: number; xp: number; diff: number }> = {
  common: { label: 'Umum', color: '#cbd5e1', weight: 55, xp: 6, diff: 1 },
  uncommon: { label: 'Tidak Umum', color: '#86efac', weight: 25, xp: 14, diff: 1.2 },
  rare: { label: 'Langka', color: '#7dd3fc', weight: 12, xp: 34, diff: 1.45 },
  epic: { label: 'Epik', color: '#c4b5fd', weight: 6, xp: 80, diff: 1.75 },
  legendary: { label: 'Legendary', color: '#fcd34d', weight: 2, xp: 220, diff: 2.05 },
  mythic: { label: 'Mythic', color: '#ff5d7a', weight: 0, xp: 400, diff: 2.4 },
  // Divine & Secret: hanya bisa didapat dengan joran power >= DIVINE_MIN_POWER (lihat rollFish). weight = peluang dasar (tampilan "1 dari N").
  divine: { label: 'Divine', color: '#7df9ff', weight: 0.35, xp: 900, diff: 2.7 },
  secret: { label: 'Secret', color: '#e879f9', weight: 0.02, xp: 2200, diff: 3.3 },
};

// Syarat joran (kekuatan tarik / power) untuk ikan Divine. 4 = Joran Perak Laut ke atas.
export const DIVINE_MIN_POWER = 4;
export const isTopFish = (r: Rarity): boolean => r === 'divine' || r === 'secret';

export interface Species {
  id: string;
  name: string;
  rarity: Rarity;
  min: number; // kg
  max: number; // kg
  price: number; // Crystal (harga dasar)
  shape: Shape;
  body: string;
  belly: string;
  fin: string;
  pattern: Pattern;
  accent: string;
  glow?: boolean;
  gs?: number; // skala ikan raksasa saat dipamerkan
  eventOnly?: boolean;
  giant?: boolean; // ikan raksasa: tampil sangat besar saat dipegang
  zone?: 'kolam' | 'raksasa'; // kelompok di Buku Koleksi
  odds?: number; // "1 in N": peluang dasar dapat ikan ini (dipakai rollFish dan Buku Koleksi)
}

export const SPECIES: Species[] = [
  // ---- Secret (sangat besar) ---- (ikan lain sudah dihapus, tinggal 3 ini)
  { id: 'hiurahang', name: 'Hiu Rahang Jurang', rarity: 'secret', min: 2000, max: 20000, price: 58000, zone: 'kolam', odds: 210000, shape: 'shark', body: '#4f6376', belly: '#dfe6ec', fin: '#33414f', pattern: 'none', accent: '#c23b36', glow: false },
  { id: 'pausfosil', name: 'Paus Fosil Berlumut', rarity: 'secret', min: 5000, max: 45000, price: 52000, zone: 'kolam', odds: 190000, shape: 'big', body: '#d3ad8d', belly: '#e3c7a6', fin: '#7a3e44', pattern: 'none', accent: '#8c9a4a', glow: false },
  { id: 'pausretak', name: 'Paus Retak Samudra', rarity: 'secret', min: 10000, max: 90000, price: 80000, zone: 'kolam', odds: 340000, shape: 'big', body: '#3f6fa8', belly: '#e4d3b2', fin: '#2a3a66', pattern: 'none', accent: '#c4324c', glow: false },
];

export const SPECIES_BY_ID: Record<string, Species> = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export interface BagItem {
  id: string; // id unik tiap tangkapan
  s: string; // id spesies
  w: number; // berat (kg)
  m?: MutationId; // mutasi dari cuaca (kilat/beku/pelangi/aurora), kosong = biasa
}

export const BAG_MAX = 45;
export const MAX_LEVEL = 50;

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ---- Level & XP ----
export const xpNeed = (lv: number) => 80 + lv * 40; // XP yang dibutuhkan dari level lv ke lv+1

// Total XP minimum agar tepat berada di awal level lv (dipakai Dev Tools untuk set level)
export function xpForLevel(lv: number): number {
  const target = Math.min(MAX_LEVEL, Math.max(1, Math.floor(lv) || 1));
  let total = 0;
  for (let i = 1; i < target; i++) total += xpNeed(i);
  return total;
}

export function levelFromXp(xp: number) {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (level < MAX_LEVEL && rest >= xpNeed(level)) {
    rest -= xpNeed(level);
    level++;
  }
  return { level, into: rest, need: level >= MAX_LEVEL ? Math.max(1, rest) : xpNeed(level) };
}

export const TITLES: [number, string][] = [
  [1, 'Pendatang Baru'],
  [3, 'Pemancing Pantai'],
  [6, 'Pemancing Karang'],
  [10, 'Pemancing Laut Dalam'],
  [16, 'Pawang Ikan'],
  [25, 'Raja Pancing'],
  [40, 'Legenda Samudra'],
];
export function titleFor(level: number): string {
  let t = TITLES[0][1];
  for (const [lv, name] of TITLES) if (level >= lv) t = name;
  return t;
}

// ---- Tangkapan ----
export function rollShark(rnd: () => number = Math.random): { species: Species; weight: number } {
  const species = SPECIES_BY_ID.hiu;
  if (!species) return rollFish(1, 0, rnd, 99);
  const raw = species.min + (species.max - species.min) * Math.pow(rnd(), 1.4);
  return { species, weight: Math.round(raw * 100) / 100 };
}

export function rollGiant(rnd: () => number = Math.random): { species: Species; weight: number } {
  const table: [string, number][] = [['pariraksasa', 36], ['pausbiru', 30], ['hiuputih', 24], ['leviathan', 10]];
  let x = rnd() * 100;
  let id = 'pariraksasa';
  for (const [k, w] of table) { if (x < w) { id = k; break; } x -= w; }
  const species = SPECIES_BY_ID[id];
  if (!species) return rollFish(1, 0, rnd, 99);
  const raw = species.min + (species.max - species.min) * Math.pow(rnd(), 1.2);
  return { species, weight: Math.round(raw * 100) / 100 };
}
// Syarat power joran per rarity (Buku Koleksi menampilkan "Butuh rod ⚡N").
export const RARITY_POWER: Partial<Record<Rarity, number>> = { epic: 2, legendary: 3, divine: 4, secret: 5 };
export const powerNeed = (r: Rarity): number => RARITY_POWER[r] ?? 0;
// Seberapa besar luck joran menaikkan peluang tiap rarity (common tidak naik).
const LUCK_BOOST: Record<Rarity, number> = { common: 0, uncommon: 0.3, rare: 0.8, epic: 1.2, legendary: 1.5, mythic: 0, divine: 1.5, secret: 1.5 };

// Satu lemparan: tiap ikan punya peluang 1/odds, ikan Epic ke atas butuh power joran tertentu.
export function rollFish(level: number, luck: number = 0, rnd: () => number = Math.random, rodPower: number = 0): { species: Species; weight: number } {
  void level;
  const lk = Math.max(0, Math.min(3, luck)); // bonus joran (+ event Gerombolan Ikan sampai +2)
  let pool = SPECIES.filter((sp) => !sp.eventOnly && !!sp.odds && rodPower >= powerNeed(sp.rarity));
  if (!pool.length) pool = SPECIES.filter((sp) => !sp.eventOnly && !!sp.odds); // belum ada ikan yang cocok dengan power joran -> semua ikan biasa
  const ws = pool.map((sp) => (1 / (sp.odds as number)) * (1 + lk * LUCK_BOOST[sp.rarity]));
  const total = ws.reduce((a, x) => a + x, 0);
  let roll = rnd() * total;
  let species = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    if (roll < ws[i]) { species = pool[i]; break; }
    roll -= ws[i];
  }
  // Hoki juga menentukan ukuran: makin tinggi luck, makin sering dapat yang besar (luck 0 = sama seperti dulu)
  const raw = species.min + (species.max - species.min) * Math.pow(rnd(), Math.max(0.6, 1.7 - 0.5 * lk));
  const weight = raw < 1 ? Math.round(raw * 1000) / 1000 : Math.round(raw * 100) / 100;
  return { species, weight };
}

export function fishPrice(s: Species, weight: number, moneyBonus: number = 0, mut?: MutationId | null): number {
  const t = s.max > s.min ? (weight - s.min) / (s.max - s.min) : 0.5;
  const base = s.price * (0.75 + 0.5 * Math.min(1, Math.max(0, t)));
  const mm = mut && MUTATIONS[mut] ? MUTATIONS[mut].mult : 1;
  return Math.max(1, Math.round(base * mm * (1 + Math.max(0, moneyBonus))));
}

export function xpFor(s: Species, weight: number, xpBonus: number = 0): number {
  const base = RARITY[s.rarity].xp + Math.round(Math.min(40, Math.sqrt(weight) * 2));
  return Math.round(base * (1 + Math.max(0, xpBonus)));
}

// Posisi berat dalam rentang spesies (0 = terkecil, 1 = terbesar)
export function sizeRatio(s: Species, weight: number): number {
  return s.max > s.min ? Math.min(1, Math.max(0, (weight - s.min) / (s.max - s.min))) : 0.5;
}
// ---- Ukuran: kecil / sedang / besar ----
// Batasnya sama dengan label kualitas di kartu tangkapan (Sedang mulai 40%, Besar mulai 70% dari rentang spesies).
export type SizeTier = 'kecil' | 'sedang' | 'besar';
export const SIZE_LABEL: Record<SizeTier, string> = { kecil: 'Kecil', sedang: 'Sedang', besar: 'Besar' };
const TIER_RANGE: Record<SizeTier, [number, number]> = { kecil: [0, 0.4], sedang: [0.4, 0.7], besar: [0.7, 1] };
export function sizeTier(s: Species, weight: number): SizeTier {
  const r = sizeRatio(s, weight);
  return r >= 0.7 ? 'besar' : r >= 0.4 ? 'sedang' : 'kecil';
}
// Ganti berat tangkapan supaya jatuh di kelas ukuran tertentu (spesies tetap sama).
export function withSize(c: { species: Species; weight: number }, tier: SizeTier, rnd: () => number = Math.random): { species: Species; weight: number } {
  const [a, b] = TIER_RANGE[tier];
  const s = c.species;
  const round = (raw: number) => (raw < 1 ? Math.round(raw * 1000) / 1000 : Math.round(raw * 100) / 100);
  // Pembulatan bisa menggeser ikan berentang sempit (mis. Teri) ke kelas tetangga, jadi coba lagi beberapa kali.
  for (let i = 0; i < 8; i++) {
    const weight = round(s.min + (s.max - s.min) * (a + (b - a) * rnd()));
    if (sizeTier(s, weight) === tier) return { species: s, weight };
  }
  return { species: s, weight: Math.round((s.min + (s.max - s.min) * (a + b) / 2) * 1e6) / 1e6 };
}
// Tangkapan "XL": berat di 20% teratas rentang spesiesnya
export function isXL(s: Species, weight: number): boolean {
  return sizeRatio(s, weight) >= 0.8;
}
// Layak dipamerkan: XL, atau ikan Epik/Legendary
export function isShowoff(s: Species, weight: number): boolean {
  return isXL(s, weight) || s.rarity === 'epic' || s.rarity === 'legendary' || isTopFish(s.rarity);
}

export function formatWeight(kg: number): string {
  if (kg < 1) return Math.max(1, Math.round(kg * 1000)) + ' gr';
  if (kg >= 1000) return (kg / 1000).toFixed(1).replace('.', ',') + ' ton';
  if (kg >= 10) return Math.round(kg) + ' kg';
  return kg.toFixed(1).replace('.', ',') + ' kg';
}

export const formatNum = (n: number) => Math.round(n).toLocaleString('id-ID');

// Bersihkan data tas dari Firebase (bisa berupa array/objek, bisa ada yang rusak)
// Ikan lama yang sudah dihapus -> diganti ikan baru dengan rarity yang sama (supaya isi tas pemain tidak hilang).
const LEGACY_FISH: Record<string, string> = {};
export function sanitizeBag(raw: unknown): BagItem[] {
  const arr: unknown[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw as object) : [];
  const out: BagItem[] = [];
  for (const it of arr) {
    const o = it as { id?: unknown; s?: unknown; w?: unknown; m?: unknown };
    const sid = o && typeof o.s === 'string' ? (SPECIES_BY_ID[o.s] ? o.s : LEGACY_FISH[o.s]) : '';
    if (sid && SPECIES_BY_ID[sid] && typeof o.w === 'number' && o.w > 0) {
      const sp = SPECIES_BY_ID[sid];
      const item: BagItem = { id: typeof o.id === 'string' ? o.id : newId(), s: sid, w: sid === o.s ? o.w : Math.min(sp.max, Math.max(sp.min, o.w)) };
      if (isMutation(o.m)) item.m = o.m;
      out.push(item);
    }
    if (out.length >= BAG_MAX) break;
  }
  return out;
}

// ---- Joran (Toko & Gacha) ----
export interface Rod {
  id: string;
  name: string;
  rarity: Rarity;
  power: number; // kekuatan tarik, sekadar tampilan
  luck: number;  // bonus peluang dapat ikan langka (0..1)
  money: number; // bonus harga jual, mis. 0.2 = +20%
  xp: number;    // bonus XP, mis. 0.2 = +20%
  price: number; // harga di Toko (Crystal); 0 = tidak dijual langsung, hanya lewat Gacha
  gachaOnly?: boolean;
  monthly?: boolean; // joran bulanan: dijual di tab Toko walau ada di gacha
  gemOnly?: boolean; // hanya keluar dari Gacha Rod Legenda (bayar Gems), tidak ikut gacha Crystal lama
}

export const DEFAULT_ROD = 'default';

export const RODS: Rod[] = [
  { id: 'default', name: 'Joran Kayu', rarity: 'common', power: 1, luck: 0, money: 0, xp: 0, price: 0 },
  { id: 'fiber', name: 'Joran Fiber', rarity: 'common', power: 2, luck: 0.06, money: 0.08, xp: 0.08, price: 300 },
  { id: 'karbon', name: 'Joran Karbon', rarity: 'uncommon', power: 3, luck: 0.14, money: 0.16, xp: 0.16, price: 900 },
  { id: 'perak', name: 'Joran Perak Laut', rarity: 'rare', power: 4, luck: 0.24, money: 0.26, xp: 0.26, price: 2400 },
  { id: 'emas', name: 'Joran Emas Samudra', rarity: 'epic', power: 5, luck: 0.36, money: 0.38, xp: 0.36, price: 6000 },
  { id: 'kristal', name: 'Joran Kristal Badai', rarity: 'epic', power: 6, luck: 0.46, money: 0.44, xp: 0.42, price: 0, gachaOnly: true },
  { id: 'bulan', name: 'Joran Bulan Purnama', rarity: 'legendary', power: 7, luck: 0.6, money: 0.55, xp: 0.5, price: 25000, gachaOnly: true, monthly: true },
  { id: 'naga', name: 'Joran Naga Laut', rarity: 'legendary', power: 8, luck: 0.75, money: 0.68, xp: 0.6, price: 0, gachaOnly: true },
  { id: 'sisik', name: 'Joran Sisik Naga', rarity: 'mythic', power: 9, luck: 0.9, money: 0.8, xp: 0.7, price: 0, gachaOnly: true },
  { id: 'tentakel', name: 'Joran Tentakel Laut Dalam', rarity: 'mythic', power: 10, luck: 1.0, money: 0.9, xp: 0.8, price: 0, gachaOnly: true },
  // Gacha Rod Legenda (Gems). Angka stat mengikuti tampilan acuan.
  { id: 'nagaemas', name: 'Rod Naga Emas', rarity: 'mythic', power: 9, luck: 2.8, money: 2.6, xp: 0.55, price: 0, gachaOnly: true, gemOnly: true },
  { id: 'kraken', name: 'Rod Kraken', rarity: 'mythic', power: 9, luck: 2.5, money: 2.5, xp: 0.53, price: 0, gachaOnly: true, gemOnly: true },
  { id: 'mustika', name: 'Rod Mustika Abadi', rarity: 'legendary', power: 7, luck: 1.3, money: 0.5, xp: 0.4, price: 0, gachaOnly: true, gemOnly: true },
  { id: 'bintang', name: 'Rod Bintang Jatuh', rarity: 'epic', power: 6, luck: 0.7, money: 0.2, xp: 0.32, price: 0, gachaOnly: true, gemOnly: true },
  { id: 'petir', name: 'Rod Petir', rarity: 'epic', power: 6, luck: 0.75, money: 0.3, xp: 0.34, price: 0, gachaOnly: true, gemOnly: true },
];
export const RODS_BY_ID: Record<string, Rod> = Object.fromEntries(RODS.map((r) => [r.id, r]));

// Kemudahan menarik ikan dari kekuatan joran (power 1..8 -> 0..1). Joran Kayu = 0, Naga Laut = 1.
export const rodEase = (power: number): number => Math.min(1, Math.max(0, (power - 1) / 7));

// ---- Level joran (upgrade pakai Crystal) ----
export const ROD_MAX_LV = 5;
export const ROD_LV_STEP = 0.04; // tiap level di atas 1 menambah +4% hoki, harga jual, dan XP
export const rodUpgradeCost = (rod: Rod, lv: number): number => (300 + 200 * rod.power) * Math.max(1, lv);
export const clampRodLv = (lv: unknown): number => (typeof lv === 'number' && Number.isFinite(lv) ? Math.min(ROD_MAX_LV, Math.max(1, Math.floor(lv))) : 1);
// Joran dengan bonus level dihitung. Kekuatan tarik (power) tidak berubah.
export function rodAt(rod: Rod, lv?: number): Rod {
  const add = ROD_LV_STEP * (clampRodLv(lv) - 1);
  if (!add) return rod;
  return { ...rod, luck: rod.luck + add, money: rod.money + add, xp: rod.xp + add };
}
export function sanitizeRodLv(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (RODS_BY_ID[k] && clampRodLv(v) > 1) out[k] = clampRodLv(v);
  }
  return out;
}

// Bersihkan daftar joran milik user dari Firebase; "default" selalu dianggap dimiliki.
export function sanitizeRods(raw: unknown): string[] {
  const arr: unknown[] = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw as object) : [];
  const owned = arr.filter((x): x is string => typeof x === 'string' && !!RODS_BY_ID[x]);
  return Array.from(new Set([DEFAULT_ROD, ...owned]));
}

// ---- Gacha joran ----
export const GACHA_PRICE = 500;
// Dapat joran yang sudah dimiliki? dikembalikan jadi Crystal supaya nggak sia-sia.
export const GACHA_DUPLICATE_REFUND = Math.round(GACHA_PRICE * 0.5);
export const GACHA_PITY = 22; // joran Epic atau lebih tinggi dijamin dalam 22 peti
const TOP_RARITY: Rarity[] = ['epic', 'legendary', 'mythic'];
// Peluang per rarity (persen, jumlah = 100), dibagi rata ke joran di rarity itu
const GACHA_RARITY_PCT: Record<Rarity, number> = { common: 32, uncommon: 27, rare: 19, epic: 12, legendary: 8, mythic: 2, divine: 0, secret: 0 };
export const GACHA_RODS: Rod[] = RODS.filter((r) => r.id !== DEFAULT_ROD && !r.gemOnly);

// Peluang tiap joran gacha dalam persen (jumlah = 100)
export const GACHA_ODDS: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const r of GACHA_RODS) out[r.id] = GACHA_RARITY_PCT[r.rarity] / GACHA_RODS.filter((x) => x.rarity === r.rarity).length;
  return out;
})();

// minRarity hanya dipakai Dev Tools (gacha wangi): hanya joran dengan rarity itu atau lebih tinggi yang bisa keluar.
const RARITY_RANK: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'divine', 'secret'];
// targetId (Dev Tools): paksa joran tertentu yang keluar.
export function rollGacha(rnd: () => number = Math.random, pity = 0, minRarity: Rarity | '' = '', targetId = ''): Rod {
  if (targetId && RODS_BY_ID[targetId] && RODS_BY_ID[targetId].id !== DEFAULT_ROD) return RODS_BY_ID[targetId];
  let pool = pity >= GACHA_PITY - 1 ? GACHA_RODS.filter((r) => TOP_RARITY.includes(r.rarity)) : GACHA_RODS;
  if (minRarity) {
    const min = RARITY_RANK.indexOf(minRarity);
    const wangi = GACHA_RODS.filter((r) => RARITY_RANK.indexOf(r.rarity) >= min);
    if (wangi.length) pool = wangi;
  }
  const total = pool.reduce((a, r) => a + GACHA_ODDS[r.id], 0);
  let roll = rnd() * total;
  for (const r of pool) {
    if (roll < GACHA_ODDS[r.id]) return r;
    roll -= GACHA_ODDS[r.id];
  }
  return pool[pool.length - 1];
}
export const nextPity = (rod: Rod, pity: number) => (TOP_RARITY.includes(rod.rarity) ? 0 : pity + 1);


// ---------- umpan ----------
// Dipakai 1 setiap melempar joran; menambah peluang ikan langka (bonus luck) selama masih ada stok.
export interface Bait { id: string; name: string; price: number; luck: number; emoji: string; desc: string }
export const BAITS: Bait[] = [
  { id: 'cacing', name: 'Cacing Tanah', price: 15, luck: 0.15, emoji: '🪱', desc: 'Umpan dasar' },
  { id: 'udang', name: 'Udang Segar', price: 45, luck: 0.4, emoji: '🦐', desc: 'Disukai ikan sedang' },
  { id: 'teri', name: 'Teri Wangi', price: 120, luck: 0.9, emoji: '🐟', desc: 'Baunya memanggil ikan langka' },
  { id: 'emas', name: 'Umpan Emas', price: 350, luck: 1.8, emoji: '✨', desc: 'Peluang epik & legendary naik besar' },
];
export const BAITS_BY_ID: Record<string, Bait> = Object.fromEntries(BAITS.map((b) => [b.id, b]));
export function sanitizeBaits(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (BAITS_BY_ID[k] && typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.min(9999, Math.floor(v));
    }
  }
  return out;
}
