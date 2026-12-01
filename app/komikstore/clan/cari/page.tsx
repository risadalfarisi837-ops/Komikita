'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fb, levelOf, memberCap, nf, tierOf, topClans } from '@/lib/clan';
import type { Clan, SortBy } from '@/lib/clan';
import { loadClan, myLevel } from '@/lib/clan';
import { ClanMedal, ClanRibbon } from '@/components/clan/ClanBadge';
import { Back, CSS, MUTED, Search } from '@/components/clan/ui';

type Chip = 'level' | 'anggota' | 'terbuka' | 'baru';
const CHIPS: { k: Chip; l: string; by: SortBy; pill: string }[] = [
  { k: 'level', l: 'Level', by: 'xp', pill: 'Peringkat Level' },
  { k: 'anggota', l: 'Anggota', by: 'members', pill: 'Peringkat Anggota' },
  { k: 'terbuka', l: 'Terbuka', by: 'xp', pill: 'Clan Terbuka' },
  { k: 'baru', l: 'Baru', by: 'createdAt', pill: 'Clan Terbaru' },
];
const GOLD = '#F2B420';
const FONT = 'Roboto, "Google Sans", system-ui, -apple-system, "Segoe UI", sans-serif';

const POD = {
  1: { h: 68, bg: 'linear-gradient(180deg,#6A5524 0%,#3B3014 100%)', edge: '#E3B53A', num: '#E9B93C', ns: 31, size: 128, wings: true, tagBg: '#0A0A0C', tagCol: '#fff', flex: '1.18 1 0', nameFs: 17, nameLh: 20, lvFs: 23, lvLh: 26, lvMt: 2 },
  2: { h: 46, bg: 'linear-gradient(180deg,#3E434A 0%,#24272C 100%)', edge: '#A5ACB4', num: '#C9CFD6', ns: 25, size: 97, wings: true, tagBg: '#1D2A82', tagCol: '#CFE0FF', flex: '1 1 0', nameFs: 15, nameLh: 18, lvFs: 17, lvLh: 22, lvMt: 1.5 },
  3: { h: 33, bg: 'linear-gradient(180deg,#52341A 0%,#2F1D0D 100%)', edge: '#C98B3F', num: '#D98C35', ns: 25, size: 97, wings: false, tagBg: '#7a1414', tagCol: '#ffd0d0', flex: '1 1 0', nameFs: 15, nameLh: 18, lvFs: 17, lvLh: 22, lvMt: 1.5 },
} as const;

// [x%, y%, ukuran px] — kilau di foto: dua bintang di kanan + titik kecil
const STARS: [number, number, number][] = [[72, 59, 12], [92, 80, 15], [69, 15, 4], [40, 25, 4], [47, 73, 5]];

function PodCol({ c, pos, onOpen }: { c?: Clan; pos: 1 | 2 | 3; onOpen: (id: string) => void }) {
  const p = POD[pos];
  const lv = c ? levelOf(c.xp).level : 0;
  return (
    <div style={{ flex: p.flex, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', position: 'relative', zIndex: pos === 1 ? 2 : 1 }}>
      {c && (
        <button type="button" onClick={() => onOpen(c.id)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', background: 'transparent', border: 0, color: '#fff', padding: 0, cursor: 'pointer', fontFamily: 'inherit' }}>
          <ClanMedal emblem={c.emblem} color={c.color} level={lv} size={p.size} forceTier noWings={!p.wings} wingScale={0.87} crownScale={1.35} crownY={-5.7} />
          <span style={{ marginTop: 6.5 - (11.5 * p.size) / 120, background: p.tagBg, color: p.tagCol, fontWeight: 900, fontSize: 11, letterSpacing: 1.5, height: 17.5, lineHeight: '17.5px', padding: '0 9px', borderRadius: 5 }}>{c.tag}</span>
          <span style={{ marginTop: 5.5, fontSize: p.nameFs, lineHeight: p.nameLh + 'px', fontWeight: 700, maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '0 2px' }}>{c.name}</span>
          <span style={{ marginTop: p.lvMt, fontSize: p.lvFs, lineHeight: p.lvLh + 'px', fontWeight: 800, color: pos === 1 ? GOLD : '#fff' }}>Lv {lv}</span>
          <span style={{ marginTop: 3, fontSize: 12, lineHeight: '14px', fontWeight: 400, color: '#C9C9CE' }}>{nf(c.members)}/{nf(memberCap(lv))}</span>
        </button>
      )}
      <div style={{ marginTop: 10, width: '100%', height: p.h, borderRadius: '14px 14px 0 0', background: p.bg, borderTop: '2px solid ' + p.edge, borderLeft: '1px solid ' + p.edge + '55', borderRight: '1px solid ' + p.edge + '55', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: p.ns, fontWeight: 900, color: p.num, textShadow: '0 2px 6px rgba(0,0,0,.35)' }}>{pos}</div>
    </div>
  );
}

export default function CariClanPage() {
  const router = useRouter();
  const [chip, setChip] = useState<Chip>('level');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Record<string, Clan[]>>({});
  const [err, setErr] = useState(false);
  const [lv, setLv] = useState(0);
  const [byId, setById] = useState<Clan | null>(null);

  const spec = CHIPS.find((c) => c.k === chip) as (typeof CHIPS)[number];

  useEffect(() => {
    let stop = false;
    fb().then(async ({ auth, db }) => {
      const u = auth.currentUser;
      if (u && !stop) setLv(await myLevel(db, u.uid));
    }).catch(() => {});
    return () => { stop = true; };
  }, []);

  useEffect(() => {
    let stop = false;
    const key = spec.by;
    if (rows[key]) return;
    setErr(false);
    fb().then(({ db }) => topClans(db, key, 100)).then((r) => { if (!stop) setRows((o) => ({ ...o, [key]: r })); }).catch(() => { if (!stop) setErr(true); });
    return () => { stop = true; };
  }, [spec.by, rows]);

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
  const podiumOn = !qn && !!shown && shown.length > 0;
  const podium = podiumOn && shown ? shown.slice(0, 3) : [];
  const rest = podiumOn && shown ? shown.slice(3) : shown || [];
  const rowsOut = qn && byId && !(shown && shown.length) ? [byId] : rest;

  return (
    <div style={{ paddingBottom: 40, fontFamily: FONT }}>
      <style>{CSS}</style>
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
        <div style={{ position: 'relative', margin: '12px 16px 0', borderRadius: 32, border: '1.5px solid rgba(255,255,255,.22)', background: 'linear-gradient(180deg,#7B7B7D 0%,#58585C 30%,#2E2E32 68%,#1C1C1F 100%)', overflow: 'hidden', padding: '13px 8px 0', boxSizing: 'border-box' }}>
          <div aria-hidden style={{ position: 'absolute', left: '50%', top: 0, width: '34%', height: '54%', transform: 'translateX(-50%)', clipPath: 'polygon(36% 0, 64% 0, 100% 100%, 0 100%)', background: 'linear-gradient(180deg, rgba(224,200,142,.55) 0%, rgba(224,200,142,.2) 62%, rgba(224,200,142,0) 100%)', pointerEvents: 'none' }} />
          {STARS.map(([x, y, z], i) => (
            <svg key={i} aria-hidden viewBox="0 0 24 24" style={{ position: 'absolute', left: x + '%', top: y + '%', width: z, height: z, opacity: 0.6, pointerEvents: 'none' }}><path d="M12 0l2.6 9.4L24 12l-9.4 2.6L12 24l-2.6-9.4L0 12l9.4-2.6z" fill="#D6D6D6" /></svg>
          ))}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 20, padding: '0 8px', zIndex: 3 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 17, fontWeight: 700, color: '#B9A8FF' }}>
              <svg aria-hidden viewBox="0 0 24 18" width={12} height={9}><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#FFC53D" stroke="#B8860B" strokeWidth={0.8} strokeLinejoin="round" /></svg>Clan Teratas
            </div>
            <span style={{ fontSize: 11, fontWeight: 400, color: '#DADADD', background: 'rgba(92,92,96,.85)', padding: '0 10px', height: 20, display: 'flex', alignItems: 'center', borderRadius: 99 }}>{spec.pill}</span>
          </div>
          <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'flex-end', gap: 7, marginTop: 43 }}>
            <PodCol c={podium[1]} pos={2} onOpen={open} />
            <PodCol c={podium[0]} pos={1} onOpen={open} />
            <PodCol c={podium[2]} pos={3} onOpen={open} />
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 15px 11px', lineHeight: '20px' }}>
        <div style={{ fontSize: 16, fontWeight: 700 }}>{qn ? 'Hasil pencarian' : 'Semua Clan'}</div>
        {!qn && podiumOn && shown && <div style={{ fontSize: 12, fontWeight: 700, color: MUTED }}>4–{Math.max(4, shown.length)}</div>}
      </div>

      <div style={{ padding: '0 12px', display: 'flex', flexDirection: 'column', gap: 7 }}>
        {rowsOut.map((c, i) => {
          const L = levelOf(c.xp).level;
          const low = lv > 0 && lv < c.minLevel;
          const rank = qn ? 0 : podiumOn ? i + 4 : i + 1;
          return (
            <button key={c.id} type="button" className="cl-tap" onClick={() => open(c.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, textAlign: 'left', background: '#202126', border: '1px solid rgba(255,255,255,.1)', borderRadius: 20, padding: '8px 7px 8px 9px', color: '#fff', fontFamily: 'inherit', cursor: 'pointer', width: '100%' }}>
              {!qn && <span style={{ fontSize: 14, fontWeight: 700, width: 16, flex: '0 0 auto', textAlign: 'center' }}>{rank}</span>}
              <div style={{ flex: '0 0 auto', marginLeft: -3 }}><ClanRibbon emblem={c.emblem} color={c.color} tag={c.tag} level={L} height={24} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, lineHeight: '18px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: '15px', marginTop: 3 }}><span style={{ color: GOLD }}>Lv {L}</span><span style={{ color: MUTED, fontWeight: 500 }}> · {tierOf(L).name}</span></div>
                <div style={{ fontSize: 11.5, lineHeight: '14px', color: MUTED, marginTop: 3, whiteSpace: 'nowrap' }}>{nf(c.members)}/{nf(memberCap(L))} · <span style={{ color: low ? '#ff6b6b' : MUTED }}>Min. Lv {nf(c.minLevel)}</span></div>
              </div>
              <span style={{ flex: '0 0 auto', alignSelf: 'center', height: 23, display: 'flex', alignItems: 'center', padding: '0 10px', borderRadius: 999, fontSize: 11, fontWeight: 600, background: c.join === 'open' ? '#143a26' : '#2a2550', color: c.join === 'open' ? '#4ade80' : '#b9a8ff' }}>{c.join === 'open' ? 'Terbuka' : c.join === 'invite' ? 'Persetujuan' : 'Undangan'}</span>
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
        {err && <div style={{ textAlign: 'center', color: '#ff8a8a', padding: '36px 10px' }}>Gagal memuat, periksa koneksi lalu buka ulang.</div>}
      </div>
    </div>
  );
}
