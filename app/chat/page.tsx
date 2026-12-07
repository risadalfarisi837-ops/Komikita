'use client';

import ComicToast from '@/components/ComicToast';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebase } from '@/lib/leaderboard';
import { formatShortId } from '@/lib/utils';
import { nameRoleOf, isStaffRole, setPremiumCache } from '@/lib/premium';
import { Linkify, hasLink, isDeveloper, LINK_BLOCKED_MSG } from '@/lib/links';
import { findLencana } from '@/lib/lencana';
import { LevelPill } from '@/components/LevelPill';
import { LencanaPill } from '@/components/LencanaBadge';
import RolePill from '@/components/RolePill';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import AngelBadge from '@/components/AngelBadge';
import ClanTag from '@/components/clan/ClanTag';
import { LG, LG_BG, LG_BAR, LG_BLUR, LG_SHEET, LG_FIELD, lgTint } from '@/lib/glass';
import GiveawayCard from '@/components/GiveawayCard';
import GiveawayModal from '@/components/GiveawayModal';
import GiveawayClaimFx from '@/components/GiveawayClaimFx';

const BG = '#1B1A20';
const BUBBLE = 'rgba(255,255,255,.08)';
const MUTED = '#A9A7B8';
const BLUE = '#1D9BF0';
const MAX = 255;
const SEEN_KEY = 'komikita:chatSeen';

const CHANNELS = [
  { k: 'ch1', l: 'Ch 1' },
  { k: 'ch2', l: 'Ch 2' },
  { k: 'ch3', l: 'Ch 3' },
  { k: 'rekrut', l: 'Rekrut Clan' },
];
const TABS = ['Global', 'Clan', 'Teman'] as const;

// Warna nama untuk pengguna biasa (stabil per akun)
const NAME_COLORS = ['#F472B6', '#4ADE80', '#FB923C', '#60A5FA', '#C084FC', '#FACC15', '#2DD4BF', '#F87171'];
const colorOf = (uid: string) => {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
};

type Reply = { id: string; uid: string; teks: string };
type Msg = { id: string; uid: string; teks: string; waktu: number; reply?: Reply; giveaway?: string };

const p2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };

// Geser pesan ke kanan = balas (seperti WhatsApp). Geser vertikal tetap scroll biasa.
function SwipeRow({ mid, onReply, children }: { mid: string; onReply: () => void; children: React.ReactNode }) {
  const [dx, setDx] = useState(0);
  const [drag, setDrag] = useState(false);
  const s = useRef({ x: 0, y: 0, mode: 0, last: 0 }); // mode: 0 belum jelas, 1 menggeser, 2 scroll (abaikan)
  const LIMIT = 64, FIRE = 50;
  const start = (e: React.TouchEvent) => { const t = e.touches[0]; s.current.x = t.clientX; s.current.y = t.clientY; s.current.mode = 0; };
  const move = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const ddx = t.clientX - s.current.x, ddy = t.clientY - s.current.y;
    if (s.current.mode === 0) {
      if (Math.abs(ddx) < 8 && Math.abs(ddy) < 8) return;
      s.current.mode = ddx > 0 && Math.abs(ddx) > Math.abs(ddy) * 1.4 ? 1 : 2;
      if (s.current.mode === 1) setDrag(true);
    }
    if (s.current.mode === 1) setDx(Math.min(LIMIT, Math.max(0, ddx * 0.8)));
  };
  const end = () => {
    if (s.current.mode === 1) {
      s.current.last = Date.now();
      if (dx >= FIRE) { onReply(); try { navigator.vibrate(15); } catch { /* tidak didukung */ } }
    }
    s.current.mode = 0; setDrag(false); setDx(0);
  };
  const p = Math.min(1, dx / FIRE);
  return (
    <div data-mid={mid} onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={end}
      onClickCapture={(e) => { if (Date.now() - s.current.last < 400) { e.stopPropagation(); e.preventDefault(); } }}
      style={{ position: 'relative', margin: '8px 0', touchAction: 'pan-y' }}>
      <div aria-hidden style={{ position: 'absolute', left: 4, top: '50%', width: 30, height: 30, marginTop: -15, borderRadius: 15, background: 'rgba(255,255,255,.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: p, transform: `scale(${0.5 + p * 0.5})` }}>
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 14L4 9l5-5" /><path d="M4 9h9a7 7 0 017 7v2" /></svg>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, transform: dx ? `translateX(${dx}px)` : undefined, transition: drag ? 'none' : 'transform .2s ease' }}>{children}</div>
    </div>
  );
}

const Back = () => (
  <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
);

function Avatar({ src, ring, size = 38 }: { src?: string; ring: string; size?: number }) {
  return (
    <span style={{ display: 'inline-flex', flex: `0 0 ${size}px`, width: size, height: size, borderRadius: '50%', padding: 2, boxSizing: 'border-box', background: ring }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src || `https://placehold.co/${size}/2A2931/fff?text=?`} alt="" referrerPolicy="no-referrer" loading="lazy" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', background: '#2E2D37', border: `2px solid ${BG}`, boxSizing: 'border-box', display: 'block' }} />
    </span>
  );
}

export default function ChatGlobalPage() {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Global');
  const [ch, setCh] = useState('ch1');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [me, setMe] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const [meData, setMeData] = useState<any>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [menu, setMenu] = useState<Msg | null>(null);
  const [busy, setBusy] = useState(false);
  const [gvOpen, setGvOpen] = useState(false);
  const [claimFx, setClaimFx] = useState<{ hari: number; until: number } | null>(null);
  const [toast, setToast] = useState('');
  const [dms, setDms] = useState<{ uid: string; t: number; teks: string; from: string; unread: boolean }[]>([]);
  const [reqCount, setReqCount] = useState(0);
  const dbRef = useRef<any>(null);
  const authRef = useRef<any>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastSend = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const asked = useRef<Set<string>>(new Set());

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  // Login + data diri
  useEffect(() => {
    let off: any = null;
    (async () => {
      try {
        const { auth, db } = await getFirebase();
        authRef.current = auth; dbRef.current = db;
        off = auth.onAuthStateChanged(async (u: any) => {
          setMe(u); setAuthReady(true);
          if (u) { try { setMeData((await db.ref(`users/${u.uid}`).get()).val()); } catch { /* pakai data auth */ } } else setMeData(null);
        });
      } catch { setAuthReady(true); }
    })();
    return () => { if (typeof off === 'function') off(); };
  }, []);

  // Daftar DM (tab Teman) + jumlah permintaan teman masuk, realtime
  useEffect(() => {
    const db = dbRef.current;
    if (!me || !db) { setDms([]); setReqCount(0); return; }
    const r1 = db.ref(`dmList/${me.uid}`);
    const c1 = (snap: any) => {
      const arr: any[] = [];
      snap.forEach((c: any) => { const v = c.val() || {}; arr.push({ uid: String(c.key), t: Number(v.t) || 0, teks: String(v.teks || ''), from: String(v.from || ''), unread: !!v.unread }); });
      arr.sort((a, b) => b.t - a.t);
      setDms(arr);
    };
    const r2 = db.ref(`friendReq/${me.uid}`);
    const c2 = (snap: any) => setReqCount(snap.numChildren());
    r1.on('value', c1, () => setDms([]));
    r2.on('value', c2, () => setReqCount(0));
    return () => { r1.off('value', c1); r2.off('value', c2); };
  }, [me]);

  // Pesan realtime per channel (60 terakhir)
  useEffect(() => {
    if (!me || !dbRef.current || tab !== 'Global') return;
    setLoaded(false); setMsgs([]); stick.current = true;
    const ref = dbRef.current.ref(`chatGlobal/${ch}`).limitToLast(60);
    const cb = (snap: any) => {
      const arr: Msg[] = [];
      snap.forEach((s: any) => {
        const v = s.val();
        if (v && typeof v.teks === 'string' && v.uid) arr.push({ id: s.key, uid: String(v.uid), teks: v.teks, waktu: Number(v.waktu) || 0, giveaway: typeof v.giveaway === 'string' ? v.giveaway : undefined, reply: v.reply && v.reply.uid ? { id: String(v.reply.id || ''), uid: String(v.reply.uid), teks: String(v.reply.teks || '') } : undefined });
      });
      arr.sort((a, b) => a.waktu - b.waktu);
      setMsgs(arr); setLoaded(true);
      if (ch === 'ch1' && arr.length) { try { localStorage.setItem(SEEN_KEY, String(Math.max(Date.now(), arr[arr.length - 1].waktu))); } catch { /* abaikan */ } }
    };
    const err = (e: any) => { setLoaded(true); say('Chat gagal dimuat: ' + (e?.message || 'izin ditolak')); };
    ref.on('value', cb, err);
    return () => ref.off('value', cb);
  }, [me, ch, tab]);

  // Profil pengirim (nama, foto, role, level, ID), diambil sekali per akun
  useEffect(() => {
    const db = dbRef.current;
    if (!db) return;
    const need = Array.from(new Set([...msgs.flatMap((m) => [m.uid, m.reply?.uid || '']), ...dms.map((d) => d.uid)].filter(Boolean))).filter((u) => !asked.current.has(u));
    if (!need.length) return;
    need.forEach((u) => asked.current.add(u));
    (async () => {
      const got: Record<string, any> = {};
      await Promise.all(need.map(async (u) => {
        try { got[u] = (await db.ref(`users/${u}`).get()).val() || {}; } catch { got[u] = {}; }
      }));
      setProfiles((p) => ({ ...p, ...got }));
    })();
  }, [msgs, dms]);

  // Gulir ke bawah saat ada pesan baru (kalau pengguna memang sedang di bawah)
  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs, loaded]);
  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const login = async () => {
    try { await authRef.current.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()); }
    catch (e: any) { say('Login gagal: ' + (e?.message || '')); }
  };

  const replyKe = (m: Msg) => {
    if (!me) { login(); return; }
    setReplyTo(m);
    setTimeout(() => inputRef.current?.focus(), 60);
  };
  const scrollToMsg = (id: string) => {
    const el = listRef.current?.querySelector(`[data-mid="${id}"]`) as HTMLElement | null;
    if (!el) { say('Pesan asli sudah tidak ada di daftar'); return; }
    stick.current = false;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    try { el.animate([{ background: 'rgba(29,155,240,.28)' }, { background: 'rgba(29,155,240,0)' }], { duration: 1400 }); } catch { /* abaikan */ }
  };

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    if (!me) { login(); return; }
    if (hasLink(t) && !isDeveloper(meData?.role)) { say(LINK_BLOCKED_MSG); return; }
    if (Date.now() - lastSend.current < 1800) { say('Pelan-pelan ya, jangan spam.'); return; }
    setBusy(true);
    try {
      const data: Record<string, any> = { uid: me.uid, teks: t.slice(0, MAX), waktu: Date.now() };
      if (replyTo) data.reply = { id: replyTo.id, uid: replyTo.uid, teks: replyTo.teks.slice(0, 80) };
      await dbRef.current.ref(`chatGlobal/${ch}`).push(data);
      lastSend.current = Date.now();
      stick.current = true;
      setText(''); setReplyTo(null);
    } catch (e: any) { say('Gagal kirim: ' + (e?.message || 'izin ditolak. Pastikan aturan Firebase sudah diperbarui.')); }
    finally { setBusy(false); }
  };

  const hapus = async (m: Msg) => {
    setMenu(null);
    try { await dbRef.current.ref(`chatGlobal/${ch}/${m.id}`).remove(); say('Pesan dihapus'); }
    catch (e: any) { say('Gagal hapus: ' + (e?.message || '')); }
  };

  const laporkan = (m: Msg) => {
    setMenu(null);
    const nama = profiles[m.uid]?.displayName || 'User';
    const msg = `Lapor chat global (${ch})%0AID: ${m.id}%0APengirim: ${encodeURIComponent(nama)}%0AIsi: ${encodeURIComponent(m.teks.slice(0, 120))}`;
    window.open(`https://wa.me/6281315059849?text=${msg}`, '_blank');
  };

  const myRole = meData?.role;

  // Setelah klaim giveaway: server sudah menambah hari & (kalau Member) mengubah role jadi Premium.
  // Tampilan lokal harus ikut, kalau tidak nama/centang di chat dan cache Premium perangkat masih versi lama.
  const onGvClaimed = (pu: number, hari: number, role?: string) => {
    const patch: Record<string, any> = { premiumUntil: pu };
    if (role) patch.role = role;
    setMeData((d: any) => ({ ...(d || {}), ...patch }));
    if (me?.uid) setProfiles((p) => ({ ...p, [me.uid]: { ...(p[me.uid] || {}), ...patch } }));
    if (pu > Date.now()) setPremiumCache(true, pu);
    setClaimFx({ hari, until: pu });
  };
  const canModerate = isStaffRole(myRole);

  const info = useCallback((uid: string) => {
    const p = profiles[uid] || {};
    const role: string = p.role || 'Member';
    const nr = nameRoleOf(role, Number(p.premiumUntil) || 0);
    return {
      nama: p.displayName || 'User',
      foto: p.photoURL || '',
      role, nr, sultan: p.sultan === true,
      level: Number(p.level) || 1,
      idText: formatShortId(p.shortId, uid),
      lencana: findLencana(p.lencana),
      color: nr || role === 'Streamer' || role === 'Teman' || role === 'Maou' || role === 'Malaikat' || role === 'Sultan' ? '#fff' : colorOf(uid),
    };
  }, [profiles]);

  const Name = ({ uid, size = 14 }: { uid: string; size?: number }) => {
    const i = info(uid);
    return (
      <PremiumName premium={i.nr === 'premium'} dev={i.nr === 'dev'} admin={i.nr === 'admin'} streamer={i.role === 'Streamer'} teman={i.role === 'Teman'} maou={i.role === 'Maou'} malaikat={i.role === 'Malaikat'} sultan={i.role === 'Sultan'} style={{ fontSize: size, fontWeight: 800, letterSpacing: -0.5, color: i.nr || i.role === 'Streamer' || i.role === 'Teman' || i.role === 'Maou' || i.role === 'Malaikat' || i.role === 'Sultan' ? undefined : i.color, wordBreak: 'break-word' }}>{i.nama}</PremiumName>
    );
  };

  const rows = useMemo(() => msgs, [msgs]);
  const count = text.length;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: LG_BG, color: '#fff', display: 'flex', flexDirection: 'column' }}>
      <style>{`button { font-family: inherit; cursor: pointer; } input { font-family: inherit; } .chat-chips::-webkit-scrollbar { display: none; }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', padding: 'max(10px, env(safe-area-inset-top)) 10px 4px', ...LG_BAR }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ background: 'none', border: 0, padding: 8, display: 'flex' }}><Back /></button>
        <div style={{ flex: 1, textAlign: 'center', fontSize: 18, fontWeight: 800, letterSpacing: -0.4, marginRight: 38 }}>{tab === 'Teman' ? 'Chat Teman' : tab === 'Clan' ? 'Chat Clan' : 'Chat Global'}</div>
      </div>

      {tab === 'Global' ? (
        <>
          <div style={{ margin: '2px 12px 8px', background: 'linear-gradient(145deg, rgba(245,190,60,.30), rgba(245,190,60,.10))', border: '1px solid rgba(245,190,60,.38)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', borderRadius: 16, padding: '9px 12px', display: 'flex', gap: 10, alignItems: 'center' }}>
            <svg width={18} height={18} viewBox="0 0 24 24" style={{ flex: '0 0 auto' }}><path d="M12 3L2 21h20z" fill="#F5C84B" stroke="#F5C84B" strokeWidth={1.5} strokeLinejoin="round" /><path d="M12 10v5M12 17.8v.2" stroke="#43351A" strokeWidth={2.2} strokeLinecap="round" /></svg>
            <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3, color: '#F3E9CE' }}>Hati hati banyak Scam, jangan mudah percaya orang lain, dan dilarang berjualan Premium di Komikita</div>
          </div>

          <div className="chat-chips" style={{ display: 'flex', gap: 8, padding: '0 12px 8px', overflowX: 'auto' }}>
            {CHANNELS.map((c) => {
              const on = c.k === ch;
              return (
                <button key={c.k} onClick={() => setCh(c.k)} style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px 0 11px', borderRadius: 99, ...(on ? lgTint('29,155,240') : LG), color: on ? '#fff' : '#C8C6D2', fontSize: 13, fontWeight: 700, letterSpacing: -0.2 }}>
                  <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={on ? BLUE : MUTED} strokeWidth={2} strokeLinecap="round"><path d="M9 3L7 21M17 3l-2 18M4 9h17M3 15h17" /></svg>{c.l}
                </button>
              );
            })}
          </div>

          {/* Daftar pesan */}
          <div ref={listRef} onScroll={onScroll} style={{ flex: 1, overflowY: 'auto', padding: '2px 10px 8px' }}>
            {authReady && !me ? (
              <div style={{ textAlign: 'center', padding: '80px 24px' }}>
                <div style={{ color: MUTED, fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Masuk dulu untuk ikut ngobrol di Chat Global.</div>
                <button onClick={login} style={{ height: 38, padding: '0 22px', borderRadius: 99, border: 0, background: BLUE, color: '#fff', fontSize: 14, fontWeight: 800 }}>Masuk dengan Google</button>
              </div>
            ) : !loaded ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="w-6 h-6 border-2 border-white/20 border-t-transparent rounded-full animate-spin" /></div>
            ) : rows.length === 0 ? (
              <div style={{ textAlign: 'center', color: MUTED, fontSize: 14, fontWeight: 700, padding: '70px 24px' }}>Belum ada pesan di channel ini. Mulai obrolan!</div>
            ) : rows.map((m) => {
              const i = info(m.uid);
              const gold = i.nr === 'dev' || i.nr === 'premium';
              const ring = gold ? 'linear-gradient(135deg,#F5C84B,#B8860B)' : i.nr === 'admin' ? 'linear-gradient(135deg,#FF6B6B,#B91C1C)' : 'linear-gradient(135deg,#FF5C9A,#C2185B)';
              const rp = m.reply ? info(m.reply.uid) : null;
              return (
                <SwipeRow key={m.id} mid={m.id} onReply={() => replyKe(m)}>
                  <a href={`/user?uid=${m.uid}`} aria-label="Lihat profil" style={{ display: 'inline-flex', flex: '0 0 auto', marginBottom: 2 }}><Avatar src={i.foto} ring={ring} /></a>
                  <button onClick={() => setMenu(m)} style={{ textAlign: 'left', color: '#fff', ...LG, borderRadius: 18, padding: '8px 12px 10px', maxWidth: 'calc(100% - 100px)', minWidth: 0 }}>
                    {m.reply && rp && (
                      <div onClick={(e) => { e.stopPropagation(); if (m.reply) scrollToMsg(m.reply.id); }} style={{ display: 'flex', background: 'rgba(0,0,0,.26)', borderRadius: 10, overflow: 'hidden', minWidth: 170, marginBottom: 6, cursor: 'pointer' }}>
                        <span style={{ width: 4, background: rp.color === '#fff' ? BLUE : rp.color, flex: '0 0 4px' }} />
                        <div style={{ minWidth: 0, padding: '6px 10px 6px 9px' }}>
                          <div style={{ fontSize: 12.5, fontWeight: 800, color: rp.color === '#fff' ? '#fff' : rp.color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me && m.reply.uid === me.uid ? 'Kamu' : rp.nama}</div>
                          <div style={{ fontSize: 13, fontWeight: 500, color: '#C8C6D2', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>{m.reply.teks}</div>
                        </div>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <Name uid={m.uid} />
                      {i.nr === 'premium' && <VerifiedBadge size={15} />}
                      {i.nr === 'dev' && <DevBadge size={16} />}
                      {i.nr === 'admin' && <AdminBadge size={16} />}
                      {i.role === 'Streamer' && <StreamerBadge size={16} />}
                      {i.role === 'Teman' && <TemanBadge size={16} />}
                      {i.role === 'Maou' && <MaouBadge size={16} />}
                      {i.role === 'Malaikat' && <AngelBadge size={16} />}
                      <span style={{ fontSize: 11, fontWeight: 700, color: MUTED }}>{i.idText}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                      <ClanTag uid={m.uid} height={26} />
                      {i.lencana && <span style={{ display: 'inline-flex', zoom: 0.62 } as React.CSSProperties}><LencanaPill l={i.lencana} /></span>}
                      <LevelPill level={i.level} admin={isStaffRole(i.role)} label="Lvl" fontSize="10.5px" iconSize={11} />
                      {(i.role === 'Developer' || i.role === 'Admin' || i.role === 'Streamer' || i.role === 'Teman' || i.role === 'Maou' || i.role === 'Malaikat' || i.role === 'Sultan') && <RolePill role={i.role} height={19} fontSize={10.5} />}
                      {i.sultan && i.role !== 'Sultan' && <RolePill role="Sultan" height={19} fontSize={10.5} />}
                    </div>
                    <div style={{ fontSize: 14.5, fontWeight: 600, letterSpacing: -0.2, lineHeight: 1.3, marginTop: 5, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}><Linkify text={m.teks} /></div>
                    {m.giveaway && <GiveawayCard id={m.giveaway} meUid={me?.uid} onToast={say} onClaimed={onGvClaimed} />}
                  </button>
                  <span style={{ fontSize: 10, fontWeight: 600, color: MUTED, flex: '0 0 auto', marginBottom: 4 }}>{hhmm(m.waktu)}</span>
                </SwipeRow>
              );
            })}
          </div>

          {/* Kolom pesan */}
          <div style={{ padding: '2px 10px 6px' }}>
            {replyTo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: BUBBLE, borderRadius: 14, overflow: 'hidden', padding: '0 6px 0 0', marginBottom: 6 }}>
                <span style={{ width: 4, alignSelf: 'stretch', background: BLUE }} />
                <div style={{ flex: 1, minWidth: 0, padding: '8px 0' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: BLUE }}>{me && replyTo.uid === me.uid ? 'Kamu' : info(replyTo.uid).nama}</div>
                  <div style={{ fontSize: 13, color: '#C8C6D2', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{replyTo.teks}</div>
                </div>
                <button onClick={() => setReplyTo(null)} aria-label="Batal balas" style={{ background: 'none', border: 0, color: '#fff', padding: 4, display: 'flex' }}>
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            )}
            <div style={{ textAlign: 'right', fontSize: 10, fontWeight: 600, color: MUTED, padding: '0 6px 2px' }}>{count}/{MAX}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, MAX))}
                onFocus={() => { if (authReady && !me) login(); }}
                onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
                maxLength={MAX}
                placeholder="Silakan masukkan pesan…"
                style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 99, ...LG_FIELD, outline: 'none', color: '#fff', padding: '0 16px', fontSize: 14, fontWeight: 600, letterSpacing: -0.2 }}
              />
              <button onClick={() => { if (!me) { login(); return; } setGvOpen(true); }} aria-label="Buat giveaway Premium" style={{ flex: '0 0 42px', width: 42, height: 42, borderRadius: '50%', ...lgTint('229,169,27'), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width={22} height={17} viewBox="0 0 24 18" aria-hidden><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#241A02" /></svg>
              </button>
              <button onClick={send} disabled={busy || !text.trim()} aria-label="Kirim" style={{ flex: '0 0 42px', width: 42, height: 42, borderRadius: '50%', ...lgTint('29,155,240'), display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: busy || !text.trim() ? 0.55 : 1 }}>
                <svg width={19} height={19} viewBox="0 0 24 24" fill="#fff"><path d="M3.4 20.4l17.5-7.5a1 1 0 000-1.8L3.4 3.6a.8.8 0 00-1.1.9L3.8 10l9 2-9 2-1.5 5.5a.8.8 0 001.1.9z" /></svg>
              </button>
            </div>
          </div>
        </>
      ) : tab === 'Teman' ? (
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
          <div style={{ position: 'absolute', inset: 0, overflowY: 'auto', padding: '4px 10px 90px' }}>
            {authReady && !me ? (
              <div style={{ textAlign: 'center', padding: '120px 24px' }}>
                <div style={{ color: MUTED, fontSize: 14, fontWeight: 700, marginBottom: 14 }}>Masuk dulu untuk chat dengan teman.</div>
                <button onClick={login} style={{ height: 38, padding: '0 22px', borderRadius: 99, border: 0, background: BLUE, color: '#fff', fontSize: 14, fontWeight: 800 }}>Masuk dengan Google</button>
              </div>
            ) : dms.length === 0 ? (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 30, color: MUTED, fontSize: 14.5, fontWeight: 500 }}>
                Belum ada DM. Mulai obrolan dari profile teman!
              </div>
            ) : dms.map((d) => {
              const i = info(d.uid);
              return (
                <button key={d.uid} onClick={() => router.push(`/chat/dm?uid=${d.uid}`)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, background: 'none', border: 0, color: '#fff', textAlign: 'left', padding: '10px 6px' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.foto || 'https://placehold.co/50/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: 50, height: 50, borderRadius: '50%', objectFit: 'cover', background: '#2E2D37', flex: '0 0 50px' }} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15.5, fontWeight: 800, letterSpacing: -0.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.nama}</span>
                    <span style={{ display: 'block', fontSize: 13.5, fontWeight: d.unread ? 700 : 500, color: d.unread ? '#fff' : MUTED, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me && d.from === me.uid ? 'Kamu: ' : ''}{d.teks}</span>
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flex: '0 0 auto' }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: MUTED }}>{hhmm(d.t)}</span>
                    {d.unread ? <span style={{ width: 10, height: 10, borderRadius: '50%', background: BLUE }} /> : <span style={{ height: 10 }} />}
                  </span>
                </button>
              );
            })}
          </div>
          {/* Tombol Daftar Teman */}
          <button onClick={() => router.push('/teman')} aria-label="Daftar teman" style={{ position: 'absolute', right: 14, bottom: 14, width: 74, height: 74, borderRadius: '50%', ...LG_BLUR, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width={36} height={36} viewBox="0 0 24 24" fill="#fff"><path d="M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z" /></svg>
            {reqCount > 0 && <span style={{ position: 'absolute', top: -2, right: -2, minWidth: 26, height: 26, padding: '0 6px', boxSizing: 'border-box', borderRadius: 13, background: '#F03A3A', color: '#fff', fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{reqCount}</span>}
          </button>
        </div>
      ) : (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 30, color: MUTED, fontSize: 14, fontWeight: 700 }}>
          Fitur {tab} segera hadir.
        </div>
      )}

      {/* Tab bawah */}
      <div style={{ display: 'flex', ...LG_BAR, borderBottom: 0, borderTop: '1px solid rgba(255,255,255,.12)', paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        {TABS.map((t) => {
          const on = t === tab;
          return (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, position: 'relative', background: 'none', border: 0, color: on ? '#fff' : MUTED, fontSize: 15, fontWeight: 800, letterSpacing: -0.3, padding: '11px 0' }}>
              {on && <span style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: 80, height: 3, borderRadius: '0 0 3px 3px', background: BLUE }} />}
              {t}
              {t === 'Teman' && (reqCount > 0 || dms.some((d) => d.unread)) && <span style={{ position: 'absolute', top: 9, left: '50%', marginLeft: 30, width: 8, height: 8, borderRadius: '50%', background: '#F03A3A' }} />}
            </button>
          );
        })}
      </div>

      {/* Menu pesan */}
      {menu && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 320, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <div onClick={() => setMenu(null)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.55)' }} />
          <div style={{ position: 'relative', ...LG_SHEET, borderRadius: '24px 24px 0 0', padding: '12px 16px calc(20px + env(safe-area-inset-bottom, 0px))', width: 'min(100%, 448px)', margin: '0 auto' }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.2)', margin: '0 auto 8px' }} />
            <button onClick={() => { setReplyTo(menu); setMenu(null); }} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: '#fff', fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Balas</button>
            <button onClick={() => { const u = menu.uid; setMenu(null); router.push(`/user?uid=${u}`); }} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: '#fff', fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Lihat profil</button>
            {me && menu.uid === me.uid ? (
              <button onClick={() => hapus(menu)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: '#FF6B6B', fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Hapus pesan</button>
            ) : (
              <>
                {canModerate && <button onClick={() => hapus(menu)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: '#FF6B6B', fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Hapus pesan (admin)</button>}
                <button onClick={() => laporkan(menu)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: '#fff', fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Laporkan pesan</button>
              </>
            )}
            <button onClick={() => setMenu(null)} style={{ width: '100%', textAlign: 'left', background: 'none', border: 0, color: MUTED, fontSize: 16, fontWeight: 800, padding: '11px 8px' }}>Batal</button>
          </div>
        </div>
      )}

      {claimFx && <GiveawayClaimFx hari={claimFx.hari} until={claimFx.until} onDone={() => setClaimFx(null)} />}

      {gvOpen && me && (
        <GiveawayModal
          ch={ch}
          premiumUntil={Number(meData?.premiumUntil) || 0}
          isDev={myRole === 'Developer' || myRole === 'Admin'}
          onClose={() => setGvOpen(false)}
          onDone={(pu) => { if (pu) setMeData((d: any) => ({ ...(d || {}), premiumUntil: pu })); }}
          onToast={say}
        />
      )}

      {toast && <ComicToast msg={toast} offset={120} z={330} />}
    </div>
  );
}
