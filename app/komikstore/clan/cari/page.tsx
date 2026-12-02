'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fb, levelOf, memberCap, nf, tierOf, topClans } from '@/lib/clan';
import type { Clan, SortBy } from '@/lib/clan';
import { loadClan, myClanId, myLevel } from '@/lib/clan';
import { ClanMedal, ClanRibbon } from '@/components/clan/ClanBadge';
import { Back, CSS, MUTED, Search } from '@/components/clan/ui';

type Chip = 'level' | 'anggota' | 'terbuka' | 'baru';
type Theme = 'gray' | 'gold';
type Spec = { k: Chip; l: string; by: SortBy; pill: string; title: string; podium: boolean; theme: Theme };
const CHIPS: Spec[] = [
  { k: 'level', l: 'Level', by: 'xp', pill: 'Peringkat Level', title: 'Semua Clan', podium: true, theme: 'gray' },
  { k: 'anggota', l: 'Anggota', by: 'members', pill: 'Anggota terbanyak', title: 'Semua Clan', podium: true, theme: 'gold' },
  { k: 'terbuka', l: 'Terbuka', by: 'xp', pill: '', title: 'Clan Terbuka', podium: false, theme: 'gray' },
  { k: 'baru', l: 'Baru', by: 'createdAt', pill: '', title: 'Clan Baru', podium: false, theme: 'gray' },
];
const GOLD = '#F2B420';
const FONT = 'Roboto, "Google Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

const THEME = {
  gray: {
    bg: 'linear-gradient(180deg,#7B7B7D 0%,#58585C 30%,#2E2E32 68%,#1C1C1F 100%)',
    border: 'rgba(255,255,255,.22)', beamA: 'rgba(224,200,142,.55)', beamB: 'rgba(224,200,142,.2)',
    pill: 'rgba(92,92,96,.85)', star: '#D6D6D6', sweep: 0.13,
  },
  gold: {
    bg: 'linear-gradient(180deg,#D3AC52 0%,#B58E38 22%,#86661F 55%,#5A4314 100%)',
    border: 'rgba(255,226,150,.45)', beamA: 'rgba(255,240,190,.62)', beamB: 'rgba(255,240,190,.22)',
    pill: 'rgba(112,82,24,.85)', star: '#F6E3A8', sweep: 0.3,
  },
} as const;

const POD = {
  1: { h: 68, bg: 'linear-gradient(180deg,#6A5524 0%,#3B3014 100%)', edge: '#E3B53A', num: '#E9B93C', ns: 31, size: 128, wings: true, tagBg: '#0A0A0C', tagCol: '#fff', flex: '1.18 1 0', nameFs: 17, nameLh: 20, lvFs: 23, lvLh: 26, lvMt: 2 },
  2: { h: 46, bg: 'linear-gradient(180deg,#3E434A 0%,#24272C 100%)', edge: '#A5ACB4', num: '#C9CFD6', ns: 25, size: 97, wings: true, tagBg: '#1D2A82', tagCol: '#CFE0FF', flex: '1 1 0', nameFs: 15, nameLh: 18, lvFs: 17, lvLh: 22, lvMt: 1.5 },
  3: { h: 33, bg: 'linear-gradient(180deg,#52341A 0%,#2F1D0D 100%)', edge: '#C98B3F', num: '#D98C35', ns: 25, size: 97, wings: false, tagBg: '#7a1414', tagCol: '#ffd0d0', flex: '1 1 0', nameFs: 15, nameLh: 18, lvFs: 17, lvLh: 22, lvMt: 1.5 },
} as const;

// [x%, y%, ukuran px, bentuk, durasi s, delay s] — kilau banner (berkedip pelan)
const STARS: [number, number, number, 's' | 'd', number, number][] = [
  [72, 59, 12, 's', 2.8, 0], [92, 80, 15, 's', 3.4, 0.9], [69, 15, 4, 'd', 2.2, 0.4], [40, 25, 4, 'd', 2.6, 1.3], [47, 73, 5, 'd', 3, 0.2],
  [8, 30, 4, 'd', 2.4, 1.7], [88, 38, 4, 'd', 3.1, 0.6], [30, 62, 10, 's', 3.6, 1.1], [58, 88, 9, 's', 3.2, 2],
];

const PCSS = `
@keyframes cpSway{0%,100%{transform:rotate(-1.8deg);opacity:.82}50%{transform:rotate(1.8deg);opacity:1}}
@keyframes cpTw{0%,100%{opacity:.12;transform:scale(.55) rotate(0deg)}50%{opacity:.95;transform:scale(1.15) rotate(25deg)}}
@keyframes cpFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes cpGlow{0%,100%{filter:drop-shadow(0 0 3px rgba(255,200,70,.2))}50%{filter:drop-shadow(0 0 13px rgba(255,200,70,.8))}}
@keyframes cpSweep{0%{transform:translateX(-140%) skewX(-18deg)}55%,100%{transform:translateX(420%) skewX(-18deg)}}
@keyframes cpRise{from{opacity:0;transform:translateY(46px)}to{opacity:1;transform:none}}
@keyframes cpNum{0%,100%{text-shadow:0 2px 6px rgba(0,0,0,.35)}50%{text-shadow:0 0 14px rgba(255,214,107,.85),0 2px 6px rgba(0,0,0,.35)}}
.cp-sway{animation:cpSway 5s ease-in-out infinite}
.cp-tw{animation:cpTw 3s ease-in-out infinite}
.cp-float{animation:cpFloat 3.6s ease-in-out infinite}
.cp-float1{animation:cpFloat 3.6s ease-in-out infinite,cpGlow 2.4s ease-in-out infinite}
.cp-sweep{animation:cpSweep 5.5s ease-in-out infinite}
.cp-rise{animation:cpRise .65s cubic-bezier(.2,.9,.3,1.15) both}
.cp-num{animation:cpNum 2.4s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){.cp-sway,.cp-tw,.cp-float,.cp-float1,.cp-sweep,.cp-rise,.cp-num{animation:none !important}}
`;

function PodCol({ c, pos, mode, onOpen }: { c?: Clan; pos: 1 | 2 | 3; mode: 'level' | 'members'; onOpen: (id: string) => void }) {
  const p = POD[pos];
  const lv = c ? levelOf(c.xp).level : 0;
  const wings = p.wings && mode === 'level';
  const rise = pos === 1 ? 0.2 : pos === 2 ? 0.05 : 0.12;
  return (
    <div className="cp-rise" style={{ animationDelay: rise + 's', flex: p.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {c && (
        <button type="button" onClick={() => onOpen(c.id)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', background: 'transparent', border: 0, color: '#fff', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
          <div className={pos === 1 ? 'cp-float1' : 'cp-float'} style={{ animationDelay: (pos * 0.45) + 's' }}>
            <ClanMedal emblem={c.emblem} color={c.color} level={lv} size={p.size} forceTier noWings={!wings} wingScale={0.87} crownScale={1.35} crownY={-5.7} />
          </div>
          <span style={{ marginTop: 6.5 - (11.5 * p.size) / 120, background: p.tagBg, color: p.tagCol, fontWeight: 900, fontSize: 11, letterSpacing: 1.5, height: 17.5, lineHeight: '17.5px', padding: '0 9px', borderRadius: 5 }}>{c.tag}</span>
          <span style={{ marginTop: 5.5, fontSize: p.nameFs, lineHeight: p.nameLh + 'px', fontWeight: 700, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 2px' }}>{c.name}</span>
          {mode === 'level' ? (
            <>
              <span style={{ marginTop: p.lvMt, fontSize: p.lvFs, lineHeight: p.lvLh + 'px', fontWeight: 800, color: pos === 1 ? GOLD : '#fff' }}>Lv {lv}</span>
              <span style={{ marginTop: 3, fontSize: 12, lineHeight: '14px', fontWeight: 400, color: '#C9C9CE' }}>{nf(c.members)}/{nf(memberCap(lv))}</span>
            </>
          ) : (
            <>
              <span style={{ marginTop: p.lvMt, display: 'flex', alignItems: 'baseline', gap: 4, whiteSpace: 'nowrap', lineHeight: p.lvLh + 'px' }}>
                <span style={{ fontSize: pos === 1 ? 26 : 20, fontWeight: 800, color: pos === 1 ? GOLD : '#fff' }}>{nf(c.members)}</span>
                <span style={{ fontSize: pos === 1 ? 14 : 11.5, fontWeight: 700, color: 'rgba(255,255,255,.7)' }}>anggota</span>
              </span>
              <span style={{ marginTop: 3, fontSize: pos === 1 ? 15 : 14, lineHeight: '16px', fontWeight: 400, color: 'rgba(255,255,255,.78)' }}>Lv {lv}</span>
            </>
          )}
        </button>
      )}
      <div className={pos === 1 ? 'cp-num' : undefined} style={{ marginTop: 10, width: '100%', height: p.h, borderRadius: '14px 14px 0 0', background: p.bg, borderTop: '2px solid ' + p.edge, borderLeft: '1px solid ' + p.edge + '55', borderRight: '1px solid ' + p.edge + '55', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: p.ns, fontWeight: 900, color: p.num, textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>{pos}</div>
    </div>
  );
}

const statusOf = (c: Clan, L: number) =>
  c.members >= memberCap(L) ? { t: 'Penuh', bg: '#2d2e33', fg: '#c4c4ca' }
  : c.join === 'open' ? { t: 'Terbuka', bg: '#143a26', fg: '#4ade80' }
  : c.join === 'invite' ? { t: 'Persetujuan', bg: '#3a2f10', fg: '#f2b420' }
  : { t: 'Undangan', bg: '#2a2550', fg: '#b9a8ff' };

export default function CariClanPage() {
  const router = useRouter();
  const [chip, setChip] = useState<Chip>('level');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Record<string, Clan[]>>({});
  const [err, setErr] = useState(false);
  const [lv, setLv] = useState(0);
  const [byId, setById] = useState<Clan | null>(null);
  const [mine, setMine] = useState<Clan | null>(null);
  const [retry, setRetry] = useState(0);

  const spec = CHIPS.find((c) => c.k === chip) as Spec;
  const th = THEME[spec.theme];

  useEffect(() => {
    let stop = false;
    fb().then(async ({ auth, db }) => {
      const u = auth.currentUser;
      if (!u || stop) return;
      setLv(await myLevel(db, u.uid));
      const id = await myClanId(db, u.uid);
      if (!id) return;
      const c = await loadClan(db, id);
      if (c && !stop) setMine(c);
    }).catch(() => {});
    return () => { stop = true; };
  }, []);

  useEffect(() => {
    let stop = false;
    const key = spec.by;
    if (rows[key]) return;
    setErr(false);
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000));
    Promise.race([fb().then(({ db }) => topClans(db, key, 100)), timeout]).then((r) => { if (!stop) setRows((o) => ({ ...o, [key]: r })); }).catch(() => { if (!stop) setErr(true); });
    return () => { stop = true; };
  }, [spec.by, rows, retry]);

  const base = rows[spec.by];
  const list = useMemo(() => {
    if (!base) return null;
    return chip === 'terbuka' ? base.filter((c) => c.join === 'open') : base;
  }, [base, chip]);

  const qn = q.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!list) return null;
    if (!qn) return list;
    return list.filter((c) => c.name.toLowerCase().includes(qn) || c.tag.toLowerCase() === qn || c.id.toLowerCase() === qn);
  }, [list, qn]);

  // Cari lewat ID clan (bisa di luar 100 besar)
  useEffect(() => {
    setById(null);
    if (qn.length < 12 || (shown && shown.length)) return;
    let stop = false;
    fb().then(({ db }) => loadClan(db, q.trim())).then((c) => { if (!stop) setById(c); }).catch(() => {});
    return () => { stop = true; };
  }, [qn, q, shown]);

  const open = (id: string) => router.push('/komikstore/clan/detail?id=' + id);
  const podiumOn = spec.podium && !qn && !!shown && shown.length > 0;
  const podium = podiumOn && shown ? shown.slice(0, 3) : [];
  const rest = podiumOn && shown ? shown.slice(3) : shown || [];
  const rowsOut = qn && byId && !(shown && shown.length) ? [byId] : rest;

  const showMine = spec.podium && !!mine;
  const myRank = mine && base ? base.findIndex((c) => c.id === mine.id) + 1 : 0;
  const myLv = mine ? levelOf(mine.xp).level : 0;
  const mode = spec.k === 'anggota' ? 'members' : 'level';

  return (
    <div style={{ paddingBottom: showMine ? 112 : 40, fontFamily: FONT }}>
      <style>{CSS + PCSS}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '48px 6px 0' }}>
        <Back onClick={() => router.back()} />
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Cari Clan</h1>
      </div>

      <div style={{ margin: '7px 16px 0', height: 45, borderRadius: 14, border: '1px solid rgba(255,255,255,.14)', background: '#202126', display: 'flex', alignItems: 'center', gap: 8, padding: '0 11px' }}>
        <Search s={20} c="#c4c4ca" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nama clan atau ID" style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#fff', fontSize: 14.5, fontWeight: 400, fontFamily: 'inherit' }} />
      </div>

      <div style={{ display: 'flex', gap: 8, padding: '12px 16px 0', overflowX: 'auto' }}>
        {CHIPS.map((c) => (
          <button key={c.k} type="button" onClick={() => setChip(c.k)} style={{ flex: '0 0 auto', height: 30, padding: '0 12px', borderRadius: 999, border: 0, fontSize: 13, fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer', background: chip === c.k ? '#2f6fe4' : '#242836', color: chip === c.k ? '#fff' : '#c4c4ca' }}>{c.l}</button>
        ))}
      </div>

      {podiumOn && (
        <div key={chip} style={{ position: 'relative', margin: '12px 16px 0', borderRadius: 32, border: '1.5px solid ' + th.border, background: th.bg, overflow: 'hidden', padding: '13px 8px 0', boxSizing: 'border-box' }}>
          <div aria-hidden className="cp-sway" style={{ position: 'absolute', left: '33%', top: 0, width: '34%', height: '54%', transformOrigin: '50% 0', clipPath: 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: `linear-gradient(180deg, ${th.beamA} 0%, ${th.beamB} 62%, rgba(224,200,142,0) 100%)`, pointerEvents: 'none' }} />
          {STARS.map(([x, y, z, kind, dur, delay], i) => (
            <span key={i} aria-hidden className="cp-tw" style={{ position: 'absolute', left: x + '%', top: y + '%', width: z, height: z, animationDuration: dur + 's', animationDelay: delay + 's', pointerEvents: 'none', display: 'block' }}>
              {kind === 's'
                ? <svg viewBox="0 0 24 24" style={{ display: 'block', width: '100%', height: '100%' }}><path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill={th.star} /></svg>
                : <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', background: th.star }} />}
            </span>
          ))}
          <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 4, borderRadius: 32 }}>
            <div className="cp-sweep" style={{ position: 'absolute', top: '-10%', bottom: '-10%', left: 0, width: '26%', background: `linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,${th.sweep}) 50%, rgba(255,255,255,0) 100%)` }} />
          </div>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 20, padding: '0 8px', zIndex: 3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 17, fontWeight: 700, color: '#B9A8FF' }}>
              <svg aria-hidden viewBox="0 0 24 18" width={12} height={9}><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#FFC53D" stroke="#B8860B" strokeWidth={0.8} strokeLinejoin="round" /></svg>Clan Teratas
            </div>
            <span style={{ fontSize: 11, fontWeight: 400, color: '#DADADD', background: th.pill, padding: '0 10px', height: 20, display: 'flex', alignItems: 'center', borderRadius: 99 }}>{spec.pill}</span>
          </div>
          <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'flex-end', gap: 7, marginTop: 43 }}>
            <PodCol c={podium[1]} pos={2} mode={mode} onOpen={open} />
            <PodCol c={podium[0]} pos={1} mode={mode} onOpen={open} />
            <PodCol c={podium[2]} pos={3} mode={mode} onOpen={open} />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: spec.podium || qn ? '16px 15px 11px' : '26px 15px 11px', lineHeight: '20px' }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>{qn ? 'Hasil pencarian' : spec.title}</div>
        {!qn && podiumOn && shown && <div style={{ fontSize: 12, fontWeight: 700, color: MUTED }}>4–{Math.max(4, shown.length)}</div>}
      </div>

      <div style={{ padding: '0 12px', display: 'flex', flexDirection: 'column', gap: 7 }}>
        {rowsOut.map((c, i) => {
          const L = levelOf(c.xp).level;
          const low = lv > 0 && lv < c.minLevel;
          const rank = podiumOn ? i + 4 : spec.podium && !qn ? i + 1 : 0;
          const st = statusOf(c, L);
          return (
            <button key={c.id} type="button" className="cl-tap" onClick={() => open(c.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, textAlign: 'left', background: '#202126', border: '1px solid rgba(255,255,255,.1)', borderRadius: 20, padding: '8px 7px 8px 9px', color: '#fff', fontFamily: 'inherit', cursor: 'pointer', width: '100%' }}>
              {rank > 0 && <span style={{ fontSize: 14, fontWeight: 700, width: 16, flex: '0 0 auto', textAlign: 'center' }}>{rank}</span>}
              <div style={{ flex: '0 0 auto', marginLeft: -3 }}><ClanRibbon emblem={c.emblem} color={c.color} tag={c.tag} level={L} height={24} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, lineHeight: '18px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: '15px', marginTop: 3 }}><span style={{ color: GOLD }}>Lv {L}</span><span style={{ color: MUTED, fontWeight: 500 }}> · {tierOf(L).name}</span></div>
                <div style={{ fontSize: 11.5, lineHeight: '14px', color: MUTED, marginTop: 3, whiteSpace: 'nowrap' }}>{nf(c.members)}/{nf(memberCap(L))} · <span style={{ color: low ? '#ff6b6b' : MUTED }}>Min. Lv {nf(c.minLevel)}</span></div>
              </div>
              <span style={{ flex: '0 0 auto', alignSelf: 'center', height: 23, display: 'flex', alignItems: 'center', padding: '0 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: st.bg, color: st.fg }}>{st.t}</span>
            </button>
          );
        })}
        {shown && !rowsOut.length && (
          <div style={{ textAlign: 'center', color: MUTED, fontSize: 16, padding: '36px 10px' }}>
            {qn ? 'Clan tidak ditemukan' : 'Belum ada clan di sini.'}
            {!qn && <div style={{ marginTop: 10 }}><button type="button" onClick={() => router.replace('/komikstore/clan')} style={{ color: '#4aa3ff', background: 'transparent', border: 0, fontSize: 16, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>Buat clan pertama</button></div>}
          </div>
        )}
        {!shown && !err && <div style={{ textAlign: 'center', color: MUTED, padding: '36px 10px' }}>Memuat clan...</div>}
        {err && <div style={{ textAlign: 'center', color: '#ff8a8a', padding: '36px 10px' }}>Gagal memuat, periksa koneksi.<div style={{ marginTop: 10 }}><button type="button" onClick={() => { setErr(false); setRetry((n) => n + 1); }} style={{ color: '#4aa3ff', background: 'transparent', border: 0, fontSize: 16, fontWeight: 800, fontFamily: 'inherit', cursor: 'pointer' }}>Coba lagi</button></div></div>}
      </div>

      {showMine && mine && (
        <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', width: 'min(100%, 448px)', bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))', padding: '0 12px', boxSizing: 'border-box', zIndex: 40 }}>
          <button type="button" className="cl-tap" onClick={() => open(mine.id)} style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: '#2A2368', border: '2px solid #5B4DE0', borderRadius: 22, padding: '8px 14px 8px 12px', color: '#fff', fontFamily: 'inherit', cursor: 'pointer', boxShadow: '0 8px 24px rgba(0,0,0,.45)' }}>
            <span style={{ flex: '0 0 auto', minWidth: 30, textAlign: 'center', fontSize: base && !myRank ? 13 : 17, fontWeight: 800, color: '#C9BFFF' }}>{base ? (myRank ? '#' + myRank : '#100+') : '–'}</span>
            <div style={{ flex: '0 0 auto' }}><ClanRibbon emblem={mine.emblem} color={mine.color} tag={mine.tag} level={myLv} height={26} /></div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16.5, fontWeight: 700, lineHeight: '20px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#C9BFFF' }}>Clan kamu · <span style={{ color: '#E6E0FF' }}>{mine.name}</span></div>
              <div style={{ fontSize: 14, fontWeight: 500, lineHeight: '18px', marginTop: 2, color: '#D8D0FF' }}>Lv {myLv} · {tierOf(myLv).name}</div>
            </div>
            <svg aria-hidden width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
