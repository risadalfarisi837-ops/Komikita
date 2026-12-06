'use client';
import GlobalChatBar from '@/components/GlobalChatBar';

import { useEffect, useState, memo, useCallback, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useHistory } from '@/lib/store';
import { currentSeason } from '@/lib/season';
import { LevelPill } from '@/components/LevelPill';
import ExpBar from '@/components/ExpBar';
import { getFirebase } from '@/lib/leaderboard';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import { formatShortId } from '@/lib/utils';
import { PREMIUM_PLANS } from '@/lib/premiumPlans';
import { rp } from '@/lib/payment';
import { ClanRibbon, EmblemDot } from '@/components/clan/ClanBadge';
import ClanTag from '@/components/clan/ClanTag';
import { useU } from '@/components/useU';
import { CLAN_COLORS, levelOf, topClans } from '@/lib/clan';
import { prefetchBrowse } from '@/lib/browseCache';

// ─── Firebase ────────────────────────────────────────────────────────────────
declare global { interface Window { firebase: any; _fbReady: boolean; } }

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getFlag(title: string, type?: string, flagField?: string): string {
  if (flagField) return flagField; // dari scraper langsung
  if (type) {
    const t = type.toLowerCase();
    if (t.includes('manhua')) return '🇨🇳';
    if (t.includes('manhwa') || t.includes('webtoon')) return '🇰🇷';
    if (t.includes('manga')) return '🇯🇵';
    if (t.includes('comic')) return '🇺🇸';
  }
  // fallback tebak dari judul
  const tl = title.toLowerCase();
  if (tl.includes('manhua') || tl.includes('chinese')) return '🇨🇳';
  if (tl.includes('manga') || tl.includes('japanese')) return '🇯🇵';
  return '🇰🇷';
}
function getRating(desc: string): string | null {
  if (!desc) return null;
  const m = desc.match(/Score:\s*([\d.]+)/i);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return (isNaN(n) || n <= 0) ? null : n.toFixed(1);
}

// ─── Warna & util ────────────────────────────────────────────────────────────
const ACCENT = '#FF6B6B';
const CARD = '#2E2D37';
const MUTED = '#A9A7B8';
// Liquid glass: kaca bening di atas latar hitam (highlight tipis di tepi atas, blur + saturasi, bayangan dalam)
const GLASS: React.CSSProperties = {
  background: 'linear-gradient(135deg, rgba(255,255,255,.13) 0%, rgba(255,255,255,.04) 48%, rgba(255,255,255,.08) 100%)',
  backdropFilter: 'blur(22px) saturate(170%)',
  WebkitBackdropFilter: 'blur(22px) saturate(170%)',
  border: '1px solid rgba(255,255,255,.17)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,.38), inset 0 -1px 0 rgba(255,255,255,.05), 0 10px 30px rgba(0,0,0,.55)',
};

function typeLabel(item: any): string {
  const f = getFlag(item.title, item.type, item.flag);
  if (f === '🇰🇷') return 'Manhwa';
  if (f === '🇨🇳') return 'Manhua';
  if (f === '🇯🇵') return 'Manga';
  return 'Komik';
}
const clamp = (n: number): React.CSSProperties => ({ display: '-webkit-box', WebkitLineClamp: n, WebkitBoxOrient: 'vertical', overflow: 'hidden' });
const ell: React.CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

// ─── Header: kartu profil (level + EXP) + search + Minigame ─────────────────
function Header({ onSearch }: { onSearch: () => void }) {
  const router = useRouter();
  const u = useU();
  const [hasGift, setHasGift] = useState(false);
  const [me, setMe] = useState<{ uid: string; name: string; photo: string; level: number; exp: number; role: string; sultan?: boolean; adminLevel: boolean; border: string; sid: string } | null>(null);
  const [ready, setReady] = useState(false);   // false = masih memuat → tampil kerangka, bukan data default "Komikita / Lvl. 1"
  useEffect(() => {
    let alive = true;
    // Tampilkan profil terakhir dari cache langsung (sebelum Firebase siap) supaya tidak ada kedipan data default
    let cached = false;
    try {
      const c = JSON.parse(localStorage.getItem('komikita-home-me') || 'null');
      if (c && typeof c.name === 'string') { setMe({ uid: c.uid || '', name: c.name, photo: c.photo || '', level: Math.max(1, Number(c.level) || 1), exp: Math.max(0, Number(c.exp) || 0), role: c.role || 'Member', sultan: !!c.sultan, adminLevel: !!c.adminLevel, border: c.border || '', sid: c.sid || '' }); setHasGift(!!c.gift); setReady(true); cached = true; }
    } catch {}
    const t = setTimeout(async () => {
      try {
        const { auth, db } = await getFirebase();
        const u: any = auth.currentUser || await new Promise((res) => { const un = auth.onAuthStateChanged((x: any) => { un(); res(x); }); });
        if (!alive) return;
        if (!u) { try { localStorage.removeItem('komikita-home-me'); } catch {} setMe(null); setHasGift(false); setReady(true); return; }
        const d = (await db.ref(`users/${u.uid}`).get()).val() || {};
        if (!alive) return;
        const lv = Math.max(1, Math.floor(Number(d.level) || 1));
        const rawExp = d.exp === undefined || d.exp === null || !Number.isFinite(Number(d.exp)) ? (lv - 1) * 200 : Number(d.exp);
        const fresh = { uid: u.uid as string, name: d.displayName || u.displayName || 'User', photo: d.photoURL || u.photoURL || '', level: lv, exp: Math.max(0, Math.min(199, Math.floor(rawExp - (lv - 1) * 200))), role: (d.role as string) || 'Member', sultan: d.sultan === true, adminLevel: !!d.adminLevel, border: (d.activeBorder as string) || '', sid: formatShortId(d.shortId, u.uid) };
        const v = d.gifts || {};
        const gift = Object.values(v).some((g: any) => g && !g.claimed);
        setMe(fresh); setHasGift(gift); setReady(true);
        try { localStorage.setItem('komikita-home-me', JSON.stringify({ ...fresh, gift })); } catch {}
      } catch { if (alive) setReady(true); }
    }, cached ? 1200 : 250);
    return () => { alive = false; clearTimeout(t); };
  }, []);

  const level = me ? me.level : 1; // level diambil dari data level akun (bisa diset dari Dev)
  const role = me?.role || 'Member';
  const isDev = role === 'Developer';
  const isAdmin = role === 'Admin';
  const isStreamer = role === 'Streamer';
  const isTeman = role === 'Teman';
  const isMaou = role === 'Maou';
  const isSultan = role === 'Sultan';
  const isPremium = role === 'Komikita Premium' || isSultan;
  const BOX: React.CSSProperties = { ...GLASS, borderRadius: u(40) };

  return (
    <div style={{ padding: `${u(42)}px ${u(42)}px 0` }}>
      <div style={{ ...BOX, padding: `${u(31)}px ${u(32)}px ${u(22)}px`, borderRadius: u(50) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: u(42) }}>
        <div style={{ flex: '0 0 auto', margin: 0 }}>
          {!ready ? (
            <div style={{ width: u(126), height: u(126), borderRadius: '50%', background: '#3A3942' }} />
          ) : (
            <div
              role="button" tabIndex={0} aria-label="Lihat profil"
              onClick={() => { if (me?.uid) router.push('/user?uid=' + encodeURIComponent(me.uid)); else router.push('/profile'); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (me?.uid) router.push('/user?uid=' + encodeURIComponent(me.uid)); else router.push('/profile'); } }}
              style={{ position: 'relative', width: u(126), height: u(126), cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}
            >
              {me?.photo ? (
                <img decoding="async" src={me.photo} alt="" referrerPolicy="no-referrer" style={{ width: u(126), height: u(126), borderRadius: '50%', objectFit: 'cover', display: 'block' }} />
              ) : (
                <div style={{ width: u(126), height: u(126), borderRadius: '50%', background: '#3A3942', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 800 }}>{(me?.name || 'K').slice(0, 1).toUpperCase()}</div>
              )}
              {me?.border && BORDER_CATALOG[me.border]?.url && (
                <div style={{ position: 'absolute', top: '50%', left: '50%', width: '130%', height: '130%', transform: 'translate(-50%,-50%)', backgroundImage: `url('${BORDER_CATALOG[me.border].url}')`, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', pointerEvents: 'none', zIndex: 10 }} />
              )}
            </div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {ready ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: u(40), fontWeight: 700, letterSpacing: 0, lineHeight: 1.2 }}>
                <PremiumName premium={isPremium && !isDev} dev={isDev} admin={isAdmin} streamer={isStreamer} teman={isTeman} maou={isMaou} sultan={isSultan} style={{ wordBreak: 'break-word' }}>{me?.name || 'Komikita'}</PremiumName>
                {me?.sid && <span style={{ fontSize: u(30), fontWeight: 700, letterSpacing: 0, color: MUTED }}>{me.sid}</span>}
                {isPremium && !isDev && <VerifiedBadge size={17} />}
                {isDev && <DevBadge size={20} />}
                {isAdmin && <AdminBadge size={20} />}
                {isStreamer && <StreamerBadge size={20} />}
                {isTeman && <TemanBadge size={20} />}
                {isMaou && <MaouBadge size={20} />}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                <ClanTag uid={me?.uid} height={u(46)} />
                <LevelPill level={level} admin={!!me?.adminLevel} label="Lvl." fontSize={`${u(30)}px`} iconSize={Math.round(u(34))} style={{ padding: '3px 12px 3px 8px' }} />
                {isDev && (
                  <span className="tier-shine dev-ring" style={{ background: 'linear-gradient(135deg,#0b1026,#1e1b6b 45%,#4338ca)', border: '1.5px solid #7dd3fc', color: '#e0f2fe', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6 }}>DEVELOPER</span>
                )}
                {isAdmin && (
                  <span className="tier-shine adm-ring" style={{ background: 'linear-gradient(90deg,#B91C1C,#7f1d1d)', border: '1.5px solid #F5C84B', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>ADMIN</span>
                )}
                {isStreamer && (
                  <span className="tier-shine" style={{ background: 'linear-gradient(90deg,#a855f7,#d946ef,#ec4899)', border: '1.5px solid #f0abfc', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>STREAMER</span>
                )}
                {isTeman && (
                  <span className="tier-shine" style={{ background: 'linear-gradient(90deg,#059669,#14b8a6,#65a30d)', border: '1.5px solid #99f6e4', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>TEMAN</span>
                )}
                {isMaou && (
                  <span className="tier-shine mao-ring" style={{ background: 'linear-gradient(90deg,#0a0a0f,#7f1d1d,#dc2626,#3b0764)', border: '1.5px solid #ef4444', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6 }}>MAOU</span>
                )}
                {(isSultan || me?.sultan) && (
                  <span className="tier-shine sul-ring" style={{ background: 'linear-gradient(90deg,#92400e,#d97706,#f5c84b,#b45309)', border: '1.5px solid #fde68a', color: '#fff', padding: '2px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800, letterSpacing: 0.6 }}>SULTAN</span>
                )}
                {isPremium && !isSultan && !isDev && (
                  <span style={{ background: '#F2C14E', color: '#2E2615', padding: '3px 10px', borderRadius: 99, fontSize: 11.5, fontWeight: 800 }}>PREMIUM</span>
                )}
              </div>
            </>
          ) : (
            <>
              <div style={{ width: 120, height: 18, borderRadius: 9, background: '#3A3942' }} />
              <div style={{ width: 74, height: 26, borderRadius: 99, background: '#33323A', marginTop: 8 }} />
            </>
          )}
        </div>
        <button onClick={() => { router.push('/notifikasi'); }} aria-label="Notifikasi" style={{ position: 'relative', flex: '0 0 auto', width: u(126), height: u(126), borderRadius: '50%', ...GLASS, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width={u(56)} height={u(56)} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 01-3.4 0" /></svg>
          {hasGift && <span style={{ position: 'absolute', top: 12, right: 13, width: 9, height: 9, borderRadius: '50%', background: ACCENT }} />}
        </button>
      </div>
      <div style={{ marginTop: u(36) }}>
        {ready ? <ExpBar level={level} exp={me ? me.exp : 0} max={200} fs={u(28)} bh={u(15)} /> : <div style={{ height: 10, borderRadius: 5, background: '#3A3942', margin: '9px 0' }} />}
      </div>
      </div>
      <div style={{ display: 'flex', gap: u(23), marginTop: u(34) }}>
        <button onClick={onSearch} style={{ ...BOX, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: u(30), padding: `0 ${u(34)}px`, height: u(124), color: '#97979C', fontSize: u(38), textAlign: 'left' }}>
          <svg width={u(50)} height={u(50)} viewBox="0 0 24 24" fill="none" stroke="#97979C" strokeWidth={2} strokeLinecap="round"><circle cx={11} cy={11} r={7.5} /><line x1={21} y1={21} x2={16.5} y2={16.5} /></svg>
          <span style={ell}>Cari komik di sini</span>
        </button>
        <button onClick={() => router.push('/komikstore')} style={{ ...BOX, flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: u(24), padding: `0 ${u(36)}px`, height: u(124), color: '#fff', fontSize: u(34), fontWeight: 700 }}>
          <span aria-hidden style={{ width: u(78), height: u(78), borderRadius: u(24), display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(145deg,#6EE7A0 0%,#10B981 55%,#047857 100%)', boxShadow: '0 0 18px rgba(52,211,153,.55), inset 0 1px 0 rgba(255,255,255,.55), inset 0 -2px 4px rgba(0,0,0,.25)' }}><svg width={u(50)} height={u(50)} viewBox="0 0 24 24" fill="#fff" style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.3))' }}><path d="M7 7h10a5 5 0 014.9 6l-.9 4.3a2.6 2.6 0 01-4.4 1.3L15 17H9l-1.6 1.6A2.6 2.6 0 013 17.3L2.1 13A5 5 0 017 7zm1 3v1.5H6.5V13H8v1.5h1.5V13H11v-1.5H9.5V10H8zm7.5.5a1 1 0 100 2 1 1 0 000-2zm2 2a1 1 0 100 2 1 1 0 000-2z" /></svg></span>
          Minigame
        </button>
      </div>
    </div>
  );
}

// ─── Banner geser: 3 papan peringkat otomatis ────────────────────────────────
// Semua datanya dihitung sendiri dari aktivitas user (tidak perlu diisi manual):
//   Top Giveaway = pengguna yang paling banyak membagikan hari Premium lewat giveaway (sepanjang waktu)
//   Top Premium  = pengguna dengan sisa hari premium terbanyak
//   Top Pembaca  = level tertinggi
// Papan yang belum punya data otomatis disembunyikan.
type BoardRow = { name: string; photo?: string; value: number; sub?: string; uid?: string; lvl?: string; lvNum?: number; clan?: { tag: string; emblem: number; color: number; level: number } };
type BoardTheme = {
  id: 'premium' | 'giveaway' | 'reader' | 'clan'; title: string; href: string;
  border: string; bg: string; titleColor: string; accent: string; accentText: string; glow: string; unit: string; fmt: (n: number) => string;
};
const nf = (n: number) => Math.round(n).toLocaleString('id-ID');
const BOARDS: BoardTheme[] = [
  { id: 'giveaway', title: 'TOP GIVEAWAY', href: '/ranking?board=giveaway', border: '#B65CFF', bg: 'radial-gradient(85% 120% at 6% 0%, #C04BFF 0%, rgba(192,75,255,0) 62%), radial-gradient(75% 100% at 100% 100%, #2A6BFF 0%, rgba(42,107,255,0) 70%), linear-gradient(155deg, #4B1FA8 0%, #7A2BC9 48%, #1E0F55 100%)', titleColor: '#F1E4FF', accent: '#FFD23F', accentText: '#2A1A02', glow: 'rgba(182,92,255,.4)', unit: 'hari', fmt: nf },
  { id: 'premium', title: 'TOP PREMIUM', href: '/ranking?board=premium', border: '#9A7B2E', bg: 'radial-gradient(85% 120% at 6% 0%, #8A6A22 0%, rgba(138,106,34,0) 62%), radial-gradient(75% 100% at 100% 100%, #261D0C 0%, rgba(38,29,12,0) 70%), linear-gradient(155deg, #6B5420 0%, #8A6C28 48%, #3A2D12 100%)', titleColor: '#F6E7B8', accent: '#F5C451', accentText: '#2A2208', glow: 'rgba(245,196,81,.3)', unit: 'hari premium', fmt: nf },
  { id: 'reader', title: 'TOP PEMBACA', href: '/ranking?board=reader', border: '#2A8197', bg: 'radial-gradient(85% 120% at 6% 0%, #1F7A92 0%, rgba(31,122,146,0) 62%), radial-gradient(75% 100% at 100% 100%, #0C2531 0%, rgba(12,37,49,0) 70%), linear-gradient(155deg, #10394A 0%, #17566A 48%, #0C2531 100%)', titleColor: '#D2F3FA', accent: '#35D6EE', accentText: '#062B33', glow: 'rgba(53,214,238,.25)', unit: 'level', fmt: nf },
  { id: 'clan', title: 'TOP CLAN', href: '/komikstore/clan/cari', border: 'rgba(255,255,255,.22)', bg: 'radial-gradient(85% 120% at 6% 0%, #78787B 0%, rgba(120,120,123,0) 62%), radial-gradient(75% 100% at 100% 100%, #1C1C1F 0%, rgba(28,28,31,0) 70%), linear-gradient(155deg, #6C6C6F 0%, #58585C 45%, #1C1C1F 100%)', titleColor: '#C9C9CE', accent: '#D6D6D6', accentText: '#FFFFFF', glow: 'rgba(214,214,214,.25)', unit: 'level', fmt: nf },
];

// Cahaya latar di balik banner: berubah halus mengikuti slide yang aktif
const GLOW: Record<string, string> = {
  premium: 'rgba(245,196,81,.34)',
  giveaway: 'rgba(182,92,255,.4)',
  reader: 'rgba(53,214,238,.28)',
  clan: 'rgba(214,214,214,.24)',
  musik: 'rgba(29,185,84,.22)',
};

const BOARD_CACHE = 'komikita_boards_v9'; // v8: warna papan disamakan dgn halaman ranking + TTL pendek
const BOARD_TTL = 60 * 1000; // pendek: perubahan dari panel Dev (premium/XP) cepat tampil di beranda

async function loadBoards(): Promise<Record<string, Record<string, BoardRow[]>>> {
  const { db } = await getFirebase();
  const now = Date.now();
  try { fetch('/api/sultan').catch(() => {}); } catch {} // sinkron gelar Sultan (Top 1 Premium), dibatasi 5 menit di server
  const out: Record<string, Record<string, BoardRow[]>> = {};
  const season = db.ref(`leaderboard/s${currentSeason().id}`);
  // akun Developer tidak ikut papan peringkat
  const dropDev = async (rows: BoardRow[]): Promise<BoardRow[]> => (await Promise.all(rows.map(async (r) => {
    if (!r.uid) return r;
    try { return (await db.ref('users/' + r.uid + '/role').get()).val() === 'Developer' ? null : r; } catch { return r; }
  }))).filter(Boolean) as BoardRow[];

  // Top Giveaway: total hari Premium yang dibagikan (giveawayTop/all/<uid>), nama & foto diambil dari profil
  try {
    let snap: any;
    try { snap = await db.ref('giveawayTop/all').orderByValue().limitToLast(10).get(); }
    catch { snap = await db.ref('giveawayTop/all').get(); }
    const rows: BoardRow[] = [];
    snap.forEach((c: any) => {
      const n = Number(c.val()) || 0;
      if (n > 0) rows.push({ name: 'User', photo: '', value: n, uid: String(c.key) });
    });
    const top5 = (await dropDev(rows.sort((a, b) => b.value - a.value))).slice(0, 5);
    await Promise.all(top5.map(async (r) => {
      try {
        const [nm, ph] = await Promise.all([db.ref('users/' + r.uid + '/displayName').get(), db.ref('users/' + r.uid + '/photoURL').get()]);
        r.name = nm.val() || 'User'; r.photo = ph.val() || '';
      } catch {}
    }));
    out.giveaway = { all: top5 };
  } catch {}

  // Top Premium: sisa hari premium terbanyak (kolom prem = premiumUntil, diisi tiap user buka aplikasi)
  try {
    const snap = await season.orderByChild('prem').limitToLast(10).get();
    const rows: BoardRow[] = [];
    snap.forEach((c: any) => {
      const v = c.val() || {};
      const left = Math.ceil(((Number(v.prem) || 0) - now) / 86400000);
      if (left > 0) rows.push({ name: v.name || 'User', photo: v.photo || '', value: left, uid: String(c.key) });
    });
    out.premium = { all: (await dropDev(rows.sort((a, b) => b.value - a.value))).slice(0, 5) };
  } catch {}

  // Top Pembaca = LEVEL tertinggi dari semua akun (bukan poin musim ini), supaya akun berlevel tinggi yang jarang baca musim ini tetap masuk.
  // Lvl Admin = "Lv ?" dan selalu paling atas. Butuh .indexOn "level" di firebase-rules (users); tanpa itu tetap jalan tapi lebih berat.
  try {
    const snap = await db.ref('users').orderByChild('level').limitToLast(15).get();
    const rows: BoardRow[] = [];
    snap.forEach((c: any) => {
      const v = c.val() || {};
      if (v.role === 'Developer') return;
      const lv = Math.max(1, Number(v.level) || 1);
      const admin = !!v.adminLevel;
      rows.push({ name: v.displayName || 'User', photo: v.photoURL || '', value: lv, uid: String(c.key), lvNum: admin ? Number.MAX_SAFE_INTEGER : lv, lvl: admin ? 'Lv ?' : 'Lv ' + lv });
    });
    out.reader = { all: rows.sort((a, b) => (b.lvNum || 0) - (a.lvNum || 0)).slice(0, 5) };
  } catch {}

  // Top Clan: level clan tertinggi (xp)
  try {
    const cl = await topClans(db, 'xp', 5);
    const rows: BoardRow[] = cl.slice(0, 5).map((c) => {
      const lv = levelOf(c.xp).level;
      return { name: c.name, value: lv, lvl: 'Lv ' + lv, sub: nf(c.members) + ' anggota', uid: c.id, clan: { tag: c.tag, emblem: c.emblem, color: c.color, level: lv } };
    });
    out.clan = { all: rows };
  } catch {}

  return out;
}

// Muat papan sekali (di-cache 10 menit supaya hemat kuota & cepat).
function useBoards() {
  const [data, setData] = useState<Record<string, Record<string, BoardRow[]>>>({});
  const [ready, setReady] = useState(false); // sudah ada hasil (cache atau jaringan), supaya kotak banner tidak loncat
  useEffect(() => {
    let dead = false;
    try {
      const raw = localStorage.getItem(BOARD_CACHE);
      if (raw) {
        const { d, ts } = JSON.parse(raw);
        if (d && Object.keys(d).length > 0) { setData(d); setReady(true); if (Date.now() - ts < BOARD_TTL) return; }
      }
    } catch {}
    const t = setTimeout(() => {
      loadBoards().then((d) => {
        if (dead) return;
        setData(d);
        if (Object.keys(d).length > 0) { try { localStorage.setItem(BOARD_CACHE, JSON.stringify({ d, ts: Date.now() })); } catch {} }
      }).catch(() => {}).finally(() => { if (!dead) setReady(true); });
    }, 800);
    return () => { dead = true; clearTimeout(t); };
  }, []);
  return { data, ready };
}

function Sparkles({ color }: { color: string }) {
  // [kiri%, atas%, ukuran, bintang(true)/titik(false)]
  const dots: [number, number, number, boolean][] = [[7, 12, 15, true], [60, 18, 11, true], [93, 30, 8, true], [38, 6, 4, false], [88, 88, 5, false], [5, 74, 4, false], [47, 94, 9, true], [70, 52, 4, false], [97, 66, 4, false], [26, 40, 3, false]];
  return (
    <>
      {dots.map(([l, t, z, star], i) => (
        <svg key={i} aria-hidden className="bs-twk" width={z} height={z} viewBox="0 0 24 24" style={{ position: 'absolute', left: l + '%', top: t + '%', opacity: star ? 0.7 : 0.5, pointerEvents: 'none', filter: star ? `drop-shadow(0 0 5px ${color})` : 'none', animation: `bsTwk ${2.4 + (i % 4) * 0.45}s ease-in-out ${(i * 0.37) % 2.2}s infinite` }}>
          {star ? <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill="#fff" /> : <circle cx={12} cy={12} r={10} fill="#fff" />}
        </svg>
      ))}
    </>
  );
}

function BoardAvatar({ row, size, ring, rank, crown }: { row: BoardRow; size: number; ring: string; rank: number; crown?: boolean }) {
  if (row.clan) {
    const ringC = CLAN_COLORS[((row.clan.color % CLAN_COLORS.length) + CLAN_COLORS.length) % CLAN_COLORS.length].light;
    return (
      <div style={{ position: 'relative', width: size, height: size, flex: `0 0 ${size}px` }}>
        <EmblemDot k={row.clan.emblem} ring={ringC} size={size} />
        <span style={{ position: 'absolute', right: -2, bottom: -2, width: size * 0.34, height: size * 0.34, minWidth: 18, minHeight: 18, borderRadius: '50%', background: '#17161C', color: '#fff', border: `2px solid ${rank === 2 ? '#C9D1DA' : '#C99A3A'}`, boxSizing: 'border-box', fontSize: Math.max(10, size * 0.2), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{rank}</span>
      </div>
    );
  }
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: `0 0 ${size}px` }}>
      {crown && <svg aria-hidden width={size * 0.42} height={size * 0.3} viewBox="0 0 24 18" style={{ position: 'absolute', left: '50%', top: -size * 0.2, transform: 'translateX(-50%)', zIndex: 2 }}><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#FFC53D" /></svg>}
      <div style={{ width: '100%', height: '100%', borderRadius: '50%', border: `${Math.max(2, size * 0.07)}px solid ${ring}`, boxShadow: rank === 1 ? `0 0 14px ${ring}66` : 'none', overflow: 'hidden', background: '#2E2D37', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.36 }}>
        {row.photo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img decoding="async" src={row.photo} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : row.name.slice(0, 2).toUpperCase()}
      </div>
      <span style={{ position: 'absolute', right: -2, bottom: -2, width: size * 0.34, height: size * 0.34, minWidth: 18, minHeight: 18, borderRadius: '50%', background: rank === 1 ? '#FBBF24' : '#17161C', color: rank === 1 ? '#2A2208' : '#fff', border: `2px solid ${rank === 1 ? '#14131A' : rank === 2 ? '#C9D1DA' : '#C99A3A'}`, boxSizing: 'border-box', fontSize: Math.max(10, size * 0.2), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{rank}</span>
    </div>
  );
}

// Efek latar tiap banner (GPU: hanya transform/opacity). Berhenti otomatis di slide yang tidak tampil.
function Fx({ id, on }: { id: BoardTheme['id']; on: boolean }) {
  const dot = (n: number, mk: (i: number) => React.CSSProperties) => Array.from({ length: n }, (_, i) => <span key={i} style={{ position: 'absolute', willChange: 'transform, opacity', ...mk(i) }} />);
  const L = (i: number, m = 92) => `${(i * 37 + 9) % m + 2}%`;
  const sweep = (c: string, dur = 4.6): React.CSSProperties => ({ position: 'absolute', top: '-10%', bottom: '-10%', left: 0, width: '26%', background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, ${c} 50%, rgba(255,255,255,0) 100%)`, animation: `fxSweep ${dur}s ease-in-out infinite`, willChange: 'transform' });
  const glow = (c: string): React.CSSProperties => ({ position: 'absolute', inset: 0, borderRadius: 18, boxShadow: `inset 0 0 28px ${c}`, animation: 'fxPulse 3.2s ease-in-out infinite' });
  return (
    <div aria-hidden className="fx" style={{ ['--ps' as string]: on ? 'running' : 'paused', position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', borderRadius: 18 } as React.CSSProperties}>
      {id === 'premium' && (<>
        <div style={glow('rgba(255,214,107,.42)')} />
        {dot(16, (i) => ({ left: L(i), bottom: -6, width: 2 + (i % 3), height: 2 + (i % 3), borderRadius: '50%', background: i % 2 ? '#FFE9A8' : '#F5C451', boxShadow: '0 0 6px 1px rgba(245,196,81,.8)', animation: `fxRise ${3.4 + (i % 5) * 0.55}s linear ${(i * 0.43) % 4}s infinite`, ['--dx' as string]: `${((i % 5) - 2) * 8}px` } as React.CSSProperties))}
        <div style={sweep('rgba(255,236,170,.42)', 4.2)} />
      </>)}
      {id === 'giveaway' && (<>
        <div style={{ position: 'absolute', left: '-50%', top: '-120%', width: '200%', height: '340%', background: 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,.07) 0deg 9deg, rgba(255,255,255,0) 9deg 28deg)', WebkitMaskImage: 'radial-gradient(closest-side, #000 0%, transparent 78%)', maskImage: 'radial-gradient(closest-side, #000 0%, transparent 78%)', animation: 'fxSpin 48s linear infinite', willChange: 'transform' }} />
        {dot(18, (i) => ({ left: L(i, 94), top: -10, width: 5, height: 8, borderRadius: 1.5, background: ['#FFD23F', '#FF4FD8', '#7C5CFF', '#35D6EE'][i % 4], opacity: 0.9, animation: `fxFall ${3.6 + (i % 4) * 0.6}s linear ${(i * 0.37) % 4}s infinite`, ['--dx' as string]: `${((i % 5) - 2) * 10}px` } as React.CSSProperties))}
        <div style={sweep('rgba(255,255,255,.22)', 5.2)} />
      </>)}
      {id === 'reader' && (<>
        <div style={glow('rgba(53,214,238,.3)')} />
        {dot(14, (i) => ({ left: L(i), bottom: -8, width: 6 + (i % 3) * 2, height: 6 + (i % 3) * 2, borderRadius: '50%', border: '1.5px solid rgba(190,245,255,.75)', background: 'rgba(53,214,238,.12)', animation: `fxRise ${4 + (i % 5) * 0.6}s ease-out ${(i * 0.5) % 4.5}s infinite`, ['--dx' as string]: `${((i % 5) - 2) * 7}px`, ['--rh' as string]: '-165px' } as React.CSSProperties))}
        <div style={sweep('rgba(190,245,255,.28)', 5.6)} />
      </>)}
    </div>
  );
}

function BoardSlide({ theme, rows, onOpen, on = true }: { theme: BoardTheme; rows: BoardRow[]; onOpen: () => void; on?: boolean }) {
  const u = useU();
  const [r1, r2, r3, r4, r5] = rows;
  const cl = !!r1?.clan; // banner Clan lebih ringkas supaya 5 baris muat
  const val = (r: BoardRow, color = '#fff') => (
    <span style={{ display: 'inline-flex', whiteSpace: 'nowrap', alignItems: 'center', gap: 4, color, fontWeight: 800, letterSpacing: 0 }}>
      {r.lvl ?? theme.fmt(r.value)}
    </span>
  );
  const GOLD_ICON = '#F4C542';
  const TitleIcon = theme.id === 'giveaway'
    ? <svg width={17} height={17} viewBox="0 0 24 24" fill={theme.accent} aria-hidden><path d="M20 7h-2.2A3 3 0 0012 4.6 3 3 0 006.2 7H4a1 1 0 00-1 1v3h18V8a1 1 0 00-1-1zM9 7a1 1 0 112 0v0H9zm4 0a1 1 0 112 0h-2zM4 12v7a1 1 0 001 1h6v-8zm9 0v8h6a1 1 0 001-1v-7z" /></svg>
    : theme.id === 'reader' || theme.id === 'clan'
    ? <svg width={16} height={16} viewBox="0 0 24 24" fill={GOLD_ICON} aria-hidden><path d="M7 3h10v3h3v3a4 4 0 01-4 4 5 5 0 01-3 2.9V18h3v3H8v-3h3v-2.1A5 5 0 018 13a4 4 0 01-4-4V6h3z" /></svg>
    : <svg width={17} height={17} viewBox="0 0 24 24" fill={GOLD_ICON} aria-hidden><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" /></svg>;

  return (
    <div role="button" onClick={onOpen} style={{ position: 'relative', flex: '0 0 100%', aspectRatio: '984 / 446', borderRadius: 20, overflow: 'hidden', scrollSnapAlign: 'start', cursor: 'pointer', background: theme.bg, border: `2.5px solid ${theme.border}`, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.22), inset 0 0 28px rgba(255,255,255,.05), 0 6px 22px rgba(0,0,0,.35)', boxSizing: 'border-box', padding: '3.2% 3.4%', display: 'flex', flexDirection: 'column', gap: '3%' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(115deg, rgba(255,255,255,.13) 0%, rgba(255,255,255,0) 34%, rgba(255,255,255,0) 70%, rgba(255,255,255,.05) 100%)' }} />
      <Fx id={theme.id} on={on} />
      {!cl && <Sparkles color={theme.accent} />}
      {cl && (
        <div aria-hidden style={{ position: 'absolute', inset: 0, zIndex: 5, pointerEvents: 'none' }}>
          {([[21.6, 18, 3.2], [35.7, 19.6, 3.8], [60, 5, 3.3], [73, 23, 2.5], [37.7, 33, 2.7], [64.6, 46.7, 2.1], [91, 61, 1.9], [28, 74.6, 3.1], [64.7, 64.5, 1.9], [92.7, 83.6, 2.5], [8, 82, 2.1], [50, 92, 1.7]] as [number, number, number][]).map(([l, t, z], i) => (
            <svg key={i} className="bs-twk" viewBox="0 0 24 24" style={{ position: 'absolute', left: l + '%', top: t + '%', width: z + '%', opacity: 0.1, filter: 'drop-shadow(0 0 4px rgba(255,255,255,.7))', animation: `bsTwk ${2.6 + (i % 4) * 0.5}s ease-in-out ${(i * 0.43) % 2.6}s infinite` }}>
              <path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill="#fff" />
            </svg>
          ))}
        </div>
      )}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: theme.titleColor, fontSize: cl ? u(34) : 14, fontWeight: 800, letterSpacing: 1.5, textShadow: '0 1px 3px rgba(0,0,0,.4)' }}>
          {TitleIcon}{theme.title}
          <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="#9AA6B2" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
        </div>
      </div>

      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: cl ? '32% 1fr' : '38% 1fr', gap: cl ? '3.2%' : '2.5%' }}>
        {r1 ? (
          <div className="bs-r1" style={{ animation: 'bsIn .6s cubic-bezier(.16,1,.3,1) both', borderRadius: 19, border: '2px solid transparent', background: 'linear-gradient(160deg, rgba(88,68,32,.78), rgba(30,26,22,.92)) padding-box, linear-gradient(160deg, #C9A24A 0%, #8E6B26 55%, #B98F3A 100%) border-box', boxShadow: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3, padding: '6px 4px', minWidth: 0 }}>
            {r1.clan
              ? <div style={{ height: u(100), display: 'flex', alignItems: 'center', justifyContent: 'center', paddingLeft: 4 }}><ClanRibbon emblem={r1.clan.emblem} color={r1.clan.color} tag={r1.clan.tag} level={r1.clan.level} height={u(75)} animate /></div>
              : <BoardAvatar row={r1} size={58} ring="#F2C14E" rank={1} crown />}
            <div style={{ fontSize: cl ? u(36) : 14.5, fontWeight: cl ? 700 : 800, letterSpacing: 0, textShadow: '0 1px 3px rgba(0,0,0,.45)', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: cl ? 0 : 4 }}>{r1.name}</div>
            <div style={{ fontSize: cl ? u(40) : 19, lineHeight: 1.05, textShadow: '0 0 12px rgba(242,193,78,.45)' }}>{val(r1, '#F7CB5B')}</div>
            <div style={{ fontSize: cl ? u(24) : 11.5, color: '#B4BEC8', fontWeight: 500 }}>{r1.sub ?? (r1.lvl ? 'level' : theme.unit)}</div>
          </div>
        ) : <div />}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4%', minWidth: 0 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[r2, r3].map((r, i) => r ? (
              <div key={i} className="bs-in" style={{ animationDelay: `${0.12 + i * 0.1}s`, borderRadius: 17, border: '2px solid transparent', background: (i === 0 ? 'linear-gradient(160deg, rgba(255,255,255,.10), rgba(255,255,255,.04))' : 'linear-gradient(160deg, rgba(150,106,40,.34), rgba(62,42,18,.55))') + ' padding-box, ' + (i === 0 ? 'linear-gradient(160deg, #CDD2D8, #8D9298 55%, #BFC4CA)' : 'linear-gradient(160deg, #C79A47, #8A6528 55%, #B88A3C)') + ' border-box', boxShadow: 'none', padding: '6px 8px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <BoardAvatar row={r} size={cl ? u(58) : 30} ring={i === 0 ? '#C9D1DA' : '#C99A3A'} rank={i + 2} />
                  <span style={{ fontSize: cl ? u(34) : 14.5 }}>{val(r)}</span>
                </div>
                <div style={{ fontSize: cl ? u(33) : 13, fontWeight: cl ? 700 : 800, letterSpacing: 0, textShadow: '0 1px 3px rgba(0,0,0,.4)', marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
              </div>
            ) : <div key={i} />)}
          </div>
          {[r4, r5].map((r, i) => r ? (
            <div key={i} className="bs-in" style={{ animationDelay: `${0.34 + i * 0.1}s`, display: 'flex', alignItems: 'center', gap: 8, fontSize: cl ? u(32) : 13, fontWeight: cl ? 500 : 700, borderTop: i === 1 ? '1px solid rgba(255,255,255,.16)' : 0, paddingTop: i === 1 ? 4 : 0, textShadow: '0 1px 2px rgba(0,0,0,.35)' }}>
              <span style={{ width: 14, color: '#9AA6B2', fontWeight: 800 }}>{i + 4}</span>
              {r.clan ? <EmblemDot k={r.clan.emblem} ring={CLAN_COLORS[((r.clan.color % CLAN_COLORS.length) + CLAN_COLORS.length) % CLAN_COLORS.length].light} size={cl ? u(44) : 20} /> : <div style={{ width: 22, height: 22, flex: '0 0 22px', borderRadius: '50%', overflow: 'hidden', background: '#2E2D37', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 800 }}>
                {r.photo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img decoding="async" src={r.photo} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : r.name.slice(0, 2).toUpperCase()}
              </div>}
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
              <span style={{ color: '#fff', fontWeight: 700 }}>{r.lvl ?? theme.fmt(r.value)}</span>
            </div>
          ) : null)}
        </div>
      </div>
    </div>
  );
}



// ─── Papan peringkat gaya podium (juara 2 · 1 · 3) di kartu kaca ────────────
function PodiumSlide({ theme, rows, onOpen }: { theme: BoardTheme; rows: BoardRow[]; onOpen: () => void }) {
  const u = useU();
  const [r1, r2, r3] = rows;
  const RING = ['', '#F2C14E', '#C9D1DA', '#C99A3A'];
  const col = (r: BoardRow | undefined, rank: number, size: number, lift: number) => r ? (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, marginBottom: lift }}>
      <BoardAvatar row={r} size={size} ring={RING[rank]} rank={rank} crown={rank === 1} />
      <div style={{ maxWidth: '100%', marginTop: 4, fontSize: 13, fontWeight: 800, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div>
      <div style={{ fontSize: rank === 1 ? 16 : 14, fontWeight: 800, color: theme.accent, lineHeight: 1.1, whiteSpace: 'nowrap' }}>{r.lvl ?? theme.fmt(r.value)}</div>
      <div style={{ fontSize: 10.5, fontWeight: 600, color: MUTED, lineHeight: 1 }}>{r.sub ?? (r.lvl ? 'level' : theme.unit)}</div>
    </div>
  ) : <div style={{ flex: 1 }} />;
  return (
    <div role="button" onClick={onOpen} style={{ ...GLASS, position: 'relative', flex: '0 0 100%', aspectRatio: '984 / 446', borderRadius: 28, overflow: 'hidden', scrollSnapAlign: 'start', cursor: 'pointer', padding: '3.4% 4.5% 3%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: `radial-gradient(60% 70% at 50% 0%, ${theme.accent}33 0%, transparent 75%)` }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14, fontWeight: 800, letterSpacing: 1, color: theme.accent }}>
          {theme.title}<span aria-hidden style={{ width: 7, height: 7, borderRadius: '50%', background: '#34D399', boxShadow: '0 0 8px #34D399' }} />
        </span>
        <span style={{ fontSize: 12.5, fontWeight: 700, color: theme.accent }}>Lihat Semua ›</span>
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', alignItems: 'flex-end', gap: 8 }}>
        {col(r2, 2, 44, 0)}
        {col(r1, 1, 56, 10)}
        {col(r3, 3, 44, 0)}
      </div>
    </div>
  );
}

// ─── Slide Musik: ikut digeser bersama papan peringkat, membuka /musik ───────
function MusicSlide({ onOpen, on = true }: { onOpen: () => void; on?: boolean }) {
  const u = useU();
  const bars = [0.9, 1.3, 0.7, 1.5, 1.0, 1.4, 0.8, 1.2, 0.95];
  return (
    <div role="button" onClick={onOpen} style={{ position: 'relative', flex: '0 0 100%', aspectRatio: '984 / 446', borderRadius: 20, overflow: 'hidden', scrollSnapAlign: 'start', cursor: 'pointer', border: '1px solid rgba(255,255,255,.2)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.38), 0 10px 30px rgba(29,185,84,.2)', background: 'radial-gradient(60% 95% at 22% 62%, rgba(29,185,84,.5) 0%, rgba(29,185,84,0) 70%), radial-gradient(45% 70% at 100% 0%, rgba(30,215,96,.22) 0%, rgba(30,215,96,0) 70%), linear-gradient(160deg, #1E2A24 0%, #18201C 55%, #121815 100%)' }}>
      <Sparkles color="#B7F5CD" />
      <div aria-hidden className="fx" style={{ ['--ps' as string]: on ? 'running' : 'paused', position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' } as React.CSSProperties}>
        <div style={{ position: 'absolute', top: '-10%', bottom: '-10%', left: 0, width: '26%', background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.1) 50%, rgba(255,255,255,0) 100%)', animation: 'fxSweep 5.4s ease-in-out infinite', willChange: 'transform' }} />
        {['♪', '♫', '♪', '♫', '♪'].map((n, i) => (
          <span key={i} style={{ position: 'absolute', left: `${40 + i * 11}%`, bottom: '8%', fontSize: u(40 + (i % 3) * 8), color: i % 2 ? '#7BE9A0' : '#B7F5CD', textShadow: '0 0 10px rgba(255,255,255,.6)', animation: `mkNote ${3.6 + (i % 3) * 0.7}s ease-out ${i * 0.8}s infinite`, ['--dx' as string]: `${(i % 2 ? 1 : -1) * (10 + i * 6)}px`, willChange: 'transform, opacity' } as React.CSSProperties}>{n}</span>
        ))}
        <div style={{ position: 'absolute', left: u(36), top: u(84), width: u(330), height: u(330), borderRadius: '50%', boxShadow: '0 0 40px 4px rgba(29,185,84,.45), 0 14px 30px rgba(0,0,0,.6)' }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'repeating-radial-gradient(circle at 50% 50%, #0C0A12 0 3px, #1D1A26 3px 6px)', border: '3px solid #2B2736', animation: 'fxSpin 5s linear infinite', willChange: 'transform' }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 20deg, rgba(255,255,255,0) 0deg, rgba(255,255,255,.22) 28deg, rgba(255,255,255,0) 70deg, rgba(255,255,255,0) 180deg, rgba(255,255,255,.16) 208deg, rgba(255,255,255,0) 250deg)' }} />
            <div style={{ position: 'absolute', left: '50%', top: '50%', width: '34%', height: '34%', transform: 'translate(-50%,-50%)', borderRadius: '50%', background: 'linear-gradient(135deg, #1DB954, #1ED760)', display: 'grid', placeItems: 'center', boxShadow: 'inset 0 0 0 3px rgba(255,255,255,.25)' }}>
              <svg width="52%" height="52%" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            </div>
          </div>
        </div>
        <div style={{ position: 'absolute', right: u(40), bottom: u(30), height: u(76), display: 'flex', alignItems: 'flex-end', gap: u(8) }}>
          {bars.map((h, i) => (
            <span key={i} style={{ width: u(10), height: '100%', borderRadius: 99, background: 'linear-gradient(180deg, #1ED760, #1DB954)', transformOrigin: 'bottom', animation: `mkEq ${h}s ease-in-out ${i * 0.09}s infinite`, willChange: 'transform' }} />
          ))}
        </div>
      </div>
      <div style={{ position: 'absolute', left: u(36), top: u(26), display: 'flex', alignItems: 'center', gap: u(12), color: '#D9FBE6', fontWeight: 800, fontSize: u(34), letterSpacing: '0.12em' }}>
        <svg width={u(38)} height={u(38)} viewBox="0 0 24 24" fill="none" stroke="#D9FBE6" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
        MUSIK
        <svg width={u(30)} height={u(30)} viewBox="0 0 24 24" fill="none" stroke="#D9FBE6" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>
      </div>
      <div style={{ position: 'absolute', left: u(410), right: u(36), top: u(112) }}>
        <div style={{ fontSize: u(62), fontWeight: 800, lineHeight: 1.08, color: '#fff', textShadow: '0 2px 14px rgba(0,0,0,.4)' }}>Dengerin Musik</div>
        <div style={{ fontSize: u(32), fontWeight: 500, color: 'rgba(255,255,255,.8)', marginTop: u(8) }}>Putar lagu sambil baca komik</div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: u(12), marginTop: u(26), height: u(76), padding: `0 ${u(34)}px`, borderRadius: 99, background: 'linear-gradient(135deg, #1DB954, #1ED760)', color: '#0B1F13', fontWeight: 800, fontSize: u(33), boxShadow: '0 8px 22px rgba(29,185,84,.45)' }}>
          <svg width={u(30)} height={u(30)} viewBox="0 0 24 24" fill="#0B1F13"><path d="M6 4l14 8-14 8z" /></svg>
          Putar sekarang
        </div>
      </div>
    </div>
  );
}

function Hero({ onGlow }: { onGlow?: (id: string) => void }) {
  const router = useRouter();
  const u = useU();
  const ref = useRef<HTMLDivElement>(null);
  const idx = useRef(0);
  const lastTouch = useRef(0);
  const { data: boards, ready } = useBoards();
  const [active, setActive] = useState(0);

  // Papan yang punya data saja yang jadi slide.
  const boardSlides = BOARDS.map((t) => {
    const raw = boards[t.id] || {};
    const rows: BoardRow[] = raw.all || [];
    return rows.length > 0 ? { t, rows } : null;
  }).filter(Boolean) as { t: BoardTheme; rows: BoardRow[] }[];

  const total = boardSlides.length + (ready ? 1 : 0); // + slide Musik (paling depan)
  const slideIds = [...(ready ? ['musik'] : []), ...boardSlides.map(({ t }) => t.id as string)]; // slide Musik di paling depan
  const slideKey = slideIds.join('|');
  useEffect(() => { onGlow?.(slideIds[active] || ''); }, [active, slideKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = (i: number) => {
    const el = ref.current;
    const child = el?.children[i] as HTMLElement | undefined;
    if (!el || !child) return;
    el.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
  };

  // Geser otomatis tiap 5 detik. Kalau user baru menggeser sendiri, tunggu 8 detik dulu.
  useEffect(() => {
    if (total < 2) return;
    const t = setInterval(() => {
      if (Date.now() - lastTouch.current < 8000) return;
      idx.current = (idx.current + 1) % total;
      setActive(idx.current);
      goTo(idx.current);
    }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total]);

  const raf = useRef(0);
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (raf.current) return;
    raf.current = requestAnimationFrame(() => {
      raf.current = 0;
      let best = 0, bd = Infinity;
      Array.from(el.children).forEach((c, i) => { const d = Math.abs((c as HTMLElement).offsetLeft - el.scrollLeft); if (d < bd) { bd = d; best = i; } });
      if (best !== idx.current) { idx.current = best; setActive(best); }
    });
  };

  return (
    <>
    {/* Satu kotak banner: slide berikutnya tersembunyi sampai digeser (tidak ada potongan yang mengintip) */}
    <div style={{ padding: `${u(47)}px ${u(48)}px 0` }}>
      {!ready && total === 0 && <div style={{ aspectRatio: '984 / 446', borderRadius: 20, background: 'linear-gradient(90deg,#2E2D37 25%,#33323B 50%,#2E2D37 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.5s infinite linear' }} />}
      <div ref={ref} onScroll={onScroll} onTouchStart={() => { lastTouch.current = Date.now(); }} className="no-scrollbar" style={{ position: 'relative', display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory', borderRadius: 20 }}>
        {ready && <MusicSlide on={active === 0} onOpen={() => router.push('/musik')} />}
        {boardSlides.map(({ t, rows }, i) => (
          rows[0]?.clan
            ? <BoardSlide key={t.id} theme={t} rows={rows} on={i + (ready ? 1 : 0) === active} onOpen={() => router.push(t.href)} />
            : <PodiumSlide key={t.id} theme={t} rows={rows} onOpen={() => router.push(t.href)} />
        ))}
      </div>
    </div>
    {total > 1 && (
      <div style={{ display: 'flex', justifyContent: 'center', gap: u(22), marginTop: u(40) }}>
        {Array.from({ length: total }).map((_, i) => <span key={i} style={{ width: u(21), height: u(21), borderRadius: 99, background: i === active ? '#fff' : 'rgba(255,255,255,.28)', transition: 'background .25s' }} />)}
      </div>
    )}
    </>
  );
}

// ─── Judul section: judul besar + link koral ─────────────────────────────────
function SectionTitle({ title, sub, action, onAction, href }: { title: string; sub?: string; action: string; onAction?: () => void; href?: string; pill?: boolean }) {
  const u = useU();
  const col = '#B9B9BF';
  const inner = (
    <span style={{ color: col, fontWeight: 700, fontSize: u(32), display: 'flex', alignItems: 'center', gap: u(10), height: u(82), padding: `0 ${u(28)}px 0 ${u(34)}px`, ...GLASS, borderRadius: 99, whiteSpace: 'nowrap', boxSizing: 'border-box' }}>
      {action}
      <svg width={u(34)} height={u(34)} viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="9 6 15 12 9 18" /></svg>
    </span>
  );
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `${u(34)}px ${u(42)}px ${u(33)}px` }}>
      <div style={{ minWidth: 0, flex: 1, paddingRight: 12 }}>
        <div style={{ ...ell, fontSize: u(46), fontWeight: 700, letterSpacing: 0 }}>{title}</div>
        {sub && <div style={{ ...ell, fontSize: u(28), fontWeight: 500, color: MUTED, letterSpacing: 0, marginTop: 2 }}>{sub}</div>}
      </div>
      {href ? <Link href={href}>{inner}</Link> : <button onClick={onAction} style={{ background: 'none', border: 0, padding: 0 }}>{inner}</button>}
    </div>
  );
}

// ─── Lanjut baca (dari riwayat) ──────────────────────────────────────────────
function ContinueReading() {
  const { history } = useHistory();
  const u = useU();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  const seen = new Set<string>();
  const list = history.filter(h => (seen.has(h.mangaLink) ? false : (seen.add(h.mangaLink), true))).slice(0, 8);
  if (!list.length) return null;

  return (
    <>
      <SectionTitle title="Lanjut baca" action="Riwayat" href="/history" />
      <div className="no-scrollbar" style={{ display: 'flex', gap: u(26), overflowX: 'auto', padding: `0 ${u(42)}px` }}>
        {list.map((h, i) => {
          const pct = h.totalPages > 0 ? Math.min(100, Math.round((h.pageRead / h.totalPages) * 100)) : 0;
          const ch = (h.chapterNumber || h.chapterTitle || '').toString().replace(/^ch(apter)?\.?\s*/i, '');
          return (
            <Link key={i} href={`/chapter?url=${encodeURIComponent(h.chapterLink)}&thumb=${encodeURIComponent(h.mangaThumb||'')}&mangaTitle=${encodeURIComponent(h.mangaTitle||'')}`} style={{ flex: `0 0 ${u(252)}px`, minWidth: 0 }}>
              <div style={{ position: 'relative', aspectRatio: '252 / 140', borderRadius: u(28), overflow: 'hidden', background: CARD, border: '1px solid rgba(255,255,255,.2)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)' }}>
                <img decoding="async" src={h.mangaThumb} alt="" referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} />
                <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%', background: 'linear-gradient(to top, rgba(0,0,0,.7), rgba(0,0,0,0))' }} />
                <span style={{ position: 'absolute', left: u(18), bottom: u(14), fontSize: u(30), fontWeight: 700, letterSpacing: 0, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.6)' }}>Ch. {ch}</span>
              </div>
              <div style={{ height: u(5), borderRadius: 2, background: 'rgba(255,255,255,.18)', marginTop: u(6) }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: 2, background: '#E5191F' }} />
              </div>
              <div style={{ fontSize: u(31), fontWeight: 500, letterSpacing: 0, marginTop: u(18), ...ell }}>{h.mangaTitle}</div>
            </Link>
          );
        })}
      </div>
    </>
  );
}

// ─── Kartu besar (Rekomendasi) ───────────────────────────────────────────────

// ─── Util tampilan ───────────────────────────────────────────────────────────
const BADGE_BG = 'rgba(20,19,24,.82)';
const ratingOf = (m: any) => (m.score && m.score !== 'N/A' ? m.score : getRating(m.desc));
const ratingId = (m: any, zero = false) => { const r = ratingOf(m); return r ? String(r).replace('.', ',') : zero ? '0,0' : null; };
function chNum(ch?: string) { const n = String(ch || '').match(/(\d+(?:[.,]\d+)?)/); return n ? `Ch. ${n[1]}` : ''; }
function fmtViews(v: any): string | null {
  if (v == null || v === '') return null;
  const s = String(v).trim();
  if (/[a-z]/i.test(s)) return s;
  const n = parseInt(s.replace(/\D/g, ''), 10);
  if (!n) return null;
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (n >= 1e3) return Math.round(n / 1e3) + ' rb';
  return String(n);
}
function vnum(m: any): number {
  const s = String(m.views || '').toLowerCase().replace(/\./g, '').replace(',', '.');
  const n = parseFloat(s) || 0;
  return /jt|m/.test(s) ? n * 1e6 : /rb|k/.test(s) ? n * 1e3 : n;
}
const isFresh = (t?: string) => /detik|menit|jam|baru/i.test(t || '');
const uniq = (arr: any[]) => { const seen = new Set<any>(); return arr.filter((v) => (seen.has(v.link) ? false : (seen.add(v.link), true))); };
const mangaHref = (m: any) => `/manga?url=${encodeURIComponent(m.link)}`;

const Eye = () => (
  <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx={12} cy={12} r={3} /></svg>
);
const TypeBadge = ({ item, size = 11 }: { item: any; size?: number }) => (
  <span style={{ ...GLASS, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', fontSize: size, fontWeight: 800, padding: '3px 8px', borderRadius: 7 }}>{typeLabel(item)}</span>
);
const NewBadge = ({ size = 11 }: { size?: number }) => (
  <span style={{ background: ACCENT, color: '#fff', fontSize: size, fontWeight: 800, padding: '3px 8px', borderRadius: 7 }}>BARU</span>
);
const Cover = ({ src, alt = '' }: { src: string; alt?: string }) => (
  <img decoding="async" src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
);

// ─── Pembaruan terbaru: grid 3 kolom (badge New + rating + chapter di poster) ─
const LatestList = memo(function LatestList({ items }: { items: any[] }) {
  const u = useU();
  const pill: React.CSSProperties = { ...GLASS, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', borderRadius: 12, fontSize: 12.5, fontWeight: 800, color: '#fff', padding: '4px 9px' };
  return (
    <div className="no-scrollbar" style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x mandatory', padding: `0 ${u(42)}px` }}>
      {items.map((m, i) => {
        const ch = chNum(m.chapter);
        return (
          <Link key={i} href={mangaHref(m)} style={{ flex: '0 0 38%', minWidth: 0, scrollSnapAlign: 'start' }}>
            <div style={{ position: 'relative', paddingTop: '142%', borderRadius: 24, overflow: 'hidden', background: CARD, border: '1px solid rgba(255,255,255,.14)' }}>
              <Cover src={m.thumb} alt={m.title} />
              <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '30%', background: 'linear-gradient(to top, rgba(0,0,0,.6), rgba(0,0,0,0))' }} />
              {ch && <span style={{ ...pill, position: 'absolute', top: 8, left: 8 }}>{ch}</span>}
              <span style={{ ...pill, position: 'absolute', top: 8, right: 8 }}><span style={{ color: '#FBBF24' }}>★</span> {ratingId(m, true)}</span>
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, letterSpacing: 0, marginTop: 9, ...ell }}>{m.title}</div>
          </Link>
        );
      })}
    </div>
  );
});

// ─── Kartu Premium (strip biru: pill Premium + harga + panah) ────────────────
const PremiumStrip = memo(function PremiumStrip() {
  return (
    <Link href="/premium" style={{ display: 'flex', alignItems: 'center', gap: 14, margin: '14px 14px 4px', padding: '12px 14px', borderRadius: 22, ...GLASS, textDecoration: 'none', color: '#fff' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#1E90FF', borderRadius: 14, padding: '8px 14px', fontSize: 17, fontWeight: 800 }}>
        <svg width="22" height="18" viewBox="0 0 24 20" fill="#FFC53D"><path d="M2 6l5 4 5-8 5 8 5-4-2 12H4z" /></svg>Premium
      </span>
      <span style={{ flex: 1, fontSize: 15, color: '#CBD3E6' }}>Mulai <b style={{ color: '#fff' }}>{rp(PREMIUM_PLANS[0].harga)}</b>, bonus Crystal</span>
      <span style={{ fontSize: 22, color: '#3B9BFF' }}>›</span>
    </Link>
  );
});
// ─── Terpopuler: kolom berisi 3 peringkat, geser ke samping ──────────────────
const Ranked = memo(function Ranked({ items }: { items: any[] }) {
  const cols: any[][] = [];
  for (let i = 0; i < items.length; i += 3) cols.push(items.slice(i, i + 3));
  return (
    <div className="no-scrollbar" style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollSnapType: 'x mandatory', padding: '0 14px' }}>
      {cols.map((col, ci) => (
        <div key={ci} style={{ flex: '0 0 88%', display: 'flex', flexDirection: 'column', gap: 14, scrollSnapAlign: 'start' }}>
          {col.map((m, ri) => {
            const n = ci * 3 + ri + 1;
            const views = fmtViews(m.views);
            return (
              <Link key={ri} href={mangaHref(m)} style={{ ...GLASS, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', display: 'flex', alignItems: 'center', gap: 14, padding: '8px 12px 8px 2px', borderRadius: 22 }}>
                <span style={{ width: 40, textAlign: 'center', fontSize: 41, fontWeight: 800, letterSpacing: -2, color: n <= 3 ? ACCENT : '#6B6976' }}>{n}</span>
                <div style={{ position: 'relative', flex: '0 0 62px', height: 92, borderRadius: 10, overflow: 'hidden', background: CARD }}>
                  <Cover src={m.thumb} alt={m.title} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.7, lineHeight: 1.2, ...clamp(2) }}>{m.title}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, fontSize: 13, fontWeight: 800 }}>
                    <span><span style={{ color: '#FBBF24' }}>★</span> {ratingId(m, true)}</span>
                    {views && <span style={{ color: MUTED, display: 'flex', alignItems: 'center', gap: 4 }}><Eye /> {views}</span>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
});

// ─── Poster (Jelajah per genre & Berdasarkan asal) ───────────────────────────
const PosterCard = memo(function PosterCard({ m, w }: { m: any; w: string }) {
  const ch = chNum(m.chapter);
  return (
    <Link href={mangaHref(m)} style={{ flex: `0 0 ${w}`, minWidth: 0 }}>
      <div style={{ position: 'relative', paddingTop: '150%', borderRadius: 22, overflow: 'hidden', background: CARD, border: '1px solid rgba(255,255,255,.16)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)' }}>
        <Cover src={m.thumb} alt={m.title} />
        <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 4 }}>
          <TypeBadge item={m} />
          {isFresh(m.time) && <NewBadge />}
        </div>
      </div>
      <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.5, marginTop: 8, ...clamp(2) }}>{m.title}</div>
      {ch && <div style={{ fontSize: 13, fontWeight: 800, color: MUTED, marginTop: 2 }}>{ch}</div>}
    </Link>
  );
});

function GenreSection({ categories }: { categories: { category: string; items: any[] }[] }) {
  const [sel, setSel] = useState(0);
  const cat = categories[sel] || categories[0];
  if (!cat) return null;
  return (
    <>
      <SectionTitle title="Jelajah per genre" action="Lihat semua" href="/search" />
      <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 14px 16px' }}>
        {categories.map((c, i) => {
          const on = i === sel;
          return (
            <button key={c.category} onClick={() => setSel(i)} style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 18px', borderRadius: 99, fontSize: 15, fontWeight: 800, letterSpacing: -0.4, ...GLASS, background: on ? 'linear-gradient(135deg,rgba(255,255,255,.97),rgba(255,255,255,.76))' : GLASS.background, color: on ? '#1B1A20' : '#fff', border: on ? '1px solid rgba(255,255,255,.9)' : GLASS.border }}>
              {on && <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#1B1A20" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><polyline points="4 12 10 18 20 6" /></svg>}
              {c.category}
            </button>
          );
        })}
      </div>
      <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 14px' }}>
        {cat.items.slice(0, 9).map((m, i) => <PosterCard key={cat.category + i} m={m} w="calc((100% - 20px) / 3)" />)}
      </div>
    </>
  );
}

function OriginSection({ all, origins }: { all: any[]; origins: { category: string; items: any[] }[] }) {
  const tabs = ['Manhwa', 'Manhua', 'Manga'];
  const [tab, setTab] = useState('Manhwa');
  // Pakai daftar khusus asal dari server; kalau belum ada (cache lama), saring dari semua komik
  const dedicated = origins.find(o => o.category === tab)?.items;
  const list = (dedicated && dedicated.length ? dedicated : all.filter(m => typeLabel(m) === tab)).slice(0, 12);
  return (
    <>
      <SectionTitle title="Berdasarkan asal" action="Lihat semua" href={`/search?format=${tab}`} />
      <div style={{ margin: '0 14px 16px', display: 'inline-flex', padding: 5, borderRadius: 99, ...GLASS }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 26px', borderRadius: 99, fontSize: 16, fontWeight: 800, letterSpacing: -0.5, background: tab === t ? 'rgba(255,255,255,.2)' : 'transparent', boxShadow: tab === t ? 'inset 0 1px 0 rgba(255,255,255,.35)' : 'none', color: tab === t ? '#fff' : MUTED, border: 0 }}>{t}</button>
        ))}
      </div>
      {list.length ? (
        <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '0 14px' }}>
          {list.map((m, i) => <PosterCard key={tab + i} m={m} w="calc((100% - 30px) / 3.35)" />)}
        </div>
      ) : (
        <div style={{ padding: '10px 14px', color: MUTED, fontWeight: 700 }}>Belum ada komik {tab}.</div>
      )}
    </>
  );
}

// ─── Skeleton ────────────────────────────────────────────────────────────────
function SkeletonHome() {
  const sh: React.CSSProperties = { background: 'linear-gradient(90deg,#2E2D37 25%,#33323B 50%,#2E2D37 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.5s infinite linear' };
  return (
    <div style={{ padding: '0 14px' }}>
      <div style={{ ...sh, height: 215, borderRadius: 28 }} />
      <div style={{ ...sh, width: 150, height: 26, borderRadius: 8, margin: '34px 0 14px' }} />
      <div style={{ ...sh, height: 110, borderRadius: 22 }} />
      <div style={{ ...sh, width: 190, height: 26, borderRadius: 8, margin: '34px 0 14px' }} />
      <div style={{ ...sh, height: 215, borderRadius: 28 }} />
    </div>
  );
}

// ─── Halaman utama ───────────────────────────────────────────────────────────

const HeroM = memo(Hero);
const ContinueReadingM = memo(ContinueReading);
const GenreSectionM = memo(GenreSection);
const OriginSectionM = memo(OriginSection);

export default function Home() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ category: string; items: any[]; origin?: boolean }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [glow, setGlow] = useState('');

  // Siapkan data tab Jelajah di belakang layar setelah beranda selesai (supaya Jelajah langsung terisi)
  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => { prefetchBrowse(); }, 800);
    return () => clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    const CACHE_KEY = 'komiku_home_v4'; // v4: buang cache lama yang chapternya ngawur (chapter bahasa lain)
    const CACHE_TTL = 5 * 60 * 1000;
    let have = false; // sudah ada data yang tampil dari cache?
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const { data, ts } = JSON.parse(raw);
        // Cache kosong ([]) dianggap tidak ada, kalau tidak beranda nyangkut kosong sampai cache habis
        if (Array.isArray(data) && data.length > 0) {
          setCategories(data);
          setLoading(false);
          have = true;
          if (Date.now() - ts < CACHE_TTL) return;
        } else {
          localStorage.removeItem(CACHE_KEY);
        }
      }
    } catch {}

    fetch('/api/manga/home', { cache: 'no-store' })
      .then(r => r.json())
      .then(json => {
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setCategories(json.data);
          setError(null);
          try { localStorage.setItem(CACHE_KEY, JSON.stringify({ data: json.data, ts: Date.now() })); } catch {}
        } else if (!have) {
          setError(json.message || 'Komik belum berhasil dimuat');
        }
      })
      .catch(e => { if (!have) setError(e.message || 'Gagal memuat data'); })
      .finally(() => setLoading(false));
  }, []);

  const goSearch = useCallback(() => router.push('/search'), [router]);
  const seeAll = useCallback((c: string) => router.push(`/search?genre=${encodeURIComponent(c)}`), [router]);

  const genreCats = useMemo(() => categories.filter(c => !c.origin), [categories]);
  const originCats = useMemo(() => categories.filter(c => c.origin), [categories]);
  const all = useMemo(() => uniq(categories.flatMap(c => c.items)), [categories]);
  const latest = useMemo(() => {
    const withCh = all.filter(m => m.chapter);
    return (withCh.length >= 6 ? withCh : all).slice(0, 9);
  }, [all]);
  const popular = useMemo(() => {
    const rate = (x: any) => parseFloat(ratingOf(x) ?? '0') || 0;
    return [...all].sort((a, b) => (vnum(b) - vnum(a)) || (rate(b) - rate(a))).slice(0, 12);
  }, [all]);

  return (
    <>
      <style>{`
        a { text-decoration: none; color: inherit; }
        button { font-family: inherit; cursor: pointer; }
        ::-webkit-scrollbar { display: none; }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        @keyframes bsTwk { 0%, 100% { opacity: .1; transform: scale(.55) rotate(0deg); } 50% { opacity: .95; transform: scale(1.2) rotate(20deg); } }
        @keyframes bsIn { from { opacity: 0; transform: translate3d(0,14px,0) scale(.92); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }
        .bs-in { animation: bsIn .6s cubic-bezier(.16,1,.3,1) both; }
        @keyframes fxSweep { 0% { transform: translate3d(-140%,0,0) skewX(-18deg); } 55%, 100% { transform: translate3d(520%,0,0) skewX(-18deg); } }
        @keyframes fxRise { 0% { transform: translate3d(0,0,0) scale(.5); opacity: 0; } 15% { opacity: .95; } 100% { transform: translate3d(var(--dx,0px),var(--rh,-150px),0) scale(1.05); opacity: 0; } }
        @keyframes fxFall { 0% { transform: translate3d(0,-14px,0) rotate(0deg); opacity: 0; } 10% { opacity: 1; } 100% { transform: translate3d(var(--dx,0px),175px,0) rotate(540deg); opacity: 0; } }
        @keyframes fxBeam { 0%, 100% { transform: rotate(-7deg); opacity: .55; } 50% { transform: rotate(7deg); opacity: 1; } }
        @keyframes fxPulse { 0%, 100% { opacity: .35; } 50% { opacity: 1; } }
        @keyframes fxSpin { to { transform: rotate(360deg); } }
        @keyframes mkEq { 0%, 100% { transform: scaleY(.22); } 50% { transform: scaleY(1); } }
        @keyframes mkNote { 0% { transform: translate3d(0,0,0) rotate(-8deg) scale(.6); opacity: 0; } 15% { opacity: .95; } 100% { transform: translate3d(var(--dx,0px),-190px,0) rotate(14deg) scale(1.1); opacity: 0; } }
        @keyframes fxGold { 0%, 100% { box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 4px 14px rgba(0,0,0,.28), 0 0 0 rgba(242,193,78,0); } 50% { box-shadow: inset 0 1px 0 rgba(255,255,255,.2), 0 4px 14px rgba(0,0,0,.28), 0 0 18px rgba(242,193,78,.5); } }
        .fx, .fx * { animation-play-state: var(--ps, running); }
        @media (prefers-reduced-motion: reduce) { .fx *, .bs-r1 { animation: none !important; } }
        @media (prefers-reduced-motion: reduce) { .bs-glow { transition: none !important; } }
        @media (prefers-reduced-motion: reduce) { .bs-in, .bs-twk { animation: none !important; } }
      `}</style>

      <div style={{ position: 'relative', isolation: 'isolate', background: 'var(--bg)', color: '#fff', minHeight: '100vh', paddingBottom: 24, fontFamily: '"Montserrat", system-ui, sans-serif', letterSpacing: 0 }}>
        <Header onSearch={goSearch} />
        {loading ? (
          <SkeletonHome />
        ) : error ? (
          <div style={{ padding: 20, textAlign: 'center', color: MUTED }}>
            <div>{error}</div>
            <button onClick={() => window.location.reload()} style={{ marginTop: 14, background: ACCENT, color: '#fff', border: 0, borderRadius: 99, padding: '10px 22px', fontSize: 15, fontWeight: 800 }}>Coba lagi</button>
          </div>
        ) : (
          <>
            <HeroM onGlow={setGlow} />
            <PremiumStrip />
            <ContinueReadingM />
            <GlobalChatBar />

            <SectionTitle title="Pembaruan terbaru" action="Lihat semua" onAction={() => seeAll('Update')} pill />
            <LatestList items={latest} />

            <SectionTitle title="Terpopuler sepanjang masa" sub="Paling banyak dibaca di Komikita" action="Lihat semua" onAction={() => seeAll('Popular')} />
            <Ranked items={popular} />

            <GenreSectionM categories={genreCats} />

            <OriginSectionM all={all} origins={originCats} />
          </>
        )}
      </div>
    </>
  );
}
