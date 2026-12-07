"use client";

import { Suspense, memo, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUserStats } from '@/lib/store';
import { currentSeason, rankFor, fmt, fmtC, targetsFor, POINTS_PER_CHAPTER, NIGHT_BONUS, DAILY_BONUS } from '@/lib/season';
import { fetchTop, pushSeasonScore, getUser, getFirebase } from '@/lib/leaderboard';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import AngelBadge from '@/components/AngelBadge';
import RolePill from '@/components/RolePill';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import { TierPill } from '@/components/LevelPill';
import { ClanMedal, ClanRibbon } from '@/components/clan/ClanBadge';
import ClanTag from '@/components/clan/ClanTag';
import { fb, levelOf, memberCap, nf as cnf, tierOf, topClans } from '@/lib/clan';
import type { Clan } from '@/lib/clan';
import { ADMIN_TIER, tierFor, nf } from '@/lib/levelTiers';
import { isPremiumRole } from '@/lib/premium';
import { formatShortId } from '@/lib/utils';
import '../glass.css';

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
const ACCENT_BLUE = '#2E6BE6';

// ───────────────────────── papan & tema ─────────────────────────
type BoardId = 'reader' | 'premium' | 'giveaway' | 'clan';
type Chip = 'level' | 'premium' | 'giveaway' | 'clan';
type Theme = { id: BoardId; title: string; accent: string; accentText: string; cardBg: string; cardBorder: string; rowRing: string; rowGlow: string };
const THEMES: Record<BoardId, Theme> = {
  clan: { id: 'clan', title: 'Top Clan', accent: '#2F6FE4', accentText: '#FFFFFF', cardBg: 'linear-gradient(180deg,#7B7B7D 0%,#58585C 30%,#2E2E32 68%,#1C1C1F 100%)', cardBorder: 'rgba(255,255,255,.22)', rowRing: 'linear-gradient(135deg,#FF6B8E,#C13584)', rowGlow: 'rgba(255,92,154,.45)' },
  reader: { id: 'reader', title: 'Top Pembaca', accent: '#35D6EE', accentText: '#062B33', cardBg: 'linear-gradient(180deg,#17566A 0%,#10394A 45%,#0C2531 100%)', cardBorder: '#2A8197', rowRing: 'linear-gradient(135deg,#FF6B8E,#C13584)', rowGlow: 'rgba(255,92,154,.45)' },
  premium: { id: 'premium', title: 'Top Premium', accent: '#F5C451', accentText: '#2A2208', cardBg: 'linear-gradient(180deg,#6B5420 0%,#443515 45%,#261D0C 100%)', cardBorder: '#9A7B2E', rowRing: 'linear-gradient(135deg,#FFD66B,#B8860B)', rowGlow: 'rgba(245,196,81,.4)' },
  giveaway: { id: 'giveaway', title: 'Top Giveaway', accent: '#7DE3F4', accentText: '#062B33', cardBg: 'linear-gradient(165deg,rgba(56,189,248,.24) 0%,rgba(129,140,248,.14) 50%,rgba(255,255,255,.04) 100%)', cardBorder: 'rgba(255,255,255,.18)', rowRing: 'linear-gradient(135deg,#FF6B8E,#C13584)', rowGlow: 'rgba(255,92,154,.45)' },
};
const CHIPS: { k: Chip; label: string }[] = [
  { k: 'premium', label: 'Premium' },
  { k: 'level', label: 'Level' },
  { k: 'giveaway', label: 'Giveaway' },
  { k: 'clan', label: 'Clan' },
];
const PILL_TXT: Record<Chip, string> = { level: 'Peringkat Level', premium: 'Peringkat Premium', giveaway: 'Peringkat Giveaway', clan: 'Peringkat Level' };
// alamat ?board=... <-> tab (Level memakai papan 'reader' supaya link lama tetap jalan)
const chipOf = (b: string): Chip => (b === 'premium' ? 'premium' : b === 'reader' || b === 'level' ? 'level' : b === 'clan' ? 'clan' : 'giveaway');
const boardParam = (k: Chip) => (k === 'level' ? 'reader' : k);

// ───────────────────────── data ─────────────────────────
type BRow = { uid: string; name: string; photo: string; value: number; points?: number; win?: boolean };
type Extra = { displayName?: string; photoURL?: string; role?: string; premiumUntil?: number; activeBorder?: string; activeWallpaper?: string; level?: number; adminLevel?: boolean; lencana?: string; shortId?: number; sultan?: boolean };
type Item = { r: BRow; rank: number };
const XF = ['displayName', 'photoURL', 'role', 'premiumUntil', 'activeBorder', 'activeWallpaper', 'level', 'adminLevel', 'shortId', 'sultan'];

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
  if (b === 'reader' && (tab === '30d' || tab === '7d')) {
    // 30D / 7D = poin baca yang dikumpulkan dalam rentang itu (dicatat per hari di leaderboard/s<id>/<uid>/daily)
    const ymd = (t: number) => { const d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
    const sinceT = Date.now() - (tab === '30d' ? 30 : 7) * 86400000;
    const sinceY = ymd(sinceT);
    const ids = Array.from(new Set([seasonId, currentSeason(new Date(sinceT)).id]));
    const sum: Record<string, { name: string; photo: string; n: number }> = {};
    for (const id of ids) {
      let snap: any;
      try { snap = await db.ref(`leaderboard/s${id}`).orderByChild('points').limitToLast(300).get(); } catch { continue; }
      snap.forEach((c: any) => {
        const v = c.val() || {};
        const d = v.daily || {};
        let n = 0;
        for (const k in d) if (Number(k) >= sinceY) n += Number(d[k]) || 0;
        if (n > 0) {
          const uid = String(c.key);
          const cur = sum[uid] || { name: v.name || 'User', photo: v.photo || '', n: 0 };
          cur.n += n; sum[uid] = cur;
        }
      });
    }
    return Object.entries(sum).map(([uid, s2]) => ({ uid, name: s2.name, photo: s2.photo, value: s2.n, points: s2.n, win: true })).sort((a, b2) => b2.value - a.value).slice(0, 100);
  }
  if (b === 'premium' && tab === 'all') {
    // sinkronkan gelar Sultan (Top 1) dulu supaya role-nya sudah terpasang saat papan ini ditampilkan; dibatasi 4 detik
    try { await Promise.race([fetch('/api/sultan').then((r) => r.text()), new Promise((res) => setTimeout(res, 4000))]); } catch {}
  }
  if (b === 'premium' && (tab === '30d' || tab === '7d')) {
    // 30D / 7D = hari Premium yang dibeli dalam rentang itu (dihitung di server dari riwayat pembayaran)
    const r = await fetch('/api/ranking/premium?p=' + tab);
    const d = await r.json();
    return (d.rows || []).map((x: any) => ({ uid: String(x.uid), name: 'User', photo: '', value: Number(x.value) || 0 }));
  }
  if (b === 'reader') {
    // Papan Level: ambil pengguna dengan level tertinggi dari SEMUA akun (bukan cuma yang punya poin musim ini),
    // jadi akun berlevel tinggi yang jarang baca musim ini (mis. Lv 600) tetap masuk. Perlu .indexOn "level" di rules users.
    try {
      const lv = await db.ref('users').orderByChild('level').limitToLast(100).get();
      const out: BRow[] = [];
      lv.forEach((c: any) => { const v = c.val() || {}; out.push({ uid: String(c.key), name: v.displayName || 'User', photo: v.photoURL || '', value: Number(v.level) || 1 }); });
      if (out.length) return out.sort((x, y) => y.value - x.value);
    } catch {}
    const u = await getUser();
    if (u) await pushSeasonScore(); // cadangan: sinkronkan poin lokal dulu
    const top = await fetchTop(seasonId);
    return top.map((r) => ({ uid: r.uid, name: r.name, photo: r.photo, value: r.points, points: r.points }));
  }
  if (b === 'giveaway' && (tab === '30d' || tab === '7d')) {
    // 30D / 7D = jumlah hari yang dibagikan (hari x jumlah penerima) dalam rentang itu, dari daftar giveaway terbaru
    const since = Date.now() - (tab === '30d' ? 30 : 7) * 86400000;
    let gs: any;
    try { gs = await db.ref('giveaways').orderByKey().limitToLast(500).get(); } catch { return []; }
    const sum: Record<string, number> = {};
    gs.forEach((c: any) => {
      const v = c.val() || {};
      if (v.uid && (Number(v.waktu) || 0) >= since) sum[v.uid] = (sum[v.uid] || 0) + (Number(v.hari) || 0) * (Number(v.jumlah) || 0);
    });
    return Object.entries(sum).filter(([, n]) => n > 0).map(([uid, n]) => ({ uid, name: 'User', photo: '', value: n })).sort((a, b2) => b2.value - a.value).slice(0, 100);
  }
  if (b === 'giveaway') {
    // Giveaway = total hari Premium yang sudah dibagikan lewat giveaway, sepanjang waktu: giveawayTop/all/<uid>
    let snap: any;
    try { snap = await db.ref('giveawayTop/all').orderByValue().limitToLast(100).get(); }
    catch { snap = await db.ref('giveawayTop/all').get(); }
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
  const maou = ex?.role === 'Maou';
  const malaikat = ex?.role === 'Malaikat';
  const sultan = ex?.role === 'Sultan';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0, justifyContent: center ? 'center' : 'flex-start', maxWidth: '100%', fontSize: size }}>
      {prefix && <span style={{ fontWeight: weight, whiteSpace: 'nowrap', color: prefixColor }}>{prefix}</span>}
      <PremiumName premium={verified} dev={dev} admin={admin} streamer={streamer} teman={teman} maou={maou} malaikat={malaikat} sultan={sultan} style={{ fontWeight: weight, letterSpacing: -0.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{name}</PremiumName>
      {verified && <VerifiedBadge size={14} />}
      {dev && <DevBadge size={15} />}
      {admin && <AdminBadge size={15} />}
      {streamer && <StreamerBadge size={15} />}
      {teman && <TemanBadge size={15} />}
      {maou && <MaouBadge size={15} />}
      {malaikat && <AngelBadge size={15} />}
      {(sultan || ex?.sultan === true) && <RolePill role="Sultan" height={16} fontSize={9.5} />}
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
function LvPill({ e, size = 3.1, dot = false }: { e?: Extra; size?: number; dot?: boolean }) {
  const has = e?.adminLevel || e?.level !== undefined;
  const lvl = Number(e?.level) || 1;
  const tier = e?.adminLevel ? ADMIN_TIER : has ? tierFor(lvl) : tierFor(0);
  const pre = dot ? 'Lv. ' : 'Lv ';
  const text = e?.adminLevel ? pre + '?' : has ? pre + nf(lvl) : pre + '–';
  return <TierPill tier={tier} text={text} fontSize={F(size, 11)} iconSize={13} style={{ flex: '0 0 auto' }} />;
}

// ───────────────────────── podium "The Big 3" ─────────────────────────
const DOTS: [number, number][] = [[69, 3.5], [64.8, 12], [78.6, 31.5], [83.8, 80], [93, 58], [96.5, 40], [51, 68], [8, 20], [22, 46], [12, 62]];

const POD = {
  1: { blockH: 17.1, blockBg: 'linear-gradient(180deg,rgba(245,196,81,.46) 0%,rgba(245,196,81,.10) 100%)', edge: '#E3B53A', num: '#E9B93C', numSz: 7.4, flex: '31.2 1 0', ring: '#F2B420', avD: 20.6, nameSz: 4.3, priSz: 6.4 },
  2: { blockH: 11.6, blockBg: 'linear-gradient(180deg,rgba(203,213,225,.34) 0%,rgba(203,213,225,.06) 100%)', edge: '#A5ACB4', num: '#C9CFD6', numSz: 5.9, flex: '26.5 1 0', ring: '#C7CCD4', avD: 15, nameSz: 3.7, priSz: 4.5 },
  3: { blockH: 8.1, blockBg: 'linear-gradient(180deg,rgba(217,140,53,.38) 0%,rgba(217,140,53,.07) 100%)', edge: '#C98B3F', num: '#D98C35', numSz: 5.4, flex: '26.6 1 0', ring: '#E39A2D', avD: 15, nameSz: 3.7, priSz: 4.5 },
} as const;

// Nilai utama yang tampil (XP / Level / hari Premium) — label & satuan sama seperti sebelumnya
function valueOf(r: BRow, e: Extra | undefined, chip: Chip, board: BoardId): ReactNode {
  const unit = (t: string) => <span style={{ fontSize: '0.5em', fontWeight: 700, opacity: 0.8, marginLeft: '0.25em' }}>{t}</span>;
  if (board === 'reader' && r.win) return <>{nf(r.value)}{unit('poin')}</>;
  if (board === 'premium') return <>{r.value}{unit('hari')}</>;
  if (board === 'giveaway') return <>{fmtC(r.value)}{unit('hari')}</>;
  return e?.adminLevel ? 'Lv ?' : e?.level !== undefined ? 'Lv ' + nf(Number(e.level) || 1) : 'Lv –';
}

function PodiumCol({ it, pos, chip, board, ex, giv = false }: { it?: Item; pos: 1 | 2 | 3; chip: Chip; board: BoardId; ex?: Extra; giv?: boolean }) {
  const c = POD[pos];
  const blockH = giv ? ({ 1: 14.8, 2: 9.9, 3: 6.9 } as const)[pos] : c.blockH;
  const r = it?.r;
  const nm = r ? (ex?.displayName || r.name) : '';
  return (
    <div className="rk-pop" style={{ animationDelay: (pos === 1 ? 0.05 : pos === 2 ? 0.18 : 0.28) + 's', flex: c.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {r && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
          <Link href={`/user?uid=${r.uid}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', color: 'inherit', textDecoration: 'none' }}>
            <div style={{ position: 'relative', marginTop: pos === 1 ? U(4) : 0 }}>
              <Ava name={nm} photo={ex?.photoURL || r.photo} size={U(c.avD)} ring={c.ring} ringW={U(pos === 1 ? 1 : 0.8)} borderKey={ex?.activeBorder} />
              {pos === 1 && <div style={{ position: 'absolute', top: U(-4.6), left: '50%', width: U(7.6), transform: 'translateX(-50%)', zIndex: 3 }}><CrownGem w="100%" /></div>}
            </div>
            <div style={{ marginTop: U(2), width: '100%' }}><NameLine name={nm} ex={ex} size={F(c.nameSz, 12)} weight={700} center /></div>
            <div style={{ marginTop: U(0.4), fontSize: F(3.2, 11), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>{formatShortId(ex?.shortId, r.uid)}</div>
            <div style={{ marginTop: U(1), display: 'flex', justifyContent: 'center' }}><LvPill e={ex} dot={giv} /></div>
            <div style={{ marginTop: U(1), fontSize: F(c.priSz, 15), fontWeight: 900, letterSpacing: -0.3, lineHeight: 1.12, color: pos === 1 ? GOLD_TXT : '#fff', whiteSpace: 'nowrap' }}>{valueOf(r, ex, chip, board)}</div>
            {giv && <div style={{ marginTop: U(1.6), display: 'flex', justifyContent: 'center', minHeight: U(5) }}><ClanTag uid={r.uid} height={20} /></div>}
          </Link>
        </div>
      )}
      <div style={{ position: 'relative', marginTop: U(2.4), width: '100%', height: U(blockH), borderRadius: `${U(3.8)} ${U(3.8)} 0 0`, background: c.blockBg, borderTop: `2px solid ${c.edge}`, borderLeft: `1px solid ${c.edge}55`, borderRight: `1px solid ${c.edge}55`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: F(c.numSz, 20), fontWeight: 900, color: c.num, textShadow: '0 2px 6px rgba(0,0,0,.35)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)' }}>
        {pos}
      </div>
    </div>
  );
}

function Podium({ items, ex, chip, board, theme, giv = false, pillTxt }: { items: Item[]; ex: Record<string, Extra>; chip: Chip; board: BoardId; theme: Theme; giv?: boolean; pillTxt?: string }) {
  const col = (i: number, pos: 1 | 2 | 3) => (
    <PodiumCol it={items[i]} pos={pos} chip={chip} board={board} giv={giv} ex={items[i] ? ex[items[i].r.uid] : undefined} />
  );
  return (
    <div style={{ position: 'relative', margin: `${U(3)} ${U(giv ? 3.06 : 3.9)} 0`, borderRadius: U(5.6), border: '1px solid ' + theme.cardBorder, background: theme.cardBg, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.24), 0 14px 36px rgba(0,0,0,.35)', WebkitBackdropFilter: 'blur(14px) saturate(140%)', backdropFilter: 'blur(14px) saturate(140%)', overflow: 'hidden', padding: `${U(3.3)} ${U(giv ? 1.85 : 2.2)} 0`, minHeight: U(giv ? 79.9 : 89.8), boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
      {/* sorotan cahaya + titik kilau (diam) */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: giv ? '41%' : '34%', height: giv ? '56%' : '54%', transform: 'translateX(-50%)', clipPath: giv ? 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)' : 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: giv ? 'linear-gradient(180deg, rgba(255,236,170,.40) 0%, rgba(255,236,170,.14) 62%, rgba(255,236,170,0) 100%)' : 'linear-gradient(180deg, rgba(224,200,142,.5) 0%, rgba(224,200,142,.18) 62%, rgba(224,200,142,0) 100%)', pointerEvents: 'none' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {DOTS.map(([x, y], i) => (
          <span key={i} style={{ position: 'absolute', left: x + '%', top: y + '%', width: U(0.7), height: U(0.7), borderRadius: '50%', background: 'rgba(214,214,214,.55)' }} />
        ))}
      </div>

      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${U(1.7)} 0 ${U(2.1)}`, height: U(5.5), zIndex: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: U(1.9), fontSize: F(4, 15), fontWeight: 800, color: theme.accent, whiteSpace: 'nowrap' }}>
          <Crown w={U(3.2)} />{giv ? 'The Big 3' : 'Pembaca Teratas'}
        </div>
        <span style={{ fontSize: F(2.8, 10.5), fontWeight: 500, color: '#E6E6EA', background: 'rgba(255,255,255,.10)', border: '1px solid rgba(255,255,255,.16)', padding: `0 ${U(2.3)}`, height: U(5.1), display: 'flex', alignItems: 'center', borderRadius: 99, whiteSpace: 'nowrap' }}>{pillTxt || PILL_TXT[chip]}</span>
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
const ListRow = memo(function ListRow({ r, rank, e, board, chip, mineRow, theme, giv = false }: { r: BRow; rank: number; e?: Extra; board: BoardId; chip: Chip; mineRow: boolean; theme: Theme; giv?: boolean }) {
  const nm = e?.displayName || r.name;
  return (
    <div className="kg-card" style={{ borderRadius: U(4.2), ...(mineRow ? { borderColor: 'rgba(129,140,248,.8)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.2), inset 0 0 18px rgba(99,102,241,.28)' } : null), contentVisibility: 'auto', containIntrinsicSize: 'auto 80px' }}>
      <div style={{ display: 'flex', alignItems: 'center', minHeight: giv ? undefined : U(17), boxSizing: 'border-box', padding: `${U(1.5)} ${U(1.2)} ${U(1.5)} 0` }}>
        <Link href={`/user?uid=${r.uid}`} style={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0, color: 'inherit', textDecoration: 'none' }}>
          <span style={{ width: U(8.8), flex: `0 0 ${U(8.8)}`, textAlign: 'center', fontSize: F(3.9, 15), fontWeight: 800, letterSpacing: -0.3 }}>{rank}</span>
          <div style={{ flex: '0 0 auto', borderRadius: '50%', boxShadow: `0 0 ${U(2.6)} ${theme.rowGlow}` }}>
            <Ava name={nm} photo={e?.photoURL || r.photo} size={U(giv ? 10.5 : 12.6)} ring={theme.rowRing} ringW={U(0.7)} borderKey={e?.activeBorder} />
          </div>
          <div style={{ flex: 1, minWidth: 0, marginLeft: U(2.4), display: 'flex', flexDirection: 'column', gap: U(1) }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: U(1.5), minWidth: 0 }}>
              <div style={{ flex: 1, minWidth: 0 }}><NameLine name={nm} ex={e} size={F(giv ? 3.4 : 4, 14)} weight={giv ? 500 : 700} /></div>
              <div style={{ flex: '0 0 auto', fontSize: F(giv ? 3.2 : 4, 14), fontWeight: 800, letterSpacing: -0.3, whiteSpace: 'nowrap' }}>{valueOf(r, e, chip, board)}</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: U(2), rowGap: U(0.8), minWidth: 0 }}>
              <LvPill e={e} dot={giv} />
              {giv && <ClanTag uid={r.uid} height={18} />}
              <span style={{ fontSize: F(3.2, 11), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>{formatShortId(e?.shortId, r.uid)}</span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
});

// ───────────────────────── papan Clan ─────────────────────────
const statusOf = (c: Clan, L: number) =>
  c.members >= memberCap(L) ? { t: 'Penuh', bg: '#2d2e33', fg: '#c4c4ca' }
  : c.join === 'open' ? { t: 'Terbuka', bg: '#143a26', fg: '#4ade80' }
  : c.join === 'invite' ? { t: 'Persetujuan', bg: '#3a2f10', fg: '#f2b420' }
  : { t: 'Undangan', bg: '#2a2550', fg: '#b9a8ff' };

const CPOD = {
  1: { medal: 128, tagBg: '#0A0A0C', tagCol: '#fff', nameSz: 4.3, lvSz: 6.4 },
  2: { medal: 97, tagBg: '#1D2A82', tagCol: '#CFE0FF', nameSz: 3.7, lvSz: 4.5 },
  3: { medal: 97, tagBg: '#7a1414', tagCol: '#ffd0d0', nameSz: 3.7, lvSz: 4.5 },
} as const;

function ClanCol({ c, pos, onOpen }: { c?: Clan; pos: 1 | 2 | 3; onOpen: (id: string) => void }) {
  const p = POD[pos];
  const k = CPOD[pos];
  const lv = c ? levelOf(c.xp).level : 0;
  return (
    <div style={{ flex: p.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {c && (
        <button type="button" onClick={() => onOpen(c.id)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', background: 'transparent', border: 0, color: '#fff', padding: 0, fontFamily: 'inherit' }}>
          <ClanMedal emblem={c.emblem} color={c.color} level={lv} size={k.medal} forceTier noWings={pos === 3} wingScale={0.87} crownScale={1.35} crownY={-5.7} />
          <span style={{ marginTop: U(0.4), background: k.tagBg, color: k.tagCol, fontWeight: 900, fontSize: F(2.9, 11), letterSpacing: 1.5, padding: `${U(0.6)} ${U(2.1)}`, borderRadius: 5 }}>{c.tag}</span>
          <span style={{ marginTop: U(1.3), width: '100%', fontSize: F(k.nameSz, 12), fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'center' }}>{c.name}</span>
          <span style={{ marginTop: U(0.6), fontSize: F(k.lvSz, 15), fontWeight: 900, letterSpacing: -0.3, color: pos === 1 ? GOLD_TXT : '#fff', whiteSpace: 'nowrap' }}>Lv {lv}</span>
          <span style={{ marginTop: U(0.6), fontSize: F(2.9, 11), color: '#C9C9CE', whiteSpace: 'nowrap' }}>{cnf(c.members)}/{cnf(memberCap(lv))}</span>
        </button>
      )}
      <div style={{ position: 'relative', marginTop: U(2.4), width: '100%', height: U(p.blockH), borderRadius: `${U(3.8)} ${U(3.8)} 0 0`, background: p.blockBg, borderTop: `2px solid ${p.edge}`, borderLeft: `1px solid ${p.edge}55`, borderRight: `1px solid ${p.edge}55`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: F(p.numSz, 20), fontWeight: 900, color: p.num, textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>{pos}</div>
    </div>
  );
}

function ClanBoard({ theme }: { theme: Theme }) {
  const router = useRouter();
  const [rows, setRows] = useState<Clan[] | null>(null);
  const [err, setErr] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let stop = false;
    setErr(false);
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000));
    Promise.race([fb().then(({ db }) => topClans(db, 'xp', 100)), timeout])
      .then((r) => { if (!stop) setRows(r); })
      .catch(() => { if (!stop) setErr(true); });
    return () => { stop = true; };
  }, [retry]);
  const open = (id: string) => router.push('/komikstore/clan/detail?id=' + id);

  if (err) return (
    <div style={{ padding: '60px 20px', textAlign: 'center', color: MUTED, fontWeight: 600 }}>
      Peringkat belum bisa dimuat.
      <div style={{ marginTop: 10 }}><button type="button" onClick={() => setRetry((n) => n + 1)} style={{ color: '#4aa3ff', background: 'transparent', border: 0, fontSize: 16, fontWeight: 800 }}>Coba lagi</button></div>
    </div>
  );
  if (!rows) return <div style={{ padding: '90px 20px', textAlign: 'center', color: MUTED, fontWeight: 600 }}>Memuat peringkat...</div>;
  if (!rows.length) return <div style={{ padding: '70px 20px', textAlign: 'center', color: MUTED, fontWeight: 600, lineHeight: 1.5 }}>Belum ada clan di peringkat ini.</div>;

  const top = rows.slice(0, 3);
  const rest = rows.slice(3);
  return (
    <>
      <div style={{ position: 'relative', margin: `${U(3)} ${U(3.9)} 0`, borderRadius: U(5.6), border: `1.5px solid ${theme.cardBorder}`, background: theme.cardBg, overflow: 'hidden', padding: `${U(3.3)} ${U(2.2)} 0`, minHeight: U(89.8), boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
        <div aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: '34%', height: '54%', transform: 'translateX(-50%)', clipPath: 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: 'linear-gradient(180deg, rgba(224,200,142,.55) 0%, rgba(224,200,142,.2) 62%, rgba(224,200,142,0) 100%)', pointerEvents: 'none' }} />
        <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {DOTS.map(([x, y], i) => (
            <span key={i} style={{ position: 'absolute', left: x + '%', top: y + '%', width: U(0.7), height: U(0.7), borderRadius: '50%', background: 'rgba(214,214,214,.55)' }} />
          ))}
        </div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${U(1.7)} 0 ${U(2.1)}`, height: U(5.5), zIndex: 3 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: U(1.9), fontSize: F(4, 15), fontWeight: 800, color: LAV, whiteSpace: 'nowrap' }}>
            <Crown w={U(3.2)} />The Big 3
          </div>
          <span style={{ fontSize: F(2.8, 10.5), fontWeight: 500, color: '#DADADD', background: 'rgba(92,92,96,.85)', padding: `0 ${U(2.3)}`, height: U(5.1), display: 'flex', alignItems: 'center', borderRadius: 99, whiteSpace: 'nowrap' }}>Peringkat Level</span>
        </div>
        <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', alignItems: 'flex-end', gap: U(1.75), marginTop: U(4) }}>
          <ClanCol c={top[1]} pos={2} onOpen={open} />
          <ClanCol c={top[0]} pos={1} onOpen={open} />
          <ClanCol c={top[2]} pos={3} onOpen={open} />
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: `${U(4.6)} ${U(3.9)} ${U(2.9)}` }}>
        <div style={{ fontSize: F(4.1, 16), fontWeight: 800, letterSpacing: -0.3 }}>Top Clan</div>
        <div style={{ fontSize: F(2.9, 11), fontWeight: 700, color: MUTED }}>4–{Math.max(4, rows.length)}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: U(1.7), padding: `0 ${U(3.1)}` }}>
        {rest.map((c, i) => {
          const L = levelOf(c.xp).level;
          const st = statusOf(c, L);
          return (
            <button key={c.id} type="button" onClick={() => open(c.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, textAlign: 'left', background: '#1B1B1F', border: '2px solid #2B2B31', borderRadius: U(4.2), padding: '8px 7px 8px 0', color: '#fff', fontFamily: 'inherit', width: '100%', contentVisibility: 'auto', containIntrinsicSize: 'auto 80px' }}>
              <span style={{ width: U(8.8), flex: `0 0 ${U(8.8)}`, textAlign: 'center', fontSize: F(3.9, 15), fontWeight: 800, letterSpacing: -0.3 }}>{i + 4}</span>
              <div style={{ flex: '0 0 auto', marginLeft: -3 }}><ClanRibbon emblem={c.emblem} color={c.color} tag={c.tag} level={L} height={24} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: F(4, 14), fontWeight: 700, lineHeight: '18px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: '15px', marginTop: 3 }}><span style={{ color: GOLD_TXT }}>Lv {L}</span><span style={{ color: MUTED, fontWeight: 500 }}> · {tierOf(L).name}</span></div>
                <div style={{ fontSize: 11.5, lineHeight: '14px', color: MUTED, marginTop: 3, whiteSpace: 'nowrap' }}>{cnf(c.members)}/{cnf(memberCap(L))} · Min. Lv {cnf(c.minLevel)}</div>
              </div>
              <span style={{ flex: '0 0 auto', height: 23, display: 'flex', alignItems: 'center', padding: '0 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: st.bg, color: st.fg }}>{st.t}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ───────────────────────── halaman ─────────────────────────
function RankingInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const spBoard = sp?.get('board') || '';
  const season = currentSeason();
  const mine = useUserStats((s) => s.season);
  const [mounted, setMounted] = useState(false);
  const [chip, setChip] = useState<Chip>(chipOf(spBoard));
  const gtab = 'all' as 'all' | '30d' | '7d'; // tab 30D/7D dihapus: semua papan hanya All Time
  const [data, setData] = useState<Record<string, { rows: BRow[]; err?: string }>>({});
  const [ex, setEx] = useState<Record<string, Extra>>({});
  const exRef = useRef<Record<string, Extra>>({});
  const [me, setMe] = useState<any>(null);
  const [sheet, setSheet] = useState(false);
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

  useEffect(() => {
    setMounted(true);
    getUser().then(async (u) => {
      setMe(u || null);
      if (!u) return;
      fetchExtras([u.uid], putEx, exRef.current);
    }).catch(() => {});
  }, []);

  // papan mengikuti alamat (?board=reader|premium|giveaway), jadi banner langsung buka papan yang sesuai
  useEffect(() => { setChip(chipOf(spBoard)); }, [spBoard]);

  const board: BoardId = chip === 'level' ? 'reader' : chip;
  const theme = THEMES[board];
  const giv = board === 'giveaway';
  const key = board === 'clan' ? board : board + ':' + gtab;
  const cur = data[key];

  useEffect(() => {
    if (board === 'clan' || data[key]) return;
    let alive = true;
    (async () => {
      let rows: BRow[] = [];
      let err = '';
      try { rows = await loadRows(board, gtab, season.id); } catch (e: any) { err = e?.message || 'Gagal memuat peringkat'; }
      if (!alive) return;
      // 10 teratas (podium + layar pertama) dimuat dulu supaya nama & foto tidak berkedip
      await fetchExtras(rows.slice(0, 10).map((r) => r.uid), putEx, exRef.current);
      if (!alive) return;
      setData((d) => ({ ...d, [key]: { rows, err } }));
      fetchExtras(rows.slice(10).map((r) => r.uid), (o) => { if (alive) putEx(o); }, exRef.current);
    })();
    return () => { alive = false; };
  }, [board, key]); // eslint-disable-line react-hooks/exhaustive-deps

  // akun Developer tidak ikut peringkat (role dibaca dari profil yang sudah dimuat)
  const rows = (cur?.rows || []).filter((r) => ex[r.uid]?.role !== 'Developer');
  const loading = !cur;

  // urutan tampilan: Premium / Giveaway = urutan dari server, Level = urut level tertinggi
  let ranked: Item[] = rows.map((r, i) => ({ r, rank: i + 1 }));
  if (chip === 'level' && gtab === 'all') {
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
  else if (board === 'giveaway') myVal = me ? (rows.find((r) => r.uid === me.uid)?.value || 0) : 0;
  else { const pu = Number(meEx?.premiumUntil) || 0; myVal = pu > Date.now() ? Math.ceil((pu - Date.now()) / 86400000) : 0; }
  const myRank = myIndex >= 0 ? String(myIndex + 1) : me && myVal > 0 ? '100+' : '–';

  const pickChip = (k: Chip) => {
    if (k === chip) return;
    setChip(k);
    try { window.history.replaceState(null, '', '/ranking?board=' + boardParam(k)); } catch {}
  };
  const goBack = () => { if (window.history.length > 1) router.back(); else router.push('/'); };

  const emptyMsg: ReactNode = gtab !== 'all' && board === 'premium'
    ? <>Belum ada pembelian Premium<br />dalam {gtab === '30d' ? '30' : '7'} hari terakhir.</>
    : gtab !== 'all' && board === 'reader'
      ? <>Poin harian dicatat mulai sekarang,<br />jadi periode ini terisi pelan-pelan.</>
      : board === 'premium'
    ? <>Belum ada pengguna Premium aktif.<br />Jadi yang pertama lewat menu Premium.</>
    : board === 'giveaway'
      ? <>Belum ada yang membagikan giveaway.<br />Buat giveaway Premium lewat Chat Global.</>
      : <>Belum ada pembaca di peringkat ini.<br />Baca chapter untuk jadi yang pertama.</>;

  return (
    <div className={'rk-root  font-rob'} style={{ ['--u' as string]: 'min(1vw, 4.48px)', background: 'transparent', color: '#fff', minHeight: '100vh', paddingBottom: 152, maxWidth: 448, margin: '0 auto -112px' } as CSSProperties}>
      <style>{`
a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}
.rk-chips{scrollbar-width:none}.rk-chips::-webkit-scrollbar{display:none}
`}</style>

      {/* header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: U(3.4), padding: `calc(env(safe-area-inset-top, 0px) + ${U(3.4)}) ${U(3.9)} ${U(1.6)}` }}>
        <button onClick={goBack} aria-label="Kembali" className="kg-glass" style={{ width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0, color: '#fff', flex: '0 0 auto' }}>
          <svg width={21} height={21} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: F(5.2, 19), fontWeight: 800, letterSpacing: -0.4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Orang Orang Baik</div>
          <div style={{ fontSize: F(2.9, 11.5), fontWeight: 500, color: 'rgba(255,255,255,.6)', marginTop: 1 }}>Donatur giveaway sepanjang masa</div>
        </div>
        <button onClick={() => setSheet(true)} aria-label="Info peringkat" className="kg-glass" style={{ width: 42, height: 42, borderRadius: '50%', display: 'grid', placeItems: 'center', padding: 0, flex: '0 0 auto' }}>
          <svg width={21} height={21} viewBox="0 0 24 24" fill="none" stroke="#E4E3EC" strokeWidth={1.8} strokeLinecap="round"><circle cx={12} cy={12} r={9.5} /><line x1={12} y1={11} x2={12} y2={17} /><circle cx={12} cy={7.6} r={0.6} fill="#E4E3EC" /></svg>
        </button>
      </div>

      {chip === 'clan' ? (
        <ClanBoard theme={theme} />
      ) : loading ? (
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
          {podiumOn && <Podium items={podium} ex={ex} chip={chip} board={board} theme={theme} giv={giv} pillTxt={giv ? (gtab === 'all' ? 'Sepanjang masa' : gtab === '30d' ? '30 hari terakhir' : '7 hari terakhir') : undefined} />}

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: `${U(4.6)} ${U(3.9)} ${U(2.9)}` }}>
            <div style={{ fontSize: F(4.1, 16), fontWeight: 800, letterSpacing: -0.3 }}>{giv ? 'Top Donatur Giveaway' : 'Semua Pembaca'}</div>
            <div style={{ fontSize: F(2.9, 11), fontWeight: 700, color: MUTED }}>{podiumOn ? `4–${Math.max(4, shown.length)}` : `${shown.length} pembaca`}</div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: U(1.7), padding: `0 ${U(3.1)}` }}>
            {listRows.slice(0, vis).map((it) => (
              <ListRow key={it.r.uid} r={it.r} rank={it.rank} e={ex[it.r.uid]} board={board} chip={chip} mineRow={!!me && it.r.uid === me.uid} theme={theme} giv={giv} />
            ))}
            {listRows.length > vis && <div ref={setSentinel} style={{ height: 40 }} />}
          </div>
        </>
      )}

      {/* Posisi kamu (menempel di atas navbar) */}
      <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', width: 'min(100%, 448px)', bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', padding: `0 ${U(2.5)}`, boxSizing: 'border-box', zIndex: 40 }}>
        {me ? null : (
          !loading && (
            <Link href="/profile" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'linear-gradient(145deg,rgba(99,102,241,.40),rgba(99,102,241,.14))', border: '1px solid rgba(165,180,252,.45)', borderRadius: U(4.2), padding: '10px 14px', fontSize: 14, fontWeight: 700, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25), 0 8px 24px rgba(0,0,0,.4)', WebkitBackdropFilter: 'blur(14px)', backdropFilter: 'blur(14px)' }}>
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
          <div className="kg-sheet" style={{ position: 'relative', borderRadius: '28px 28px 0 0', maxHeight: '82vh', overflowY: 'auto', padding: '14px 20px 28px', width: 'min(100%, 448px)', margin: '0 auto' }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.2)', margin: '0 auto 16px' }} />
            {board === 'reader' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Season {season.id}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: MUTED, marginTop: 2 }}>{season.label} · {season.daysLeft} hari lagi</div>
                <div style={{ background: '#2E2D37', borderRadius: 16, padding: 16, marginTop: 14 }}>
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
            {board === 'giveaway' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Top Giveaway</div>
                <div style={{ color: '#D6D4DE', fontWeight: 700, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>
                  • Giveaway = hari Premium yang kamu bagikan lewat Chat Global<br />
                  • Dihitung dari durasi x jumlah penerima, sepanjang waktu<br />
                  • Makin banyak hari yang dibagikan, makin tinggi peringkatmu
                </div>
              </>
            )}
            {board === 'clan' && (
              <>
                <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -1 }}>Top Clan</div>
                <div style={{ color: '#D6D4DE', fontWeight: 700, fontSize: 14, lineHeight: 1.6, marginTop: 8 }}>
                  • Urutan berdasarkan level clan tertinggi<br />
                  • Ketuk clan untuk melihat detailnya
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
    <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
      <RankingInner />
    </Suspense>
  );
}
