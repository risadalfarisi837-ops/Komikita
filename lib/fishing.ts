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
  // ---- Common / Uncommon / Rare (sprite pixel art di public/fish) ----
  { id: 'layangbiru', name: 'Ikan Layang Biru', rarity: 'common', min: 0.3, max: 2.2, price: 28, zone: 'kolam', odds: 32, shape: 'oval', body: '#8c9bad', belly: '#b2c1cd', fin: '#5b6570', pattern: 'none', accent: '#707c8a' },
  { id: 'baungcokelat', name: 'Ikan Baung Cokelat', rarity: 'common', min: 0.4, max: 3.5, price: 34, zone: 'kolam', odds: 36, shape: 'oval', body: '#978a6f', belly: '#b7a989', fin: '#625948', pattern: 'none', accent: '#796e59' },
  { id: 'sirapmerah', name: 'Ikan Sirip Merah', rarity: 'uncommon', min: 0.5, max: 4.0, price: 150, zone: 'kolam', odds: 68, shape: 'long', body: '#9793a1', belly: '#b8a3aa', fin: '#626068', pattern: 'none', accent: '#797680' },
  { id: 'bawalputih', name: 'Ikan Bawal Putih', rarity: 'common', min: 0.5, max: 3.0, price: 38, zone: 'kolam', odds: 30, shape: 'oval', body: '#abb9c6', belly: '#b7c4c6', fin: '#6f7881', pattern: 'none', accent: '#88949e' },
  { id: 'ungusenja', name: 'Ikan Ungu Senja', rarity: 'uncommon', min: 0.4, max: 3.2, price: 170, zone: 'kolam', odds: 78, shape: 'oval', body: '#bba0d4', belly: '#bdadd0', fin: '#79688a', pattern: 'none', accent: '#9580aa' },
  { id: 'hijaurawa', name: 'Ikan Hijau Rawa', rarity: 'common', min: 0.4, max: 3.0, price: 32, zone: 'kolam', odds: 34, shape: 'oval', body: '#809f6a', belly: '#a3c382', fin: '#536745', pattern: 'none', accent: '#677f55' },
  { id: 'kakapmerah', name: 'Kakap Merah', rarity: 'uncommon', min: 0.8, max: 7.0, price: 210, zone: 'kolam', odds: 62, shape: 'long', body: '#aa6165', belly: '#c28581', fin: '#6e3f42', pattern: 'none', accent: '#884d51' },
  { id: 'maskuning', name: 'Ikan Mas Kuning', rarity: 'common', min: 0.4, max: 3.5, price: 36, zone: 'kolam', odds: 28, shape: 'oval', body: '#c4bf63', belly: '#ccc862', fin: '#7f7c40', pattern: 'none', accent: '#9d994f' },
  { id: 'buntalabu', name: 'Ikan Buntal Abu', rarity: 'uncommon', min: 0.3, max: 2.5, price: 190, zone: 'kolam', odds: 80, shape: 'oval', body: '#8b9aad', belly: '#b1c0cd', fin: '#5a6470', pattern: 'none', accent: '#6f7b8b' },
  { id: 'gabuslumpur', name: 'Ikan Gabus Lumpur', rarity: 'common', min: 0.5, max: 4.0, price: 40, zone: 'kolam', odds: 40, shape: 'oval', body: '#a4956b', belly: '#bfaf89', fin: '#6b6145', pattern: 'none', accent: '#837755' },
  { id: 'pedangmerah', name: 'Ikan Pedang Merah', rarity: 'rare', min: 1.0, max: 9.0, price: 820, zone: 'kolam', odds: 115, shape: 'long', body: '#a3929c', belly: '#b99ca0', fin: '#6a5f65', pattern: 'none', accent: '#82757c' },
  { id: 'bidadariperak', name: 'Ikan Bidadari Perak', rarity: 'rare', min: 1.2, max: 10.0, price: 950, zone: 'kolam', odds: 130, shape: 'oval', body: '#b1beca', belly: '#b2bfcb', fin: '#737c83', pattern: 'none', accent: '#8e98a1' },
  { id: 'teriperak', name: 'Teri Perak', rarity: 'common', min: 0.05, max: 0.4, price: 18, zone: 'kolam', odds: 26, shape: 'long', body: '#a8b5bf', belly: '#aebbc7', fin: '#6d757c', pattern: 'none', accent: '#869099' },
  { id: 'bawalemas', name: 'Ikan Bawal Emas', rarity: 'common', min: 0.6, max: 4.5, price: 46, zone: 'kolam', odds: 38, shape: 'oval', body: '#ad9b6e', belly: '#c6b793', fin: '#706447', pattern: 'none', accent: '#8a7c58' },
  { id: 'todakhijau', name: 'Ikan Todak Hijau', rarity: 'uncommon', min: 0.6, max: 6.0, price: 200, zone: 'kolam', odds: 72, shape: 'oval', body: '#9a9e73', belly: '#bcba9f', fin: '#64664b', pattern: 'none', accent: '#7b7e5c' },
  { id: 'bandengabu', name: 'Ikan Bandeng Abu', rarity: 'common', min: 0.7, max: 5.0, price: 44, zone: 'kolam', odds: 30, shape: 'oval', body: '#99a7ae', belly: '#aab9bf', fin: '#646d71', pattern: 'none', accent: '#7b868b' },
  { id: 'cakalangbiru', name: 'Cakalang Biru', rarity: 'rare', min: 2.0, max: 22.0, price: 1300, zone: 'kolam', odds: 105, shape: 'oval', body: '#549cbd', belly: '#77c0ce', fin: '#36657b', pattern: 'none', accent: '#437d97' },
  { id: 'selarmudah', name: 'Selar Merah Muda', rarity: 'common', min: 0.1, max: 0.9, price: 22, zone: 'kolam', odds: 29, shape: 'long', body: '#cd8f9b', belly: '#d9929f', fin: '#855d65', pattern: 'none', accent: '#a4737c' },
  { id: 'pelangi', name: 'Ikan Pelangi', rarity: 'rare', min: 0.6, max: 5.0, price: 1100, zone: 'kolam', odds: 140, shape: 'oval', body: '#aca783', belly: '#c0c5a3', fin: '#6f6c55', pattern: 'none', accent: '#898669' },
  { id: 'terbangemas', name: 'Ikan Terbang Emas', rarity: 'rare', min: 0.8, max: 6.0, price: 900, zone: 'kolam', odds: 120, shape: 'oval', body: '#bfb189', belly: '#cbbd9b', fin: '#7c7359', pattern: 'none', accent: '#988e6e' },
  { id: 'todakbelang', name: 'Todak Belang', rarity: 'uncommon', min: 0.8, max: 7.0, price: 230, zone: 'kolam', odds: 66, shape: 'oval', body: '#b1b08f', belly: '#bab89c', fin: '#73725d', pattern: 'none', accent: '#8e8d72' },
  { id: 'kerapuabu', name: 'Kerapu Abu Besar', rarity: 'uncommon', min: 2.0, max: 14.0, price: 260, zone: 'kolam', odds: 88, shape: 'oval', body: '#8b9aa1', belly: '#a3b2b9', fin: '#5a6468', pattern: 'none', accent: '#6f7b81' },
  { id: 'kokimerah', name: 'Koki Merah Putih', rarity: 'uncommon', min: 0.5, max: 3.5, price: 180, zone: 'kolam', odds: 76, shape: 'oval', body: '#cb9089', belly: '#cec0ae', fin: '#845d59', pattern: 'none', accent: '#a2736e' },
  { id: 'barakudaperak', name: 'Barakuda Perak', rarity: 'uncommon', min: 1.0, max: 9.0, price: 240, zone: 'kolam', odds: 70, shape: 'long', body: '#adb7c2', belly: '#acb9c5', fin: '#70777e', pattern: 'none', accent: '#8b939b' },
  { id: 'kakapcokelat', name: 'Kakap Cokelat', rarity: 'common', min: 0.8, max: 6.0, price: 50, zone: 'kolam', odds: 34, shape: 'oval', body: '#938871', belly: '#bdb299', fin: '#60584a', pattern: 'none', accent: '#766d5b' },
  { id: 'kodokpasir', name: 'Ikan Kodok Pasir', rarity: 'common', min: 0.3, max: 2.4, price: 30, zone: 'kolam', odds: 42, shape: 'round', body: '#a99c76', belly: '#ccbe92', fin: '#6e654d', pattern: 'none', accent: '#877c5e' },
  { id: 'kerapucokelat', name: 'Kerapu Cokelat', rarity: 'common', min: 1.0, max: 7.0, price: 52, zone: 'kolam', odds: 36, shape: 'oval', body: '#aa998b', belly: '#c7baa4', fin: '#6e635a', pattern: 'none', accent: '#887b6f' },
  { id: 'surgeonkuning', name: 'Ikan Surgeon Biru Kuning', rarity: 'rare', min: 1.0, max: 8.0, price: 1250, zone: 'kolam', odds: 125, shape: 'oval', body: '#668d93', belly: '#9bb4af', fin: '#425b5f', pattern: 'none', accent: '#517175' },
  { id: 'salemperak', name: 'Salem Perak', rarity: 'uncommon', min: 1.5, max: 12.0, price: 280, zone: 'kolam', odds: 74, shape: 'oval', body: '#909ba1', belly: '#afbbc3', fin: '#5e6568', pattern: 'none', accent: '#737c80' },
  { id: 'bashijau', name: 'Bass Hijau Zaitun', rarity: 'common', min: 0.8, max: 6.0, price: 48, zone: 'kolam', odds: 33, shape: 'round', body: '#90935f', belly: '#babe7e', fin: '#5e603e', pattern: 'none', accent: '#73764c' },
  { id: 'kakapungu', name: 'Kakap Ungu', rarity: 'uncommon', min: 0.8, max: 6.5, price: 220, zone: 'kolam', odds: 82, shape: 'oval', body: '#a47a99', belly: '#afa3bc', fin: '#6a4f63', pattern: 'none', accent: '#83617a' },
  { id: 'koimerahputih', name: 'Koi Merah Putih', rarity: 'rare', min: 1.5, max: 10.0, price: 1800, zone: 'kolam', odds: 150, shape: 'oval', body: '#c89192', belly: '#cfb9ae', fin: '#825e5f', pattern: 'none', accent: '#a07474' },
  { id: 'lelekuning', name: 'Lele Kuning Pasir', rarity: 'common', min: 0.5, max: 5.0, price: 42, zone: 'kolam', odds: 39, shape: 'round', body: '#b5a779', belly: '#c9b989', fin: '#756c4e', pattern: 'none', accent: '#918561' },
  { id: 'sembilankrem', name: 'Ikan Sembilang Krem', rarity: 'common', min: 0.4, max: 4.0, price: 36, zone: 'kolam', odds: 41, shape: 'oval', body: '#c5b8a4', belly: '#cbbea8', fin: '#80776b', pattern: 'none', accent: '#9e9383' },
  { id: 'bintangcokelat', name: 'Ikan Bintang Cokelat', rarity: 'uncommon', min: 1.0, max: 8.0, price: 260, zone: 'kolam', odds: 92, shape: 'oval', body: '#a39986', belly: '#bbaf96', fin: '#6a6357', pattern: 'none', accent: '#827a6b' },
  { id: 'sturgeonabu', name: 'Sturgeon Abu Kecil', rarity: 'rare', min: 3.0, max: 28.0, price: 2100, zone: 'kolam', odds: 145, shape: 'oval', body: '#7c888d', belly: '#97a4ab', fin: '#51585c', pattern: 'none', accent: '#636d71' },
  { id: 'kembung', name: 'Ikan Kembung', rarity: 'common', min: 0.2, max: 1.5, price: 24, zone: 'kolam', odds: 27, shape: 'oval', body: '#768183', belly: '#8d9993', fin: '#4d5455', pattern: 'none', accent: '#5e6769' },
  { id: 'tembang', name: 'Ikan Tembang', rarity: 'common', min: 0.1, max: 0.9, price: 20, zone: 'kolam', odds: 28, shape: 'oval', body: '#7e8693', belly: '#999998', fin: '#51575f', pattern: 'none', accent: '#646b76' },
  { id: 'badut', name: 'Ikan Badut', rarity: 'uncommon', min: 0.1, max: 0.6, price: 160, zone: 'kolam', odds: 90, shape: 'oval', body: '#b47c4e', belly: '#ae7349', fin: '#755033', pattern: 'none', accent: '#90633e' },
  { id: 'kudalaut', name: 'Kuda Laut', rarity: 'rare', min: 0.05, max: 0.4, price: 1500, zone: 'kolam', odds: 150, shape: 'round', body: '#d38b50', belly: '#c87847', fin: '#895a34', pattern: 'none', accent: '#a96f40' },
  { id: 'dori', name: 'Ikan Dori Biru', rarity: 'uncommon', min: 0.3, max: 2.0, price: 210, zone: 'kolam', odds: 84, shape: 'oval', body: '#436890', belly: '#3c6bab', fin: '#2b435e', pattern: 'none', accent: '#355373' },
  { id: 'troutpelangi', name: 'Trout Pelangi', rarity: 'uncommon', min: 1.0, max: 8.0, price: 270, zone: 'kolam', odds: 70, shape: 'oval', body: '#6d6440', belly: '#a6947a', fin: '#47412a', pattern: 'none', accent: '#575033' },
  { id: 'buntalbulat', name: 'Buntal Bulat', rarity: 'uncommon', min: 0.3, max: 2.2, price: 180, zone: 'kolam', odds: 86, shape: 'round', body: '#bda184', belly: '#e7d0b5', fin: '#7b6856', pattern: 'none', accent: '#97806a' },
  { id: 'koki', name: 'Ikan Koki', rarity: 'uncommon', min: 0.2, max: 1.5, price: 190, zone: 'kolam', odds: 78, shape: 'round', body: '#d99252', belly: '#e2a45d', fin: '#8d5f35', pattern: 'none', accent: '#ad7542' },
  { id: 'cupangbiru', name: 'Cupang Biru', rarity: 'rare', min: 0.02, max: 0.2, price: 1000, zone: 'kolam', odds: 135, shape: 'round', body: '#6a8dd5', belly: '#4d6ec8', fin: '#455b8a', pattern: 'none', accent: '#5570aa' },
  { id: 'glodok', name: 'Ikan Glodok', rarity: 'common', min: 0.1, max: 1.2, price: 26, zone: 'kolam', odds: 44, shape: 'oval', body: '#957f68', belly: '#7f6f59', fin: '#615243', pattern: 'none', accent: '#776553' },
  { id: 'lenteritam', name: 'Ikan Lentera Hitam', rarity: 'rare', min: 1.5, max: 14.0, price: 1700, zone: 'kolam', odds: 110, shape: 'oval', body: '#4f6863', belly: '#5c6260', fin: '#334340', pattern: 'none', accent: '#3f534f' },
  { id: 'tunakuning', name: 'Tuna Sirip Kuning', rarity: 'rare', min: 5.0, max: 45.0, price: 2000, zone: 'kolam', odds: 100, shape: 'oval', body: '#73786e', belly: '#a19f8a', fin: '#4a4e47', pattern: 'none', accent: '#5c6058' },
  { id: 'arwanamerah', name: 'Arwana Merah', rarity: 'rare', min: 2.0, max: 18.0, price: 2200, zone: 'kolam', odds: 148, shape: 'long', body: '#ca6b62', belly: '#c1645c', fin: '#83453f', pattern: 'none', accent: '#a2564e' },
  { id: 'piranha', name: 'Piranha', rarity: 'uncommon', min: 0.5, max: 4.0, price: 240, zone: 'kolam', odds: 72, shape: 'oval', body: '#558175', belly: '#7a786d', fin: '#37534c', pattern: 'none', accent: '#44675d' },
  { id: 'belut', name: 'Belut Hijau', rarity: 'uncommon', min: 0.5, max: 5.0, price: 220, zone: 'kolam', odds: 68, shape: 'round', body: '#7d8d6b', belly: '#6c7d59', fin: '#515b45', pattern: 'none', accent: '#647055' },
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

// ---- Mastery (setelah Level maks) ----
// XP yang lewat dari Level maks tidak hilang: terkumpul jadi peringkat Mastery (✦1 sampai ✦20).
// Dihitung dari total XP yang sudah tersimpan, jadi tidak perlu reset atau migrasi data.
export const MASTERY_MAX = 20;
export const masteryNeed = (rank: number) => 2500 + 500 * rank; // XP dari peringkat `rank` ke berikutnya

export interface Mastery { rank: number; into: number; need: number; max: boolean; active: boolean }
export function masteryFromXp(xp: number): Mastery {
  const lv = levelFromXp(xp);
  if (lv.level < MAX_LEVEL) return { rank: 0, into: 0, need: masteryNeed(0), max: false, active: false };
  let rest = lv.into; // pada Level maks, `into` = seluruh XP di atas Level maks
  let rank = 0;
  while (rank < MASTERY_MAX && rest >= masteryNeed(rank)) { rest -= masteryNeed(rank); rank++; }
  const max = rank >= MASTERY_MAX;
  return { rank, into: max ? 0 : rest, need: max ? 1 : masteryNeed(rank), max, active: true };
}

// Bonus permanen per peringkat (pecahan, sama seperti stat joran): +2% hoki dan +1% harga jual.
export const MASTERY_PER_RANK = { luck: 0.02, money: 0.01 };
export function masteryBonus(xp?: number): { luck: number; money: number } {
  const r = typeof xp === 'number' ? masteryFromXp(xp).rank : 0;
  return { luck: r * MASTERY_PER_RANK.luck, money: r * MASTERY_PER_RANK.money };
}

export const MASTERY_TITLES: [number, string][] = [
  [1, 'Master Pancing'],
  [5, 'Grandmaster'],
  [10, 'Penguasa Samudra'],
  [15, 'Dewa Laut'],
  [20, 'Legenda Abadi'],
];
export function masteryTitle(rank: number): string | null {
  let t: string | null = null;
  for (const [r, name] of MASTERY_TITLES) if (rank >= r) t = name;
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
  // Gacha Natal (Gems)
  { id: 'lonceng', name: 'Rod Lonceng Emas', rarity: 'mythic', power: 9, luck: 3.05, money: 2.65, xp: 0.56, price: 0, gachaOnly: true, gemOnly: true },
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
// Dipakai 1 setiap melempar joran. luck = tambahan peluang ikan langka (satuan sama dengan hoki joran, 1 = +100%),
// speed = ikan lebih cepat menyambar (0,67 = +67%, waktu tunggu dibagi 1,67). price = Crystal per butir.
export interface Bait { id: string; name: string; price: number; luck: number; speed: number; rarity: Rarity; emoji: string; desc: string }
export const BAITS: Bait[] = [
  { id: 'roti', name: 'Remah Roti', price: 4, luck: 0.05, speed: 0.8, rarity: 'common', emoji: '🍞', desc: 'Murah, ikan cepat datang' },
  { id: 'cacing', name: 'Cacing Tanah', price: 5, luck: 0.15, speed: 0.67, rarity: 'common', emoji: '🪱', desc: 'Umpan dasar' },
  { id: 'udang', name: 'Udang Segar', price: 12, luck: 0.4, speed: 0.5, rarity: 'uncommon', emoji: '🦐', desc: 'Disukai ikan sedang' },
  { id: 'teri', name: 'Teri Wangi', price: 30, luck: 0.9, speed: 0.4, rarity: 'rare', emoji: '🐟', desc: 'Baunya memanggil ikan langka' },
  { id: 'cumi', name: 'Cumi Gurih', price: 60, luck: 1.3, speed: 0.35, rarity: 'rare', emoji: '🦑', desc: 'Ikan besar sulit menolaknya' },
  { id: 'emas', name: 'Umpan Emas', price: 150, luck: 1.8, speed: 0.3, rarity: 'epic', emoji: '✨', desc: 'Peluang epik & legendary naik besar' },
  { id: 'kristal', name: 'Umpan Kristal', price: 400, luck: 2.8, speed: 0.2, rarity: 'legendary', emoji: '💎', desc: 'Berkilau sampai ke dasar laut' },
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
