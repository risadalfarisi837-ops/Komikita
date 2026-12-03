"use client";

import { Suspense, memo, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUserStats } from '@/lib/store';
import { currentSeason, rankFor, fmt, fmtC, targetsFor, POINTS_PER_CHAPTER, NIGHT_BONUS, DAILY_BONUS } from '@/lib/season';
import { fetchTop, pushSeasonScore, getUser, getFirebase } from '@/lib/leaderboard';
import { addCharisma } from '@/lib/charisma';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import { TierPill } from '@/components/LevelPill';
import ClanTag from '@/components/clan/ClanTag';
import { ADMIN_TIER, tierFor, nf } from '@/lib/levelTiers';
import { isPremiumRole } from '@/lib/premium';
import { formatShortId } from '@/lib/utils';

// Ukuran mengikuti desain acuan: 1u = 1% lebar layar (maks. kolom 448px), jadi proporsinya sama di semua HP.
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
type BoardId = 'reader' | 'premium' | 'charisma';
type Chip = 'level' | 'premium' | 'charisma';
type Theme = { id: BoardId; title: string; accent: string; accentText: string; cardBg: string; cardBorder: string; rowRing: string; rowGlow: string };
const THEMES: Record<BoardId, Theme> = {
  reader: { id: 'reader', title: 'Top Pembaca', accent: '#35D6EE', accentText: '#062B33', cardBg: 'linear-gradient(180deg,#17566A 0%,#10394A 45%,#0C2531 100%)', cardBorder: '#2A8197', rowRing: 'linear-gradient(135deg,#FF6B8E,#C13584)', rowGlow: 'rgba(255,92,154,.45)' },
  premium: { id: 'premium', title: 'Top Premium', accent: '#F5C451', accentText: '#2A2208', cardBg: 'linear-gradient(180deg,#6B5420 0%,#443515 45%,#261D0C 100%)', cardBorder: '#9A7B2E', rowRing: 'linear-gradient(135deg,#FFD66B,#B8860B)', rowGlow: 'rgba(245,196,81,.4)' },
  charisma: { id: 'charisma', title: 'Top Charisma', accent: '#FF7BAA', accentText: '#3A0A1E', cardBg: 'linear-gradient(180deg,#7A3A58 0%,#4D2438 45%,#2C1622 100%)', cardBorder: '#8F4668', rowRing: 'linear-gradient(135deg,#FF8DB5,#C13584)', rowGlow: 'rgba(255,92,154,.45)' },
};
const CHIPS: { k: Chip; label: string }[] = [
  { k: 'premium', label: 'Premium' },
  { k: 'level', label: 'Level' },
  { k: 'charisma', label: 'Charisma' },
];
const PILL_TXT: Record<Chip, string> = { level: 'Peringkat Level', premium: 'Peringkat Premium', charisma: 'Peringkat Charisma' };
// alamat ?board=... <-> tab (Level memakai papan 'reader' supaya link lama tetap jalan)
const chipOf = (b: string): Chip => (b === 'premium' ? 'premium' : b === 'charisma' ? 'charisma' : 'level');
const boardParam = (k: Chip) => (k === 'level' ? 'reader' : k);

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

// Hati di peringkat = like untuk orang itu: tersimpan di rankHearts/<aku>/<dia> (satu akun hanya bisa sekali per orang),
// dan Charisma-nya naik/turun mengikuti. Aman dipanggil berulang: hanya bertindak kalau statusnya memang berubah.
async function pushHeart(myUid: string, uid: string, add: boolean): Promise<void> {
  if (!myUid || !uid || uid === myUid) return;
  try {
    const { db } = await getFirebase();
    const ref = db.ref(`rankHearts/${myUid}/${uid}`);
    const had = !!(await ref.get()).val();
    if (add && !had) { await ref.set(true); await addCharisma(uid, 1); }
    else if (!add && had) { await ref.remove(); await addCharisma(uid, -1); }
  } catch { /* gagal (mis. belum login / aturan database belum diperbarui): hati tetap tersimpan di HP */ }
}

async function loadRows(b: BoardId, tab: string, seasonId: number): Promise<BRow[]> {
  const { db } = await getFirebase();
  if (b === 'reader') {
    const u = await getUser();
    if (u) await pushSeasonScore(); // sinkronkan poin lokal dulu
    const top = await fetchTop(seasonId);
    return top.map((r) => ({ uid: r.uid, name: r.name, photo: r.photo, value: r.points, points: r.points }));
  }
  if (b === 'charisma') {
    // Charisma = jumlah hati (like) yang diterima komentar, sepanjang waktu: charisma/all/<uid>
    let snap: any;
    try { snap = await db.ref('charisma/all').orderByValue().limitToLast(100).get(); }
    catch { snap = await db.ref('charisma/all').get(); }
    const rows: BRow[] = [];
    snap.forEach((c: any) => {
      const n = Number(c.val()) || 0;
      if (n > 0) rows.push({ uid: String(c.key), name: 'User', photo: '', value: n });
    });
    return rows.sort((a, b2) => b2.value - a.value).slice(0, 100);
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
// Tombol hati (tanda favorit) — tersimpan di perangkat ini
function FavBtn({ on, onToggle, round, size }: { on: boolean; onToggle: () => void; round?: boolean; size?: string }) {
  const s = size || (round ? 'max(28px, calc(var(--u) * 6))' : 'max(34px, calc(var(--u) * 8))');
  return (
    <button type="button" aria-label={on ? 'Hapus tanda' : 'Tandai'} aria-pressed={on} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }} className="rk-fav"
      style={{ flex: '0 0 auto', width: s, height: s, borderRadius: '50%', border: round ? '1px solid rgba(255,255,255,.14)' : 0, background: round ? 'rgba(255,255,255,.07)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
      <svg viewBox="0 0 24 24" style={{ width: round ? '56%' : '64%', height: round ? '56%' : '64%', }} fill={on ? PINK : 'none'} stroke={PINK} strokeWidth={2.1} strokeLinejoin="round"><path d={HEART_D} /></svg>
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
  const teman = ex?.role === 'Teman';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, justifyContent: center ? 'center' : 'flex-start', maxWidth: '100%', fontSize: size }}>
      {prefix && <span style={{ fontWeight: weight, whiteSpace: 'nowrap', color: prefixColor }}>{prefix}</span>}
      <PremiumName premium={verified} dev={dev} admin={admin} streamer={streamer} teman={teman} style={{ fontWeight: weight, letterSpacing: -0.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{name}</PremiumName>
      {verified && <VerifiedBadge size={14} />}
      {dev && <DevBadge size={15} />}
      {admin && <AdminBadge size={15} />}
      {streamer && <StreamerBadge size={15} />}
      {teman && <TemanBadge size={15} />}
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

// Pil level berwarna sesuai tier (tanpa kilau/animasi)
function LvPill({ e, size = 3.1 }: { e?: Extra; size?: number }) {
  const has = e?.adminLevel || e?.level !== undefined;
  const lvl = Number(e?.level) || 1;
  const tier = e?.adminLevel ? ADMIN_TIER : has ? tierFor(lvl) : tierFor(0);
  const text = e?.adminLevel ? 'Lv ?' : has ? 'Lv ' + nf(lvl) : 'Lv –';
  return <TierPill tier={tier} text={text} fontSize={F(size, 11)} iconSize={13} style={{ flex: '0 0 auto' }} />;
}

// ───────────────────────── podium "The Big 3" ─────────────────────────
const DOTS: [number, number][] = [[69, 3.5], [64.8, 12], [78.6, 31.5], [83.8, 80], [93, 58], [96.5, 40], [51, 68], [8, 20], [22, 46], [12, 62]];

const POD = {
  1: { blockH: 17.1, blockBg: 'linear-gradient(180deg,#6A5524 0%,#3B3014 100%)', edge: '#E3B53A', num: '#E9B93C', numSz: 7.4, flex: '31.2 1 0', ring: '#F2B420', avD: 20.6, nameSz: 4.3, priSz: 6.4 },
  2: { blockH: 11.6, blockBg: 'linear-gradient(180deg,#3E434A 0%,#24272C 100%)', edge: '#A5ACB4', num: '#C9CFD6', numSz: 5.9, flex: '26.5 1 0', ring: '#C7CCD4', avD: 15, nameSz: 3.7, priSz: 4.5 },
  3: { blockH: 8.1, blockBg: 'linear-gradient(180deg,#52341A 0%,#2F1D0D 100%)', edge: '#C98B3F', num: '#D98C35', numSz: 5.4, flex: '26.6 1 0', ring: '#E39A2D', avD: 15, nameSz: 3.7, priSz: 4.5 },
} as const;

// Nilai utama yang tampil (XP / Level / hari Premium) — label & satuan sama seperti sebelumnya
function valueOf(r: BRow, e: Extra | undefined, chip: Chip, board: BoardId): ReactNode {
  const unit = (t: string) => <span style={{ fontSize: '0.5em', fontWeight: 700, opacity: 0.8, marginLeft: '0.25em' }}>{t}</span>;
  if (board === 'premium') return <>{r.value}{unit('hari')}</>;
  if (board === 'charisma') return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28em' }}>
      <svg aria-hidden viewBox="0 0 24 24" style={{ width: '0.9em', height: '0.9em' }} fill={PINK} stroke={PINK} strokeWidth={2} strokeLinejoin="round"><path d={HEART_D} /></svg>
      {fmtC(r.value)}
    </span>
  );
  return e?.adminLevel ? 'Lv ?' : e?.level !== undefined ? 'Lv ' + nf(Number(e.level) || 1) : 'Lv –';
}

function PodiumCol({ it, pos, chip, board, ex, favs, onFav }: { it?: Item; pos: 1 | 2 | 3; chip: Chip; board: BoardId; ex?: Extra; favs: string[]; onFav: (uid: string) => void }) {
  const c = POD[pos];
  const r = it?.r;
  const nm = r ? (ex?.displayName || r.name) : '';
  return (
    <div style={{ flex: c.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {r && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
          <Link href={`/user?uid=${r.uid}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', color: 'inherit', textDecoration: 'none' }}>
            <div style={{ position: 'relative', marginTop: pos === 1 ? U(4) : 0 }}>
              <Ava name={nm} photo={ex?.photoURL || r.photo} size={U(c.avD)} ring={c.ring} ringW={U(pos === 1 ? 1 : 0.8)} borderKey={ex?.activeBorder} />
              {pos === 1 && <div style={{ position: 'absolute', top: U(-4.6), left: '50%', width: U(7.6), transform: 'translateX(-50%)', zIndex: 3 }}><CrownGem w="100%" /></div>}
            </div>
            <div style={{ marginTop: U(2), width: '100%' }}><NameLine name={nm} ex={ex} size={F(c.nameSz, 12)} weight={700} center /></div>
            <div style={{ marginTop: U(0.4), fontSize: F(3.2, 11), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>{formatShortId(ex?.shortId, r.uid)}</div>
            <div style={{ marginTop: U(1), display: 'flex', justifyContent: 'center' }}><LvPill e={ex} /></div>
            <div style={{ marginTop: U(1), fontSize: F(c.priSz, 15), fontWeight: 900, letterSpacing: -0.3, lineHeight: 1.12, color: pos === 1 ? GOLD_TXT : '#fff', whiteSpace: 'nowrap' }}>{valueOf(r, ex, chip, board)}</div>
          </Link>
          <div style={{ marginTop: U(1.6), display: 'flex', alignItems: 'center', justifyContent: 'center', gap: U(1.4), minHeight: U(7) }}>
            <ClanTag uid={r.uid} height={24} animate={false} />
            <FavBtn round on={favs.includes(r.uid)} onToggle={() => onFav(r.uid)} />
          </div>
        </div>
      )}
      <div style={{ position: 'relative', marginTop: U(2.4), width: '100%', height: U(c.blockH), borderRadius: `${U(3.8)} ${U(3.8)} 0 0`, background: c.blockBg, borderTop: `2px solid ${c.edge}`, borderLeft: `1px solid ${c.edge}55`, borderRight: `1px solid ${c.edge}55`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: F(c.numSz, 20), fontWeight: 900, color: c.num, textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>
        {pos}
      </div>
    </div>
  );
}

function Podium({ items, ex, chip, board, theme, favs, onFav }: { items: Item[]; ex: Record<string, Extra>; chip: Chip; board: BoardId; theme: Theme; favs: string[]; onFav: (uid: string) => void }) {
  const col = (i: number, pos: 1 | 2 | 3) => (
    <PodiumCol it={items[i]} pos={pos} chip={chip} board={board} ex={items[i] ? ex[items[i].r.uid] : undefined} favs={favs} onFav={onFav} />
  );
  return (
    <div style={{ position: 'relative', margin: `${U(3)} ${U(3.9)} 0`, borderRadius: U(5.6), border: `1.5px solid ${theme.cardBorder}`, background: theme.cardBg, overflow: 'hidden', padding: `${U(3.3)} ${U(2.2)} 0`, minHeight: U(89.8), boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      {/* sorotan cahaya + titik kilau (diam) */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: '34%', height: '54%', transform: 'translateX(-50%)', clipPath: 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: 'linear-gradient(180deg, rgba(224,200,142,.5) 0%, rgba(224,200,142,.18) 62%, rgba(224,200,142,0) 100%)', pointerEvents: 'none' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {DOTS.map(([x, y], i) => (
          <span key={i} style={{ position: 'absolute', left: x + '%', top: y + '%', width: U(0.7), height: U(0.7), borderRadius: '50%', background: 'rgba(214,214,214,.55)' }} />
        ))}
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${U(1.7)} 0 ${U(2.1)}`, height: U(5.5), zIndex: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: U(1.9), fontSize: F(4, 15), fontWeight: 800, color: theme.accent, whiteSpace: 'nowrap' }}>
          <Crown w={U(3.2)} />Pembaca Teratas
        </div>
        <span style={{ fontSize: F(2.8, 10.5), fontWeight: 500, color: '#DADADD', background: 'rgba(0,0,0,.28)', padding: `0 ${U(2.3)}`, height: U(5.1), display: 'flex', alignItems: 'center', borderRadius: 99, whiteSpace: 'nowrap' }}>{PILL_TXT[chip]}</span>
      </div>

      <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', alignItems: 'flex-end', gap: U(1.75), marginTop: U(4) }}>
        {col(1, 2)}
        {col(0, 1)}
        {col(2, 3)}
      </div>
    </div>
  );
}

// Satu baris daftar. memo: baris hanya digambar ulang kalau datanya sendiri berubah.
const ListRow = memo(function ListRow({ r, rank, e, board, chip, mineRow, theme, fav, onFav }: { r: BRow; rank: number; e?: Extra; board: BoardId; chip: Chip; mineRow: boolean; theme: Theme; fav: boolean; onFav: (uid: string) => void }) {
  const nm = e?.displayName || r.name;
  return (
    <div style={{ borderRadius: U(4.2), borderStyle: 'solid', borderWidth: 2, borderColor: mineRow ? '#5B4BD6' : '#2B2B31', background: '#1B1B1F', contentVisibility: 'auto', containIntrinsicSize: 'auto 80px' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: U(17), boxSizing: 'border-box', padding: `${U(1.5)} ${U(1.2)} ${U(1.5)} 0` }}>
        <Link href={`/user?uid=${r.uid}`} style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, color: 'inherit', textDecoration: 'none' }}>
          <span style={{ width: U(8.8), flex: `0 0 ${U(8.8)}`, textAlign: 'center', fontSize: F(3.9, 15), fontWeight: 800, letterSpacing: -0.3 }}>{rank}</span>
          <div style={{ flex: '0 0 auto', borderRadius: '50%', boxShadow: `0 0 ${U(2.6)} ${theme.rowGlow}` }}>
            <Ava name={nm} photo={e?.photoURL || r.photo} size={U(12.6)} ring={theme.rowRing} ringW={U(0.7)} borderKey={e?.activeBorder} />
          </div>
          <div style={{ flex: 1, minWidth: 0, marginLeft: U(2.4), display: 'flex', flexDirection: 'column', gap: U(1) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: U(1.5), minWidth: 0 }}>
              <div style={{ flex: 1, minWidth: 0 }}><NameLine name={nm} ex={e} size={F(4, 14)} weight={700} /></div>
              <div style={{ flex: '0 0 auto', fontSize: F(4, 14), fontWeight: 800, letterSpacing: -0.3, whiteSpace: 'nowrap' }}>{valueOf(r, e, chip, board)}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: U(2), rowGap: U(0.8), minWidth: 0 }}>
              <LvPill e={e} />
              <ClanTag uid={r.uid} height={24} animate={false} />
              <span style={{ fontSize: F(3.2, 11), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>{formatShortId(e?.shortId, r.uid)}</span>
            </div>
          </div>
        </Link>
        <FavBtn on={fav} onToggle={() => onFav(r.uid)} />
      </div>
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
  const [chip, setChip] = useState<Chip>(chipOf(spBoard));
  const [data, setData] = useState<Record<string, { rows: BRow[]; err?: string }>>({});
  const [ex, setEx] = useState<Record<string, Extra>>({});
  const exRef = useRef<Record<string, Extra>>({});
  const [me, setMe] = useState<any>(null);
  const [sheet, setSheet] = useState(false);
  const [favs, setFavs] = useState<string[]>([]);
  const [vis, setVis] = useState(25);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  useEffect(() => { setVis(25); }, [chip]);
  useEffect(() => {
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) setVis((n) => n + 25); }, { rootMargin: '700px 0px' });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, vis]);

  const putEx = (o: Record<string, Extra>) => { exRef.current = { ...exRef.current, ...o }; setEx(exRef.current); };
  const toggleFav = (uid: string) => {
    const on = favs.includes(uid);
    const n = on ? favs.filter((x) => x !== uid) : [...favs, uid];
    setFavs(n);
    try { localStorage.setItem('komikita_rk_fav', JSON.stringify(n)); } catch {}
    if (me?.uid) pushHeart(me.uid, uid, !on);
  };

  useEffect(() => {
    setMounted(true);
    try { const f = JSON.parse(localStorage.getItem('komikita_rk_fav') || '[]'); if (Array.isArray(f)) setFavs(f); } catch {}
    getUser().then(async (u) => {
      setMe(u || null);
      if (!u) return;
      fetchExtras([u.uid], putEx, exRef.current);
      // Samakan hati di HP dengan di database: hati lama (yang dulu cuma tersimpan di HP) ikut dihitung ke Charisma,
      // dan hati dari perangkat lain ikut muncul.
      try {
        const { db } = await getFirebase();
        const remote = Object.keys((await db.ref('rankHearts/' + u.uid).get()).val() || {});
        let local: string[] = [];
        try { const f = JSON.parse(localStorage.getItem('komikita_rk_fav') || '[]'); if (Array.isArray(f)) local = f; } catch {}
        for (const id of local) if (!remote.includes(id)) await pushHeart(u.uid, id, true);
        const merged = Array.from(new Set([...local, ...remote]));
        setFavs(merged);
        try { localStorage.setItem('komikita_rk_fav', JSON.stringify(merged)); } catch {}
      } catch { /* abaikan, hati lokal tetap jalan */ }
    }).catch(() => {});
  }, []);

  // papan mengikuti alamat (?board=reader|premium|charisma), jadi banner langsung buka papan yang sesuai
  useEffect(() => { setChip(chipOf(spBoard)); }, [spBoard]);

  const board: BoardId = chip === 'level' ? 'reader' : chip;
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

  // urutan tampilan: Premium / Charisma = urutan dari server, Level = urut level tertinggi
  let ranked: Item[] = rows.map((r, i) => ({ r, rank: i + 1 }));
  if (chip === 'level') {
    ranked = [...ranked]
      .sort((a, b) => {
        const lv = (u: string) => (ex[u]?.adminLevel ? Number.MAX_SAFE_INTEGER : Number(ex[u]?.level) || 0);
        return lv(b.r.uid) - lv(a.r.uid) || a.rank - b.rank;
      })
      .map((x, i) => ({ r: x.r, rank: i + 1 }));
  }
  const shown = ranked;
  const podiumOn = shown.length > 0;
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
  else if (board === 'charisma') myVal = me ? (rows.find((r) => r.uid === me.uid)?.value || 0) : 0;
  else { const pu = Number(meEx?.premiumUntil) || 0; myVal = pu > Date.now() ? Math.ceil((pu - Date.now()) / 86400000) : 0; }
  const myRank = myIndex >= 0 ? String(myIndex + 1) : me && myVal > 0 ? '100+' : '–';

  const pickChip = (k: Chip) => {
    if (k === chip) return;
    setChip(k);
    try { window.history.replaceState(null, '', '/ranking?board=' + boardParam(k)); } catch {}
  };
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push('/'); };

  const emptyMsg: ReactNode = board === 'premium'
    ? <>Belum ada pengguna Premium aktif.<br />Jadi yang pertama lewat menu Premium.</>
    : board === 'charisma'
      ? <>Belum ada yang mendapat hati.<br />Tulis komentar dan kumpulkan hati dari pembaca lain.</>
      : <>Belum ada pembaca di peringkat ini.<br />Baca chapter untuk jadi yang pertama.</>;

  return (
    <div className={'rk-root  font-rob'} style={{ ['--u' as string]: 'min(1vw, 4.48px)', background: '#141416', color: '#fff', minHeight: '100vh', paddingBottom: 152, maxWidth: 448, margin: '0 auto -112px' } as CSSProperties}>
      <style>{`
a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}
.rk-fav{-webkit-tap-highlight-color:transparent}
.rk-chips{scrollbar-width:none}.rk-chips::-webkit-scrollbar{display:none}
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

      {/* tab */}
      <div style={{ margin: `${U(1.6)} ${U(3.9)} 0`, display: 'flex', padding: U(1), borderRadius: U(4.2), border: '2px solid #2B2D33', background: '#16171A', gap: U(1) }}>
        {CHIPS.map((c) => {
          const on = c.k === chip;
          return (
            <button key={c.k} onClick={() => pickChip(c.k)} style={{ flex: 1, height: U(9.4), minHeight: 36, borderRadius: U(3.4), border: 0, fontSize: F(4.2, 15), fontWeight: 800, background: on ? theme.accent : 'transparent', color: on ? theme.accentText : '#8A8D96' }}>{c.label}</button>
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
      ) : rows.length === 0 ? (
        <div style={{ padding: '70px 20px', textAlign: 'center', color: MUTED, fontWeight: 600, lineHeight: 1.5 }}>{emptyMsg}</div>
      ) : (
        <>
          {podiumOn && <Podium items={podium} ex={ex} chip={chip} board={board} theme={theme} favs={favs} onFav={toggleFav} />}

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: `${U(4.6)} ${U(3.9)} ${U(2.9)}` }}>
            <div style={{ fontSize: F(4.1, 16), fontWeight: 800, letterSpacing: -0.3 }}>Semua Pembaca</div>
            <div style={{ fontSize: F(2.9, 11), fontWeight: 700, color: MUTED }}>{podiumOn ? `4–${Math.max(4, shown.length)}` : `${shown.length} pembaca`}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: U(1.7), padding: `0 ${U(3.1)}` }}>
            {listRows.slice(0, vis).map((it) => (
              <ListRow key={it.r.uid} r={it.r} rank={it.rank} e={ex[it.r.uid]} board={board} chip={chip} mineRow={!!me && it.r.uid === me.uid} theme={theme} fav={favs.includes(it.r.uid)} onFav={toggleFav} />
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
            {board === 'charisma' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Top Charisma</div>
                <div style={{ color: '#D6D4DE', fontWeight: 700, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>
                  • Charisma = jumlah hati (like) yang diterima komentarmu<br />
                  • Urutan berdasarkan hati terbanyak sepanjang waktu<br />
                  • Makin banyak orang menyukai komentarmu, makin tinggi peringkatmu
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
