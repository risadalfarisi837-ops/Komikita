'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { loginWithGoogle } from '@/lib/firebase-client';
import {
  CLAN_COLORS, DAILY_CAP, DONATE_STEPS, ROLES, ROLE_ORDER, TIER_AT, assignable, canEditClan, canManage, canReview, acceptRequest, kickMember, setRole, weekKey, claimDaily, claimReward, claimTarget, crystalOf, dayKey, donate, fb, gradeOf, GRADES,
  joinClan, leaveClan, levelOf, loadClan, loadMembers, loadRequests, memberCap, myClanId, myLevel, nf, rankOf, rejectRequest, saveSettings, syncLevel, devSetClanLevel, tierOf, xpShort,
} from '@/lib/clan';
import type { Clan, JoinMode, Member, Role } from '@/lib/clan';
import { ClanRibbon } from '@/components/clan/ClanBadge';
import { LevelPill } from '@/components/LevelPill';
import VerifiedBadge from '@/components/VerifiedBadge';
import { formatShortId } from '@/lib/utils';
import { nameRoleOf, isStaffRole } from '@/lib/premium';
import { getRel, sendRequest, cancelRequest, acceptRequest as acceptFriend } from '@/lib/friends';
import type { Rel } from '@/lib/friends';
import { BLUE, CSS, Gem, MUTED, Sheet, Toast, field } from '@/components/clan/ui';
import '@/app/glass.css';

const ORANGE = '#f5a524';
const URL_RE = /(https?:\/\/[^\s]+)/g;

function Linkify({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return <>{parts.map((p, i) => (/^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noopener noreferrer" style={{ color: '#7cc0ff', wordBreak: 'break-all' }}>{p}</a> : <span key={i}>{p}</span>))}</>;
}

const Ico = ({ d, s = 30 }: { d: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="#e8efff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const ACTIONS = [
  { k: 'chat', l: 'Chat', d: 'M4 4h16v12H8l-4 4zM8 9h8M8 12h5' },
  { k: 'hall', l: 'Hall', d: 'M3 5h18v12H3zM9 20h6M10 9l5 3-5 3z' },
  { k: 'gacha', l: 'Gacha', d: 'M7 5l9 2-2 12-9-2zM17 7l3 1-2 11' },
  { k: 'rank', l: 'Peringkat', d: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4M12 13v4M8 20h8' },
];

// Ukuran di halaman ini diukur dari screenshot (lebar 1080) lalu diskalakan ke lebar layar.
function useU() {
  const [w, setW] = useState(411);
  useEffect(() => {
    const f = () => setW(Math.min(window.innerWidth, 448));
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return (n: number) => (w / 1080) * n;
}


const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};
const GB = 'rgba(255,255,255,.13)';
const GRADE_C = ['#9aa3ad', '#4ade80', '#f87171', '#f5b800'];
const PAGE = 40; // baris yang dirender per kali (clan bisa punya ribuan anggota)

// ID pendek + status premium tiap anggota, diambil malas hanya untuk baris yang tampil, di-cache
const META = new Map<string, { id: string; prem: boolean; staff: boolean }>();
function useMeta(uid: string) {
  const [m, setM] = useState(META.get(uid) || null);
  useEffect(() => {
    if (m) return;
    let stop = false;
    (async () => {
      try {
        const { db } = await fb();
        const [sid, role, pu] = await Promise.all(['shortId', 'role', 'premiumUntil'].map((k) => db.ref('users/' + uid + '/' + k).get().then((x: any) => x.val()).catch(() => null)));
        const v = { id: formatShortId(sid, uid), prem: nameRoleOf(role || '', Number(pu) || 0) === 'premium', staff: isStaffRole(role || '') };
        META.set(uid, v);
        if (!stop) setM(v);
      } catch { /* abaikan */ }
    })();
    return () => { stop = true; };
  }, [uid, m]);
  return m;
}

type U = (n: number) => number;
function Photo({ src, s }: { src: string; s: number }) {
  return src
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" style={{ width: s, height: s, borderRadius: '50%', objectFit: 'cover', display: 'block', flex: '0 0 auto' }} />
    : <span style={{ width: s, height: s, borderRadius: '50%', background: '#2c2d33', display: 'block', flex: '0 0 auto' }} />;
}

function AnggotaRow({ m, clan, clanLv, me, tap, onPick, u, grade, weekly }: { m: Member; clan: Clan; clanLv: number; me: boolean; tap: boolean; onPick: () => void; u: U; grade: number; weekly: number }) {
  const meta = useMeta(m.uid);
  const r = ROLES[m.role];
  const gc = GRADE_C[grade] || GRADE_C[0];
  const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: u(13), height: u(52), padding: '0 ' + u(24) + 'px', borderRadius: 999, border: u(2) + 'px solid rgba(255,255,255,.1)', background: 'rgba(255,255,255,.07)', fontSize: u(30), fontWeight: 800, whiteSpace: 'nowrap' };
  const rh = u(86);
  return (
    <button type="button" onClick={onPick} className={tap ? 'cl-tap' : undefined} style={{ width: '100%', display: 'flex', alignItems: 'flex-start', gap: u(32), padding: u(24) + 'px 0 ' + u(46) + 'px', background: 'transparent', border: 0, color: '#fff', fontFamily: 'inherit', textAlign: 'left', cursor: tap ? 'pointer' : 'default' }}>
      <span style={{ position: 'relative', flex: '0 0 ' + u(138) + 'px', width: u(138), height: u(138) }}>
        <Photo src={m.photo} s={u(138)} />
        <span style={{ position: 'absolute', left: '50%', bottom: u(-19), transform: 'translateX(-50%)', height: u(41), padding: '0 ' + u(18) + 'px', borderRadius: u(13), background: r.bg, color: r.color, fontSize: u(22), fontWeight: 800, letterSpacing: 0.3, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>{r.label}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: u(8) }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: u(14), minWidth: 0, height: u(50) }}>
          <span style={{ fontSize: u(35), fontWeight: 800, letterSpacing: -0.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{m.name}{me ? ' (kamu)' : ''}</span>
          {meta && <span style={{ fontSize: u(28), fontWeight: 600, color: MUTED, flex: '0 0 auto' }}>{meta.id}</span>}
          {meta?.prem && <span style={{ display: 'flex', flex: '0 0 auto' }}><VerifiedBadge size={u(40)} /></span>}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: u(16), height: u(66) }}>
          <ClanRibbon emblem={clan.emblem} color={clan.color} tag={clan.tag} level={clanLv} height={rh} style={{ marginLeft: -(32 * rh) / 70 }} />
          <LevelPill level={m.lv} admin={!!meta?.staff} label="Lvl." fontSize={u(30) + 'px'} iconSize={u(34)} style={{ height: u(52) }} />
        </span>
        <span>
          <span style={{ display: 'inline-flex', alignItems: 'center', height: u(48), padding: '0 ' + u(24) + 'px', borderRadius: 999, border: u(2) + 'px solid ' + hexA(gc, 0.55), background: hexA(gc, 0.14), color: gc, fontSize: u(28), fontWeight: 800, whiteSpace: 'nowrap' }}>Grade {GRADES[grade]?.g || 'I'}</span>
        </span>
      </span>
      <span style={{ flex: '0 0 auto', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: u(14), marginTop: u(13) }}>
        <span style={pill}><Gem s={u(30)} />{xpShort(m.donated)}</span>
        <span style={pill}>
          <svg width={u(26)} height={u(26)} viewBox="0 0 24 24" style={{ flex: '0 0 auto' }}><path d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.8 5.8 21.2l1.4-7L2 9.4l7-.9z" fill="#f5b800" /></svg>{xpShort(weekly)}
        </span>
      </span>
    </button>
  );
}

function DonRow({ i, m, today, weekly, ok, u, target }: { i: number; m: Member; today: number; weekly: number; ok: boolean; u: U; target: number }) {
  const r = ROLES[m.role];
  return (
    <div style={{ display: 'flex', alignItems: 'center', height: u(137) }}>
      <span style={{ flex: '0 0 ' + u(69) + 'px', width: u(69), paddingRight: u(18), boxSizing: 'border-box', textAlign: 'center', fontSize: u(30), fontWeight: 800, color: '#a3a4ab' }}>{i}</span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: u(22) }}>
        <Photo src={m.photo} s={u(84)} />
        <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: u(10) }}>
          <span style={{ maxWidth: '100%', fontSize: u(35), fontWeight: 800, letterSpacing: -0.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
          <span style={{ height: u(33), padding: '0 ' + u(14) + 'px', borderRadius: u(12), background: r.bg, color: r.color, fontSize: u(22), fontWeight: 800, letterSpacing: 0.3, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>{r.label}</span>
        </span>
      </span>
      <span style={{ flex: '0 0 ' + u(190) + 'px', width: u(190), textAlign: 'right', whiteSpace: 'nowrap', fontSize: u(32), fontWeight: 800, color: ok ? '#4ade80' : today > 0 ? '#f5c542' : MUTED }}>
        {today > 0 ? (ok ? '✓ ' : '') + xpShort(today) : '–'}
      </span>
      <span style={{ flex: '0 0 ' + u(185) + 'px', width: u(185), textAlign: 'right', whiteSpace: 'nowrap', fontSize: u(32), fontWeight: 600, color: '#e6e6ea' }}>{xpShort(weekly)}</span>
      <span style={{ flex: '0 0 ' + u(150) + 'px', width: u(150), textAlign: 'right', whiteSpace: 'nowrap', fontSize: u(32), fontWeight: 600, color: '#e6e6ea' }}>{xpShort(m.donated)}</span>
    </div>
  );
}

function MemberHead({ m, u, grade, days }: { m: Member; u: U; grade: number; days: number }) {
  const meta = useMeta(m.uid);
  const gc = GRADE_C[grade] || GRADE_C[0];
  const r = ROLES[m.role];
  const sub = [meta?.id || '', days >= 0 ? (days === 0 ? 'bergabung hari ini' : 'bergabung ' + days + ' hari lalu') : ''].filter(Boolean).join(' · ');
  const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', height: u(56), padding: '0 ' + u(28) + 'px', borderRadius: 999, fontSize: u(30), fontWeight: 800, whiteSpace: 'nowrap' };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: u(34) }}>
      <Photo src={m.photo} s={u(150)} />
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: u(14), minWidth: 0 }}>
          <span style={{ fontSize: u(46), fontWeight: 800, lineHeight: 1.15, letterSpacing: -0.4, wordBreak: 'break-word', minWidth: 0 }}>{m.name}</span>
          {meta?.prem && <span style={{ display: 'flex', flex: '0 0 auto' }}><VerifiedBadge size={u(42)} /></span>}
        </div>
        {sub && <div style={{ fontSize: u(30), color: MUTED, fontWeight: 500, marginTop: u(8) }}>{sub}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: u(16), marginTop: u(22) }}>
          <LevelPill level={m.lv} admin={!!meta?.staff} label="Lvl." fontSize={u(30) + 'px'} iconSize={u(34)} style={{ height: u(56) }} />
          <span style={{ ...pill, border: u(2) + 'px solid ' + hexA(gc, 0.55), background: hexA(gc, 0.14), color: gc }}>Grade {GRADES[grade]?.g || 'I'}</span>
          <span style={{ ...pill, background: r.bg, color: r.color }}>{r.label}</span>
        </div>
      </div>
    </div>
  );
}

function DetailInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = sp?.get('id') || '';
  const [clan, setClan] = useState<Clan | null>(null);
  const [state, setState] = useState<'load' | 'ok' | 'none'>('load');
  const [meUid, setMeUid] = useState('');
  const [meInfo, setMeInfo] = useState({ name: '', photo: '' });
  const [mine, setMine] = useState<Member | null>(null);
  const [rank, setRank] = useState(-1);
  const [crystal, setCrystal] = useState(0);
  const [lvMe, setLvMe] = useState(1);
  const [hasClan, setHasClan] = useState(false);
  const [toast, setToast] = useState<{ t: string; k: number } | null>(null);
  const [sheet, setSheet] = useState<'' | 'donasi' | 'menu' | 'tier' | 'peran' | 'tutorial' | 'devlv' | 'member'>('');
  const [isDev, setIsDev] = useState(false);
  const [devLv, setDevLv] = useState('');
  const [amt, setAmt] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [reqs, setReqs] = useState<{ uid: string; name: string; photo: string; lv: number }[]>([]);
  const [sAnn, setSAnn] = useState('');
  const [sJoin, setSJoin] = useState<JoinMode>('open');
  const [sMin, setSMin] = useState('1');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [sPin, setSPin] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [tab, setTab] = useState<'anggota' | 'donasi'>('anggota');
  const [q, setQ] = useState('');
  const [filt, setFilt] = useState<'all' | 'no' | 'tgt'>('all');
  const [roleF, setRoleF] = useState<'all' | Role>('all');
  const [pick, setPick] = useState<Member | null>(null);
  const [kickAsk, setKickAsk] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [rel, setRel] = useState<Rel | null>(null);
  const [asc, setAsc] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);
  const u = useU();
  const say = (t: string) => setToast({ t, k: Date.now() });

  const load = useCallback(async (uid: string) => {
    try {
      const { db } = await fb();
      const c = await loadClan(db, id);
      if (!c) { setState('none'); return; }
      setClan(c);
      setState('ok');
      setSAnn(c.announce); setSPin(c.pin || ''); setSJoin(c.join); setSMin(String(c.minLevel));
      rankOf(db, id).then(setRank).catch(() => {});
      let ms: Member[] = [];
      if (uid) { try { ms = await loadMembers(db, id); } catch {} }
      setMembers(ms);
      if (!uid) return;
      try { setIsDev((await db.ref('users/' + uid + '/role').get()).val() === 'Developer'); } catch {}
      setLvMe(await myLevel(db, uid));
      setCrystal(await crystalOf(db, uid));
      const own = await myClanId(db, uid);
      setHasClan(!!own);
      const me = ms.find((m) => m.uid === uid) || null;
      setMine(me);
      if (me) {
        const gain = await syncLevel(db, uid, c, me);
        if (gain > 0) { setClan({ ...c, xp: c.xp + gain }); setMine({ ...me, lv: me.lv + gain }); say('+' + gain + ' XP dari naik level'); }
      }
    } catch { setState('none'); }
  }, [id]);

  useEffect(() => {
    if (!id) { setState('none'); return; }
    let stop = false;
    let off: (() => void) | undefined;
    fb().then(({ auth }) => {
      if (stop) return;
      off = auth.onAuthStateChanged((u: any) => {
        if (stop) return;
        setMeUid(u ? u.uid : '');
        setMeInfo({ name: u ? String(u.displayName || 'User') : '', photo: u ? String(u.photoURL || '') : '' });
        load(u ? u.uid : '');
      });
    }).catch(() => setState('none'));
    return () => { stop = true; if (off) off(); };
  }, [id, load]);

  useEffect(() => { setShown(PAGE); }, [tab, q, filt, roleF, asc]);
  useEffect(() => {
    setRel(null);
    if (sheet !== 'member' || !pick || !meUid || pick.uid === meUid) return;
    let stop = false;
    fb().then(({ db }) => getRel(db, meUid, pick.uid)).then((r) => { if (!stop) setRel(r); }).catch(() => {});
    return () => { stop = true; };
  }, [sheet, pick, meUid]);
  useEffect(() => {
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setShown((n) => n + PAGE); }, { rootMargin: '600px 0px' });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, shown]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Tanda "baru keluar dari detail": dipakai halaman intro supaya tidak melempar balik ke detail saat tombol back ditekan
  useEffect(() => () => { try { sessionStorage.setItem('clanLeftAt', String(Date.now())); } catch {} }, []);

  if (state === 'load') return <div style={{ padding: '120px 0', textAlign: 'center', color: MUTED }}><style>{CSS}</style>Memuat clan...</div>;
  if (state === 'none' || !clan) {
    return (
      <div style={{ padding: '120px 24px', textAlign: 'center' }}>
        <style>{CSS}</style>
        <div style={{ fontSize: 20, fontWeight: 800 }}>Clan tidak ditemukan</div>
        <button type="button" onClick={() => router.replace('/komikstore/clan')} style={{ marginTop: 18, height: 48, padding: '0 24px', borderRadius: 16, border: 0, background: BLUE, color: '#fff', fontSize: 16, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>Kembali</button>
      </div>
    );
  }

  const L = levelOf(clan.xp);
  const tier = tierOf(L.level);
  const cap = memberCap(L.level);
  const pal = CLAN_COLORS[clan.color % 6];
  const isLeader = !!mine && mine.role === 'leader';
  const myRole: Role = mine ? mine.role : 'member';
  const canRev = !!mine && canReview(mine.role);
  const canEdit = !!mine && canEditClan(mine.role);
  const doDevLevel = async (target: number) => {
    if (!clan || busy) return;
    setBusy(true);
    try {
      const { db } = await fb();
      const r = await devSetClanLevel(db, clan, target);
      say(r.msg || '');
      if (r.ok && typeof r.xp === 'number') setClan({ ...clan, xp: r.xp });
    } finally { setBusy(false); }
  };
  const today = dayKey();
  const dAmt = mine && mine.dDay === today ? mine.dAmt : 0;
  const claimed = !!mine && mine.cDay === today;
  const rb = mine ? ROLES[mine.role].bonus : 0;
  const reward = claimReward(L.level, dAmt, rb);
  const target = claimTarget(reward);
  const gr = gradeOf(dAmt);
  const pct = Math.min(100, (L.into / L.need) * 100);

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await fn(); } catch { say('Terjadi kesalahan, coba lagi'); }
    lock.current = false; setBusy(false);
  };

  const needLogin = () => loginWithGoogle().catch(() => say('Login gagal, coba lagi'));

  const doJoin = () => run(async () => {
    if (!meUid) { await needLogin(); return; }
    const { db } = await fb();
    const r = await joinClan(db, { uid: meUid, name: meInfo.name, photo: meInfo.photo }, lvMe, clan);
    say(r.msg || (r.ok ? 'Berhasil' : 'Gagal bergabung'));
    if (r.ok && clan.join === 'open') await load(meUid);
  });

  const doDonate = () => run(async () => {
    if (!mine) return;
    const { db } = await fb();
    const r = await donate(db, meUid, clan, mine, Number(amt), isDev);
    say(r.msg || (r.ok ? 'Donasi berhasil' : 'Gagal donasi'));
    if (r.ok) {
      setClan({ ...clan, ...(r.clan || {}) });
      const wk0 = weekKey();
      const upd = { donated: mine.donated + Number(amt), dDay: today, dAmt: r.dAmt || dAmt, wKey: wk0, wAmt: (mine.wKey === wk0 ? mine.wAmt : 0) + Number(amt) };
      setMine({ ...mine, ...upd });
      setMembers((ms) => ms.map((x) => (x.uid === meUid ? { ...x, ...upd } : x)));
      setCrystal(await crystalOf(db, meUid));
      setAmt(''); setSheet('');
    }
  });

  const doClaim = () => run(async () => {
    if (!mine) return;
    const { db } = await fb();
    const r = await claimDaily(db, meUid, clan, mine);
    say(r.msg || (r.ok ? 'Berhasil' : 'Gagal klaim'));
    if (r.ok) { setMine({ ...mine, cDay: today }); setCrystal(await crystalOf(db, meUid)); }
  });

  const openMenu = async () => {
    setConfirmLeave(false);
    setSheet('menu');
    if (canRev) { try { const { db } = await fb(); setReqs(await loadRequests(db, clan.id)); } catch {} }
  };

  const doLeave = () => run(async () => {
    const { db } = await fb();
    const r = await leaveClan(db, meUid, clan);
    say(r.msg || (r.ok ? 'Keluar dari clan' : 'Gagal keluar'));
    if (r.ok) router.replace('/komikstore/clan');
  });

  const doSave = () => run(async () => {
    const { db } = await fb();
    const pinChanged = sPin.trim() !== (clan.pin || '');
    const r = await saveSettings(db, clan.id, { announce: sAnn, join: sJoin, minLevel: Number(sMin), ...(pinChanged ? { pin: sPin.trim(), pinBy: meInfo.name } : {}) });
    say(r.msg || 'Selesai');
    if (r.ok) { setClan({ ...clan, ...(pinChanged ? { pin: sPin.trim().slice(0, 200), pinBy: sPin.trim() ? meInfo.name : '' } : {}), announce: sAnn.slice(0, 600), join: sJoin, minLevel: Math.max(1, Math.floor(Number(sMin)) || 1) }); setSheet(''); }
  });

  const doReq = (r: { uid: string; name: string; photo: string; lv: number }, ok: boolean) => run(async () => {
    const { db } = await fb();
    if (ok) {
      const res = await acceptRequest(db, clan, r);
      say(res.ok ? r.name + ' diterima' : res.msg || 'Gagal');
      if (res.ok) { setClan({ ...clan, members: clan.members + 1 }); try { setMembers(await loadMembers(db, clan.id)); } catch {} }
    } else { await rejectRequest(db, clan.id, r.uid); say('Permintaan ditolak'); }
    setReqs((x) => x.filter((y) => y.uid !== r.uid));
  });

  const act = (k: string) => {
    if (k === 'chat') router.push('/chat');
    else if (k === 'rank') router.push('/komikstore/clan/cari');
    else if (k === 'gacha') router.push('/komikstore/clan/gacha?id=' + clan.id);
    else say('Hall segera hadir');
  };

  const GREY = 'linear-gradient(90deg,#c4c5c9,#8b8c92)';
  const doRole = (r: Role) => run(async () => {
    if (!pick) return;
    const { db } = await fb();
    const res = await setRole(db, clan, pick.uid, r, myRole, pick.role);
    say(res.msg || (res.ok ? 'Selesai' : 'Gagal'));
    if (res.ok) { setMembers((ms) => ms.map((x) => (x.uid === pick.uid ? { ...x, role: r } : x))); setSheet(''); }
  });
  const doKick = () => {
    if (!kickAsk) { setKickAsk(true); return; }
    return run(async () => {
      if (!pick) return;
      const { db } = await fb();
      const res = await kickMember(db, clan, pick.uid, myRole, pick.role);
      say(res.msg || (res.ok ? 'Selesai' : 'Gagal'));
      if (res.ok) { setMembers((ms) => ms.filter((x) => x.uid !== pick.uid)); setClan({ ...clan, members: Math.max(0, clan.members - 1) }); setSheet(''); }
    });
  };
  const doFriend = () => run(async () => {
    if (!pick || !meUid || rel === null) return;
    const { db } = await fb();
    try {
      if (rel === 'none') { await sendRequest(db, meUid, pick.uid); setRel('sent'); say('Permintaan teman terkirim'); }
      else if (rel === 'sent') { await cancelRequest(db, meUid, pick.uid); setRel('none'); say('Permintaan dibatalkan'); }
      else if (rel === 'received') { await acceptFriend(db, meUid, pick.uid); setRel('friends'); say('Sekarang kalian berteman'); }
    } catch (e: any) { say(e?.message || 'Gagal, coba lagi'); }
  });
  const TRACK = '#3a3b3f';
  const canJoin = !mine && !hasClan;
  const card = (st?: CSSProperties): CSSProperties => ({ background: 'linear-gradient(145deg, rgba(255,255,255,.13), rgba(255,255,255,.045))', border: '1px solid rgba(255,255,255,.16)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.24), 0 10px 28px rgba(0,0,0,.25)', WebkitBackdropFilter: 'blur(14px) saturate(145%)', backdropFilter: 'blur(14px) saturate(145%)', borderRadius: u(44), ...st });
  const nextDay = (Math.floor((now + 7 * 3600000) / 86400000) + 1) * 86400000 - 7 * 3600000;
  const left = Math.max(0, nextDay - now);
  const leftTxt = Math.floor(left / 3600000) + 'j ' + Math.floor((left % 3600000) / 60000) + 'm';

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.replace('/komikstore');
  };

  const doInvite = async () => {
    const url = window.location.origin + '/komikstore/clan/detail?id=' + clan.id;
    try { if (navigator.share) { await navigator.share({ title: clan.name, text: 'Gabung clan ' + clan.name + ' di Komikita!', url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(url); say('Link clan disalin'); } catch { say('Gagal menyalin link'); }
  };
  const chev = <svg width={u(20)} height={u(30)} viewBox="0 0 10 16" fill="none" stroke="#8a8b93" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><path d="M2 2l6 6-6 6" /></svg>;
  const mhead = (t: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: u(22), margin: u(54) + 'px 0 ' + u(27) + 'px' }}>
      <span style={{ width: u(8), height: u(36), borderRadius: 4, background: '#ef4444' }} />
      <span style={{ fontSize: u(29), fontWeight: 800, letterSpacing: u(3) }}>{t}</span>
    </div>
  );
  const msep = <div style={{ height: u(2), background: 'rgba(255,255,255,.1)', margin: '0 ' + u(30) + 'px 0 ' + u(148) + 'px' }} />;
  const mrow = (o: { bg: string; icon: ReactNode; label: string; color?: string; right?: ReactNode; nochev?: boolean; onClick: () => void }) => (
    <button type="button" onClick={o.onClick} className="cl-tap" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: u(33), padding: u(28) + 'px ' + u(45) + 'px ' + u(28) + 'px ' + u(32) + 'px', background: 'transparent', border: 0, color: o.color || '#fff', fontFamily: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
      <span style={{ width: u(84), height: u(84), borderRadius: u(24), background: o.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{o.icon}</span>
      <span style={{ flex: 1, minWidth: 0, fontSize: u(31), fontWeight: 500 }}>{o.label}</span>
      {o.right}{o.nochev ? null : chev}
    </button>
  );

  const wk = weekKey();
  const dOf = (m: Member) => (m.dDay === today ? m.dAmt : 0);
  const wOf = (m: Member) => (m.wKey === wk ? m.wAmt : 0);
  const qq = q.trim().toLowerCase();
  const byName = (m: Member) => !qq || m.name.toLowerCase().includes(qq);
  const listA = members
    .filter((m) => byName(m) && (roleF === 'all' || m.role === roleF))
    .sort((a, b) => (ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)) * (asc ? -1 : 1) || b.donated - a.donated);
  const listD = members
    .filter((m) => byName(m) && (filt === 'all' || (filt === 'no' ? dOf(m) === 0 : dOf(m) < target)))
    .sort((a, b) => dOf(b) - dOf(a) || wOf(b) - wOf(a) || b.donated - a.donated);
  const donors = members.filter((m) => dOf(m) > 0).length;
  const todaySum = members.reduce((s, m) => s + dOf(m), 0);
  const metOk = members.filter((m) => dOf(m) >= target).length;
  const gradeIdx = (m: Member) => Math.max(0, GRADES.indexOf(gradeOf(dOf(m)).cur));

  const searchIco = <svg width={u(40)} height={u(40)} viewBox="0 0 24 24" fill="none" stroke="#9c9ca4" strokeWidth={2.2} strokeLinecap="round" style={{ flex: '0 0 auto' }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>;
  const searchBox = (
    <label style={{ flex: 1, minWidth: 0, height: u(102), display: 'flex', alignItems: 'center', gap: u(26), padding: '0 ' + u(36) + 'px', borderRadius: 999, border: u(2) + 'px solid ' + GB, background: 'rgba(255,255,255,.04)', boxSizing: 'border-box' }}>
      {searchIco}
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari member (nama)" style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#fff', fontSize: u(32), fontWeight: 500, fontFamily: 'inherit', padding: 0 }} />
    </label>
  );
  const chip = (on: boolean): CSSProperties => ({ height: u(79), padding: '0 ' + u(38) + 'px', borderRadius: 999, border: 0, background: on ? 'linear-gradient(180deg,#5b93f0,#2f6fe4)' : 'rgba(255,255,255,.09)', boxShadow: on ? 'inset 0 1px 0 rgba(255,255,255,.4)' : 'inset 0 1px 0 rgba(255,255,255,.12)', color: on ? '#fff' : '#d4d5da', fontSize: u(32), fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap', flex: '0 0 auto' });
  const isAnggotaTab = tab === 'anggota' || !mine;
  const moreA = listA.slice(0, shown);
  const moreD = listD.slice(0, shown);
  const more = (isAnggotaTab ? listA.length : listD.length) > shown;

  const tabsBlock = (
    <div style={{ marginTop: u(48) }}>
      {mine ? (
      <div style={{ display: 'flex', padding: u(8), borderRadius: 999, background: 'linear-gradient(145deg, rgba(255,255,255,.11), rgba(255,255,255,.04))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.2)', WebkitBackdropFilter: 'blur(14px) saturate(140%)', backdropFilter: 'blur(14px) saturate(140%)', border: u(2) + 'px solid ' + GB, height: u(105), boxSizing: 'border-box' }}>
        {(['anggota', 'donasi'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} style={{ flex: 1, borderRadius: 999, border: 0, background: tab === t ? 'linear-gradient(180deg,#5b93f0,#2f6fe4)' : 'transparent', boxShadow: tab === t ? 'inset 0 1px 0 rgba(255,255,255,.4), 0 4px 12px rgba(47,111,228,.4)' : 'none', color: tab === t ? '#fff' : '#b9bac1', fontSize: u(32), fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer' }}>{t === 'anggota' ? 'Anggota' : 'Donasi'}</button>
        ))}
      </div>
      ) : (
        <div style={{ fontSize: 16, fontWeight: 700, lineHeight: '20px', padding: '0 4px' }}>Anggota <span style={{ color: MUTED, fontWeight: 600 }}>· {nf(clan.members)}</span></div>
      )}

      {isAnggotaTab ? (
        <div style={{ marginTop: u(28) }}>
          <div style={{ display: 'flex', gap: u(23) }}>
            {searchBox}
            <label style={{ position: 'relative', flex: '0 0 ' + u(180) + 'px', width: u(180), height: u(102), display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(16), borderRadius: 999, border: u(2) + 'px solid ' + GB, background: 'rgba(255,255,255,.04)', fontSize: roleF === 'all' ? u(32) : u(24), fontWeight: 800, boxSizing: 'border-box', whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {roleF === 'all' ? 'Role' : ROLES[roleF].label}
              <svg width={u(28)} height={u(28)} viewBox="0 0 24 24" fill="#c9c9cf" style={{ flex: '0 0 auto' }}><path d="M4 8l8 9 8-9z" /></svg>
              <select value={roleF} onChange={(e) => setRoleF(e.target.value as 'all' | Role)} aria-label="Filter role" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer' }}>
                <option value="all">Semua role</option>
                {ROLE_ORDER.map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setAsc((v) => !v)} aria-label="Urutkan" style={{ flex: '0 0 ' + u(104) + 'px', width: u(104), height: u(102), borderRadius: u(44), border: u(2) + 'px solid ' + GB, background: 'rgba(255,255,255,.03)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
              <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="none" stroke="#8a8b93" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ transform: asc ? 'rotate(180deg)' : 'none' }}><path d="M12 4v16M6 14l6 6 6-6" /></svg>
            </button>
          </div>
          <div style={{ marginTop: u(26) }}>
            {listA.length === 0 && <div style={{ padding: '22px 0', textAlign: 'center', color: MUTED, fontSize: 14 }}>{!meUid ? 'Masuk untuk melihat anggota clan' : 'Tidak ada anggota'}</div>}
            {moreA.map((m) => (
              <AnggotaRow key={m.uid} m={m} clan={clan} clanLv={L.level} me={m.uid === meUid} u={u} grade={gradeIdx(m)} weekly={wOf(m)}
                tap
                onPick={() => { setPick(m); setKickAsk(false); setSheet('member'); }} />
            ))}
            {more && <div ref={setSentinel} style={{ height: u(120) }} />}
          </div>
        </div>
      ) : (
        <div style={{ marginTop: u(28) }}>
          <div style={card({ overflow: 'hidden' })}>
            <div style={{ display: 'flex', height: u(146), alignItems: 'center' }}>
              {[
                { v: nf(donors), s: '/' + nf(members.length), l: 'Donatur hari ini' },
                { v: nf(todaySum), l: 'Crystal hari ini', gem: true },
                { v: nf(dAmt), s: '/' + nf(DAILY_CAP), l: 'Donasi kamu' },
              ].map((x, i) => (
                <div key={x.l} style={{ flex: 1, minWidth: 0, textAlign: 'center', borderLeft: i ? u(2) + 'px solid rgba(255,255,255,.13)' : 0, height: u(76), display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ fontSize: u(38), lineHeight: u(44) + 'px', fontWeight: 800, display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: u(12), whiteSpace: 'nowrap' }}>
                    {x.gem && <span style={{ alignSelf: 'center', display: 'flex' }}><Gem s={u(30)} /></span>}{x.v}{x.s && <span style={{ fontSize: u(30), fontWeight: 600, color: MUTED }}>{x.s}</span>}
                  </div>
                  <div style={{ fontSize: u(26), lineHeight: u(32) + 'px', fontWeight: 500, color: MUTED, marginTop: u(10) }}>{x.l}</div>
                </div>
              ))}
            </div>
            <div style={{ height: u(74), display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: u(2) + 'px solid rgba(255,255,255,.13)', fontSize: u(28), fontWeight: 500, color: '#c4c5cb' }}>Target 80% · {nf(metOk)} memenuhi</div>
          </div>
          <div style={{ display: 'flex', marginTop: u(28) }}>{searchBox}</div>
          <div className="no-scrollbar" style={{ display: 'flex', gap: u(21), marginTop: u(26), overflowX: 'auto' }}>
            {([['all', 'Semua'], ['no', 'Belum donasi'], ['tgt', 'Belum target']] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setFilt(k)} style={chip(filt === k)}>{l}</button>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', height: u(80), marginTop: u(26), borderBottom: u(2) + 'px solid rgba(255,255,255,.12)', fontSize: u(28), fontWeight: 500, color: MUTED }}>
            <span style={{ flex: '0 0 ' + u(69) + 'px', width: u(69), paddingRight: u(18), boxSizing: 'border-box', textAlign: 'center' }}>#</span>
            <span style={{ flex: 1 }}>Anggota</span>
            <span style={{ flex: '0 0 ' + u(190) + 'px', width: u(190), textAlign: 'right', color: '#3b9cff', fontWeight: 700 }}>Hari ini ↓</span>
            <span style={{ flex: '0 0 ' + u(185) + 'px', width: u(185), textAlign: 'right' }}>Mingguan</span>
            <span style={{ flex: '0 0 ' + u(150) + 'px', width: u(150), textAlign: 'right' }}>Total</span>
          </div>
          {listD.length === 0 && <div style={{ padding: '22px 0', textAlign: 'center', color: MUTED, fontSize: 14 }}>Tidak ada anggota</div>}
          {moreD.map((m, i) => (
            <DonRow key={m.uid} i={i + 1} m={m} u={u} today={dOf(m)} weekly={wOf(m)} ok={dOf(m) >= target} target={target} />
          ))}
          {more && <div ref={setSentinel} style={{ height: u(120) }} />}
        </div>
      )}
    </div>
  );

  const Av = ({ m, s = 40 }: { m: Member; s?: number }) => <Photo src={m.photo} s={s} />;
  const RolePill = ({ r }: { r: Role }) => (
    <span style={{ display: 'inline-block', padding: '2px 7px', borderRadius: 6, background: ROLES[r].bg, color: ROLES[r].color, fontSize: 9.5, fontWeight: 800, letterSpacing: 0.3, whiteSpace: 'nowrap' }}>{ROLES[r].label}</span>
  );
  const palG = CLAN_COLORS[((clan.color % CLAN_COLORS.length) + CLAN_COLORS.length) % CLAN_COLORS.length];

  return (
    <div style={{ position: 'relative', isolation: 'isolate', paddingBottom: canJoin ? 120 : u(60) }}>
      <style>{CSS}</style>
      <Toast m={toast} />
      <div aria-hidden style={{ position: 'absolute', top: 0, left: 0, right: 0, height: u(1300), zIndex: -1, pointerEvents: 'none', background: `linear-gradient(180deg, ${hexA(palG.main, 0.58)} 0%, ${hexA(palG.main, 0.3)} 38%, ${hexA(palG.main, 0.1)} 70%, ${hexA(palG.main, 0)} 100%)` }} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'calc(env(safe-area-inset-top, 0px) + ' + u(29) + 'px) ' + u(38) + 'px 0 ' + u(25) + 'px' }}>
        <button type="button" onClick={goBack} aria-label="Kembali" style={{ width: u(100), height: u(100), display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, padding: 0, cursor: 'pointer' }}>
          <svg width={u(48)} height={u(48)} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
        </button>
        {mine && (
          <button type="button" onClick={openMenu} aria-label="Menu clan" style={{ width: u(192), height: u(98), borderRadius: u(49), border: '1px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.13)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.25)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
            <svg width={u(16)} height={u(84)} viewBox="0 0 16 84" fill="#fff"><circle cx="8" cy="8" r="7" /><circle cx="8" cy="42" r="7" /><circle cx="8" cy="76" r="7" /></svg>
          </button>
        )}
      </div>

      <h1 style={{ fontSize: u(56), lineHeight: 1.1, fontWeight: 900, margin: u(24) + 'px ' + u(42) + 'px 0', letterSpacing: -0.5, wordBreak: 'break-word', textTransform: 'uppercase' }}>{clan.name}</h1>

      <div style={{ display: 'flex', alignItems: 'flex-start', padding: u(6) + 'px 0 0 ' + u(42) + 'px' }}>
        <ClanRibbon emblem={clan.emblem} color={clan.color} tag={clan.tag} level={L.level} height={u(150)} style={{ marginLeft: u(-81) }} />
        <button type="button" onClick={() => setSheet('tier')} style={{ position: 'relative', marginTop: u(56), marginLeft: u(13), height: u(68), padding: '0 ' + u(33) + 'px', borderRadius: 999, border: u(3) + 'px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.07)', color: '#fff', fontSize: u(28), fontWeight: 800, letterSpacing: u(1.5), fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap' }}>
          LEVEL {L.level}
          <span style={{ position: 'absolute', top: u(-14), right: u(-10), width: u(42), height: u(42), boxSizing: 'border-box', borderRadius: '50%', background: '#e6ecff', border: u(3) + 'px solid #2a3350', color: '#1b2236', fontSize: u(26), fontWeight: 900, letterSpacing: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>?</span>
        </button>
      </div>

      <div style={{ padding: u(80) + 'px ' + u(42) + 'px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: u(12), lineHeight: u(30) + 'px' }}>
          <span style={{ fontSize: u(22), fontWeight: 500, color: '#c9c9cf', minWidth: 0 }}>Badge {tier.name}{tier.next ? ` · ${tier.next.name} di Lv ${tier.next.at}` : ' · tertinggi'}</span>
          <span style={{ fontSize: u(23), fontWeight: 800, whiteSpace: 'nowrap' }}>{xpShort(L.into)} / {xpShort(L.need)} XP</span>
        </div>
        <div style={{ height: u(16), borderRadius: 999, background: TRACK, marginTop: u(19), overflow: 'hidden' }}>
          <div style={{ width: pct + '%', height: '100%', borderRadius: 999, background: GREY }} />
        </div>
      </div>

      <div style={{ padding: '0 ' + u(42) + 'px' }}>
        <div style={card({ marginTop: u(38), padding: u(33) + 'px 0 ' + u(34) + 'px' })}>
          <div style={{ display: 'flex' }}>
            {[
              { v: nf(clan.members) + '/' + nf(cap), l: 'Anggota' },
              { v: rank < 0 ? '–' : rank === 0 ? '100+' : '#' + rank, l: 'Peringkat' },
              { v: nf(clan.treasury), l: 'Treasury', gem: true },
            ].map((x, i) => (
              <div key={x.l} style={{ flex: 1, minWidth: 0, textAlign: 'center', borderLeft: i ? u(2) + 'px solid rgba(255,255,255,.14)' : 0 }}>
                <div style={{ fontSize: u(39), lineHeight: u(48) + 'px', fontWeight: 800, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: u(14), whiteSpace: 'nowrap' }}>{x.gem && <Gem s={u(30)} />}{x.v}</div>
                <div style={{ fontSize: u(25), lineHeight: u(34) + 'px', fontWeight: 500, color: MUTED, marginTop: u(17) }}>{x.l}</div>
              </div>
            ))}
          </div>
        </div>

        {mine && (
          <div style={card({ marginTop: u(29) })}>
            <div style={{ padding: u(31) + 'px ' + u(31) + 'px ' + u(43) + 'px ' + u(33) + 'px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: u(12) }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: u(22), lineHeight: u(32) + 'px', fontWeight: 500, color: MUTED }}>Donasi kamu hari ini</div>
                  <div style={{ display: 'flex', alignItems: 'center', height: u(60), marginTop: u(12) }}>
                    <Gem s={u(34)} />
                    <span style={{ fontSize: u(48), fontWeight: 800, marginLeft: u(22) }}>{nf(dAmt)}</span>
                    <span style={{ fontSize: u(30), fontWeight: 700, color: MUTED, marginLeft: u(16) }}>/ {nf(DAILY_CAP)}</span>
                  </div>
                </div>
                <button type="button" className="cl-tap" onClick={() => setSheet('donasi')} style={{ flex: '0 0 auto', height: u(105), padding: '0 ' + u(52) + 'px', borderRadius: u(42), border: 0, background: BLUE, color: '#fff', fontSize: u(31), fontWeight: 800, display: 'flex', alignItems: 'center', gap: u(24), fontFamily: 'inherit', cursor: 'pointer' }}>
                  <svg width={u(28)} height={u(28)} viewBox="0 0 24 24" fill="#fff"><polygon points="12,2 22,9.5 18,21 6,21 2,9.5" /></svg>Donasi
                </button>
              </div>
              <div style={{ position: 'relative', height: u(17), borderRadius: 999, background: TRACK, marginTop: u(32) }}>
                <div style={{ width: Math.min(100, (dAmt / DAILY_CAP) * 100) + '%', height: '100%', borderRadius: 999, background: GREY }} />
                <div style={{ position: 'absolute', top: '50%', left: Math.min(100, (target / DAILY_CAP) * 100) + '%', width: u(5), height: u(28), borderRadius: 2, background: '#fff', transform: 'translate(-100%,-50%)' }} />
              </div>
              <div style={{ marginTop: u(25), fontSize: u(23), lineHeight: u(32) + 'px', fontWeight: 600, color: dAmt >= target ? '#4ade80' : ORANGE }}>
                {dAmt >= target ? `Target 80% (${nf(target)}) tercapai` : `Target 80% (${nf(target)}) · kurang ${nf(target - dAmt)} lagi`}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: u(27), marginTop: u(30) }}>
                <span style={{ height: u(56), padding: '0 ' + u(21) + 'px', borderRadius: 999, border: u(3) + 'px solid rgba(255,255,255,.2)', background: 'rgba(255,255,255,.08)', fontSize: u(24), fontWeight: 800, display: 'flex', alignItems: 'center', whiteSpace: 'nowrap' }}>Grade {gr.cur.g}</span>
                <div style={{ flex: 1, height: u(12), borderRadius: 999, background: TRACK, overflow: 'hidden' }}>
                  <div style={{ width: gr.next ? Math.min(100, ((dAmt - gr.cur.min) / (gr.next.min - gr.cur.min)) * 100) + '%' : '100%', height: '100%', background: GREY }} />
                </div>
                <span style={{ display: 'flex', alignItems: 'center', gap: u(14), fontSize: u(23), fontWeight: 500, color: MUTED, whiteSpace: 'nowrap' }}>
                  {gr.next ? <>{nf(gr.left)} lagi<svg width={u(28)} height={u(28)} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h16M13 5l7 7-7 7" /></svg></> : 'Maks'}
                </span>
              </div>
            </div>
            <div style={{ borderTop: u(3) + 'px solid rgba(255,255,255,.1)', padding: u(24) + 'px ' + u(32) + 'px ' + u(24) + 'px ' + u(36) + 'px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: u(12) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: u(30), minWidth: 0 }}>
                <svg width={u(40)} height={u(40)} viewBox="0 0 24 24" fill="none" stroke="#a4a5ad" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><rect x="3" y="9" width="18" height="12" rx="2" /><path d="M12 9v12M3 13h18M12 9C9 9 8 4 11 4c2 0 1 5 1 5zM12 9c3 0 4-5 1-5-2 0-1 5-1 5z" /></svg>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: u(14), fontSize: u(28), lineHeight: u(36) + 'px', fontWeight: 800, whiteSpace: 'nowrap' }}>Klaim harian <Gem s={u(26)} />{nf(reward)}</div>
                  <div style={{ fontSize: u(22), lineHeight: u(30) + 'px', fontWeight: 500, color: MUTED, marginTop: u(16), whiteSpace: 'nowrap' }}>{Math.round((gr.cur.bonus + rb) * 100)}% · Grade {gr.cur.g} {Math.round(gr.cur.bonus * 100)}%{rb > 0 && mine ? ' + ' + ROLES[mine.role].label + ' ' + Math.round(rb * 100) + '%' : ''}</div>
                </div>
              </div>
              <button type="button" disabled={busy || claimed} onClick={doClaim} className="cl-tap" style={{ flex: '0 0 auto', height: u(72), padding: '0 ' + u(40) + 'px', borderRadius: 999, background: claimed ? 'rgba(255,255,255,.1)' : dAmt >= target ? '#e8a800' : 'rgba(245,165,36,.16)', border: u(3) + 'px solid ' + (claimed ? 'rgba(255,255,255,.2)' : '#a8791a'), color: claimed ? '#d9d9de' : dAmt >= target ? '#2a1d00' : '#f5d98a', fontSize: u(26), fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap' }}>{claimed ? leftTxt : 'Klaim'}</button>
            </div>
          </div>
        )}

        <div style={card({ marginTop: u(38), padding: u(34) + 'px 0 ' + u(36) + 'px' })}>
          <div style={{ display: 'flex' }}>
            {ACTIONS.map((a, i) => (
              <button key={a.k} type="button" onClick={() => act(a.k)} style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, borderLeft: i ? u(2) + 'px solid rgba(255,255,255,.12)' : 0, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 0, fontFamily: 'inherit', cursor: 'pointer' }}>
                <span style={{ width: u(109), height: u(109), borderRadius: u(38), background: '#1b2f5c', border: u(3) + 'px solid #2d4f9c', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Ico d={a.d} s={u(54)} /></span>
                <span style={{ marginTop: u(25), fontSize: u(29), lineHeight: u(36) + 'px', fontWeight: 800 }}>{a.l}</span>
              </button>
            ))}
          </div>
        </div>

        <div style={card({ marginTop: u(34), padding: u(35) + 'px ' + u(42) + 'px ' + u(38) + 'px ' + u(33) + 'px' })}>
          {clan.pin && (
            <>
              <div style={{ display: 'flex', gap: u(34), padding: '0 0 0 ' + u(7) + 'px' }}>
                <svg width={u(30)} height={u(36)} viewBox="0 0 24 24" fill="#f5b800" stroke="#f5b800" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" style={{ flex: '0 0 auto', marginTop: u(2) }}><path d="M12 17v5" fill="none" /><path d="M9 10.76a2 2 0 01-1.11 1.79l-1.78.9A2 2 0 005 15.24V16a1 1 0 001 1h12a1 1 0 001-1v-.76a2 2 0 00-1.11-1.79l-1.78-.9A2 2 0 0115 10.76V7a1 1 0 011-1 2 2 0 000-4H8a2 2 0 000 4 1 1 0 011 1z" /></svg>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: u(27), lineHeight: u(40) + 'px', fontWeight: 500, color: '#ececf0', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', wordBreak: 'break-word' }}>{clan.pin}</div>
                  {clan.pinBy && <div style={{ marginTop: u(18), fontSize: u(23), lineHeight: u(32) + 'px', color: MUTED, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Disematkan oleh {clan.pinBy}</div>}
                </div>
              </div>
              <div style={{ height: u(2), background: 'rgba(255,255,255,.12)', margin: u(35) + 'px ' + u(-1) + 'px 0' }} />
            </>
          )}
          <div style={{ paddingTop: clan.pin ? u(46) : u(3), fontSize: u(26), lineHeight: u(32) + 'px', fontWeight: 800, letterSpacing: u(3), color: '#f5b800' }}>PENGUMUMAN</div>
          <div style={{ marginTop: u(31), fontSize: u(27), lineHeight: u(43) + 'px', whiteSpace: 'pre-wrap', color: '#ececf0', wordBreak: 'break-word' }}>
            {clan.announce ? <Linkify text={clan.announce} /> : <span style={{ color: MUTED }}>Belum ada pengumuman dari ketua.</span>}
          </div>
        </div>
        {tabsBlock}
      </div>

      {canJoin && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, maxWidth: 448, margin: '0 auto', padding: '14px 20px 22px', background: 'linear-gradient(180deg,rgba(23,24,28,0),#17181c 34%)', zIndex: 20 }}>
          <button type="button" disabled={busy} onClick={doJoin} className="cl-tap" style={{ width: '100%', height: 56, borderRadius: 18, border: 0, background: BLUE, color: '#fff', fontSize: 17, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
            {clan.join === 'open' ? 'Gabung Clan' : 'Minta Gabung'}{clan.minLevel > 1 ? ` · Min. Lv ${nf(clan.minLevel)}` : ''}
          </button>
        </div>
      )}

      <Sheet open={sheet === 'donasi'} onClose={() => setSheet('')} title="Donasi ke Clan">
        <div style={{ fontSize: 14, color: MUTED, marginBottom: 12 }}>1 Crystal = 1 XP clan. {isDev ? 'Developer: donasi tanpa batas harian' : 'Sisa batas hari ini: ' + nf(Math.max(0, DAILY_CAP - dAmt))}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 12 }}>
          {DONATE_STEPS.map((n) => (
            <button key={n} type="button" onClick={() => setAmt(String(n))} style={{ height: 48, borderRadius: 14, border: '1.5px solid ' + (amt === String(n) ? '#fff' : 'rgba(255,255,255,.14)'), background: '#17181c', color: '#fff', fontSize: 16, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>{nf(n)}</button>
          ))}
        </div>
        <input value={amt} inputMode="numeric" onChange={(e) => setAmt(e.target.value.replace(/\D/g, '').slice(0, isDev ? 9 : 6))} placeholder="Jumlah Crystal" style={field} />
        <button type="button" disabled={busy || !amt} onClick={doDonate} className="cl-tap" style={{ marginTop: 14, width: '100%', height: 56, borderRadius: 18, border: 0, background: BLUE, color: '#fff', fontSize: 18, fontWeight: 800, opacity: busy || !amt ? 0.55 : 1, fontFamily: 'inherit', cursor: 'pointer' }}>{busy ? 'Memproses...' : 'Donasi'}</button>
        <div style={{ textAlign: 'center', marginTop: 10, fontSize: 13, color: MUTED }}>Saldo kamu: {nf(crystal)} Crystal</div>
      </Sheet>

      <Sheet open={sheet === 'devlv'} onClose={() => setSheet('')} title="Atur level clan (Dev)">
        <div style={{ fontSize: 14, color: MUTED, marginBottom: 12 }}>Sekarang Lv {L.level}. Level ini langsung tersimpan di database clan.</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {[{ t: '+1', v: L.level + 1 }, { t: '+10', v: L.level + 10 }, { t: '+50', v: L.level + 50 }, { t: 'Lv 100 · Sayap', v: TIER_AT.wings }, { t: 'Lv 200 · Mahkota', v: TIER_AT.crown }, { t: 'Lv 275 · Halo', v: TIER_AT.halo }, { t: 'Reset Lv 1', v: 1 }].map((b) => (
            <button key={b.t} disabled={busy} onClick={() => doDevLevel(b.v)} style={{ padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,.18)', background: '#2a2d3a', color: '#fff', fontWeight: 800, fontSize: 14 }}>{b.t}</button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={devLv} onChange={(e) => setDevLv(e.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" placeholder="Lv tujuan (1-999)" style={{ flex: 1, padding: '10px 12px', borderRadius: 12, border: '1px solid rgba(255,255,255,.18)', background: '#1b1c24', color: '#fff', fontSize: 15 }} />
          <button disabled={busy || !devLv} onClick={() => doDevLevel(Number(devLv))} style={{ padding: '10px 18px', borderRadius: 12, border: 0, background: '#8b7cf6', color: '#fff', fontWeight: 800, fontSize: 15 }}>Set</button>
        </div>
      </Sheet>

      <Sheet open={sheet === 'tier'} onClose={() => setSheet('')} title="Tingkat Badge">
        {[{ n: 'Polos', at: 1 }, { n: 'Sayap', at: TIER_AT.wings }, { n: 'Mahkota', at: TIER_AT.crown }, { n: 'Halo', at: TIER_AT.halo }].map((t) => (
          <div key={t.n} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '8px 0', opacity: L.level >= t.at ? 1 : 0.55 }}>
            <div style={{ width: 130, display: 'flex', justifyContent: 'center' }}><ClanRibbon emblem={clan.emblem} color={clan.color} tag={clan.tag} level={t.at} height={52} /></div>
            <div><div style={{ fontSize: 18, fontWeight: 800 }}>{t.n}</div><div style={{ fontSize: 14, color: MUTED }}>Mulai Lv {t.at}{L.level >= t.at ? ' · tercapai' : ''}</div></div>
          </div>
        ))}
        <div style={{ marginTop: 10, fontSize: 13, color: MUTED }}>Naik 1 level butuh 150 × level² XP. XP dari donasi Crystal (1:1) dan tiap level yang dinaikkan anggota.</div>
      </Sheet>

      {sheet === 'menu' && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
          <div onClick={() => setSheet('')} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.5)' }} />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 448, margin: '0 auto', maxHeight: '92%', overflowY: 'auto', background: 'rgba(24,25,29,.78)', WebkitBackdropFilter: 'blur(22px) saturate(150%)', backdropFilter: 'blur(22px) saturate(150%)', borderRadius: u(64) + 'px ' + u(64) + 'px 0 0', padding: u(20) + 'px ' + u(42) + 'px calc(env(safe-area-inset-bottom, 0px) + ' + u(50) + 'px)', animation: 'clUp .22s ease-out', border: '1px solid rgba(255,255,255,.14)', borderBottom: 0, boxShadow: 'inset 0 1px 0 rgba(255,255,255,.2)' }}>
            <div style={{ width: u(105), height: u(10), borderRadius: 5, background: 'rgba(255,255,255,.28)', margin: '0 auto' }} />
            <div style={{ marginTop: u(46), fontSize: u(52), lineHeight: u(64) + 'px', fontWeight: 900, letterSpacing: -0.5 }}>Menu Clan</div>
            <div style={{ marginTop: u(8), fontSize: u(22), lineHeight: u(32) + 'px', fontWeight: 500, color: MUTED }}>Tutorial dan pilihan lain untuk clan ini.</div>

            <div style={card({ marginTop: u(40), display: 'flex', alignItems: 'center', padding: u(40) + 'px ' + u(33) + 'px' })}>
              <ClanRibbon emblem={clan.emblem} color={clan.color} tag={clan.tag} level={L.level} height={u(78)} style={{ marginLeft: u(-42), marginRight: u(23) }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: u(34), lineHeight: u(42) + 'px', fontWeight: 800, textTransform: 'uppercase', wordBreak: 'break-word' }}>{clan.name}</div>
                <div style={{ marginTop: u(8), fontSize: u(21), lineHeight: u(30) + 'px', fontWeight: 500, color: MUTED }}>{nf(clan.members)} anggota · Lv {L.level}</div>
              </div>
            </div>

            {mhead('TAMPILAN')}
            <div style={card({ overflow: 'hidden' })}>
              {mrow({ bg: '#4a3d1b', label: 'Gacha emblem dan warna', onClick: () => { setSheet(''); router.push('/komikstore/clan/gacha?id=' + clan.id); },
                icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="#f5c542" stroke="#f5c542" strokeWidth={1.6} strokeLinejoin="round"><path d="M8 4l10 2-2.4 13L5.6 17z" /><path d="M3 9l2.6 8" fill="none" strokeLinecap="round" /></svg>,
                right: <span style={{ display: 'flex', alignItems: 'center', gap: u(14), fontSize: u(29), fontWeight: 800, marginRight: u(14) }}><Gem s={u(26)} />{nf(crystal)}</span> })}
            </div>

            {mhead('KEANGGOTAAN')}
            <div style={card({ overflow: 'hidden' })}>
              {mrow({ bg: '#3a3560', label: 'Peran dan kuota', onClick: () => setSheet('peran'),
                icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="#8b7cf6"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" /></svg>,
                right: canRev && reqs.length > 0 ? <span style={{ minWidth: u(44), height: u(44), padding: '0 ' + u(12) + 'px', boxSizing: 'border-box', borderRadius: 99, background: '#ef4444', fontSize: u(24), fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: u(14) }}>{reqs.length}</span> : null })}
            </div>

            {isDev && !!mine && (
              <>
                {mhead('DEV TOOLS')}
                <div style={card({ overflow: 'hidden' })}>
                  {mrow({ bg: '#3a3560', label: 'Atur level clan', onClick: () => setSheet('devlv'),
                    icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="#8b7cf6"><path d="M12 3l7 8h-4v9H9v-9H5z" /></svg>,
                    right: <span style={{ fontSize: u(26), fontWeight: 800, marginRight: u(14) }}>Lv {L.level}</span> })}
                </div>
              </>
            )}

            {mhead('LAINNYA')}
            <div style={card({ overflow: 'hidden' })}>
              {mrow({ bg: '#1f4a35', label: 'Undang teman', onClick: doInvite,
                icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="#3ddc84" stroke="#3ddc84" strokeWidth={1.8} strokeLinecap="round"><circle cx="10" cy="8" r="3.6" /><path d="M3 20c0-3.6 3-6 7-6s7 2.4 7 6z" /><path d="M19 6v6M16 9h6" fill="none" /></svg> })}
              {msep}
              {mrow({ bg: '#34353b', label: 'Tutorial clan', onClick: () => setSheet('tutorial'),
                icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="none" stroke="#a4a5ad" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.6a2.5 2.5 0 015 .5c0 1.7-2.6 2-2.6 3.6M12 17h.01" /></svg> })}
              {msep}
              {mrow({ bg: '#4a2020', color: confirmLeave ? '#fff' : '#f0524f', nochev: true, label: confirmLeave ? (isLeader && clan.members <= 1 ? 'Ketuk lagi: bubarkan clan' : 'Ketuk lagi untuk keluar') : isLeader && clan.members <= 1 ? 'Bubarkan clan' : 'Keluar dari clan', onClick: () => (busy ? undefined : confirmLeave ? doLeave() : setConfirmLeave(true)),
                icon: <svg width={u(44)} height={u(44)} viewBox="0 0 24 24" fill="none" stroke="#f0524f" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 3H5v18h4M16 8l4 4-4 4M20 12H9" /></svg> })}
            </div>
            {isLeader && clan.members > 1 && confirmLeave && <div style={{ marginTop: u(20), fontSize: u(22), color: MUTED, textAlign: 'center' }}>Ketua akan dialihkan ke anggota dengan donasi terbanyak.</div>}
          </div>
        </div>
      )}

      <Sheet open={sheet === 'peran'} onClose={() => setSheet('')} title="Peran dan kuota">
        <div style={{ fontSize: 14, color: MUTED, lineHeight: 1.7, marginBottom: 16 }}>
          Peranmu: <b style={{ color: '#fff' }}>{mine ? ROLES[mine.role].label : 'Anggota'}</b><br />
          Kuota anggota: <b style={{ color: '#fff' }}>{nf(clan.members)}/{nf(cap)}</b> (bertambah tiap level clan)<br />
          Mode gabung: <b style={{ color: '#fff' }}>{clan.join === 'open' ? 'Terbuka' : clan.join === 'invite' ? 'Persetujuan' : 'Undangan'}</b>{clan.minLevel > 1 ? ' · Min. Lv ' + nf(clan.minLevel) : ''}
        </div>
        <div style={{ fontSize: 13, color: MUTED, lineHeight: 1.6, marginBottom: 10 }}>Bonus klaim harian = bonus Grade + bonus peran. Contoh: Grade II 30% + Leader 25% = 55%.</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
          {ROLE_ORDER.map((r) => (
            <div key={r} style={{ padding: '12px 14px', borderRadius: 14, border: '1px solid rgba(255,255,255,.1)', background: 'rgba(255,255,255,.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <RolePill r={r} />
                <span style={{ fontSize: 13, fontWeight: 800, color: r === 'member' ? MUTED : '#4ade80' }}>{r === 'member' ? 'Tanpa bonus' : '+' + Math.round(ROLES[r].bonus * 100) + '% klaim'}</span>
              </div>
              <div style={{ marginTop: 8, fontSize: 13, color: '#d6d6da', lineHeight: 1.5 }}>{ROLES[r].desc}</div>
            </div>
          ))}
        </div>
        {canEdit && (
          <>
            <label style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>Pengumuman</label>
            <textarea value={sAnn} maxLength={600} onChange={(e) => setSAnn(e.target.value)} rows={5} style={{ ...field, height: 'auto', padding: 12, margin: '6px 0 14px', resize: 'vertical', lineHeight: 1.4 }} />
            <label style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>Pesan sematan (opsional)</label>
            <textarea value={sPin} maxLength={200} onChange={(e) => setSPin(e.target.value)} rows={2} placeholder="Tampil di atas pengumuman" style={{ ...field, height: 'auto', padding: 12, margin: '6px 0 14px', resize: 'vertical', lineHeight: 1.4 }} />
            <div style={{ display: 'flex', gap: 10, marginBottom: 14 }}>
              {(['open', 'invite', 'closed'] as JoinMode[]).map((j) => (
                <button key={j} type="button" onClick={() => setSJoin(j)} style={{ flex: 1, height: 46, borderRadius: 14, border: '1.5px solid ' + (sJoin === j ? '#fff' : 'rgba(255,255,255,.14)'), background: sJoin === j ? '#2f6fe4' : '#17181c', color: '#fff', fontSize: 15, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>{j === 'open' ? 'Terbuka' : j === 'invite' ? 'Persetujuan' : 'Undangan'}</button>
              ))}
            </div>
            <label style={{ fontSize: 13, fontWeight: 700, color: MUTED }}>Level minimal untuk gabung</label>
            <input value={sMin} inputMode="numeric" onChange={(e) => setSMin(e.target.value.replace(/\D/g, '').slice(0, 4))} style={{ ...field, margin: '6px 0 14px' }} />
            <button type="button" disabled={busy} onClick={doSave} className="cl-tap" style={{ width: '100%', height: 52, borderRadius: 16, border: 0, background: BLUE, color: '#fff', fontSize: 17, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>Simpan</button>
          </>
        )}
        {canRev && (
          <>
            {reqs.length > 0 && (
              <div style={{ marginTop: 20 }}>
                <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 8 }}>Permintaan gabung ({reqs.length})</div>
                {reqs.map((r) => (
                  <div key={r.uid} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {r.photo ? <img src={r.photo} alt="" referrerPolicy="no-referrer" style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} /> : <span style={{ width: 38, height: 38, borderRadius: '50%', background: '#2c2d33' }} />}
                    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</div><div style={{ fontSize: 13, color: MUTED }}>Lv {r.lv}</div></div>
                    <button type="button" disabled={busy} onClick={() => doReq(r, true)} style={{ height: 38, padding: '0 14px', borderRadius: 12, border: 0, background: '#1f9d6b', color: '#fff', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>Terima</button>
                    <button type="button" disabled={busy} onClick={() => doReq(r, false)} style={{ height: 38, padding: '0 14px', borderRadius: 12, border: 0, background: 'rgba(255,255,255,.1)', color: '#fff', fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>Tolak</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'member' && !!pick} onClose={() => setSheet('')} title="">
        {pick && (() => {
          const isMe = pick.uid === meUid;
          const manage = !isMe && canManage(myRole, pick.role);
          const days = pick.joinedAt ? Math.max(0, Math.floor((Date.now() - pick.joinedAt) / 86400000)) : -1;
          const stat = (v: string, l: string, i: number) => (
            <div key={l} style={{ flex: 1, minWidth: 0, textAlign: 'center', borderLeft: i ? u(2) + 'px solid rgba(255,255,255,.13)' : 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(14), fontSize: u(40), fontWeight: 800, whiteSpace: 'nowrap' }}><Gem s={u(32)} />{v}</div>
              <div style={{ fontSize: u(30), color: MUTED, fontWeight: 500, marginTop: u(12) }}>{l}</div>
            </div>
          );
          const prow = (o: { bg: string; icon: ReactNode; label: string; onClick?: () => void; nochev?: boolean; color?: string }) => (
            <button type="button" disabled={busy && !!o.onClick} onClick={o.onClick} className={o.onClick ? 'cl-tap' : undefined} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: u(34), padding: u(24) + 'px ' + u(10) + 'px', background: 'transparent', border: 0, color: o.color || '#fff', fontFamily: 'inherit', textAlign: 'left', cursor: o.onClick ? 'pointer' : 'default' }}>
              <span style={{ width: u(96), height: u(96), borderRadius: u(28), background: o.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{o.icon}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: u(40), fontWeight: 800, letterSpacing: -0.3 }}>{o.label}</span>
              {!o.nochev && chev}
            </button>
          );
          const friendLabel = rel === 'sent' ? 'Permintaan terkirim · batalkan' : rel === 'received' ? 'Terima permintaan teman' : rel === 'friends' ? 'Sudah berteman' : 'Tambah teman';
          return (
            <>
              <MemberHead m={pick} u={u} grade={gradeIdx(pick)} days={days} />
              <div style={card({ marginTop: u(40), padding: u(34) + 'px 0 ' + u(32) + 'px', display: 'flex' })}>
                {stat(xpShort(pick.donated), 'Total donasi', 0)}
                {stat(xpShort(wOf(pick)), 'Minggu ini', 1)}
                {stat(xpShort(dOf(pick)), 'Hari ini', 2)}
              </div>
              <div style={{ marginTop: u(26) }}>
                {prow({ bg: '#16315a', icon: <svg width={u(48)} height={u(48)} viewBox="0 0 24 24" fill="#3b9cff"><circle cx="12" cy="8" r="4.2" /><path d="M4 20c0-4.2 3.6-6.4 8-6.4s8 2.2 8 6.4z" /></svg>, label: 'Lihat profil', onClick: () => router.push(isMe ? '/profile' : '/user?uid=' + pick.uid) })}
                {!isMe && prow({ bg: '#133a24', icon: <svg width={u(52)} height={u(52)} viewBox="0 0 24 24" fill="#22c55e"><circle cx="9" cy="8" r="4" /><path d="M1.5 20c0-4 3.4-6 7.5-6s7.5 2 7.5 6z" /><path d="M19 7v6M16 10h6" stroke="#22c55e" strokeWidth="2.2" strokeLinecap="round" fill="none" /></svg>, label: friendLabel, nochev: rel === 'friends', onClick: rel === null || rel === 'friends' ? undefined : doFriend })}
              </div>
              {manage && (
                <div style={{ marginTop: u(34) }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: MUTED, marginBottom: 8 }}>Ubah peran</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {assignable(myRole).map((r) => (
                <button key={r} type="button" disabled={busy || pick.role === r} onClick={() => doRole(r)} className="cl-tap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 48, padding: '0 14px', borderRadius: 14, border: '1.5px solid ' + (pick.role === r ? '#fff' : 'rgba(255,255,255,.14)'), background: '#17181c', color: '#fff', fontFamily: 'inherit', cursor: 'pointer' }}>
                  <RolePill r={r} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: r === 'member' ? MUTED : '#4ade80' }}>{r === 'member' ? 'Tanpa bonus' : '+' + Math.round(ROLES[r].bonus * 100) + '% klaim'}</span>
                </button>
              ))}
            </div>
            <button type="button" disabled={busy} onClick={doKick} className="cl-tap" style={{ marginTop: 16, width: '100%', height: 48, borderRadius: 14, border: 0, background: kickAsk ? '#d93a37' : 'rgba(240,82,79,.14)', color: kickAsk ? '#fff' : '#f0524f', fontSize: 15, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>{kickAsk ? 'Ketuk lagi untuk keluarkan' : 'Keluarkan dari clan'}</button>
                </div>
              )}
            </>
          );
        })()}
      </Sheet>

      <Sheet open={sheet === 'tutorial'} onClose={() => setSheet('')} title="Tutorial clan">
        <div style={{ fontSize: 14.5, color: '#d6d6da', lineHeight: 1.6 }}>
          {[
            'Donasikan Crystal ke clan. 1 Crystal = 1 XP clan, batas ' + nf(DAILY_CAP) + ' per hari.',
            'Naik 1 level clan butuh 150 × level² XP. Setiap level yang dinaikkan anggota juga jadi XP clan.',
            'Level clan menentukan badge: polos, Sayap (Lv ' + TIER_AT.wings + '), Mahkota (Lv ' + TIER_AT.crown + '), lalu Halo (Lv ' + TIER_AT.halo + ').',
            'Capai target donasi harian dulu, lalu klaim hadiah harian. Makin tinggi Grade, makin besar bonusnya.',
            'Kuota anggota = 25 + 11 × level clan.',
          ].map((t, i) => (
            <div key={i} style={{ display: 'flex', gap: 10, marginBottom: 12 }}><span style={{ color: '#4aa3ff', fontWeight: 800 }}>{i + 1}.</span><span>{t}</span></div>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

export default function ClanDetailPage() {
  return (
    <Suspense fallback={null}>
      <DetailInner />
    </Suspense>
  );
}
