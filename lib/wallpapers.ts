import type { EffectItem } from './effects';

export type Rarity = 'Normal' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export interface WallpaperItem {
  nama: string;
  rarity: Rarity;
  grad: string;   // background gradient (dipakai kalau url kosong)
  url?: string;   // gambar anime: /public/wallpapers/<key>.webp (untuk Mythic = poster/frame diam)
  video?: string; // khusus Mythic: video bergerak /public/wallpapers/<key>.mp4
  pos?: string;   // posisi crop saat dipotong lebar (background-position), mis. 'center 30%'
  eksklusif?: boolean; // true = TIDAK ada di gacha/toko token; hanya bisa didapat lewat gift admin
}

export const COST_1 = 100;
export const COST_10 = 1000;
// Wallpaper yang sudah dimiliki tidak bertambah lagi: duplikat jadi token (sesuai rarity), token ditukar di toko.
export const TOKEN_DUP: Record<Rarity, number> = { Normal: 10, Rare: 30, Epic: 80, Legendary: 200, Mythic: 400 };
export const TOKEN_PRICE: Record<Rarity, number> = { Normal: 60, Rare: 180, Epic: 480, Legendary: 1200, Mythic: 2400 };
export const RARITIES: Rarity[] = ['Normal', 'Rare', 'Epic', 'Legendary', 'Mythic'];
export const RATES: Record<Rarity, number> = { Normal: 69.5, Rare: 22, Epic: 7, Legendary: 1, Mythic: 0.5 }; // persen

export const RARITY_STYLE: Record<Rarity, { color: string; border: string; glow: string; shimmer: boolean; pulse: boolean; sparkle?: EffectItem }> = {
  Normal:    { color: '#cbd5e1', border: 'rgba(255,255,255,.10)', glow: 'none', shimmer: false, pulse: false },
  Rare:      { color: '#38bdf8', border: '#38bdf8', glow: '0 0 12px rgba(56,189,248,.35)', shimmer: false, pulse: false },
  Epic:      { color: '#c084fc', border: '#a855f7', glow: '0 0 16px rgba(168,85,247,.45)', shimmer: true, pulse: false },
  Legendary: { color: '#fcd34d', border: '#fbbf24', glow: '0 0 20px rgba(251,191,36,.55)', shimmer: true, pulse: true,
    sparkle: { nama: '', harga: 0, tier: 'Premium', kind: 'sparkle', color: '#fde68a', color2: '#fbbf24' } },
  Mythic:    { color: '#f9a8d4', border: '#ec4899', glow: '0 0 24px rgba(236,72,153,.6)', shimmer: true, pulse: true,
    sparkle: { nama: '', harga: 0, tier: 'Premium', kind: 'sparkle', color: '#fbcfe8', color2: '#ec4899' } },
};

export const WALLPAPER_CATALOG: Record<string, WallpaperItem> = {
  // Gambar diam .webp ringan di /public/wallpapers.
  'tunjuk-hati':       { nama: 'Tunjuk Hati',       rarity: 'Normal',    grad: 'linear-gradient(180deg,#f7c6d9,#ffeef4)', url: '/wallpapers/tunjuk-hati.webp',       pos: 'center 35%' },
  'senyum-ceria':      { nama: 'Senyum Ceria',      rarity: 'Rare',      grad: 'linear-gradient(180deg,#f3b6cf,#e8e8ea)', url: '/wallpapers/senyum-ceria.webp',      pos: 'center 40%' },
  'hening-monokrom':   { nama: 'Hening Monokrom',   rarity: 'Epic',      grad: 'linear-gradient(180deg,#111,#3a3a3a)',    url: '/wallpapers/hening-monokrom.webp',   pos: 'center 42%' },
  'penguasa-bayangan': { nama: 'Penguasa Bayangan', rarity: 'Legendary', grad: 'linear-gradient(180deg,#0a0204,#5a0f1a)', url: '/wallpapers/penguasa-bayangan.webp', pos: 'center 24%' },
  'bulan-merah':       { nama: 'Bulan Merah',       rarity: 'Normal',    grad: 'linear-gradient(180deg,#0a0a0c,#4a1018)', url: '/wallpapers/bulan-merah.webp',       pos: 'center' },
  'tatapan-uchiha':    { nama: 'Tatapan Uchiha',    rarity: 'Normal',    grad: 'linear-gradient(180deg,#000,#1a0508)',    url: '/wallpapers/tatapan-uchiha.webp',    pos: 'center 48%' },
  'mata-enam':         { nama: 'Mata Enam',         rarity: 'Rare',      grad: 'linear-gradient(180deg,#0b1220,#1d4e89)', url: '/wallpapers/mata-enam.webp',         pos: 'center 35%' },
  'bayangan-sukuna':   { nama: 'Bayangan Sukuna',   rarity: 'Epic',      grad: 'linear-gradient(180deg,#000,#2a2a2a)',    url: '/wallpapers/bayangan-sukuna.webp',   pos: 'center 30%' },
  'pembunuh-senyap':   { nama: 'Pembunuh Senyap',   rarity: 'Mythic',    grad: 'linear-gradient(180deg,#000,#222)',       url: '/wallpapers/pembunuh-senyap.webp',   video: '/wallpapers/pembunuh-senyap.mp4', pos: 'center 30%' },
  'kagune-putih':      { nama: 'Kagune Putih',      rarity: 'Mythic',    grad: 'linear-gradient(180deg,#000,#2b2b2b)',    url: '/wallpapers/kagune-putih.webp',      video: '/wallpapers/kagune-putih.mp4',    pos: 'center 30%' },
  'megumin':           { nama: 'Megumin',           rarity: 'Mythic',    grad: 'linear-gradient(180deg,#7f0a14,#e53935)', url: '/wallpapers/megumin.webp',           video: '/wallpapers/megumin.mp4',         pos: 'center 30%' },
  'gerbang-kabut':     { nama: 'Gerbang Kabut',     rarity: 'Mythic',    grad: 'linear-gradient(180deg,#0f1412,#4b5552)', url: '/wallpapers/gerbang-kabut.webp',     video: '/wallpapers/gerbang-kabut.mp4',   pos: 'center' },
  // Eksklusif: tidak masuk gacha & toko token, hanya dikirim manual lewat gift (Panel Developer > Item > Wallpaper).
  'alya-angel':        { nama: 'Alya Angel',        rarity: 'Mythic',    grad: 'linear-gradient(180deg,#cfd8e6,#f4eef2)', url: '/wallpapers/alya-angel.webp',        video: '/wallpapers/alya-angel.mp4',      pos: 'center 30%', eksklusif: true },
  'susanoo-api':       { nama: 'Susanoo Api',       rarity: 'Legendary', grad: 'linear-gradient(180deg,#1a0204,#b3261e)', url: '/wallpapers/susanoo-api.webp',       pos: 'center 30%' },
};

/** Nilai CSS `background` untuk wallpaper: satu gambar diam (webp) + gradien cadangan. Parameter kedua dipertahankan agar pemanggil lama tidak error. */
export function wpBg(key: string | undefined | null, _animated = false): string {
  const w = key ? WALLPAPER_CATALOG[key] : undefined;
  if (!w) return '';
  if (!w.url) return w.grad;
  return 'url(' + w.url + ') ' + (w.pos || 'center') + '/cover, ' + w.grad;
}

/** Info yang ditampilkan di panel "Info Rarity" (urut dari terbaik). */
export const RARITY_INFO: Record<Rarity, { label: string; stars: number; desc: string }> = {
  Mythic:    { label: 'TER-LANGKA', stars: 5, desc: 'Wallpaper bergerak (animasi), bingkai pink berkilau. Hanya Mythic yang beranimasi, rarity di bawahnya gambar diam.' },
  Legendary: { label: 'TERBAIK', stars: 4, desc: 'Banner profil dan bingkai emas berkilau di komentar. Paling langka.' },
  Epic:      { label: 'LANGKA',  stars: 3, desc: 'Adegan dramatis bergaya anime, bingkai ungu berkilau di komentar.' },
  Rare:      { label: 'BAGUS',   stars: 2, desc: 'Ilustrasi anime dengan bingkai biru bercahaya.' },
  Normal:    { label: 'UMUM',    stars: 1, desc: 'Ilustrasi anime sederhana tanpa efek tambahan. Paling mudah didapat.' },
};

const byRarity = (r: Rarity) => Object.keys(WALLPAPER_CATALOG).filter((k) => WALLPAPER_CATALOG[k].rarity === r && !WALLPAPER_CATALOG[k].eksklusif);

export function rollRarity(): Rarity {
  const x = Math.random() * 100;
  let acc = 0;
  for (const r of RARITIES) { acc += RATES[r]; if (x < acc) return r; }
  return 'Normal';
}

/** n pull. Kalau n >= 10, pull terakhir dijamin minimal Rare. */
export function rollMany(n: number): string[] {
  const out: string[] = [];
  let sawRare = false;
  for (let i = 0; i < n; i++) {
    let r = rollRarity();
    if (n >= 10 && i === n - 1 && !sawRare && r === 'Normal') r = 'Rare';
    if (r !== 'Normal') sawRare = true;
    let pool = byRarity(r);
    if (!pool.length) pool = byRarity('Normal');
    out.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return out;
}
