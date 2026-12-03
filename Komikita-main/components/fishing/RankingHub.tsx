'use client';

import type { CSSProperties, ReactNode } from 'react';

interface Props {
  px: (n: number) => number;
  font: string;
  onClose: () => void;
  onPlayers: () => void; // Peringkat Pemain -> halaman /ranking
  onSoon: () => void; // fitur yang belum ada papan datanya
}

const BROWN = '#4a2f1b';
const SUB = '#8a5f3a';

type Pix = { pal: Record<string, string>; rows: string[] };

// ikon pixel kecil (16 kolom), digambar sebagai kotak supaya tajam di semua ukuran layar
const ICONS: Record<string, Pix> = {
  pulau: { pal: { O: '#3a2a1a', G: '#2f9a4a', L: '#68c46a', T: '#8a5a2b', S: '#f0d08a', W: '#3b9be0', B: '#8fd2ff' }, rows: [
    '.....OGGOGGO....', '...OGGLGGGLGGO..', '..OGLGGOGOGGLO..', '...OOGGOTOGGOO..', '......OTTO......', '.....OTTO.......',
    '....OOTTOO..OGO.', '..OOSSTTSSOOOGGO', '.OSSSSSSSSSSOGGO', 'OSSSSSSSSSSSSSSO', 'OWBWWBWWWBWWBWWO', '.OWWWWWWWWWWWWO.', '..OOOOOOOOOOOO..'] },
  akuarium: { pal: { O: '#2a2a2a', D: '#6b4a2e', F: '#8a6a45', W: '#3b9be0', B: '#8fd2ff', R: '#ff8a2a', Y: '#ffd04a' }, rows: [
    '.OOOOOOOOOOOOOO.', 'ODDDDDDDDDDDDDDO', 'OFFFFFFFFFFFFFFO', 'OOOOOOOOOOOOOOOO', 'OWWWWWWWWWWWWWWO', 'OWBWWWWWWWWWBWWO',
    'OWWWWRRRRWWWWWWO', 'OWWWRRYRRRRWRWWO', 'OWWWWRRRRRRRRWWO', 'OWWWWWWRRWWWRWWO', 'OWWSSSSSSSSSSWWO', 'OSSSSSSSSSSSSSSO', 'OOOOOOOOOOOOOOOO'] },
  piala: { pal: { O: '#4a2a10', Y: '#f6c32b', H: '#fff0a0', N: '#c8801e', B: '#7a4a1e' }, rows: [
    '.OOOOOOOOOOOOOO.', 'OOYHHYYYYYYYNOOO', 'OYOYHYYYYYYNOYYO', 'OYOYHYYYYYYNOYNO', 'OOOYHYYYYYYNOOOO', '..OYYYYYYYYNNO..',
    '...OYYYYYYNNO...', '....OOYYYNOO....', '......OYNO......', '......OYNO......', '.....OOYNOO.....', '....OBBBBBBO....', '....OOOOOOOO....'] },
  hadiah: { pal: { O: '#6b2a1a', R: '#d93a3a', P: '#f06a5a', Y: '#f5a63a', H: '#ffd36a' }, rows: [
    '....OOO..OOO....', '...OHYYOOYYHO...', '....OOYYYYOO....', '..OOOOOYYOOOOO..', '..OPPPPYYPPPPO..', '..ORRRRYYRRRRO..',
    '..OOOOOYYOOOOO..', '...ORRRYYRRRO...', '...ORRRYYRRRO...', '...ORRRYYRRRO...', '...ORRRYYRRRO...', '...OOOOOOOOOO...'] },
  hati: { pal: { O: '#7a1a1a', R: '#e8424a', H: '#ff9aa0' }, rows: [
    '..OOOO....OOOO..', '.ORRRROO.ORRRRO.', 'ORHHRRROORRRRRRO', 'ORHRRRRRRRRRRRRO', 'ORRRRRRRRRRRRRRO', 'ORRRRRRRRRRRRRRO',
    '.ORRRRRRRRRRRRO.', '..ORRRRRRRRRRO..', '...ORRRRRRRRO...', '....ORRRRRRO....', '.....ORRRRO.....', '......ORRO......', '.......OO.......'] },
  podium: { pal: { O: '#3a2a1a', B: '#8fb8e8', L: '#cfe4fb', Y: '#f6c32b', R: '#e0843a', D: '#6b4a2e' }, rows: [
    '......OOOO......', '......OYYO......', '.OOOO.OYYO......', '.OBBO.OYYO.OOOO.', '.OBLO.OYYO.ORRO.', '.OBLO.OYYO.ORRO.',
    '.OBBO.OYYO.ORRO.', '.OBBO.OYYO.ORRO.', 'OOOOOOOOOOOOOOOO', 'ODDDDDDDDDDDDDDO', 'OOOOOOOOOOOOOOOO'] },
};

function PixIco({ k, size }: { k: string; size: number }) {
  const ic = ICONS[k];
  if (!ic) return null;
  const w = 16;
  const h = ic.rows.length;
  const rects: ReactNode[] = [];
  ic.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === '.' || c === ' ') continue;
      const fill = ic.pal[c];
      if (fill) rects.push(<rect key={x + '-' + y} x={x} y={y} width={1.04} height={1.04} fill={fill} />);
    }
  });
  return (
    <svg width={size} height={(size * h) / w} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" style={{ flex: 'none', display: 'block' }}>
      {rects}
    </svg>
  );
}

// lencana XP biru (Peringkat Pemain)
const XpBadge = ({ s }: { s: number }) => (
  <svg width={s} height={s * 0.72} viewBox="0 0 50 36" style={{ flex: 'none', display: 'block' }}>
    <rect x="2" y="2" width="46" height="32" rx="8" fill="#2f7bea" stroke="#143f8f" strokeWidth="3" />
    <rect x="5" y="5" width="40" height="12" rx="6" fill="#5aa0ff" opacity="0.55" />
    <text x="25" y="26" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff" stroke="#143f8f" strokeWidth="1.2" paintOrder="stroke" fontFamily="system-ui, sans-serif">XP</text>
  </svg>
);

export default function RankingHub(p: Props) {
  const { px, font } = p;

  const items: { k: string; icon: ReactNode; title: string; sub: string; act: () => void }[] = [
    { k: 'ikan', icon: <PixIco k="pulau" size={px(50)} />, title: 'Peringkat Ikan', sub: 'Terberat, termahal, terlangka', act: p.onSoon },
    { k: 'pemain', icon: <XpBadge s={px(50)} />, title: 'Peringkat Pemain', sub: 'Level, koleksi ikan, bintang', act: p.onPlayers },
    { k: 'akuarium', icon: <PixIco k="akuarium" size={px(48)} />, title: 'Akuarium', sub: 'Nilai akuarium dan ikan terbaik', act: p.onSoon },
    { k: 'lomba', icon: <PixIco k="piala" size={px(48)} />, title: 'Lomba Mancing', sub: 'Ikan Target minggu ini', act: p.onSoon },
    { k: 'gifter', icon: <PixIco k="hadiah" size={px(48)} />, title: 'Top Gifter', sub: 'Paling banyak kirim hadiah', act: p.onSoon },
    { k: 'dinding', icon: <PixIco k="hati" size={px(50)} />, title: 'Dinding Pendukung', sub: 'Pendukung sepanjang masa & bulan ini', act: p.onSoon },
  ];

  const card: CSSProperties = {
    display: 'flex', alignItems: 'center', gap: px(20), boxSizing: 'border-box', width: '100%', textAlign: 'left', cursor: 'pointer', fontFamily: font,
    background: '#fff', border: 0, borderRadius: px(24), padding: `${px(12)}px ${px(26)}px`, minHeight: px(86), color: BROWN,
    boxShadow: `0 ${px(6)}px 0 #e8d3a0`,
  };

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.6)' }} onClick={p.onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: `calc(100% - ${px(14)}px)`, height: `calc(100% - ${px(14)}px)`,
          display: 'flex', flexDirection: 'column', borderRadius: px(28), overflow: 'hidden', border: `${px(4)}px solid #0b4aa8`, background: '#fbeed6', boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: font, color: BROWN,
        }}
      >
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: px(14), padding: `${px(10)}px ${px(18)}px`, background: 'linear-gradient(180deg,#1b7ae8,#0b5bc4)', color: '#fff', flex: 'none', boxShadow: `0 ${px(3)}px 0 #0a4aa0` }}>
          <div style={{ width: px(46), height: px(46), borderRadius: '50%', background: '#fff6e2', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${px(3)}px solid #f2cf6a`, boxSizing: 'border-box' }}>
            <PixIco k="podium" size={px(28)} />
          </div>
          <div style={{ fontWeight: 800, fontSize: px(24), flex: 1 }}>Peringkat</div>
          <button onClick={p.onClose} aria-label="Tutup" style={{ width: px(56), height: px(52), borderRadius: px(14), border: 0, cursor: 'pointer', background: 'linear-gradient(180deg,#f0604d,#cf3a2a)', boxShadow: `0 ${px(4)}px 0 #8f2417`, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
            <svg width={px(28)} height={px(28)} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" /></svg>
          </button>
        </div>

        {/* isi: 2 kolom kartu */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: `${px(14)}px ${px(16)}px ${px(18)}px` }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: `${px(14)}px ${px(16)}px` }}>
            {items.map((it) => (
              <button key={it.k} onClick={it.act} style={card}>
                <span style={{ width: px(56), display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{it.icon}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 800, fontSize: px(21), lineHeight: 1.15 }}>{it.title}</span>
                  <span style={{ display: 'block', fontWeight: 700, fontSize: px(16), color: SUB, marginTop: px(4), lineHeight: 1.2 }}>{it.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
