'use client';
import type React from 'react';

// Profil pemain Mancing (diketuk dari kartu pemain di kiri atas): statistik, ikan terbaik, Lemari (ganti baju), dan Title.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { MAX_LEVEL, RARITY, RODS, SPECIES, SPECIES_BY_ID, TITLES, formatNum, formatWeight, levelFromXp } from '@/lib/fishing';
import type { BagItem } from '@/lib/fishing';
import { FISH_H, FISH_W, drawFish, drawPlayer } from './art';
import type { Dir } from './art';
import GayaIcon from './GayaIcon';
import { GAYA_COLORS, GAYA_STYLES, gayaColorCount, gayaMainColor, gayaPants, parseGayaId } from '@/lib/gayaGacha';
import type { GayaBadgeKind } from '@/lib/gayaGacha';
import { HATS, HAT_COLORS, HAIRS, HAIR_STYLES, LIMITED_OUTFITS, PANTS, SHIRTS, SKINS, TOPS, palFromOutfit, randomOutfit, titleOf, displayTitle } from './outfit';
import type { Outfit } from './outfit';
import { Sprite } from './ShopSprites';
import type { SpriteKey } from './ShopSprites';
import { ICONS, ICON_PAL } from './bookIcons';
import { bookStats } from './FishBook';

interface Props {
  px: (n: number) => number;
  font: string;
  name: string;
  photo: string;
  xp: number;
  crystal: number;
  bag: BagItem[];
  rods: string[];
  outfit: Outfit;
  /** Baju dari Gacha Baju Limited yang dimiliki ('night' | 'flame'). */
  limitedOwned?: string[];
  /** Gaya dari Gacha Gaya yang dimiliki (id 'ninja.5' = gaya + warna, atau 'pramuka'). */
  gayaOwned?: string[];
  dev: boolean;
  role?: string;
  /** Buku Koleksi: jumlah tangkapan & berat terbaik per ikan (untuk chip & kolom Koleksi). */
  caught?: Record<string, number>;
  best?: Record<string, number>;
  /** Jumlah pulau yang pernah dikunjungi. */
  islandsVisited?: number;
  /** Pendukung Wibuku: tingkat (0 = belum), persen menuju tingkat berikut, dan teks sisa (mis. 'Rp57.001 lagi ke III'). */
  supporterTier?: number;
  supporterPct?: number;
  supporterLeft?: string;
  /** Lencana pendukung tampil / sembunyi. */
  badgeShown?: boolean;
  onToggleBadge?: (shown: boolean) => void;
  /** Clan pemain (tag singkat + nama). */
  clan?: { tag: string; name: string };
  /** Tombol Up Stats: kalau ada titik merah menandakan ada poin yang belum dipakai. */
  onUpStats?: () => void;
  upStatsNew?: boolean;
  /** Bonus dari gaya yang dipakai (tampil sebagai 3 chip di bawah nama di Lemari); kosong = chip disembunyikan. */
  bonus?: { luck: number; xp: number; gem: number };
  onSave: (o: Outfit) => void;
  onClose: () => void;
  /** Layar yang dibuka pertama kali. 'lemari' = langsung ke Lemari (dari menu game); tombol tutup lalu menutup semuanya. */
  initialView?: 'profil' | 'lemari' | 'title';
}

type View = 'profil' | 'lemari' | 'title';
type Tab = 'tubuh' | 'baju' | 'topi' | 'kacamata' | 'punggung' | 'pet';

const BROWN = '#5a3b1e';
const EDGE = '#ead9b0';
const DIRS: Dir[] = ['down', 'left', 'up', 'right'];

// Karakter pemain digambar pakai mesin yang sama dengan di game, jadi persis sama.
function Avatar({ outfit, dir, scale }: { outfit: Outfit; dir: Dir; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    drawPlayer(ctx, 20, 33, dir, false, 0, false, 0, palFromOutfit(outfit));
  }, [outfit, dir]);
  return <canvas ref={ref} width={40} height={40} style={{ width: 40 * scale, height: 40 * scale, imageRendering: 'pixelated', display: 'block' }} />;
}

function FishCanvas({ id, scale }: { id: string; scale: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const sp = SPECIES_BY_ID[id];
    const ctx = c?.getContext('2d');
    if (!c || !sp || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    drawFish(ctx, sp, c.width / 2, c.height / 2, 1);
  }, [id]);
  return <canvas ref={ref} width={FISH_W} height={FISH_H} style={{ width: FISH_W * scale, height: FISH_H * scale, imageRendering: 'pixelated' }} />;
}


// Ikon pixel art (peta karakter + palet), digambar ke canvas kecil lalu di-zoom tanpa blur.
const TROPHY = ['.oooooooooo.', 'oowyyyyyyYoo', 'oywyyyyyyYyo', 'oywyyyyyyYyo', '.oywyyyyyYo.', '..oyyyyyYo..', '...ooyyoo...', '.....oYo....', '.....oYo....', '....ooYoo...', '...oyyyYYo..', '...oooooooo.'];
const TROPHY_PAL: Record<string, string> = { o: '#5a3b1e', y: '#f5b82e', Y: '#c98512', w: '#fff3a8' };
function PixIcon({ rows, pal, k, style }: { rows: string[]; pal: Record<string, string>; k: number; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = Math.max(1, ...rows.map((r) => r.length));
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, rows.length);
    rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const c = pal[r[x]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } } });
  }, [rows, pal, w]);
  return <canvas ref={ref} width={w} height={rows.length} style={{ width: w * k, height: rows.length * k, imageRendering: 'pixelated', display: 'block', flex: 'none', ...style }} />;
}
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const ISLAND_TOTAL = 16;
// Data koleksi yang belum ada di game dipakai angka tetap (placeholder) sampai sistemnya dibuat.
type KRow = [string, string, number, number]; // [ikon, nama, dapat, total]

type IconKind = 'overall' | 'kemeja' | 'celana';
const ICON_LINE = '#14110f';
function darkenHex(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - f))));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('');
}
// Ikon pixel-art pakaian (kemeja / overall / celana) untuk kartu item di Lemari > Baju.
function ItemIcon({ kind, color, size, dim }: { kind: IconKind; color: string; size: number; dim: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 16, 16);
    ctx.imageSmoothingEnabled = false;
    const d = darkenHex(color, 0.22);
    const dd = darkenHex(color, 0.4);
    type Rc = [number, number, number, number, string];
    let rects: Rc[];
    if (kind === 'kemeja') {
      rects = [[4, 4, 8, 9, color], [2, 4, 2, 4, color], [12, 4, 2, 4, color], [2, 7, 2, 1, d], [12, 7, 2, 1, d], [6, 4, 4, 1, dd], [4, 11, 8, 2, d], [7, 5, 2, 5, d]];
    } else if (kind === 'overall') {
      rects = [[4, 6, 8, 7, color], [5, 2, 2, 5, color], [9, 2, 2, 5, color], [6, 8, 4, 2, d], [4, 12, 8, 1, dd], [5, 6, 1, 1, dd], [10, 6, 1, 1, dd]];
    } else {
      rects = [[4, 2, 8, 2, d], [4, 4, 8, 4, color], [4, 8, 3, 6, color], [9, 8, 3, 6, color], [7, 4, 2, 4, d], [4, 12, 3, 2, d], [9, 12, 3, 2, d]];
    }
    ctx.fillStyle = ICON_LINE;
    rects.forEach(([x, y, w, h]) => ctx.fillRect(x - 1, y - 1, w + 2, h + 2));
    rects.forEach(([x, y, w, h, c]) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); });
  }, [kind, color]);
  return <canvas ref={ref} width={16} height={16} style={{ width: size, height: size, imageRendering: 'pixelated', display: 'block', opacity: dim ? 0.4 : 1 }} />;
}


// Pratinjau kepala (arah depan) dengan gaya rambut tertentu, digambar dengan mesin karakter yang sama.
function HeadThumb({ outfit, k }: { outfit: Outfit; k: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.imageSmoothingEnabled = false;
    drawPlayer(ctx, 20, 33, 'down', false, 0, false, 0, palFromOutfit(outfit));
  }, [outfit]);
  // kepala ada di sekitar x 8..32, y 7..21 pada kanvas 40x40
  return (
    <div style={{ width: 24 * k, height: 15 * k, overflow: 'hidden', position: 'relative', flex: 'none' }}>
      <canvas ref={ref} width={40} height={40} style={{ position: 'absolute', left: -8 * k, top: -7 * k, width: 40 * k, height: 40 * k, imageRendering: 'pixelated' }} />
    </div>
  );
}

export default function ProfileModal(p: Props) {
  const { px, font } = p;
  const [view, setView] = useState<View>(p.initialView ?? 'profil');
  const [tab, setTab] = useState<Tab>('tubuh');
  const [dir, setDir] = useState<Dir>('down');
  const [kolTab, setKolTab] = useState('rumah');
  const lv = levelFromXp(p.xp);
  const o = p.outfit;
  const open = (need: number) => p.dev || lv.level >= need;
  const set = (patch: Partial<Outfit>) => p.onSave({ ...o, ...patch });
  const title = displayTitle(lv.level, o.ttl, p.role);
  const best = [...p.bag].sort((a, b) => b.w - a.w).slice(0, 4);
  const pct = lv.level >= MAX_LEVEL ? 100 : Math.min(100, (lv.into / Math.max(1, lv.need)) * 100);
  const styleLists = [SKINS, HAIRS, SHIRTS, TOPS, PANTS, HATS, HAT_COLORS];
  const koleksi: [string, string, number, number][] = [
    ['🎣', 'Rod', p.rods.length, RODS.length],
    ['👕', 'Gaya', styleLists.reduce((n, l) => n + l.filter((x) => open(x.lv)).length, 0), styleLists.reduce((n, l) => n + l.length, 0)],
  ];
  const avScale = Math.max(2, Math.round(px(5)));

  const card: CSSProperties = { background: '#fff8e8', border: `${px(3)}px solid ${EDGE}`, borderRadius: px(20), boxShadow: `0 ${px(3)}px 0 #e0cb97`, boxSizing: 'border-box' };
  const btn = (on = false): CSSProperties => ({ border: `${px(2.5)}px solid ${on ? '#1f5fbf' : EDGE}`, background: on ? 'linear-gradient(180deg,#3d8ef2,#2069d2)' : 'linear-gradient(180deg,#fffdf4,#f6e9c6)', color: on ? '#fff' : BROWN, borderRadius: px(14), boxShadow: `0 ${px(3)}px 0 ${on ? '#1559b8' : '#e0cb97'}`, fontFamily: font, fontWeight: 800, fontSize: px(17), padding: `${px(9)}px ${px(12)}px`, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: px(8) });
  const label = (t: string, extra?: ReactNode) => (
    <div style={{ display: 'flex', alignItems: 'center', margin: `${px(6)}px 0 ${px(2)}px`, fontSize: px(15), fontWeight: 800 }}>
      <span style={{ flex: 1 }}>{t}</span>{extra}
    </div>
  );
  const lvPill = (
    <span style={{ background: '#1f4f9a', color: '#fff', fontWeight: 800, fontSize: px(15), borderRadius: 99, padding: `${px(2)}px ${px(10)}px`, border: `${px(2)}px solid #fff` }}>Lv <span style={{ fontSize: px(19) }}>{lv.level}</span></span>
  );
  const titlePill = (
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: px(6), background: 'linear-gradient(180deg,#eef7ff,#cfe6ff)', border: `${px(2)}px solid #7fb0ea`, color: '#1f4f9a', fontWeight: 800, fontSize: px(15), borderRadius: px(99), padding: `${px(2)}px ${px(16)}px`, boxShadow: '0 2px 0 #9cc4ee' }}>✦ {title} ✦</span>
  );
  const rotate = () => setDir((d) => DIRS[(DIRS.indexOf(d) + 1) % DIRS.length]);
  const stage = (
    <button onClick={rotate} aria-label="Putar karakter" style={{ position: 'relative', border: 0, width: '100%', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', padding: `${px(10)}px 0 ${px(4)}px`, borderRadius: px(16), background: 'linear-gradient(180deg,#bfe6ff 0%,#e9f7ff 64%,#f1d994 64%,#e6c57a 100%)' }}>
      <Avatar outfit={o} dir={dir} scale={avScale} />
    </button>
  );

  // ----- swatch warna / pilihan -----
  const swatch = (key: string, color: string, on: boolean, need: number, pick: () => void) => {
    const ok = open(need);
    return (
      <button key={key} onClick={() => { if (ok) pick(); }} aria-label={ok ? 'Pilih' : `Terkunci, butuh level ${need}`} style={{ position: 'relative', width: px(66), height: px(66), padding: 0, borderRadius: px(14), cursor: ok ? 'pointer' : 'default', background: ok ? '#fffdf4' : '#e3d6b6', border: `${px(3.5)}px solid ${on ? '#1f5fbf' : EDGE}`, boxShadow: on ? '0 0 0 2px #9cc4ff' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ width: px(36), height: px(36), borderRadius: '50%', background: color, border: `${px(2)}px solid rgba(0,0,0,.28)`, opacity: ok ? 1 : 0.4 }} />
        {on && <span style={{ position: 'absolute', top: px(-7), right: px(-7), width: px(22), height: px(22), borderRadius: '50%', background: '#2f9e44', color: '#fff', fontSize: px(14), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${px(2)}px solid #fff` }}>✓</span>}
        {!ok && <span style={{ position: 'absolute', bottom: px(2), left: 0, right: 0, textAlign: 'center', fontSize: px(11), fontWeight: 800, color: '#7a6a45' }}>🔒 Lv{need}</span>}
      </button>
    );
  };
  const grid = (kids: ReactNode) => <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(10) }}>{kids}</div>;
  const itemGrid = (kids: ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${px(62)}px, 1fr))`, gap: px(8) }}>{kids}</div>;
  const itemTile = (key: string, kind: IconKind, color: string, on: boolean, need: number, pick: () => void) => {
    const ok = open(need);
    return (
      <button key={key} onClick={() => { if (ok) pick(); }} aria-label={ok ? 'Pilih' : `Terkunci, butuh level ${need}`} style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', padding: 0, borderRadius: px(14), cursor: ok ? 'pointer' : 'default', background: ok ? '#fffdf4' : '#e3d6b6', border: `${px(3.5)}px solid ${on ? '#1f5fbf' : EDGE}`, boxShadow: on ? '0 0 0 2px #9cc4ff' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <ItemIcon kind={kind} color={color} size={px(42)} dim={!ok} />
        {on && <span style={{ position: 'absolute', top: px(-7), right: px(-7), width: px(22), height: px(22), borderRadius: '50%', background: '#2f9e44', color: '#fff', fontSize: px(14), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${px(2)}px solid #fff` }}>✓</span>}
        {!ok && <span style={{ position: 'absolute', bottom: px(2), left: 0, right: 0, textAlign: 'center', fontSize: px(11), fontWeight: 800, color: '#7a6a45' }}>🔒 Lv{need}</span>}
      </button>
    );
  };
  const count = (list: { lv: number }[]) => <span style={{ fontSize: px(14), fontWeight: 800, opacity: 0.7 }}>{list.filter((x) => open(x.lv)).length}/{list.length}</span>;


  const header = (icon: ReactNode, text: string, back: () => void) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: px(16), background: 'linear-gradient(180deg,#3d8ef2,#2069d2)', padding: `${px(6)}px ${px(14)}px`, boxShadow: '0 3px 0 #1559b8', position: 'relative', zIndex: 2 }}>
      <span style={{ width: px(42), height: px(42), borderRadius: '50%', background: '#fff2d1', border: `${px(3)}px solid #fff`, boxShadow: '0 2px 0 rgba(0,0,60,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: px(26) }}>{icon}</span>
      <span style={{ color: '#fff', fontWeight: 800, fontSize: px(24), textShadow: '0 2px 0 rgba(0,0,60,0.35)' }}>{text}</span>
      <button onClick={back} aria-label="Tutup" style={{ marginLeft: 'auto', width: px(46), height: px(42), borderRadius: px(12), border: 0, background: '#e5484d', boxShadow: `0 ${px(4)}px 0 #a62a2f`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
        <svg width={px(26)} height={px(26)} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /></svg>
      </button>
    </div>
  );

  const shell = (head: ReactNode, body: ReactNode) => (
    <div onPointerDown={(e) => e.stopPropagation()} style={{ position: 'absolute', inset: 0, zIndex: 32, background: 'rgba(0,0,0,.55)', padding: px(14), boxSizing: 'border-box', fontFamily: font, color: BROWN }}>
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#fff5e1', border: `${px(4)}px solid #ead9a6`, boxShadow: `0 0 0 ${px(2)}px #c9a85a`, borderRadius: px(22), overflow: 'hidden', boxSizing: 'border-box' }}>
        {head}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: px(12), padding: `${px(12)}px ${px(14)}px`, boxSizing: 'border-box' }}>{body}</div>
      </div>
    </div>
  );

  // ----- plakat title (dipakai di Profil & Gelar) -----
    const RAR: [string, string, string, string][] = [
      ['Common', '#d8dde3', '#8d96a3', '#aeb7c2'], ['Rare', '#bfe0ff', '#4a90d9', '#7fb6ec'], ['Rare', '#bfe0ff', '#4a90d9', '#7fb6ec'],
      ['Epic', '#e4d3ff', '#8b5cd6', '#b995ee'], ['Epic', '#e4d3ff', '#8b5cd6', '#b995ee'], ['Legendary', '#ffe7a3', '#d19a1f', '#eec55a'], ['Mythic', '#ffc4c4', '#d94a4a', '#ee8a8a'],
    ];
    // tema plakat: [atas, tengah, bawah, warna teks]
    const THEME: [string, string, string, string][] = [
      ['#ffffff', '#e1e6eb', '#8f9ba8', '#2b3440'], ['#ffffff', '#d3eaff', '#5f9fd6', '#0f3b5e'], ['#ffffff', '#d3eaff', '#5f9fd6', '#0f3b5e'],
      ['#ffffff', '#eadcff', '#9a74d6', '#3b1f66'], ['#ffffff', '#eadcff', '#9a74d6', '#3b1f66'], ['#fff7d1', '#ffe08a', '#d19a1f', '#5a3a00'], ['#ffe9e9', '#ffb3b3', '#d95a5a', '#6b1414'],
    ];
    const LOCKED: [string, string, string, string] = ['#e6e6ec', '#b3b3be', '#6d6d79', '#26262e'];
    const OUT = '#1c1c2a';
    const plaque = (text: string, lock: boolean, r: number, size = 15) => {
      const th = lock ? LOCKED : THEME[Math.min(r, THEME.length - 1)];
      const ornate = lock || size >= 20;
      const h = px(size * 1.45);
      const bar: React.CSSProperties = {
        padding: `${px(size * 0.12)}px ${px(ornate ? size * 1.0 : size * 0.9)}px`, fontWeight: 900, fontSize: px(size), color: th[3], whiteSpace: 'nowrap',
        background: `linear-gradient(180deg,${th[0]} 0%,${th[1]} 55%,${th[2]} 100%)`, border: `${px(2)}px solid ${OUT}`, borderRadius: ornate ? px(3) : px(7),
        boxShadow: '0 2px 0 rgba(0,0,0,.35)', textShadow: '0 1px 0 rgba(255,255,255,.7)', position: 'relative', zIndex: 0,
      };
      if (!ornate) return <span style={bar}>{text}</span>;
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
          <svg width={h} height={h} viewBox="0 0 24 24" style={{ marginRight: -px(size * 0.4), zIndex: 1, flex: 'none' }}>
            <polygon points="12,1 23,12 12,23 1,12" fill={th[1]} stroke={OUT} strokeWidth="1.8" />
            <polygon points="12,5 14,10 19,12 14,14 12,19 10,14 5,12 10,10" fill="#fff" />
            <circle cx="12" cy="12" r="1.7" fill={th[2]} />
          </svg>
          <span style={bar}>{text}</span>
          <svg width={h * 1.15} height={h} viewBox="0 0 28 24" style={{ marginLeft: -px(size * 0.3), zIndex: 1, flex: 'none' }}>
            <path d="M2,14 L14,2 L18,6 L8,16Z" fill={th[1]} stroke={OUT} strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M4,18 L20,8 L25,12 L10,21Z" fill={th[0]} stroke={OUT} strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M9,23 L22,15 L27,19 L15,24Z" fill={th[2]} stroke={OUT} strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
        </span>
      );
    };

  // ================= PROFIL =================
  if (view === 'profil') {
    const caught = p.caught ?? {};
    const bookList = SPECIES.filter((x) => x.zone);
    const bookGot = bookList.filter((x) => (caught[x.id] || 0) > 0).length;
    const totalCaught = Object.values(caught).reduce((n, v) => n + (v || 0), 0);
    const stars = bookStats(caught, p.best ?? {}).stars;
    const zoneGot = (z: string) => SPECIES.filter((x) => x.zone === z && (caught[x.id] || 0) > 0).length;
    const zoneTot = (z: string) => SPECIES.filter((x) => x.zone === z).length;
    const islands = p.islandsVisited ?? 1;
    const unlockedTitles = TITLES.filter(([need]) => open(need)).length;
    const curTitle = Math.max(0, o.ttl >= 0 && open(TITLES[o.ttl]?.[0] ?? 99) ? o.ttl : TITLES.findIndex(([n], i) => lv.level >= n && !(TITLES[i + 1] && lv.level >= TITLES[i + 1][0])));
    const tier = p.supporterTier ?? 0;
    const badgeOn = p.badgeShown ?? true;
    const gap = px(10);
    const sec: CSSProperties = { fontSize: px(15), fontWeight: 800, color: '#7a6446', margin: `${px(4)}px 0 ${px(2)}px`, display: 'flex', alignItems: 'center', gap: px(8) };
    const heart = tier > 0 && badgeOn ? (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(3), background: '#eef0f4', border: `${px(2)}px solid #3b3f4a`, color: '#2b2f3a', fontWeight: 900, fontSize: px(12), borderRadius: 99, padding: `0 ${px(7)}px`, lineHeight: 1.35, flex: 'none' }}>♥<span>{ROMAN[Math.min(tier, 10)]}</span></span>
    ) : null;
    const chip = (icon: ReactNode, v: string, key: string) => (
      <div key={key} style={{ ...card, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: px(10), padding: `${px(10)}px ${px(6)}px`, fontWeight: 800, fontSize: px(22), borderRadius: px(18) }}>
        {icon}<span>{v}</span>
      </div>
    );
    const seg = (on: boolean, text: string, pick: () => void) => (
      <button onClick={pick} style={{ flex: 1, border: 0, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: px(15), borderRadius: px(12), padding: `${px(8)}px 0`, background: on ? '#fff' : 'transparent', color: on ? '#1f4f9a' : '#7a6446', boxShadow: on ? '0 2px 0 rgba(120,90,30,.18)' : 'none' }}>{text}</button>
    );
    const KOL_TABS: [string, string, string][] = [['rumah', 'palm', 'Rumah'], ['karang', 'coral', 'Karang'], ['shinobi', 'band', 'Shinobi'], ['manji', 'hood', 'Manji Gang'], ['xmas', 'gift', 'Christmas']];
    const gayaGot = styleLists.reduce((n, l) => n + l.filter((x) => open(x.lv)).length, 0);
    const gayaTot = styleLists.reduce((n, l) => n + l.length, 0);
    // [kiri[], kanan[]] per tab; baris dengan dapat = -1 diisi data asli
    const rodRow: KRow = ['rod', 'Rod', p.rods.length, RODS.length];
    const kol: Record<string, [KRow[], KRow[]]> = {
      rumah: [[['pond', 'Kolam', zoneGot('kolam'), zoneTot('kolam')], ['whale', 'Laut Dalam', 0, 21], ['star', 'Musiman', 5, 6], rodRow, ['palm', 'Pulau', Math.min(islands, ISLAND_TOTAL), ISLAND_TOTAL]],
        [['wave', 'Laut', zoneGot('raksasa'), zoneTot('raksasa')], ['orb', 'Mitos', 0, 4], ['chest', 'Barang', 8, 8], ['shirt', 'Gaya', gayaGot, gayaTot]]],
      karang: [[['pond', 'Laguna', 6, 12], ['whale', 'Palung', 5, 12], ['star', 'Musiman', 5, 6], rodRow, ['palm', 'Pulau', Math.min(islands, ISLAND_TOTAL), ISLAND_TOTAL]],
        [['coral', 'Terumbu', 1, 13], ['orb', 'Mitos', 0, 4], ['chest', 'Barang', 0, 8], ['shirt', 'Gaya', gayaGot, gayaTot]]],
      shinobi: [[['pond', 'Sungai Bayangan', 0, 12], ['whale', 'Gua Senyap', 0, 11], ['star', 'Musiman', 5, 6], rodRow, ['palm', 'Pulau', Math.min(islands, ISLAND_TOTAL), ISLAND_TOTAL]],
        [['band', 'Dojo Tersembunyi', 0, 12], ['orb', 'Mitos', 0, 4], ['chest', 'Barang', 0, 8], ['shirt', 'Gaya', gayaGot, gayaTot]]],
      manji: [[['pond', 'Kali Kolong Layang', 0, 12], ['whale', 'Kanal Lewat Tengah Malam', 0, 11], ['star', 'Musiman', 5, 6], rodRow, ['palm', 'Pulau', Math.min(islands, ISLAND_TOTAL), ISLAND_TOTAL]],
        [['hood', 'Dermaga Salah Parkir', 0, 12], ['orb', 'Mitos', 0, 4], ['chest', 'Barang', 8, 8], ['shirt', 'Gaya', gayaGot, gayaTot]]],
      xmas: [[['pond', 'Kolam Kalang Kus', 0, 12], ['whale', 'Palung Hitung Mundur', 0, 11], ['star', 'Musiman', 5, 6], rodRow, ['palm', 'Pulau', Math.min(islands, ISLAND_TOTAL), ISLAND_TOTAL]],
        [['gift', 'Teluk Salah Kirim', 0, 12], ['orb', 'Mitos', 0, 4], ['chest', 'Barang', 0, 8], ['shirt', 'Gaya', gayaGot, gayaTot]]],
    };
    const rowIcon = (k: string) => {
      if (k === 'rod') return <span style={{ fontSize: px(22), width: px(36), textAlign: 'center', flex: 'none' }}>🎣</span>;
      if (k === 'shirt') return <ItemIcon kind="kemeja" color="#2f9bd0" size={px(32)} dim={false} />;
      return <PixIcon rows={ICONS[k] || []} pal={ICON_PAL} k={Math.max(1, px(2))} />;
    };
    const krow = ([ic, nm, got, tot]: KRow) => {
      const full = got >= tot && tot > 0;
      const wide = nm === 'Gaya';
      return (
        <div key={nm} style={{ display: 'flex', alignItems: 'center', gap: px(10), minHeight: px(40) }}>
          <span style={{ width: px(36), display: 'flex', justifyContent: 'center', flex: 'none' }}>{rowIcon(ic)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: px(15), fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nm}</div>
            <div style={{ height: px(8), borderRadius: 99, background: '#eadfc4', overflow: 'hidden', marginTop: px(2), width: wide ? '82%' : '100%' }}>
              <div style={{ width: Math.min(100, (got / Math.max(1, tot)) * 100) + '%', height: '100%', background: full ? '#3b8a45' : '#1f6fd0', borderRadius: 99 }} />
            </div>
          </div>
          <span style={{ fontSize: px(15), fontWeight: 800, color: full ? '#2f8a3c' : BROWN, flex: 'none', alignSelf: 'flex-start', marginTop: px(2) }}>{formatNum(got)}/{formatNum(tot)}</span>
        </div>
      );
    };
    const sel = kolTab;
    const [colL, colR] = kol[sel] ?? kol.rumah;
    const fishBig = SPECIES_BY_ID['sirapmerah'] ? 'sirapmerah' : SPECIES[0].id;
    return shell(
      header(<PixIcon rows={TROPHY} pal={TROPHY_PAL} k={Math.max(1, px(2.4))} />, 'Profil', p.onClose),
      <div style={{ flex: 1, minWidth: 0, minHeight: 0, overflowY: 'auto', display: 'flex', gap: px(14), alignItems: 'flex-start' }}>
        {/* ===== kolom kiri: kartu pemain ===== */}
        <div style={{ ...card, width: '25.5%', flex: 'none', padding: px(10), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(6) }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <button onClick={rotate} aria-label="Putar karakter" style={{ position: 'relative', border: `${px(2.5)}px solid #e9d9ae`, width: '100%', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', padding: `${px(14)}px 0 ${px(6)}px`, borderRadius: px(18), overflow: 'hidden', boxSizing: 'border-box', background: 'radial-gradient(ellipse 120% 42% at 50% 122%, #f0d596 0 64%, transparent 66%), linear-gradient(180deg,#b4dbf5 0%,#e3f2fb 100%)' }}>
              <Avatar outfit={o} dir={dir} scale={avScale} />
            </button>
            <span style={{ position: 'absolute', top: px(8), left: px(8) }}>{lvPill}</span>
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="" referrerPolicy="no-referrer" style={{ position: 'absolute', top: px(8), right: px(8), width: px(38), height: px(38), borderRadius: '50%', objectFit: 'cover', border: `${px(2.5)}px solid #fff`, boxShadow: '0 2px 0 rgba(0,0,0,.25)' }} />
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: px(6), maxWidth: '100%', marginTop: px(4) }}>
            <span style={{ fontSize: px(22), fontWeight: 800, lineHeight: 1.15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            {heart}
          </div>
          {plaque(title, false, curTitle, 20)}
          {p.clan ? (
            <div style={{ display: 'flex', alignItems: 'center', margin: `${px(4)}px 0 ${px(2)}px`, maxWidth: '100%' }}>
              <span style={{ position: 'relative', width: px(44), height: px(44), borderRadius: '50%', background: '#3a3733', border: `${px(3)}px solid #ead9a6`, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, flex: 'none' }}>
                <svg width={px(22)} height={px(24)} viewBox="0 0 22 24"><path d="M11 1l9 3v8c0 5-4 9-9 11C6 21 2 17 2 12V4z" fill="#f2c14e" stroke="#8a5a10" strokeWidth="1.6" /><path d="M11 6l1.8 4.2 4.2.4-3.2 2.8 1 4.2L11 15.3 7.2 17.6l1-4.2L5 10.6l4.2-.4z" fill="#fff3c4" /></svg>
                <svg width={px(26)} height={px(14)} viewBox="0 0 26 14" style={{ position: 'absolute', top: px(-14), left: '50%', transform: 'translateX(-50%)' }}><path d="M2 12L1 3l6 4 6-6 6 6 6-4-1 9z" fill="#f2b632" stroke="#8a5a10" strokeWidth="1.3" strokeLinejoin="round" /></svg>
              </span>
              <span style={{ marginLeft: -px(20), paddingLeft: px(26), paddingRight: px(18), height: px(30), display: 'flex', alignItems: 'center', fontWeight: 900, fontSize: px(17), background: 'linear-gradient(90deg,#f4f3ef,#d9d6cd)', clipPath: 'polygon(0 0, 88% 0, 100% 50%, 88% 100%, 0 100%)', color: '#3a342c', boxSizing: 'border-box' }}>{p.clan.tag}</span>
              <span style={{ marginLeft: px(10), fontWeight: 800, fontSize: px(16), minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.clan.name}</span>
            </div>
          ) : null}
          <div style={{ width: '100%', height: px(12), borderRadius: 99, background: '#eadfc4', overflow: 'hidden', marginTop: px(4), border: `${px(1.5)}px solid #d9c690`, boxSizing: 'border-box' }}>
            <div style={{ width: pct + '%', height: '100%', background: 'linear-gradient(180deg,#7be06a,#3fb84a)' }} />
          </div>
          <div style={{ fontSize: px(14), fontWeight: 800, opacity: 0.8, marginBottom: px(4) }}>{lv.level >= MAX_LEVEL ? 'Level maksimal' : `${formatNum(lv.into)}/${formatNum(lv.need)} XP`}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(8), width: '100%' }}>
            <button onClick={() => setView('lemari')} style={{ ...btn(), width: `calc(50% - ${px(4)}px)`, padding: `${px(9)}px 0` }}><span style={{ display: 'inline-flex', marginRight: px(6) }}><ItemIcon kind="kemeja" color="#2f9bd0" size={px(26)} dim={false} /></span>Lemari</button>
            <button onClick={() => setView('title')} style={{ ...btn(), width: `calc(50% - ${px(4)}px)`, padding: `${px(9)}px 0` }}><span style={{ display: 'inline-flex', marginRight: px(6) }}><PixIcon rows={TROPHY} pal={TROPHY_PAL} k={Math.max(1, px(2))} /></span>Title</button>
            <button onClick={() => p.onUpStats?.()} style={{ ...btn(), position: 'relative', width: `calc(50% - ${px(4)}px)`, padding: `${px(9)}px 0` }}>
              <span style={{ fontSize: px(20), marginRight: px(6) }}>⚔️</span>Up Stats
              {p.upStatsNew ? <span style={{ position: 'absolute', top: px(-8), right: px(-6), width: px(18), height: px(18), borderRadius: '50%', background: '#ee4b4b', border: `${px(3)}px solid #fff`, boxShadow: '0 1px 0 rgba(0,0,0,.25)', boxSizing: 'border-box' }} /> : null}
            </button>
          </div>
        </div>

        {/* ===== kolom kanan ===== */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: px(8) }}>
          <div style={{ display: 'flex', gap }}>
            {chip(<PixIcon rows={ICONS.book || []} pal={ICON_PAL} k={Math.max(1, px(2))} />, `${bookGot}/${bookList.length}`, 'book')}
            {chip(<FishCanvas id={fishBig} scale={Math.max(1, px(1.3))} />, formatNum(totalCaught), 'fish')}
            {chip(<PixIcon rows={ICONS.star || []} pal={ICON_PAL} k={Math.max(1, px(2))} />, formatNum(stars), 'star')}
            {chip(<PixIcon rows={ICONS.palm || []} pal={ICON_PAL} k={Math.max(1, px(2))} />, formatNum(islands), 'isl')}
          </div>

          <div style={sec}>Pendukung Wibuku</div>
          <div style={{ ...card, padding: `${px(12)}px ${px(18)}px`, borderRadius: px(18), display: 'flex', flexDirection: 'column', gap: px(8) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: px(10), fontWeight: 800, fontSize: px(19) }}>
              {tier > 0 ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(3), background: '#eef0f4', border: `${px(2)}px solid #3b3f4a`, color: '#2b2f3a', fontWeight: 900, fontSize: px(13), borderRadius: 99, padding: `0 ${px(8)}px`, lineHeight: 1.35 }}>♥<span>{ROMAN[Math.min(tier, 10)]}</span></span> : null}
              <span>{tier > 0 ? `Pendukung Wibuku ${ROMAN[Math.min(tier, 10)]}` : 'Belum jadi Pendukung'}</span>
            </div>
            <div style={{ height: px(13), borderRadius: 99, background: '#ece3cf', overflow: 'hidden' }}>
              <div style={{ width: Math.max(0, Math.min(100, p.supporterPct ?? 0)) + '%', height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#ffb454,#f59aa8 55%,#dc8ff0)' }} />
            </div>
            <div style={{ fontSize: px(15), fontWeight: 700, color: '#7a6446' }}>{p.supporterLeft ?? 'Dukung Wibuku lewat halaman Premium'}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: px(14) }}>
              <span style={{ fontSize: px(15), fontWeight: 800, color: '#7a6446' }}>Lencana</span>
              <div style={{ flex: 1, display: 'flex', background: '#efe4cc', borderRadius: px(14), padding: px(3) }}>
                {seg(badgeOn, 'Tampil', () => p.onToggleBadge?.(true))}
                {seg(!badgeOn, 'Sembunyi', () => p.onToggleBadge?.(false))}
              </div>
            </div>
          </div>

          <div style={sec}>Ikan terbaik</div>
          {best.length === 0 ? (
            <div style={{ ...card, padding: px(18), textAlign: 'center', fontWeight: 700, opacity: 0.7, fontSize: px(16) }}>Tas masih kosong. Tangkap ikan dulu!</div>
          ) : (
            <div style={{ display: 'flex', gap: px(10) }}>
              {best.map((b, i) => {
                const sp = SPECIES_BY_ID[b.s];
                if (!sp) return null;
                const col = RARITY[sp.rarity].color;
                return (
                  <div key={b.id} style={{ ...card, flex: 1, minWidth: 0, padding: px(8), borderColor: col, textAlign: 'center', position: 'relative' }}>
                    {i === 0 && <span style={{ position: 'absolute', top: px(-9), left: '50%', transform: 'translateX(-50%)', background: '#1f4f9a', color: '#fff', fontSize: px(12), fontWeight: 800, borderRadius: 99, padding: `0 ${px(10)}px`, whiteSpace: 'nowrap' }}>Terberat</span>}
                    <div style={{ background: '#16386b', borderRadius: px(12), height: px(76), display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: px(5) }}>
                      <FishCanvas id={sp.id} scale={Math.max(1, px(2.2))} />
                    </div>
                    <div style={{ fontSize: px(15), fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sp.name}</div>
                    <div style={{ fontSize: px(14), fontWeight: 700, opacity: 0.75 }}>{formatWeight(b.w)}</div>
                  </div>
                );
              })}
            </div>
          )}

          <div style={sec}>Koleksi</div>
          <div style={{ display: 'flex', gap: px(10), flexWrap: 'wrap' }}>
            {KOL_TABS.map(([k, ic, nm]) => {
              const on = sel === k;
              return (
                <button key={k} onClick={() => setKolTab(k)} style={{ ...btn(on), display: 'inline-flex', alignItems: 'center', gap: px(8), padding: `${px(6)}px ${px(14)}px`, fontSize: px(16), borderRadius: px(16), width: 'auto' }}>
                  <PixIcon rows={ICONS[ic] || []} pal={ICON_PAL} k={Math.max(1, px(2))} />{nm}
                </button>
              );
            })}
          </div>
          <div style={{ ...card, padding: `${px(10)}px ${px(16)}px`, borderRadius: px(18), display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: px(28), alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: px(6) }}>{colL.map(krow)}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: px(6) }}>{colR.map(krow)}</div>
          </div>

          <div style={sec}>Title<span style={{ background: '#f1e5c8', borderRadius: 99, padding: `${px(1)}px ${px(10)}px`, fontSize: px(13), fontWeight: 800, color: '#7a6446' }}>{unlockedTitles}/{TITLES.length}</span></div>
          <div style={{ ...card, padding: `${px(10)}px ${px(14)}px`, borderRadius: px(18), display: 'flex', flexWrap: 'wrap', gap: `${px(8)}px ${px(10)}px` }}>
            {TITLES.map(([need, text], i) => (open(need) ? <span key={text}>{plaque(text, false, i, 13)}</span> : null))}
          </div>
          <div style={{ height: px(6), flex: 'none' }} />
        </div>
      </div>,
    );
  }

  // ================= GELAR (Title) =================
  if (view === 'title') {
    const idx = o.ttl >= 0 && lv.level >= (TITLES[o.ttl]?.[0] ?? 99) ? o.ttl : TITLES.findIndex(([n], i) => lv.level >= n && !(TITLES[i + 1] && lv.level >= TITLES[i + 1][0]));
    const cur = Math.max(0, idx);
    const gcard = (key: string, text: string, need: number, rIdx: number, desc: string, on: boolean, pick: () => void) => {
      const ok = open(need);
      const pct2 = Math.min(100, (lv.level / Math.max(1, need)) * 100);
      return (
        <button key={key} onClick={() => { if (ok) pick(); }} style={{ background: '#f7ebcc', border: `${px(3)}px solid ${on ? '#1f5fbf' : 'transparent'}`, borderRadius: px(18), padding: `${px(12)}px ${px(12)}px`, minHeight: px(96), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: ok ? 'center' : 'flex-start', gap: px(7), cursor: ok ? 'pointer' : 'default', fontFamily: font, color: BROWN, boxSizing: 'border-box' }}>
          {plaque(text, !ok, rIdx, ok ? 13 : 15)}
          {!ok && (
            <>
              <span style={{ display: 'flex', alignItems: 'flex-start', gap: px(5), fontSize: px(13), fontWeight: 700, textAlign: 'center', lineHeight: 1.25 }}>
                <span style={{ fontSize: px(12) }}>🔒</span><span>{desc}</span>
              </span>
              <span style={{ width: '100%', display: 'flex', alignItems: 'center', gap: px(8), marginTop: 'auto' }}>
                <span style={{ flex: 1, height: px(6), borderRadius: 99, background: '#e6d8b0', overflow: 'hidden' }}>
                  <span style={{ display: 'block', width: pct2 + '%', height: '100%', background: '#1f6fd0', borderRadius: 99 }} />
                </span>
                <span style={{ fontSize: px(12), fontWeight: 800, opacity: 0.75 }}>{lv.level}/{need}</span>
              </span>
            </>
          )}
        </button>
      );
    };
    return shell(
      header(<PixIcon rows={TROPHY} pal={TROPHY_PAL} k={Math.max(1, px(2.4))} />, 'Gelar', () => setView('profil')),
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: px(12) }}>
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: px(24), padding: `${px(14)}px ${px(22)}px`, borderRadius: px(18), background: 'linear-gradient(180deg,#17407f,#0e2a5a)', border: `${px(2)}px solid #0b2350`, boxShadow: '0 3px 0 #0b2350', color: '#fff' }}>
          {plaque(title, false, cur, 24)}
          <div style={{ display: 'flex', flexDirection: 'column', gap: px(4) }}>
            <span style={{ fontSize: px(18), fontWeight: 800, color: '#d9c8ff' }}>{RAR[Math.min(cur, RAR.length - 1)][0]}</span>
            <span style={{ fontSize: px(16), fontWeight: 800 }}>✓ Dipakai</span>
            <span style={{ fontSize: px(15), fontWeight: 700 }}>{o.ttl < 0 ? 'Otomatis sesuai level' : `Capai Level ${TITLES[cur][0]}`}</span>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: px(12), alignContent: 'start', paddingRight: px(4) }}>
          {gcard('auto', 'Otomatis', 1, 0, 'Gelar mengikuti level kamu', o.ttl < 0, () => set({ ttl: -1 }))}
          {TITLES.map(([need, text], i) => gcard(text, text, need, i, `Capai Level ${need}`, o.ttl === i && lv.level >= need, () => set({ ttl: i })))}
        </div>
      </div>,
    );
  }

  // ================= LEMARI =================
  const LM_TABS: [Tab, ReactNode, string][] = [
    ['tubuh', <span key="a" style={{ fontSize: px(26) }}>🙂</span>, 'Tubuh'],
    ['baju', <span key="b" style={{ display: 'flex' }}><ItemIcon kind="kemeja" color="#2f9bd0" size={px(30)} dim={false} /></span>, 'Baju'],
    ['topi', <span key="c" style={{ fontSize: px(26) }}>👒</span>, 'Topi'],
    ['kacamata', <span key="d" style={{ fontSize: px(26) }}>🕶️</span>, 'Kacamata'],
    ['punggung', <span key="e" style={{ fontSize: px(26) }}>🪽</span>, 'Punggung'],
    ['pet', <span key="f" style={{ fontSize: px(26) }}>🐾</span>, 'Pet'],
  ];
  const RAR_COL: Record<string, string> = { Common: '#4d5d78', Rare: '#2468c8', Epic: '#7c4fd0' };
  const tileBox = (on: boolean, ok: boolean): CSSProperties => ({
    position: 'relative', width: '100%', aspectRatio: '1 / 1', padding: 0, cursor: ok ? 'pointer' : 'default', fontFamily: 'inherit',
    display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'border-box', borderRadius: px(18),
    border: `${px(on ? 4 : 3)}px solid ${on ? '#0f4a9a' : '#ead9b0'}`,
    background: on ? '#e4f0ff' : ok ? '#fffdf6' : '#e3d9c6',
    boxShadow: on ? 'none' : `0 ${px(3)}px 0 #e6d3a2`,
  });
  const checkBadge = (
    <span style={{ position: 'absolute', top: px(-6), right: px(-6), width: px(26), height: px(26), borderRadius: '50%', background: '#2f8f3f', color: '#fff', border: `${px(2)}px solid #fff`, boxSizing: 'border-box', fontSize: px(15), fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</span>
  );
  const lockBadge = (
    <span style={{ position: 'absolute', right: px(5), bottom: px(4), fontSize: px(13) }} title="Terkunci">🔒</span>
  );
  const lmGrid = (kids: ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: px(10) }}>{kids}</div>;
  const lmLabel = (t: string, right?: ReactNode) => (
    <div style={{ display: 'flex', alignItems: 'center', margin: `${px(12)}px 0 ${px(8)}px`, fontSize: px(16), fontWeight: 800, color: '#7a6446' }}>
      <span style={{ flex: 1 }}>{t}</span>{right}
    </div>
  );
  const cnt = (list: { lv: number }[]) => <span style={{ fontSize: px(14), fontWeight: 800, color: '#9a8260' }}>{list.filter((x) => open(x.lv)).length}/{list.length}</span>;
  const colorTile = (key: string, color: string, on: boolean, need: number, pick: () => void) => {
    const ok = open(need);
    return (
      <button key={key} onClick={() => { if (ok) pick(); }} aria-label={ok ? 'Pilih' : `Terkunci, butuh level ${need}`} style={tileBox(on, ok)}>
        <span style={{ width: '40%', aspectRatio: '1 / 1', borderRadius: '50%', background: color, border: `${px(2.5)}px solid rgba(0,0,0,.22)`, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.12)', opacity: ok ? 1 : 0.4 }} />
        {on && checkBadge}
        {!ok && lockBadge}
      </button>
    );
  };
  const curStyle = HAIR_STYLES[o.hs] ?? HAIR_STYLES[0];
  const curLim = o.limited > 0 ? LIMITED_OUTFITS[o.limited - 1] : null;
  const bon = p.bonus ?? curLim?.bonus ?? null; // bonus baju limited yang sedang dipakai
  const limOwned = (key: string) => p.dev || (p.limitedOwned ?? []).includes(key);
  // Gaya (Gacha Gaya): terkunci sampai didapat dari peti; akun Developer membuka semuanya
  const gayaHave = (id: string) => p.dev || (p.gayaOwned ?? []).includes(id);
  const gayaAnyColor = (key: string, n: number) => Array.from({ length: n }, (_, c) => c).find((c) => gayaHave(n > 1 ? `${key}.${c}` : key));
  const curGaya = o.gy > 0 ? GAYA_STYLES[o.gy - 1] : null;
  const gayaOpenCount = GAYA_STYLES.filter((g) => gayaAnyColor(g.key, gayaColorCount(g)) !== undefined).length;
  const GAYA_RAR: Record<string, string> = { Epic: '#7c4fd0', Rare: '#2468c8', Common: '#4d5d78' };
  const gayaBadge = (k: GayaBadgeKind) => (
    <span style={{ position: 'absolute', top: px(-7), left: px(-7), width: px(30), height: px(30), borderRadius: '50%', background: '#fff3cf', border: `${px(2.5)}px solid #d9a032`, boxSizing: 'border-box', fontSize: px(14), fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2f6fd0' }}>
      {k === 'luck' ? '🍀' : k === 'night' ? '🌙' : k === 'fish' ? '🐟' : k === 'mut' ? '✨' : 'XP'}
    </span>
  );
  const LIM_COL: Record<string, string> = { Mythic: '#d6337f', Legendary: '#b8860b' };
  const statBadge = (
    <span style={{ position: 'absolute', top: px(-7), left: px(-7), width: px(30), height: px(30), borderRadius: '50%', background: '#fff3cf', border: `${px(2.5)}px solid #d9a032`, boxSizing: 'border-box', fontSize: px(15), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🍀</span>
  );
  const soon = (t: string) => (
    <div style={{ ...card, padding: px(24), textAlign: 'center', fontWeight: 800, fontSize: px(17), color: '#8a6d4a', marginTop: px(6) }}>{t} segera hadir</div>
  );
  const bonusChip = (icon: ReactNode, v: string) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(4), background: '#dfeaf6', borderRadius: 99, padding: `${px(3)}px ${px(9)}px`, fontWeight: 800, fontSize: px(13), color: '#1d6b3a', whiteSpace: 'nowrap' }}>{icon}{v}</span>
  );
  const lmScroll = `.lm-scroll{scrollbar-width:thin;scrollbar-color:#cdbb92 transparent}.lm-scroll::-webkit-scrollbar{width:${px(8)}px}.lm-scroll::-webkit-scrollbar-thumb{background:#cdbb92;border-radius:99px}.lm-scroll::-webkit-scrollbar-track{background:transparent}`;

  return shell(
    header(<ItemIcon kind="kemeja" color="#2f9bd0" size={px(32)} dim={false} />, 'Lemari', () => (p.initialView === 'lemari' ? p.onClose() : setView('profil'))),
    <>
      <style>{lmScroll}</style>
      {/* sidebar tab */}
      <div style={{ ...card, width: '17.4%', flex: 'none', padding: px(8), display: 'flex', flexDirection: 'column', gap: px(4), borderRadius: px(22), overflowY: 'auto', boxShadow: 'none' }}>
        {LM_TABS.map(([k, ic, t]) => {
          const on = tab === k;
          return (
            <button key={k} onClick={() => setTab(k)} style={{ display: 'flex', alignItems: 'center', gap: px(12), flex: 1, minHeight: px(54), border: 0, cursor: 'pointer', fontFamily: 'inherit', fontWeight: 800, fontSize: px(18), borderRadius: px(16), padding: `0 ${px(12)}px`, textAlign: 'left',
              background: on ? 'linear-gradient(180deg,#1a78e6,#0a56c2)' : 'transparent', color: on ? '#fff' : BROWN, boxShadow: on ? `0 ${px(4)}px 0 #083f8f` : 'none' }}>
              <span style={{ width: px(34), display: 'flex', justifyContent: 'center', flex: 'none' }}>{ic}</span>{t}
            </button>
          );
        })}
      </div>
      {/* karakter */}
      <div style={{ ...card, width: '25.4%', flex: 'none', padding: px(12), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(8), borderRadius: px(22), background: 'linear-gradient(180deg,#fcf1d8,#f5e5bf)' }}>
        <button onClick={rotate} aria-label="Putar karakter" style={{ flex: 1, minHeight: 0, width: '100%', border: 0, cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', background: 'radial-gradient(ellipse 55% 45% at 50% 55%, rgba(255,200,170,.55), transparent 70%)' }}>
          <Avatar outfit={o} dir={dir} scale={Math.max(2, Math.round(px(6)))} />
        </button>
        <div style={{ fontSize: px(20), fontWeight: 800, textAlign: 'center', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
        {bon ? (
          <div style={{ display: 'flex', gap: px(6), flexWrap: 'wrap', justifyContent: 'center' }}>
            {bonusChip(<span style={{ fontSize: px(15) }}>🍀</span>, `+${bon.luck}%`)}
            {bonusChip(<span style={{ background: '#2f6fd0', color: '#fff', fontSize: px(9), fontWeight: 900, borderRadius: px(4), padding: `0 ${px(3)}px` }}>XP</span>, `+${bon.xp}%`)}
            {bonusChip(<span style={{ fontSize: px(14) }}>💎</span>, `+${bon.gem}%`)}
          </div>
        ) : null}
        <button onClick={() => p.onSave(randomOutfit(lv.level, p.dev, o))} style={{ ...btn(), width: '100%', padding: `${px(12)}px 0`, fontSize: px(17), borderRadius: px(16) }}>Cari gaya baru</button>
      </div>
      {/* isi tab */}
      <div className="lm-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', paddingRight: px(10) }}>
        {tab === 'tubuh' && (
          <>
            {lmLabel('Warna kulit')}
            {lmGrid(SKINS.map((s, i) => colorTile('s' + i, s.c, o.skin === i, s.lv, () => set({ skin: i }))))}
            {lmLabel('Warna rambut', cnt(HAIRS))}
            {lmGrid(HAIRS.map((s, i) => colorTile('h' + i, s.c, o.hair === i, s.lv, () => set({ hair: i }))))}
            {lmLabel('Rambut cowok', cnt(HAIR_STYLES))}
            {lmGrid(HAIR_STYLES.map((h, i) => {
              const ok = open(h.lv);
              const on = o.hs === i;
              return (
                <button key={h.n} onClick={() => { if (ok) set({ hs: i }); }} aria-label={ok ? h.n : `Terkunci, butuh level ${h.lv}`} style={tileBox(on, ok)}>
                  <span style={{ opacity: ok ? 1 : 0.45, display: 'flex' }}><HeadThumb outfit={{ ...o, hs: i }} k={Math.max(2, Math.round(px(3.2)))} /></span>
                  {on && checkBadge}
                  {!ok && lockBadge}
                </button>
              );
            }))}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: px(10), margin: `${px(10)}px 0 ${px(14)}px`, fontWeight: 800, fontSize: px(17) }}>
              <span>{curStyle.n}</span>
              <span style={{ fontSize: px(14), color: RAR_COL[curStyle.r] }}>{curStyle.r}</span>
              <span style={{ fontSize: px(15), color: '#2f8f3f' }}>✓ Dipakai</span>
            </div>
          </>
        )}
        {tab === 'baju' && (
          <>
            {lmLabel('Baju limited', <span style={{ fontSize: px(14), fontWeight: 800, color: '#9a8260' }}>{LIMITED_OUTFITS.filter((l) => limOwned(l.key)).length}/{LIMITED_OUTFITS.length}</span>)}
            {lmGrid(LIMITED_OUTFITS.map((l, i) => {
              const ok = limOwned(l.key);
              const on = o.limited === i + 1;
              return (
                <button key={l.key} onClick={() => { if (ok) set({ limited: on ? 0 : i + 1, gy: 0 }); }} aria-label={ok ? l.name : `Terkunci, ${l.name}`} style={tileBox(on, ok)}>
                  <span style={{ opacity: ok ? 1 : 0.45, display: 'flex' }}><Sprite k={l.key as SpriteKey} size={px(54)} /></span>
                  {statBadge}
                  {on && checkBadge}
                  {!ok && lockBadge}
                </button>
              );
            }))}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: px(10), margin: `${px(10)}px 0 ${px(4)}px`, fontWeight: 800, fontSize: px(17) }}>
              <span>{curLim ? curLim.name : 'Baju limited belum dipakai'}</span>
              {curLim && <span style={{ fontSize: px(14), color: LIM_COL[curLim.rarity] }}>{curLim.rarity}</span>}
              {curLim && <span style={{ fontSize: px(15), color: '#2f8f3f' }}>✓ Dipakai</span>}
            </div>
            {!(p.limitedOwned ?? []).length && !p.dev && <div style={{ fontSize: px(14), fontWeight: 700, color: '#8a6d4a' }}>Belum punya baju limited. Buka peti di Toko &gt; Baju Limited atau Gacha Natal.</div>}
          </>
        )}
        {tab === 'baju' && (
          <>
            {lmLabel('Gaya', <span style={{ fontSize: px(14), fontWeight: 800, color: '#9a8260' }}>{gayaOpenCount}/{GAYA_STYLES.length}</span>)}
            {lmGrid(GAYA_STYLES.map((g, i) => {
              const n = gayaColorCount(g);
              const first = gayaAnyColor(g.key, n);
              const ok = first !== undefined;
              const on = o.gy === i + 1 && o.limited === 0;
              return (
                <button key={g.key} onClick={() => { if (ok) set(on ? { gy: 0 } : { gy: i + 1, gc: o.gy === i + 1 ? o.gc : (g.colors ? first : 0), limited: 0 }); }} aria-label={ok ? g.name : `Terkunci, ${g.name}`} style={tileBox(on, ok)}>
                  <GayaIcon shape={g.shape} color={g.colors ? gayaMainColor(g, ok ? (first as number) : 0) : g.main} accent={g.accent} pants={gayaPants(g, g.colors ? gayaMainColor(g, ok ? (first as number) : 0) : g.main)} size={px(48)} dim={!ok} />
                  {g.badge && gayaBadge(g.badge)}
                  {on && checkBadge}
                  {!ok && lockBadge}
                </button>
              );
            }))}
            {curGaya && o.limited === 0 && curGaya.colors && (
              <>
                {lmLabel('Warna', <span style={{ fontSize: px(14), fontWeight: 800, color: '#9a8260' }}>{GAYA_COLORS.filter((_, c) => gayaHave(`${curGaya.key}.${c}`)).length}/{GAYA_COLORS.length}</span>)}
                {lmGrid(GAYA_COLORS.map((c, ci) => {
                  const ok = gayaHave(`${curGaya.key}.${ci}`);
                  const on = o.gc === ci;
                  return (
                    <button key={c.n} onClick={() => { if (ok) set({ gc: ci }); }} aria-label={ok ? c.n : `Terkunci, ${c.n}`} style={tileBox(on, ok)}>
                      <span style={{ width: '40%', aspectRatio: '1 / 1', borderRadius: '50%', background: c.c, border: `${px(2.5)}px solid rgba(0,0,0,.22)`, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.12)', opacity: ok ? 1 : 0.4 }} />
                      {on && checkBadge}
                      {!ok && lockBadge}
                    </button>
                  );
                }))}
              </>
            )}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: px(10), margin: `${px(10)}px 0 ${px(4)}px`, fontWeight: 800, fontSize: px(17) }}>
              <span>{curGaya && o.limited === 0 ? `${curGaya.name}${curGaya.colors ? ` (${GAYA_COLORS[o.gc]?.n ?? ''})` : ''}` : 'Gaya belum dipakai'}</span>
              {curGaya && o.limited === 0 && <span style={{ fontSize: px(14), color: GAYA_RAR[curGaya.rarity] }}>{curGaya.rarity}</span>}
              {curGaya && o.limited === 0 && <span style={{ fontSize: px(15), color: '#2f8f3f' }}>✓ Dipakai</span>}
            </div>
            {!(p.gayaOwned ?? []).some((id) => parseGayaId(id)) && !p.dev && <div style={{ fontSize: px(14), fontWeight: 700, color: '#8a6d4a' }}>Gaya masih terkunci. Buka peti di Toko &gt; Gacha Gaya untuk mendapatkannya.</div>}
          </>
        )}
        {tab === 'topi' && soon('Topi')}
        {tab === 'kacamata' && soon('Kacamata')}
        {tab === 'punggung' && soon('Punggung')}
        {tab === 'pet' && soon('Pet')}
      </div>
    </>,
  );
}
