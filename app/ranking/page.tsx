"use client";

import { Suspense, memo, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Roboto } from 'next/font/google';
import { useUserStats } from '@/lib/store';
import { currentSeason, RANKS, rankFor, fmt, fmtC, targetsFor, POINTS_PER_CHAPTER, NIGHT_BONUS, DAILY_BONUS } from '@/lib/season';
import { fetchTop, pushSeasonScore, getUser, getFirebase } from '@/lib/leaderboard';
import PremiumName from '@/components/PremiumName';
import WallpaperVideo from '@/components/WallpaperVideo';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import { WALLPAPER_CATALOG, RARITY_STYLE, wpBg } from '@/lib/wallpapers';
import { isPremiumRole } from '@/lib/premium';
import { formatShortId } from '@/lib/utils';

// Ukuran mengikuti desain acuan: 1u = 1% lebar layar (maks. kolom 448px), jadi proporsinya sama di semua HP.
const rob = Roboto({ subsets: ['latin'], weight: ['400', '500', '700', '900'], display: 'swap' });
const U = (n: number) => `calc(var(--u) * ${n})`;
const F = (n: number, min = 10) => `max(${min}px, calc(var(--u) * ${n}))`;

const MUTED = '#9C9CA4';
const GREEN = '#0E8A6A';
const MAROON = '#4A2A33';
const AVATAR_COLORS = ['#4A2A2E', '#F26B21', '#3B3F8C', '#0F6B55', '#7A1D2E', '#5B3A8C'];
const GOLD = '#F5C451';
const GOLD_TXT = '#F2B420';
const LAV = '#B9A8FF';
const PINK = '#FF5C9A';
const ACCENT_BLUE = '#2E6BE6';

// ───────────────────────── papan & tema ─────────────────────────
type BoardId = 'reader' | 'premium';
type Chip = 'xp' | 'level' | 'premium' | 'fav';
type Theme = { id: BoardId; title: string; accent: string; accentText: string };
const THEMES: Record<BoardId, Theme> = {
  reader: { id: 'reader', title: 'Top Pembaca', accent: GOLD, accentText: '#2A2208' },
  premium: { id: 'premium', title: 'Top Premium', accent: '#2DD4E8', accentText: '#06303A' },
};
const CHIPS: { k: Chip; label: string }[] = [
  { k: 'xp', label: 'XP' },
  { k: 'level', label: 'Level' },
  { k: 'premium', label: 'Premium' },
];
const PILL_TXT: Record<Chip, string> = { xp: 'Peringkat XP', level: 'Peringkat Level', premium: 'Peringkat Premium', fav: 'Favorit' };

// ───────────────────────── data ─────────────────────────
type BRow = { uid: string; name: string; photo: string; value: number; points?: number };
type Extra = { displayName?: string; photoURL?: string; role?: string; premiumUntil?: number; activeBorder?: string; activeWallpaper?: string; level?: number; adminLevel?: boolean; lencana?: string; shortId?: number };
type Item = { r: BRow; rank: number };
const XF = ['displayName', 'photoURL', 'role', 'premiumUntil', 'activeBorder', 'activeWallpaper', 'level', 'adminLevel', 'shortId'];

// Ambil detail profil (role, border, wallpaper, nama, foto, level, lencana, ID) per kelompok kecil supaya tidak membanjiri jaringan.
async function fetchExtras(uids: string[], put: (o: Record<string, Extra>) => void, have: Record<string, Extra>) {
  const ids = Array.from(new Set(uids)).filter((id) => id && !have[id]);
  if (!ids.length) return;
  let db: any;
  try { db = (await getFirebase()).db; } catch { return; }
  for (let i = 0; i < ids.length; i += 20) {
    const out: Record<string, Extra> = {};
    await Promise.all(ids.slice(i, i + 20).map(async (id) => {
      const e: Record<string, any> = {};
      await Promise.all(XF.map(async (f) => {
        try { const v = (await db.ref('users/' + id + '/' + f).get()).val(); if (v !== null && v !== undefined) e[f] = v; } catch {}
      }));
      out[id] = e as Extra;
    }));
    put(out);
  }
}

async function loadRows(b: BoardId, tab: string, seasonId: number): Promise<BRow[]> {
  const { db } = await getFirebase();
  if (b === 'reader') {
    const u = await getUser();
    if (u) await pushSeasonScore(); // sinkronkan poin lokal dulu
    const top = await fetchTop(seasonId);
    return top.map((r) => ({ uid: r.uid, name: r.name, photo: r.photo, value: r.points, points: r.points }));
  }
  {
    const now = Date.now();
    const snap = await db.ref(`leaderboard/s${seasonId}`).orderByChild('prem').limitToLast(100).get();
    const rows: BRow[] = [];
    snap.forEach((c: any) => {
      const v = c.val() || {};
      const left = Math.ceil(((Number(v.prem) || 0) - now) / 86400000);
      if (left > 0) rows.push({ uid: String(c.key), name: v.name || 'User', photo: v.photo || '', value: left });
    });
    return rows.sort((a, b2) => b2.value - a.value);
  }
}

// Pita "tag" di samping avatar (pengganti tag clan): nama lencana untuk papan XP, "PREMIUM" untuk papan premium.
function tagOf(board: BoardId, value: number): { word: string; bg: string } {
  if (board === 'premium') return { word: 'PREMIUM', bg: '#1B7F93' };
  const k = rankFor(value).rank;
  return { word: k.name.split(' ')[0].toUpperCase(), bg: k.bg };
}

// ───────────────────────── potongan UI kecil ─────────────────────────
const Shield = ({ color, size = 22 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="rgba(255,255,255,.55)" strokeWidth={1.4} strokeLinejoin="round"><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6l8-3z" /></svg>
);
const HEART_D = 'M12 21s-8-5-8-11a4.6 4.6 0 018-3 4.6 4.6 0 018 3c0 6-8 11-8 11z';
const Crown = ({ w }: { w: string }) => (
  <svg aria-hidden viewBox="0 0 24 18" style={{ width: w, height: 'auto', display: 'block' }}><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#FFC53D" stroke="#B8860B" strokeWidth={0.8} strokeLinejoin="round" /></svg>
);
// Mahkota emas dengan permata merah (di atas avatar)
const CrownGem = ({ w }: { w: string }) => (
  <svg aria-hidden viewBox="0 0 24 14" style={{ width: w, height: 'auto', display: 'block' }}>
    <path d="M1.5 13.2L2.6 2.6l5.2 4.6L12 .8l4.2 6.4 5.2-4.6 1.1 10.6z" fill="#F2B01E" />
    <path d="M1.5 13.2L2.6 2.6l1.6 1.4-.4 9.2z" fill="#D99A12" />
    <circle cx="12" cy="9" r="1.55" fill="#E2392B" />
  </svg>
);
// Sayap krem di belakang avatar juara 1 & 2
const Wings = ({ w }: { w: string }) => (
  <svg aria-hidden viewBox="0 0 100 75" style={{ width: w, height: 'auto', display: 'block' }}>
    {[0, 1].map((i) => (
      <g key={i} transform={i ? 'translate(100 0) scale(-1 1)' : undefined}>
        <path d="M37 30C31 9 13 1 0 6c6 6 6 12 2 18 7 2 9 8 5 14 8 0 11 6 8 14 9-4 15-4 22-6z" fill="#EBDDB0" />
        <path d="M33 31C26 17 14 9 4 9M30 39C23 31 14 27 8 27M29 47C23 42 17 40 13 40" fill="none" stroke="#CDBB88" strokeWidth={1.1} strokeLinecap="round" />
      </g>
    ))}
  </svg>
);

// Tombol hati (tanda favorit) — tersimpan di perangkat ini
function FavBtn({ on, onToggle, round, size }: { on: boolean; onToggle: () => void; round?: boolean; size?: string }) {
  const s = size || (round ? 'max(28px, calc(var(--u) * 6))' : 'max(34px, calc(var(--u) * 8))');
  return (
    <button type="button" aria-label={on ? 'Hapus tanda' : 'Tandai'} aria-pressed={on} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }} className="rk-fav"
      style={{ flex: '0 0 auto', width: s, height: s, borderRadius: '50%', border: round ? '1px solid rgba(255,255,255,.14)' : 0, background: round ? 'rgba(255,255,255,.07)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
      <svg viewBox="0 0 24 24" style={{ width: round ? '56%' : '64%', height: round ? '56%' : '64%', transition: 'transform .25s cubic-bezier(.3,1.6,.5,1)', transform: on ? 'scale(1.12)' : 'scale(1)' }} fill={on ? PINK : 'none'} stroke={PINK} strokeWidth={2.1} strokeLinejoin="round"><path d={HEART_D} /></svg>
    </button>
  );
}

function Ava({ name, photo, size, ring, ringW = 2, borderKey }: { name: string; photo?: string; size: string; ring: string; ringW?: number | string; borderKey?: string }) {
  const bg = AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  const b: any = borderKey ? (BORDER_CATALOG as any)[borderKey] : null;
  const hasB = !!(b && b.url);
  return (
    <div style={{ ['--s' as string]: size, position: 'relative', width: 'var(--s)', height: 'var(--s)', flex: '0 0 var(--s)' } as CSSProperties}>
      <div style={{ width: '100%', height: '100%', borderRadius: '50%', padding: ringW, boxSizing: 'border-box', background: ring }}>
        <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 'calc(var(--s) * 0.34)', fontWeight: 800 }}>
          {photo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img loading="lazy" decoding="async" src={photo} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : name.slice(0, 2).toUpperCase()}
        </div>
      </div>
      {hasB && <div style={{ position: 'absolute', top: '50%', left: '50%', width: '130%', height: '130%', transform: 'translate(-50%,-50%)', backgroundImage: "url('" + b.url + "')", backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', pointerEvents: 'none', zIndex: 2 }} />}
    </div>
  );
}

function NameLine({ name, ex, size = '16px', weight = 700, prefix, prefixColor, center }: { name: string; ex?: Extra; size?: string; weight?: number; prefix?: string; prefixColor?: string; center?: boolean }) {
  const pu = Number(ex?.premiumUntil) || 0;
  const verified = isPremiumRole(ex?.role) && (!pu || pu > Date.now());
  const dev = ex?.role === 'Developer';
  const admin = ex?.role === 'Admin';
  const streamer = ex?.role === 'Streamer';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, justifyContent: center ? 'center' : 'flex-start', maxWidth: '100%', fontSize: size }}>
      {prefix && <span style={{ fontWeight: weight, whiteSpace: 'nowrap', color: prefixColor }}>{prefix}</span>}
      <PremiumName premium={verified} dev={dev} admin={admin} streamer={streamer} style={{ fontWeight: weight, letterSpacing: -0.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{name}</PremiumName>
      {verified && <VerifiedBadge size={14} />}
      {dev && <DevBadge size={15} />}
      {admin && <AdminBadge size={15} />}
      {streamer && <StreamerBadge size={15} />}
    </div>
  );
}

function MiniStat({ label, value, target, unit }: { label: string; value: number; target: number; unit?: string }) {
  const pct = Math.min(100, (value / target) * 100);
  return (
    <div style={{ flex: 1, minWidth: 0, background: '#1F1E24', borderRadius: 14, padding: '12px 12px 14px' }}>
      <div style={{ color: MUTED, fontSize: 14, fontWeight: 800 }}>{label}</div>
      <div style={{ marginTop: 8, fontSize: 20, fontWeight: 800, letterSpacing: -0.8 }}>
        {fmt(value)}<span style={{ fontSize: 13, color: MUTED, letterSpacing: -0.2 }}>/ {fmt(target)}{unit ? ` ${unit}` : ''}</span>
      </div>
      <div style={{ height: 4, borderRadius: 2, background: MAROON, marginTop: 10 }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 2, background: GREEN }} />
      </div>
    </div>
  );
}

// Emblem baris daftar: avatar bermahkota + pita tag yang menunjuk ke kanan
function Emblem({ name, photo, tag, w = 7 }: { name: string; photo?: string; tag: { word: string; bg: string }; w?: number }) {
  return (
    <div style={{ position: 'relative', width: U(w), height: U(7.3), flex: `0 0 ${U(w)}`, top: U(-0.95) }}>
      <div style={{ position: 'absolute', left: 0, top: U(1.9) }}>
        <Ava name={name} photo={photo} size={U(5.4)} ring={tag.bg} ringW={U(0.55)} />
      </div>
      <div style={{ position: 'absolute', left: U(0.5), top: 0, width: U(4.4), zIndex: 2 }}><CrownGem w="100%" /></div>
    </div>
  );
}

// ───────────────────────── podium "Pembaca Teratas" ─────────────────────────
// [x %, y %, ukuran u] bintang kecil & [x %, y %] titik kilau di latar kartu
const STARS: [number, number, number][] = [[5, 41, 2.9], [31, 47, 2.3], [67.6, 26, 2.4], [61.6, 56, 1.9], [99, 32, 1.4], [38, 14, 1.4]];
const DOTS: [number, number][] = [[69, 3.5], [64.8, 12], [78.6, 31.5], [83.8, 80], [93, 58], [96.5, 40], [51, 68]];

const POD = {
  1: { blockH: 17.1, blockBg: 'linear-gradient(180deg,#6A5524 0%,#3B3014 100%)', edge: '#E3B53A', num: '#E9B93C', numSz: 7.4, flex: '31.2 1 0', tagBg: '#0A0A0C', tagCol: '#fff', ring: '#E2A39C', avD: 20.6, crownW: 16, wingW: 28.4, overlap: 1.85, nameSz: 4.3, priSz: 6.4 },
  2: { blockH: 11.6, blockBg: 'linear-gradient(180deg,#3E434A 0%,#24272C 100%)', edge: '#A5ACB4', num: '#C9CFD6', numSz: 5.9, flex: '26.5 1 0', tagBg: '#1D2A82', tagCol: '#CFE0FF', ring: '#A3B8E4', avD: 15, crownW: 11.6, wingW: 20.7, overlap: 1.2, nameSz: 3.7, priSz: 4.5 },
  3: { blockH: 8.1, blockBg: 'linear-gradient(180deg,#52341A 0%,#2F1D0D 100%)', edge: '#C98B3F', num: '#D98C35', numSz: 5.4, flex: '26.6 1 0', tagBg: '#0A0A0C', tagCol: '#fff', ring: '#DA9B95', avD: 15, crownW: 11.6, wingW: 0, overlap: 1.2, nameSz: 3.7, priSz: 4.5 },
} as const;

function PodiumCol({ it, pos, chip, board, ex, favs, onFav }: { it?: Item; pos: 1 | 2 | 3; chip: Chip; board: BoardId; ex?: Extra; favs: string[]; onFav: (uid: string) => void }) {
  const c = POD[pos];
  const r = it?.r;
  const nm = r ? (ex?.displayName || r.name) : '';
  const lvTxt = ex?.adminLevel ? 'Lv ?' : ex?.level !== undefined ? 'Lv ' + (Number(ex.level) || 1) : 'Lv –';
  const unit = (t: string) => <span style={{ fontSize: '0.5em', fontWeight: 700, opacity: 0.8, marginLeft: '0.25em' }}>{t}</span>;
  let primary: ReactNode = null;
  let secondary = '';
  if (r) {
    if (board === 'premium') { primary = <>{r.value}{unit('hari')}</>; secondary = lvTxt; }
    else if (chip === 'level') { primary = lvTxt; secondary = fmtC(r.value) + ' XP'; }
    else { primary = <>{fmtC(r.value)}{unit('XP')}</>; secondary = lvTxt; }
  }
  const tag = r ? tagOf(board, r.value) : null;
  const crownH = (c.crownW * 14) / 24;
  const avTop = crownH - c.overlap;
  const wrapW = c.wingW || c.avD;
  const wingH = c.wingW * 0.75;
  return (
    <div className={'rk-pod rk-pod' + pos} style={{ flex: c.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {r && (
        <Link href={`/user?uid=${r.uid}`} className="rk-tap" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', color: 'inherit', textDecoration: 'none' }}>
          <div style={{ position: 'relative', width: U(wrapW), height: U(avTop + c.avD) }}>
            {c.wingW > 0 && <div style={{ position: 'absolute', left: 0, top: U(avTop + c.avD / 2 - wingH / 2), width: '100%' }}><Wings w="100%" /></div>}
            <div style={{ position: 'absolute', left: U((wrapW - c.avD) / 2), top: U(avTop) }}>
              <Ava name={nm} photo={ex?.photoURL || r.photo} size={U(c.avD)} ring={c.ring} ringW={U(pos === 1 ? 1 : 0.8)} borderKey={ex?.activeBorder} />
            </div>
            <div style={{ position: 'absolute', left: U((wrapW - c.crownW) / 2), top: 0, width: U(c.crownW), zIndex: 3 }}><CrownGem w="100%" /></div>
          </div>
          <div style={{ marginTop: U(1.5), width: '100%' }}><NameLine name={nm} ex={ex} size={F(c.nameSz, 12)} weight={700} center /></div>
          <div style={{ marginTop: U(0.5), fontSize: F(c.priSz, 15), fontWeight: 900, letterSpacing: -0.3, lineHeight: 1.12, color: pos === 1 ? GOLD_TXT : '#fff', whiteSpace: 'nowrap' }}>{primary}</div>
          <div style={{ marginTop: U(0.4), fontSize: F(3, 11), fontWeight: 500, color: '#C9C9CE', whiteSpace: 'nowrap' }}>{secondary}</div>
        </Link>
      )}
      <div style={{ position: 'relative', marginTop: U(2.8), width: '100%', height: U(c.blockH), borderRadius: `${U(3.8)} ${U(3.8)} 0 0`, background: c.blockBg, borderTop: `2px solid ${c.edge}`, borderLeft: `1px solid ${c.edge}55`, borderRight: `1px solid ${c.edge}55`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: F(c.numSz, 20), fontWeight: 900, color: c.num, textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>
        {pos}
      </div>
    </div>
  );
}

function Podium({ items, ex, chip, board, favs, onFav }: { items: Item[]; ex: Record<string, Extra>; chip: Chip; board: BoardId } & { favs: string[]; onFav: (uid: string) => void }) {
  const col = (i: number, pos: 1 | 2 | 3) => (
    <PodiumCol it={items[i]} pos={pos} chip={chip} board={board} ex={items[i] ? ex[items[i].r.uid] : undefined} favs={favs} onFav={onFav} />
  );
  return (
    <div style={{ position: 'relative', margin: `${U(3)} ${U(3.9)} 0`, borderRadius: U(5.6), border: '1.5px solid rgba(255,255,255,.22)', background: 'linear-gradient(180deg,#7B7B7D 0%,#58585C 30%,#2E2E32 68%,#1C1C1F 100%)', overflow: 'hidden', padding: `${U(3.3)} ${U(2.2)} 0`, minHeight: U(89.8), boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      {/* sorotan cahaya + kilau */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: '34%', height: '54%', transform: 'translateX(-50%)', clipPath: 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: 'linear-gradient(180deg, rgba(224,200,142,.55) 0%, rgba(224,200,142,.2) 62%, rgba(224,200,142,0) 100%)', pointerEvents: 'none' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {STARS.map(([x, y, z], i) => (
          <svg key={i} viewBox="0 0 24 24" className="rk-tw" style={{ position: 'absolute', left: x + '%', top: y + '%', width: U(z), height: U(z), opacity: 0.7, animationDelay: -(i * 0.7) + 's' }}><path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill="#D6D6D6" /></svg>
        ))}
        {DOTS.map(([x, y], i) => (
          <span key={i} style={{ position: 'absolute', left: x + '%', top: y + '%', width: U(0.6), height: U(0.6), borderRadius: '50%', background: 'rgba(214,214,214,.65)' }} />
        ))}
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${U(1.7)} 0 ${U(2.1)}`, height: U(5.5), zIndex: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: U(1.9), fontSize: F(4, 15), fontWeight: 800, color: LAV, whiteSpace: 'nowrap' }}>
          <Crown w={U(3.2)} />Pembaca Teratas
        </div>
        <span style={{ fontSize: F(2.8, 10.5), fontWeight: 500, color: '#DADADD', background: 'rgba(92,92,96,.85)', padding: `0 ${U(2.3)}`, height: U(5.1), display: 'flex', alignItems: 'center', borderRadius: 99, whiteSpace: 'nowrap' }}>{PILL_TXT[chip]}</span>
      </div>

      <div key={board + ':' + chip} style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', alignItems: 'flex-end', gap: U(1.75), marginTop: U(4) }}>
        {col(1, 2)}
        {col(0, 1)}
        {col(2, 3)}
      </div>
    </div>
  );
}

// Latar baris daftar: efek gerak (video Mythic + kilau) tetap ada, tapi HANYA menyala di baris yang sedang terlihat di layar.
// Baris di luar layar cuma gambar diam, jadi daftar panjang tetap ringan.
function RowBg({ wpKey, style, children }: { wpKey?: string; style?: CSSProperties; children: ReactNode }) {
  const w = wpKey ? WALLPAPER_CATALOG[wpKey] : undefined;
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!w || !el || typeof IntersectionObserver === 'undefined') { if (w) setOn(true); return; }
    const io = new IntersectionObserver((es) => { for (const e of es) setOn(e.isIntersecting); }, { rootMargin: '120px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [w]);
  if (!w) return <div className="rk-r" style={style}>{children}</div>;
  const r = RARITY_STYLE[w.rarity];
  return (
    <div ref={ref} className="rk-r" style={{ position: 'relative', overflow: 'hidden', isolation: 'isolate', borderColor: r.border, ...style }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: -1, background: wpBg(wpKey) }} />
      {on && <WallpaperVideo wpKey={wpKey} style={{ zIndex: -1 }} />}
      <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: -1, background: 'rgba(0,0,0,.55)' }} />
      {r.shimmer && on && <div className="wp-shimmer" />}
      {children}
    </div>
  );
}

// Satu baris daftar. memo: baris hanya digambar ulang kalau datanya sendiri berubah (bukan tiap detail profil lain masuk).
const ListRow = memo(function ListRow({ r, rank, e, board, mineRow, idx }: { r: BRow; rank: number; e?: Extra; board: BoardId; mineRow: boolean; idx: number }) {
      const nm = e?.displayName || r.name;
      const hasWp = !!(e?.activeWallpaper && WALLPAPER_CATALOG[e.activeWallpaper]);
                    const tg = tagOf(board, r.value);
      const lv = e?.adminLevel ? 'Lv ?' : e?.level !== undefined ? 'Lv ' + (Number(e.level) || 1) : 'Lv –';
      const pillBg = board === 'premium' ? '#0F3B44' : '#42340F';
      const pillCol = board === 'premium' ? '#2DD4E8' : '#F5C451';
  return (
        <div className="rk-row" style={{ animationDelay: Math.min(idx, 12) * 0.03 + 's' }}>
          <RowBg wpKey={e?.activeWallpaper} style={{ borderRadius: U(4.6), borderStyle: 'solid', borderWidth: 2, ...(hasWp ? {} : { borderColor: mineRow ? '#5B4BD6' : '#2B2B31', background: '#1B1B1F' }) }}>
            <div style={{ position: 'relative' }}>
              <Link href={`/user?uid=${r.uid}`} style={{ display: 'flex', alignItems: 'center', minHeight: U(16.4), boxSizing: 'border-box', padding: `${U(1.5)} ${U(1.9)} ${U(1.5)} 0`, color: 'inherit', textDecoration: 'none' }}>
                <span style={{ width: U(8.8), flex: `0 0 ${U(8.8)}`, textAlign: 'center', fontSize: F(3.9, 15), fontWeight: 800, letterSpacing: -0.3 }}>{rank}</span>
                <Emblem name={nm} photo={e?.photoURL || r.photo} tag={tg} />
                <div style={{ flex: 1, minWidth: 0, marginLeft: U(2.2), display: 'flex', flexDirection: 'column', gap: U(0.6) }}>
                  <NameLine name={nm} ex={e} size={F(4, 14)} weight={800} />
                  <div style={{ fontSize: F(3.7, 13), fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <span style={{ color: GOLD_TXT, fontWeight: 700 }}>{lv}</span>
                    <span style={{ color: '#CFCFD5' }}> {board === 'premium' ? '· Premium' : ''}</span>
                  </div>
                  <div style={{ fontSize: F(3.2, 11), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>ID {formatShortId(e?.shortId, r.uid)}</div>
                </div>
                <span style={{ flex: '0 0 auto', marginLeft: U(2), minWidth: U(14), height: U(5.7), padding: `0 ${U(2.6)}`, boxSizing: 'border-box', borderRadius: 99, background: pillBg, color: pillCol, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: F(3.4, 12), fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {board === 'premium' ? `${r.value} hari` : `${fmtC(r.value)} XP`}
                </span>
              </Link>
            </div>
          </RowBg>
        </div>
  );
});

// ───────────────────────── halaman ─────────────────────────
function RankingInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const spBoard = sp?.get('board') || '';
  const season = currentSeason();
  const mine = useUserStats((s) => s.season);
  const [mounted, setMounted] = useState(false);
  const [chip, setChip] = useState<Chip>(spBoard === 'premium' ? 'premium' : 'xp');
  const [q, setQ] = useState('');
  const [data, setData] = useState<Record<string, { rows: BRow[]; err?: string }>>({});
  const [ex, setEx] = useState<Record<string, Extra>>({});
  const exRef = useRef<Record<string, Extra>>({});
  const [me, setMe] = useState<any>(null);
  const [sheet, setSheet] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [vis, setVis] = useState(25);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  useEffect(() => { setVis(25); }, [chip, q]);
  useEffect(() => {
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) setVis((n) => n + 25); }, { rootMargin: '700px 0px' });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, vis]);

  const putEx = (o: Record<string, Extra>) => { exRef.current = { ...exRef.current, ...o }; setEx(exRef.current); };
  const toggleFav = (uid: string) => setFavs((prev) => {
    const n = prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid];
    try { localStorage.setItem('komikita_rk_fav', JSON.stringify(n)); } catch {}
    return n;
  });

  useEffect(() => {
    setMounted(true);
    try { const f = JSON.parse(localStorage.getItem('komikita_rk_fav') || '[]'); if (Array.isArray(f)) setFavs(f); } catch {}
    getUser().then((u) => { setMe(u || null); if (u) fetchExtras([u.uid], putEx, exRef.current); }).catch(() => {});
  }, []);

  // papan mengikuti alamat (?board=reader|premium), jadi banner langsung buka papan yang sesuai
  useEffect(() => {
    setChip((prev) => ((spBoard === 'premium') === (prev === 'premium') ? prev : spBoard === 'premium' ? 'premium' : 'xp'));
  }, [spBoard]);

  const board: BoardId = chip === 'premium' ? 'premium' : 'reader';
  const theme = THEMES[board];
  const key = board;
  const cur = data[key];

  useEffect(() => {
    if (data[key]) return;
    let alive = true;
    (async () => {
      let rows: BRow[] = [];
      let err = '';
      try { rows = await loadRows(board, 'Semua', season.id); } catch (e: any) { err = e?.message || 'Gagal memuat peringkat'; }
      if (!alive) return;
      // 10 teratas (podium + layar pertama) dimuat dulu supaya nama & foto tidak berkedip
      await fetchExtras(rows.slice(0, 10).map((r) => r.uid), putEx, exRef.current);
      if (!alive) return;
      setData((d) => ({ ...d, [key]: { rows, err } }));
      fetchExtras(rows.slice(10).map((r) => r.uid), (o) => { if (alive) putEx(o); }, exRef.current);
    })();
    return () => { alive = false; };
  }, [board, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = cur?.rows || [];
  const loading = !cur;

  // urutan tampilan: XP / Premium = urutan dari server, Level = urut level tertinggi, Favorit = hanya yang ditandai
  let ranked: Item[] = rows.map((r, i) => ({ r, rank: i + 1 }));
  if (chip === 'level') {
    ranked = [...ranked]
      .sort((a, b) => {
        const lv = (u: string) => (ex[u]?.adminLevel ? Number.MAX_SAFE_INTEGER : Number(ex[u]?.level) || 0);
        return lv(b.r.uid) - lv(a.r.uid) || a.rank - b.rank;
      })
      .map((x, i) => ({ r: x.r, rank: i + 1 }));
  }
  let shown = chip === 'fav' ? ranked.filter((x) => favs.includes(x.r.uid)) : ranked;
  const qn = q.trim().toLowerCase().replace(/#/g, '');
  if (qn) {
    shown = shown.filter((x) => {
      const e = ex[x.r.uid];
      return ((e?.displayName || x.r.name) + ' ' + formatShortId(e?.shortId, x.r.uid)).toLowerCase().replace(/#/g, '').includes(qn);
    });
  }
  const podiumOn = chip !== 'fav' && !qn && shown.length > 0;
  const podium = podiumOn ? shown.slice(0, 3) : [];
  const listRows = podiumOn ? shown.slice(3) : shown;

  // posisi kamu
  const pts = mounted && mine.id === season.id ? mine.points + (mine.bonus || 0) : 0;
  const chapters = mounted && mine.id === season.id ? mine.chapters : 0;
  const night = mounted && mine.id === season.id ? mine.night : 0;
  const streak = mounted ? mine.streak : 0;
  const { next } = rankFor(pts);
  const targets = targetsFor(pts);
  const meEx = me ? ex[me.uid] : undefined;
  const meName = meEx?.displayName || me?.displayName || 'Pembaca';
  const myIndex = me ? rows.findIndex((r) => r.uid === me.uid) : -1;

  let myVal = 0;
  if (board === 'reader') myVal = pts;
  else { const pu = Number(meEx?.premiumUntil) || 0; myVal = pu > Date.now() ? Math.ceil((pu - Date.now()) / 86400000) : 0; }
  const myRank = myIndex >= 0 ? String(myIndex + 1) : me && myVal > 0 ? '100+' : '–';
  const myTag = tagOf(board, pts);
  const myLvTxt = meEx?.adminLevel ? 'Lv ?' : meEx?.level !== undefined ? 'Lv ' + (Number(meEx.level) || 1) : 'Lv –';

  const pickChip = (k: Chip) => {
    if (k === chip) return;
    setChip(k);
    try { window.history.replaceState(null, '', '/ranking?board=' + (k === 'premium' ? 'premium' : 'reader')); } catch {}
  };
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push('/'); };

  const emptyMsg: ReactNode = chip === 'fav'
    ? <>Belum ada pembaca favorit.<br />Tandai dengan ikon hati.</>
    : qn
      ? <>Tidak ada pembaca yang cocok.</>
      : board === 'premium'
        ? <>Belum ada pengguna Premium aktif.<br />Jadi yang pertama lewat menu Premium.</>
        : <>Belum ada pembaca di peringkat ini.<br />Baca chapter untuk jadi yang pertama.</>;

  return (
    <div className={'rk-root ' + rob.className} style={{ ['--u' as string]: 'min(1vw, 4.48px)', background: '#141416', color: '#fff', minHeight: '100vh', paddingBottom: 152, maxWidth: 448, margin: '0 auto -112px' } as CSSProperties}>
      <style>{`
a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}
@keyframes rkIn{from{opacity:0;transform:translate3d(0,10px,0)}to{opacity:1;transform:none}}
@keyframes rkPod{from{opacity:0;transform:translate3d(0,26px,0) scale(.94)}to{opacity:1;transform:none}}
@keyframes rkTw{0%,100%{opacity:.2;transform:scale(.7)}50%{opacity:.85;transform:scale(1.1)}}
.rk-row{animation:rkIn .4s ease both;content-visibility:auto;contain-intrinsic-size:auto 88px}
.rk-pod{animation:rkPod .55s cubic-bezier(.2,.9,.25,1.1) both}
.rk-pod1{animation-delay:.12s}.rk-pod2{animation-delay:0s}.rk-pod3{animation-delay:.2s}
.rk-tw{animation:rkTw 2.6s ease-in-out infinite;will-change:opacity,transform}
.rk-tap{display:flex;transition:transform .15s}.rk-tap:active{transform:scale(.96)}
.rk-r{transition:transform .15s}.rk-r:active{transform:scale(.985)}
.rk-fav{-webkit-tap-highlight-color:transparent}.rk-fav:active svg{transform:scale(.8)!important}
.rk-in::placeholder{color:#8F8F96;opacity:1}
.rk-chips{scrollbar-width:none}.rk-chips::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion:reduce){.rk-row,.rk-pod,.rk-tw{animation:none!important}}
`}</style>

      {/* header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: U(3.4), padding: `${U(3.4)} ${U(3.5)} ${U(1.6)}` }}>
        <button onClick={goBack} aria-label="Kembali" style={{ background: 'none', border: 0, padding: 6, display: 'flex', color: '#fff' }}>
          <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        </button>
        <span style={{ flex: 1, minWidth: 0, fontSize: F(5.2, 19), fontWeight: 700, letterSpacing: -0.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{theme.title}</span>
        <button onClick={() => setSheet(true)} aria-label="Info peringkat" style={{ background: 'none', border: 0, padding: 8, display: 'flex' }}>
          <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#D5D3DE" strokeWidth={1.8} strokeLinecap="round"><circle cx={12} cy={12} r={9.5} /><line x1={12} y1={11} x2={12} y2={17} /><circle cx={12} cy={7.6} r={0.6} fill="#D5D3DE" /></svg>
        </button>
      </div>

      {/* pencarian */}
      <div style={{ margin: `${U(1.2)} ${U(3.9)} 0`, height: U(11.5), minHeight: 44, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: U(3.4), padding: `0 ${U(3.6)}`, borderRadius: U(3.3), border: '2px solid #35353B', background: '#1B1B1F' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#C9C9CF" strokeWidth={2.2} strokeLinecap="round" style={{ width: U(4.4), height: U(4.4), minWidth: 18, flex: '0 0 auto' }}><circle cx={10.5} cy={10.5} r={6.8} /><path d="M20 20l-4.7-4.7" /></svg>
        <input className="rk-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama atau ID pembaca" enterKeyHint="search" autoComplete="off" spellCheck={false}
          style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#fff', fontSize: F(3.9, 16), fontFamily: 'inherit', fontWeight: 500, padding: 0 }} />
        {q && (
          <button type="button" aria-label="Hapus pencarian" onClick={() => setQ('')} style={{ background: 'none', border: 0, padding: 4, display: 'flex' }}>
            <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#9C9CA4" strokeWidth={2.4} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        )}
      </div>

      {/* filter */}
      <div className="rk-chips" style={{ display: 'flex', gap: U(2), padding: `0 ${U(3.9)}`, marginTop: U(3.1), overflowX: 'auto' }}>
        {CHIPS.map((c) => {
          const on = c.k === chip;
          return (
            <button key={c.k} onClick={() => pickChip(c.k)} style={{ flex: '0 0 auto', height: U(7.8), minHeight: 30, padding: `0 ${U(3.5)}`, borderRadius: 99, border: 0, fontSize: F(3.7, 13), fontWeight: 500, background: on ? ACCENT_BLUE : '#24262E', color: on ? '#fff' : '#B4B7C2', transition: 'background .2s, color .2s' }}>{c.label}</button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ padding: '90px 20px', textAlign: 'center', color: MUTED, fontWeight: 600 }}>Memuat peringkat...</div>
      ) : cur?.err ? (
        <div style={{ padding: '60px 20px', textAlign: 'center', color: MUTED, fontWeight: 600, lineHeight: 1.4 }}>
          Peringkat belum bisa dimuat.
          <div style={{ fontSize: 11.5, marginTop: 8, opacity: 0.8 }}>{cur.err}</div>
        </div>
      ) : rows.length === 0 || shown.length === 0 ? (
        <div style={{ padding: '70px 20px', textAlign: 'center', color: MUTED, fontWeight: 600, lineHeight: 1.5 }}>{emptyMsg}</div>
      ) : (
        <>
          {podiumOn && <Podium items={podium} ex={ex} chip={chip} board={board} favs={favs} onFav={toggleFav} />}

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: `${U(4.6)} ${U(3.9)} ${U(2.9)}` }}>
            <div style={{ fontSize: F(4.1, 16), fontWeight: 800, letterSpacing: -0.3 }}>{podiumOn ? 'Semua Pembaca' : chip === 'fav' ? 'Favorit' : qn ? 'Hasil pencarian' : 'Semua Pembaca'}</div>
            <div style={{ fontSize: F(2.9, 11), fontWeight: 700, color: MUTED }}>{podiumOn ? `4–${Math.max(4, shown.length)}` : `${shown.length} pembaca`}</div>
          </div>

          <div key={key + chip} style={{ display: 'flex', flexDirection: 'column', gap: U(1.7), padding: `0 ${U(3.1)}` }}>
            {listRows.slice(0, vis).map((it, i) => (
              <ListRow key={it.r.uid} r={it.r} rank={it.rank} e={ex[it.r.uid]} board={board} mineRow={!!me && it.r.uid === me.uid} idx={i} />
            ))}
            {listRows.length > vis && <div ref={setSentinel} style={{ height: 40 }} />}
          </div>
        </>
      )}

      {/* Posisi kamu (menempel di atas navbar) */}
      <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', width: 'min(100%, 448px)', bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', padding: `0 ${U(2.5)}`, boxSizing: 'border-box', zIndex: 40 }}>
        {me ? null : (
          !loading && (
            <Link href="/profile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#2A2268', border: '2.5px solid #5F4FE0', borderRadius: U(4.2), padding: '10px 14px', fontSize: 14, fontWeight: 700, boxShadow: '0 8px 24px rgba(0,0,0,.45)' }}>
              <span>Masuk untuk ikut peringkat</span>
              <span style={{ background: ACCENT_BLUE, color: '#fff', padding: '8px 18px', borderRadius: 99 }}>Masuk</span>
            </Link>
          )
        )}
      </div>

      {/* Lembar info: aturan, progres, lencana */}
      {sheet && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <div onClick={() => setSheet(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
          <div style={{ position: 'relative', background: '#16151A', borderRadius: '28px 28px 0 0', maxHeight: '82vh', overflowY: 'auto', padding: '14px 20px 28px', width: 'min(100%, 448px)', margin: '0 auto' }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.2)', margin: '0 auto 16px' }} />
            {board === 'reader' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Season {season.id}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: MUTED, marginTop: 2 }}>{season.label} · {season.daysLeft} hari lagi</div>
                <div style={{ background: '#2A2931', borderRadius: 16, padding: 16, marginTop: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 800, letterSpacing: 0.8, color: MUTED }}>XP MUSIM INI</div>
                      <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.6, lineHeight: 1.15 }}>{fmtC(pts)} XP</div>
                    </div>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: MAROON, marginBottom: 12 }}>
                    <div style={{ width: `${next ? Math.min(100, (pts / next.min) * 100) : 100}%`, height: '100%', borderRadius: 4, background: GREEN }} />
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <MiniStat label="Chapter" value={chapters} target={targets.chapter} />
                    <MiniStat label="Streak" value={streak} target={targets.streak} unit="hari" />
                    <MiniStat label="Malam" value={night} target={targets.night} />
                  </div>
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1, margin: '22px 0 8px' }}>Cara dapat XP</div>
                <div style={{ color: '#D6D4DE', fontWeight: 700, fontSize: 14, lineHeight: 1.6 }}>
                  • {POINTS_PER_CHAPTER} XP tiap chapter baru dibaca<br />
                  • +{DAILY_BONUS} XP untuk chapter pertama tiap hari<br />
                  • +{NIGHT_BONUS} XP kalau baca jam 22.00–04.59<br />
                  • Chapter yang sama hanya dihitung sekali per musim<br />
                  • XP direset tiap musim (2 bulan)
                </div>
              </>
            )}
            {board === 'premium' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Top Premium</div>
                <div style={{ color: '#D6D4DE', fontWeight: 700, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>
                  • Urutan berdasarkan sisa hari Premium terbanyak<br />
                  • Perpanjang Premium untuk naik peringkat<br />
                  • Hanya akun yang aktif membaca musim ini yang tampil
                </div>
                <Link href="/premium" style={{ display: 'block', textAlign: 'center', marginTop: 18, background: theme.accent, color: theme.accentText, fontWeight: 800, fontSize: 16, padding: '13px 0', borderRadius: 99 }}>Lihat paket Premium</Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RankingPage() {
  return (
    <Suspense fallback={<div style={{ background: '#141416', minHeight: '100vh' }} />}>
      <RankingInner />
    </Suspense>
  );
}
