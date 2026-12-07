'use client';

import ComicToast from '@/components/ComicToast';
import { borderSize } from '@/lib/borderScale';
import { confirmDialog } from '@/components/Dialog';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Users, Camera, BookOpen } from 'lucide-react';
import { LevelPill } from '@/components/LevelPill';
import { findLencana, TRACK_COLOR } from '@/lib/lencana';
import { numericId, formatShortId } from '@/lib/utils';
import { RANKS } from '@/lib/season';
import { getFirebase } from '@/lib/leaderboard';
import { useFavorites, useHistory } from '@/lib/store';
import { WALLPAPER_CATALOG, RARITY_STYLE, wpBg } from '@/lib/wallpapers';
import WallpaperVideo from '@/components/WallpaperVideo';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import AngelBadge from '@/components/AngelBadge';
import PremiumName from '@/components/PremiumName';
import RolePill from '@/components/RolePill';
import ClanTag from '@/components/clan/ClanTag';
import { isPremiumRole } from '@/lib/premium';
import '@/app/glass.css';
import { Rel, getRel, countFriends, sendRequest, cancelRequest, declineRequest, acceptRequest, removeFriend } from '@/lib/friends';

const MUTED = '#8e9bb8';
const BLUE = '#1D9BF0';

const TIERS = [
  { name: 'Stone', min: 0, max: 49, color: '#9ca3af', icon: '🌑' },
  { name: 'Bronze', min: 50, max: 149, color: '#cd7f32', icon: '🥉' },
  { name: 'Silver', min: 150, max: 499, color: '#bdc3c7', icon: '🥈' },
  { name: 'Gold', min: 500, max: 2499, color: '#f1c40f', icon: '🥇' },
  { name: 'Emerald', min: 2500, max: 4999, color: '#2ecc71', icon: '🔮' },
  { name: 'Diamond', min: 5000, max: 9999, color: '#3498db', icon: '💎' },
  { name: 'Master', min: 10000, max: 19999, color: '#9b59b6', icon: '👑' },
  { name: 'Mythic', min: 20000, max: Infinity, color: '#ef4444', icon: '🌟' },
];
const tierOf = (lv: number) => TIERS.find((t) => lv >= t.min && lv <= t.max) || TIERS[0];

const FIELDS = ['displayName', 'photoURL', 'level', 'role', 'adminLevel', 'joinedAt', 'menitMenonton', 'exp', 'activeBorder', 'activeWallpaper', 'premiumUntil', 'sultan', 'lencana', 'shortId'];

function timeAgo(ts: number) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return 'Baru saja';
  if (m < 60) return m + ' menit lalu';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' jam lalu';
  const d = Math.floor(h / 24);
  if (d < 30) return d + ' hari lalu';
  return Math.floor(d / 30) + ' bulan lalu';
}

interface UserComment { id: string; teks: string; waktu: number; chapterTitle?: string; kind: string; room?: string; url?: string }

// Komentar lama belum menyimpan url, jadi dibangun ulang dari kunci ruangnya (url dengan . / diganti _)
function rebuildUrl(key?: string) {
  const m = /^https:__([^_]+)_([^_]+)_(.+)$/.exec(key || '');
  return m ? 'https://' + m[1] + '.' + m[2] + '/' + m[3].replace(/_/g, '/') : '';
}
// Tujuan saat komentar diketuk: komentar manga -> halaman manga, komentar chapter -> pembaca chapter
function commentHref(c: UserComment) {
  const url = c.url || rebuildUrl(c.room);
  if (!url) return '';
  return c.kind === 'mangaComments'
    ? '/manga?url=' + encodeURIComponent(url)
    : '/chapter?url=' + encodeURIComponent(url) + '&mangaTitle=' + encodeURIComponent(c.chapterTitle || '');
}

function Shield({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} stroke="rgba(255,255,255,.55)" strokeWidth={1.4} strokeLinejoin="round">
      <path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6l8-3z" />
    </svg>
  );
}

function Avatar({ src, size, borderKey }: { src?: string; size: number; borderKey?: string }) {
  const b: any = borderKey ? (BORDER_CATALOG as any)[borderKey] : null;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: '0 0 ' + size + 'px' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src || 'https://placehold.co/' + size + '/1a1d24/fff?text=?'}
        alt=""
        referrerPolicy="no-referrer"
        style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', background: '#1a1d24' }}
      />
      {b && b.url && (
        <div style={{ position: 'absolute', top: '50%', left: '50%', width: borderSize(borderKey), height: borderSize(borderKey), transform: 'translate(-50%,-50%)', backgroundImage: "url('" + b.url + "')", backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat', pointerEvents: 'none', zIndex: 10 }} />
      )}
    </div>
  );
}

function UserContent() {
  const sp = useSearchParams();
  const uid = sp.get('uid') || '';
  const [prof, setProf] = useState<any>(null);
  const [comments, setComments] = useState<UserComment[]>([]);
  const [myUid, setMyUid] = useState<string>('');
  const [state, setState] = useState<'loading' | 'ok' | 'error' | 'empty'>('loading');
  const [tab, setTab] = useState<'semua' | 'komentar' | 'riwayat'>('semua');
  const router = useRouter();
  const [rel, setRel] = useState<Rel | null>(null);
  const [friendCount, setFriendCount] = useState(0);
  const [relBusy, setRelBusy] = useState(false);
  const [toast, setToast] = useState('');
  const dbRef = useRef<any>(null);
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };
  const loadRel = useCallback(async (me: string) => {
    const db = dbRef.current;
    if (!db || !me || me === uid) { setRel(null); return; }
    try { setRel(await getRel(db, me, uid)); } catch { setRel('none'); }
  }, [uid]);
  const relAct = async (fn: (db: any, me: string) => Promise<void>, ok?: string) => {
    if (!myUid || !dbRef.current || relBusy) return;
    setRelBusy(true);
    try {
      await fn(dbRef.current, myUid);
      await loadRel(myUid);
      try { setFriendCount(await countFriends(dbRef.current, uid)); } catch { /* abaikan */ }
      if (ok) say(ok);
    } catch (e: any) { say(e?.message || 'Gagal, coba lagi.'); }
    finally { setRelBusy(false); }
  };
  const { favorites } = useFavorites();
  const { history } = useHistory();

  useEffect(() => {
    if (!uid) { setState('empty'); return; }
    let alive = true;
    (async () => {
      try {
        const { auth, db } = await getFirebase();
        dbRef.current = db;
        auth.onAuthStateChanged((u: any) => { if (alive) { setMyUid(u ? u.uid : ''); if (u) loadRel(u.uid); else setRel(null); } });
        countFriends(db, uid).then((n) => { if (alive) setFriendCount(n); }).catch(() => {});

        const res = await Promise.all(
          FIELDS.map((f) =>
            db.ref('users/' + uid + '/' + f).get().then((s: any) => [f, s.val()]).catch(() => [f, undefined])
          )
        );
        const p: any = {};
        let anyOk = false;
        res.forEach((r: any) => { if (r[1] !== undefined && r[1] !== null) { p[r[0]] = r[1]; anyOk = true; } });
        if (!alive) return;
        if (!anyOk) { setState('error'); return; }
        setProf(p);
        setState('ok');

        const list: UserComment[] = [];
        for (const node of ['chapterComments', 'mangaComments']) {
          try {
            const snap = await db.ref(node).get();
            snap.forEach((room: any) => {
              room.forEach((c: any) => {
                const v = c.val();
                if (v && v.uid === uid && v.teks) list.push({ id: node + c.key, teks: v.teks, waktu: v.waktu || 0, chapterTitle: v.chapterTitle || v.mangaTitle || '', kind: node, room: String(room.key), url: typeof v.url === 'string' ? v.url : '' });
              });
            });
          } catch { /* node tidak bisa dibaca, lewati */ }
        }
        list.sort((a, b) => b.waktu - a.waktu);
        if (alive) setComments(list);
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => { alive = false; };
  }, [uid, loadRel]);

  const back = () => { if (window.history.length > 1) window.history.back(); else router.push('/'); };
  const isMe = !!myUid && myUid === uid;

  const Wrap = ({ children }: { children: any }) => (
    <div style={{ position: 'fixed', inset: 0, overflowY: 'auto', background: '#17181C', color: '#fff', zIndex: 300 }}>{children}</div>
  );
  const BackBtn = () => (
    <button onClick={back} aria-label="Kembali" style={{ position: 'absolute', left: 10, top: 'max(12px, env(safe-area-inset-top))', background: 'rgba(0,0,0,.3)', border: 0, borderRadius: 99, width: 38, height: 38, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5 }}>
      <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
    </button>
  );

  if (state === 'loading') return <Wrap><BackBtn /><div style={{ padding: '140px 24px', textAlign: 'center', color: MUTED, fontWeight: 700 }}>Memuat profil…</div></Wrap>;
  if (state === 'empty') return <Wrap><BackBtn /><div style={{ padding: '140px 24px', textAlign: 'center', color: MUTED, fontWeight: 700 }}>Profil tidak ditemukan.</div></Wrap>;
  if (state === 'error' || !prof) return (
    <Wrap><BackBtn />
      <div style={{ padding: '140px 24px', textAlign: 'center', color: MUTED, fontWeight: 700, lineHeight: 1.5 }}>
        Profil belum bisa dimuat.<br /><span style={{ fontSize: 13, fontWeight: 600 }}>Pastikan kamu sudah login, dan Rules Firebase mengizinkan membaca data profil.</span>
      </div>
    </Wrap>
  );

  const level = Number(prof.level) || 1;
  const wp: any = prof.activeWallpaper ? (WALLPAPER_CATALOG as any)[prof.activeWallpaper] : null;
  const bannerBg = wp ? wpBg(prof.activeWallpaper, true) : 'linear-gradient(160deg,#3a2f1f,#1b1a22 60%,#0f0f14)';
  const pu = Number(prof.premiumUntil) || 0;
  const verified = isPremiumRole(prof.role) && (!pu || pu > Date.now());
  const dev = prof.role === 'Developer';
  const admin = prof.role === 'Admin';
  const streamer = prof.role === 'Streamer';
  const teman = prof.role === 'Teman';
  const maou = prof.role === 'Maou';
  const malaikat = prof.role === 'Malaikat';
  const sultan = prof.role === 'Sultan';
  const joined = Number(prof.joinedAt) || 0;
  const months = joined ? Math.max(0, Math.floor((Date.now() - joined) / (30.44 * 86400000))) : null;
  const expTotal = Number.isFinite(Number(prof.exp)) && prof.exp != null ? Number(prof.exp) : (level - 1) * 200;
  const shortUid = formatShortId((prof as any)?.shortId, uid);
  const name = prof.displayName || 'User';
  const lk = findLencana(prof.lencana);
  const lkBg = (lk && ((RANKS as any[]).find((r) => r.name === lk.name)?.bg || TRACK_COLOR[lk.track])) || '#334155';
  const YELLOW = '#F5C842';
  const dateTxt = (ts: number) => (ts ? new Date(ts).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

  type FeedItem = { k: 'c'; id: string; waktu: number; c: UserComment } | { k: 'h'; id: string; waktu: number; h: any };
  const feed: FeedItem[] = [
    ...(tab !== 'riwayat' ? comments.map((c): FeedItem => ({ k: 'c', id: c.id, waktu: c.waktu, c })) : []),
    ...(tab !== 'komentar' && isMe ? history.slice(0, 60).map((h: any): FeedItem => ({ k: 'h', id: 'h' + h.chapterLink, waktu: h.readAt || 0, h })) : []),
  ].sort((x, y) => y.waktu - x.waktu);

  const stat = (val: any, label: string, first = false) => (
    <div style={{ textAlign: 'center', flex: 1, borderLeft: first ? 0 : '1px solid rgba(255,255,255,.22)', padding: '2px 0' }}>
      <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: -0.3, lineHeight: 1.15, textShadow: '0 1px 4px rgba(0,0,0,.5)' }}>{val}</div>
      <div style={{ fontSize: 13, fontWeight: 500, color: '#DAD6CF', marginTop: 4, textShadow: '0 1px 3px rgba(0,0,0,.5)' }}>{label}</div>
    </div>
  );

  const private_ = (txt: string) => (
    <div style={{ textAlign: 'center', color: MUTED, fontWeight: 700, fontSize: 15, padding: '48px 30px' }}>{txt}</div>
  );

  const pillBase: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 45, padding: '0 22px', borderRadius: 99, fontSize: 14.5, fontWeight: 800, letterSpacing: -0.2, whiteSpace: 'nowrap' };

  const friendBtn: React.CSSProperties = { flex: 1, minWidth: 0, height: 52, borderRadius: 99, border: 0, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 18, fontWeight: 800, letterSpacing: -0.3, boxShadow: '0 4px 16px rgba(0,0,0,.3)' };
  const AddUserIcon = () => <svg width={24} height={24} viewBox="0 0 24 24" fill="#fff"><path d="M15 12a4 4 0 100-8 4 4 0 000 8zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z" /></svg>;

  return (
    <Wrap>
      <div style={{ position: 'relative' }}>
        {/* Foto latar memanjang ke belakang tab lalu memudar ke warna halaman, jadi tidak terpotong di tengah */}
        <div aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: -190, zIndex: 0, overflow: 'hidden', background: bannerBg, WebkitMaskImage: 'linear-gradient(to bottom,#000 0%,#000 62%,transparent 100%)', maskImage: 'linear-gradient(to bottom,#000 0%,#000 62%,transparent 100%)' }}>
          <WallpaperVideo wpKey={prof.activeWallpaper} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,.38) 0%, rgba(0,0,0,.22) 30%, rgba(10,10,14,.62) 70%, rgba(23,24,28,.95) 100%)' }} />
        </div>
        <div style={{ position: 'relative', zIndex: 1, paddingBottom: 16 }}>
          {/* Bilah atas */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'max(16px, env(safe-area-inset-top)) 16px 0' }}>
            <button onClick={back} aria-label="Kembali" className="kg-glass" style={{ width: 40, height: 40, borderRadius: '50%', padding: 0, display: 'grid', placeItems: 'center' }}>
              <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
            </button>
            {isMe ? <Link href="/settings" className="kg-glass" style={{ color: '#fff', fontSize: 14.5, fontWeight: 800, letterSpacing: -0.2, height: 38, padding: '0 18px', borderRadius: 99, display: 'inline-flex', alignItems: 'center' }}>Setting</Link> : <span />}
          </div>

          {/* Avatar + tombol kamera */}
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 10 }}>
            <div style={{ position: 'relative', borderRadius: '50%', boxShadow: '0 4px 18px rgba(0,0,0,.4)' }}>
              <Avatar src={prof.photoURL} size={124} borderKey={prof.activeBorder} />
              {isMe && (
                <Link href="/profile/edit" aria-label="Ganti foto" style={{ position: 'absolute', top: 2, right: -16, width: 41, height: 41, borderRadius: '50%', background: '#1E90FF', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 12, boxShadow: '0 2px 8px rgba(0,0,0,.4)' }}>
                  <Camera size={21} color="#fff" fill="#fff" strokeWidth={1.5} />
                </Link>
              )}
            </div>
          </div>
          <div style={{ height: 10 }} />

          {/* Nama + ID */}
          <div style={{ textAlign: 'center', padding: '14px 16px 0' }}>
            <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <PremiumName premium={verified} dev={dev} admin={admin} streamer={streamer} teman={teman} maou={maou} malaikat={malaikat} sultan={sultan} style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5, wordBreak: 'break-word', textShadow: '0 2px 6px rgba(0,0,0,.45)' }}>{name}</PremiumName>
              <span style={{ fontSize: 15.5, fontWeight: 600, color: '#CFC8BE', textShadow: '0 1px 4px rgba(0,0,0,.5)' }}>{shortUid}</span>
              {verified && <span style={{ alignSelf: 'center' }}><VerifiedBadge size={20} /></span>}
              {dev && <span style={{ alignSelf: 'center' }}><DevBadge size={24} /></span>}
              {admin && <span style={{ alignSelf: 'center' }}><AdminBadge size={24} /></span>}
              {streamer && <span style={{ alignSelf: 'center' }}><StreamerBadge size={24} /></span>}
              {teman && <span style={{ alignSelf: 'center' }}><TemanBadge size={24} /></span>}
              {maou && <span style={{ alignSelf: 'center' }}><MaouBadge size={24} /></span>}
              {malaikat && <span style={{ alignSelf: 'center' }}><AngelBadge size={24} /></span>}
            </div>
            <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <ClanTag uid={uid} height={34} />
              <LevelPill level={level} admin={!!prof.adminLevel} label="Lvl." fontSize="15px" iconSize={17} style={{ height: 29, padding: '0 14px 0 9px' }} />
              {(dev || admin || streamer || teman || maou || malaikat || sultan) && <RolePill role={dev ? 'Developer' : admin ? 'Admin' : streamer ? 'Streamer' : maou ? 'Maou' : malaikat ? 'Malaikat' : sultan ? 'Sultan' : 'Teman'} height={29} fontSize={14} />}
              {!sultan && (prof as any).sultan === true && <RolePill role="Sultan" height={29} fontSize={14} />}
              {!dev && !admin && !streamer && !teman && !maou && !malaikat && !sultan && prof.role && prof.role !== 'Member' && (
                <span style={{ display: 'inline-flex', alignItems: 'center', height: 29, padding: '0 13px', borderRadius: 99, background: 'rgba(255,255,255,.14)', color: '#fff', fontSize: 13, fontWeight: 800 }}>{prof.role}</span>
              )}
            </div>
          </div>

          {/* Statistik */}
          <div style={{ display: 'flex', padding: '26px 8px 0' }}>
            {stat(expTotal, 'exp', true)}
            {stat(comments.length, 'komentar')}
            {stat(months === null ? '–' : months, 'bulan')}
            {stat(friendCount, 'teman')}
          </div>

          {/* Tombol */}
          {isMe && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, padding: '22px 14px 0', flexWrap: 'wrap' }}>
              <Link href="/komikstore/clan" style={{ ...pillBase, color: YELLOW, background: 'rgba(110,86,20,.28)', border: '2px solid #8C6D1F', backdropFilter: 'blur(6px)' }}>
                <Users size={20} color={YELLOW} fill={YELLOW} /> Clan
              </Link>
              <Link href="/teman" style={{ ...pillBase, color: '#fff', background: 'rgba(255,255,255,.12)', border: '2px solid rgba(255,255,255,.28)', backdropFilter: 'blur(6px)' }}>
                <svg width={21} height={21} viewBox="0 0 24 24" fill="#fff"><path d="M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z" /></svg> Teman
              </Link>
            </div>
          )}
          {!isMe && (
            <div style={{ display: 'flex', gap: 10, padding: '22px 16px 0' }}>
              {!myUid || rel === null ? (
                <button onClick={() => { if (!myUid) router.push('/profile'); }} style={{ ...friendBtn, background: 'linear-gradient(180deg,#2F9BFF,#1E7FE8)' }}>
                  <AddUserIcon /> Tambah Teman
                </button>
              ) : rel === 'none' ? (
                <button disabled={relBusy} onClick={() => relAct((db, me) => sendRequest(db, me, uid), 'Permintaan pertemanan terkirim')} style={{ ...friendBtn, background: 'linear-gradient(180deg,#2F9BFF,#1E7FE8)', opacity: relBusy ? 0.7 : 1 }}>
                  <AddUserIcon /> Tambah Teman
                </button>
              ) : rel === 'sent' ? (
                <button disabled={relBusy} onClick={() => relAct((db, me) => cancelRequest(db, me, uid), 'Permintaan dibatalkan')} style={{ ...friendBtn, background: 'rgba(255,255,255,.16)', border: '1.5px solid rgba(255,255,255,.3)', opacity: relBusy ? 0.7 : 1 }}>
                  Permintaan Terkirim · Batalkan
                </button>
              ) : rel === 'received' ? (
                <>
                  <button disabled={relBusy} onClick={() => relAct((db, me) => acceptRequest(db, me, uid), 'Kalian sekarang berteman')} style={{ ...friendBtn, background: 'linear-gradient(180deg,#2F9BFF,#1E7FE8)', opacity: relBusy ? 0.7 : 1 }}>Terima</button>
                  <button disabled={relBusy} onClick={() => relAct((db, me) => declineRequest(db, me, uid))} style={{ ...friendBtn, flex: '0 0 auto', padding: '0 26px', background: 'rgba(255,255,255,.16)', border: '1.5px solid rgba(255,255,255,.3)', opacity: relBusy ? 0.7 : 1 }}>Tolak</button>
                </>
              ) : (
                <>
                  <button onClick={() => router.push('/chat/dm?uid=' + uid)} style={{ ...friendBtn, background: 'linear-gradient(180deg,#2F9BFF,#1E7FE8)' }}>
                    <svg width={22} height={22} viewBox="0 0 24 24" fill="#fff"><path d="M4 4h16a2 2 0 012 2v10a2 2 0 01-2 2H8l-5 4V6a2 2 0 012-2z" /></svg> Kirim Pesan
                  </button>
                  <button disabled={relBusy} aria-label="Hapus teman" onClick={async () => { if (await confirmDialog({ title: 'Hapus teman?', message: name + ' akan dihapus dari daftar temanmu.', okText: 'Hapus', danger: true })) relAct((db, me) => removeFriend(db, me, uid), 'Teman dihapus'); }} style={{ ...friendBtn, flex: '0 0 52px', width: 52, padding: 0, background: 'rgba(255,255,255,.16)', border: '1.5px solid rgba(255,255,255,.3)', opacity: relBusy ? 0.7 : 1 }}>
                    <svg width={22} height={22} viewBox="0 0 24 24" fill="#fff"><path d="M15 12a4 4 0 100-8 4 4 0 000 8zm-9-2v2h6v-2H6zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z" /></svg>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Tab */}
      <div style={{ display: 'flex', position: 'relative', zIndex: 1 }}>
        {([['semua', 'Semua'], ['komentar', 'Komentar'], ['riwayat', 'Riwayat']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} style={{ flex: 1, background: 'none', border: 0, padding: '15px 0 0', color: tab === k ? '#fff' : '#8E8E98', fontSize: 17.5, fontWeight: 800, letterSpacing: -0.3 }}>
            <span style={{ display: 'inline-block', padding: '0 2px 10px', borderBottom: '3.5px solid ' + (tab === k ? YELLOW : 'transparent'), borderRadius: 2 }}>{label}</span>
          </button>
        ))}
      </div>

      {/* Isi */}
      <div style={{ padding: '6px 14px 70px', position: 'relative', zIndex: 1, minHeight: 300 }}>
        {tab === 'riwayat' && !isMe && private_('Riwayat baca bersifat pribadi.')}
        {!(tab === 'riwayat' && !isMe) && feed.length === 0 && private_(tab === 'riwayat' ? 'Belum ada riwayat.' : tab === 'komentar' ? 'Belum ada komentar.' : 'Belum ada aktivitas.')}
        {!(tab === 'riwayat' && !isMe) && feed.map((it) => {
          const head = (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar src={prof.photoURL} size={41} />
              <div style={{ minWidth: 0 }}>
                <PremiumName premium={verified} dev={dev} admin={admin} style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: -0.3 }}>{name}</PremiumName>
                <ClanTag uid={uid} height={24} style={{ display: 'flex', marginTop: 3 }} />
              </div>
              <span style={{ marginLeft: 'auto', color: MUTED, fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap' }}>• {dateTxt(it.waktu)}</span>
            </div>
          );
          if (it.k === 'c') {
            const c = it.c;
            const href = commentHref(c);
            return (
              <div key={it.id} className={'kg-card' + (href ? ' lg-press' : '')} role={href ? 'link' : undefined} onClick={href ? () => router.push(href) : undefined} style={{ margin: '12px 0', padding: '16px 16px 15px', borderRadius: 22, cursor: href ? 'pointer' : 'default' }}>
                {head}
                {c.chapterTitle ? (
                  <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6, color: '#C9CEDC', fontSize: 14, fontWeight: 700 }}>
                    <span style={{ flex: 1, minWidth: 0 }}>{c.chapterTitle}</span>
                    {href && <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#8E8E98" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M9 5l7 7-7 7" /></svg>}
                  </div>
                ) : null}
                <div style={{ marginTop: c.chapterTitle ? 4 : 12, fontSize: 16, fontWeight: 400, lineHeight: 1.4, wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>{c.teks}</div>
              </div>
            );
          }
          const h = it.h;
          const pct = h.totalPages ? Math.min(100, Math.round((h.pageRead / h.totalPages) * 100)) : 0;
          const hHref = '/chapter?url=' + encodeURIComponent(h.chapterLink) + '&thumb=' + encodeURIComponent(h.mangaThumb || '') + '&mangaTitle=' + encodeURIComponent(h.mangaTitle || '');
          return (
            <div key={it.id} className="kg-card lg-press" role="link" onClick={() => router.push(hHref)} style={{ margin: '12px 0', padding: '16px 16px 15px', borderRadius: 22, cursor: 'pointer' }}>
              {head}
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={h.mangaThumb} alt="" referrerPolicy="no-referrer" style={{ width: 48, height: 48, borderRadius: 11, objectFit: 'cover', background: '#1a1d24', flex: '0 0 48px' }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 16, fontWeight: 400, letterSpacing: -0.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{h.mangaTitle}</span>
                  <span style={{ display: 'block', fontSize: 12.5, fontWeight: 500, color: MUTED, marginTop: 2 }}>Chapter {h.chapterNumber}</span>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
                <span style={{ width: 20, height: 20, borderRadius: '50%', background: '#B9B9C0', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 20px' }}><BookOpen size={12} color="#17181C" /></span>
                <span style={{ flex: 1, height: 2, borderRadius: 2, background: '#3A3A41', position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(pct, 2) + '%', background: '#E5251B', borderRadius: 2 }} />
                </span>
                <span style={{ color: MUTED, fontSize: 14, fontWeight: 500, whiteSpace: 'nowrap' }}>{h.pageRead || 0} / {h.totalPages || 0} hal</span>
              </div>
            </div>
          );
        })}
      </div>
      {toast && <ComicToast msg={toast} offset={40} z={330} />}
    </Wrap>
  );
}

export default function UserPage() {
  return (
    <Suspense fallback={null}>
      <UserContent />
    </Suspense>
  );
}
