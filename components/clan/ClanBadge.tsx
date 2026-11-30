import { memo, useId } from 'react';
import type { CSSProperties } from 'react';
import { CLAN_COLORS, EMBLEM_COUNT, EMBLEM_RING, tierOf } from '@/lib/clan';

// Gambar emblem di dalam lingkaran (pusat 0,0; radius ±15)
export function EmblemGlyph({ k }: { k: number }) {
  switch (((k % EMBLEM_COUNT) + EMBLEM_COUNT) % EMBLEM_COUNT) {
    case 0: // naga merah
      return (
        <g transform="translate(-15 -15) scale(.75)">
          <path d="M6 30c2-11 7-18 16-20-2 3-2 6 1 7 3-3 7-2 9 2-4 0-6 2-5 5 3 5-1 10-9 10-6 0-10-1-12-4z" fill="#d92b2b" />
          <path d="M20 8l4-6 1 7zM28 12l7-3-3 7z" fill="#b01c1c" />
          <circle cx="26" cy="19" r="1.6" fill="#ffd9a0" />
        </g>
      );
    case 1: // tengkorak
      return (
        <g transform="translate(-15 -15) scale(.75)">
          <path d="M5 17a15 15 0 0130 0c0 6-3 9-5 11v6H10v-6c-2-2-5-5-5-11z" fill="#8f8c9c" />
          <circle cx="14" cy="18" r="3.4" fill="#2b2140" /><circle cx="26" cy="18" r="3.4" fill="#2b2140" />
          <circle cx="14" cy="18" r="1.3" fill="#b6a2ff" /><circle cx="26" cy="18" r="1.3" fill="#b6a2ff" />
          <path d="M18 25h4l-2 4z" fill="#2b2140" />
        </g>
      );
    case 2: // bintang kompas
      return (
        <g>
          <path d="M0 -15L3.2 -3.2 15 0 3.2 3.2 0 15 -3.2 3.2 -15 0 -3.2 -3.2Z" fill="#e8eeff" />
          <path d="M0 -15L3.2 -3.2 0 0Z M15 0L3.2 3.2 0 0Z M0 15L-3.2 3.2 0 0Z M-15 0L-3.2 -3.2 0 0Z" fill="#9db4ee" />
          <circle r="2.4" fill="#ffd84d" />
        </g>
      );
    case 4: // Wooden Sword
      return (
        <g transform="rotate(45)">
          <polygon points="0,-15 3,-11 3,4 -3,4 -3,-11" fill="#c99d62" stroke="#8a6034" strokeWidth=".8" strokeLinejoin="round" />
          <path d="M0 -12V3" stroke="#a67a45" strokeWidth="1" />
          <rect x="-7" y="4" width="14" height="2.8" rx=".8" fill="#7a5230" />
          <rect x="-1.6" y="6.8" width="3.2" height="5.6" fill="#6b4524" />
          <circle cy="13.4" r="2" fill="#5a3a1c" />
        </g>
      );
    case 5: // Grass Block
      return (
        <g strokeLinejoin="round">
          <polygon points="-13,-5 0,1 0,14 -13,8" fill="#8a5a34" />
          <polygon points="13,-5 0,1 0,14 13,8" fill="#6e4627" />
          <polygon points="-13,-5 0,1 0,4.5 -13,-1.5" fill="#4fa82e" />
          <polygon points="13,-5 0,1 0,4.5 13,-1.5" fill="#3f8f25" />
          <polygon points="0,-12 13,-5 0,1 -13,-5" fill="#62c23c" />
          <path d="M-9 6l2 1M-5 10l2 1M5 8l2-1M8 4l1-.5" stroke="#5a3a1c" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );
    case 6: // Crafting Table
      return (
        <g strokeLinejoin="round">
          <polygon points="-13,-5 0,1 0,14 -13,8" fill="#a8773f" />
          <polygon points="13,-5 0,1 0,14 13,8" fill="#8b5e2f" />
          <polygon points="0,-12 13,-5 0,1 -13,-5" fill="#c99d62" stroke="#7a5230" strokeWidth=".8" />
          <path d="M-6.5 -8.5l13 6.5M6.5 -8.5l-13 6.5" stroke="#8a6034" strokeWidth=".9" />
          <rect x="-10" y="2" width="5" height="5" fill="#6f7378" />
          <path d="M4 3.5h6M7 3.5v7" stroke="#e6e6e6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 7: // Cobblestone
      return (
        <g strokeLinejoin="round">
          <polygon points="-13,-5 0,1 0,14 -13,8" fill="#8d8d93" />
          <polygon points="13,-5 0,1 0,14 13,8" fill="#6c6c72" />
          <polygon points="0,-12 13,-5 0,1 -13,-5" fill="#b0b0b5" />
          <path d="M-6 -5l5 2M3 -7l4 2M-9 4l3-1v4M5 5l4-2M3 9v-3" stroke="#5f5f66" strokeWidth="1" fill="none" strokeLinecap="round" />
        </g>
      );
    case 8: // Wooden Pickaxe
      return (
        <g strokeLinecap="round" fill="none">
          <path d="M-10 13L5 -2" stroke="#7a5230" strokeWidth="3" />
          <path d="M-8 -8Q7 -13 13 6" stroke="#8a6034" strokeWidth="4.6" />
          <path d="M-8 -8Q7 -13 13 6" stroke="#c99d62" strokeWidth="3" />
        </g>
      );
    case 9: // Diamond
      return (
        <g transform="scale(1.1)">
          <polygon points="-8,-12 8,-12 13,-4 0,13 -13,-4" fill="#3fc6e8" />
          <polygon points="-8,-12 0,-4 -13,-4" fill="#a8f0ff" />
          <polygon points="8,-12 13,-4 0,-4" fill="#6fdcf5" />
          <polygon points="-13,-4 0,-4 0,13" fill="#2aa6c9" />
          <polygon points="13,-4 0,-4 0,13" fill="#1d86a8" />
          <polygon points="-8,-12 8,-12 0,-4" fill="#d6f8ff" />
        </g>
      );
    case 10: // Torch
      return (
        <g>
          <rect x="-2.4" y="-3" width="4.8" height="16" rx="1" fill="#8a5c2f" />
          <rect x="-2.4" y="-3" width="4.8" height="3.5" fill="#3a2a1a" />
          <path d="M0 -15C4 -10 5 -7 0 -4C-5 -7 -4 -10 0 -15z" fill="#ff9d1f" />
          <path d="M0 -11C2 -8.5 2 -7 0 -5.5C-2 -7 -2 -8.5 0 -11z" fill="#ffe46b" />
        </g>
      );
    case 11: // TNT
      return (
        <g strokeLinejoin="round">
          <polygon points="-13,-5 0,1 0,14 -13,8" fill="#c0392b" />
          <polygon points="13,-5 0,1 0,14 13,8" fill="#9b2c20" />
          <polygon points="0,-12 13,-5 0,1 -13,-5" fill="#d9503f" />
          <polygon points="-13,0 0,6 0,10 -13,4" fill="#f1f1f1" />
          <polygon points="13,0 0,6 0,10 13,4" fill="#cfcfcf" />
        </g>
      );
    default: // pusaran
      return (
        <g>
          <circle r="14" fill="#27a8d8" />
          <path d="M-2 0a3 3 0 106 0 6 6 0 10-12 0 9 9 0 0018 0 11 11 0 00-11-11" fill="none" stroke="#e6faff" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
  }
}

// Lingkaran emblem polos (daftar pilihan emblem)
export const EmblemDot = memo(function EmblemDot({ k, ring, size = 56, style }: { k: number; ring?: string; size?: number; style?: CSSProperties }) {
  const r = ring || EMBLEM_RING[((k % 4) + 4) % 4];
  return (
    <svg viewBox="-24 -24 48 48" width={size} height={size} style={{ display: 'block', flex: '0 0 auto', ...style }} aria-hidden>
      <circle r="21" fill="#171a24" stroke={r} strokeWidth="3.2" />
      <EmblemGlyph k={k} />
    </svg>
  );
});

const WingPair = ({ cx, cy, w }: { cx: number; cy: number; w: number }) => {
  const s = w / 100;
  return (
    <g transform={`translate(${cx - w / 2} ${cy - 37.5 * s}) scale(${s})`}>
      {[0, 1].map((i) => (
        <g key={i} transform={i ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M37 30C31 9 13 1 0 6c6 6 6 12 2 18 7 2 9 8 5 14 8 0 11 6 8 14 9-4 15-4 22-6z" fill="#EBDDB0" />
          <path d="M33 31C26 17 14 9 4 9M30 39C23 31 14 27 8 27M29 47C23 42 17 40 13 40" fill="none" stroke="#CDBB88" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
};
const CrownShape = ({ cx, y, w }: { cx: number; y: number; w: number }) => {
  const s = w / 24;
  return (
    <g transform={`translate(${cx - w / 2} ${y}) scale(${s})`}>
      <path d="M1.5 13.2L2.6 2.6l5.2 4.6L12 .8l4.2 6.4 5.2-4.6 1.1 10.6z" fill="#F2B01E" />
      <path d="M1.5 13.2L2.6 2.6l1.6 1.4-.4 9.2z" fill="#D99A12" />
      <circle cx="12" cy="9" r="1.55" fill="#E2392B" />
    </g>
  );
};

// Badge pita (daftar, header, tingkat): lingkaran emblem + pita tag menunjuk ke kanan.
export const ClanRibbon = memo(function ClanRibbon({ emblem, color, tag, level, height = 40, style, animate = false }: { emblem: number; color: number; tag: string; level: number; height?: number; style?: CSSProperties; animate?: boolean }) {
  const c = CLAN_COLORS[((color % CLAN_COLORS.length) + CLAN_COLORS.length) % CLAN_COLORS.length];
  const t = tierOf(level);
  const gid = useId().replace(/:/g, '');
  const label = (tag || '').toUpperCase().slice(0, 4);
  const W = 190, H = 70;
  // Bentuk pita ikut tingkat: polos = ujung miring, sayap = ujung bergerigi + kilau, mahkota/halo = ujung panah
  const band = t.crown ? '40,24 160,24 184,42 160,60 40,60' : t.wings ? '40,24 160,24 166,28 160,32 166,36 160,40 166,44 160,48 166,52 160,56 166,60 40,60' : '40,24 170,24 152,60 40,60';
  const bandFill = t.crown ? `url(#g${gid})` : `url(#h${gid})`;
  const labelX = t.crown ? 106 : t.wings ? 106 : 98;
  return (
    <svg viewBox={`-30 0 ${W + 30} ${H}`} height={height} width={(height * (W + 30)) / H} style={{ display: 'block', flex: '0 0 auto', overflow: 'visible', ...style }} aria-hidden>
      <defs>
        <linearGradient id={'g' + gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.light} stopOpacity=".55" /><stop offset=".45" stopColor={c.main} /><stop offset="1" stopColor={c.main} />
        </linearGradient>
        <linearGradient id={'h' + gid} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={c.dark} /><stop offset=".5" stopColor={c.main} /><stop offset="1" stopColor={c.light} />
        </linearGradient>
        {animate && (
          <>
            <clipPath id={'k' + gid}><polygon points={band} /></clipPath>
            <linearGradient id={'s' + gid} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".65" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </>
        )}
      </defs>
      {t.wings && <WingPair cx={36} cy={42} w={104} />}
      <polygon points={band} fill={bandFill} stroke={c.light} strokeWidth="2" strokeLinejoin="round" />
      {animate && (
        <g clipPath={`url(#k${gid})`}>
          <rect className="clan-shine" x="20" y="22" width="46" height="40" fill={`url(#s${gid})`} />
        </g>
      )}
      {t.halo && <polygon points="168,36 176,42 168,48 164,42" fill="#ffd66b" />}
      {t.wings && <path d="M70 27l1.6 4.4 4.4 1.6-4.4 1.6L70 39l-1.6-4.4L64 33l4.4-1.6z" fill="#fff" opacity=".9" />}
      <text x={labelX} y="49" textAnchor="middle" fontSize="19" fontWeight="900" fill="#fff" style={{ letterSpacing: 0.5 }}>{label}</text>
      <g transform="translate(36 42)">
        {animate && <circle className="clan-glow" r="30" fill="none" stroke={c.light} strokeWidth="3" />}
        <circle r="26" fill={c.dark} stroke={c.light} strokeWidth="4" />
        <g transform="scale(1.05)"><EmblemGlyph k={emblem} /></g>
      </g>
      {t.halo && <ellipse cx="36" cy="6" rx="15" ry="4.5" fill="none" stroke="#ffd66b" strokeWidth="2.6" />}
      {t.crown && <CrownShape cx={36} y={t.halo ? 8 : 2} w={30} />}
    </svg>
  );
});

// Medali besar (podium Clan Teratas): lingkaran emblem + sayap + mahkota, tanpa pita.
export const ClanMedal = memo(function ClanMedal({ emblem, color, level, size = 110, forceTier, noWings, wingScale = 1, crownScale = 1, crownY }: { emblem: number; color: number; level: number; size?: number; forceTier?: boolean; noWings?: boolean; wingScale?: number; crownScale?: number; crownY?: number }) {
  const c = CLAN_COLORS[((color % CLAN_COLORS.length) + CLAN_COLORS.length) % CLAN_COLORS.length];
  const real = tierOf(level);
  const t = forceTier ? { ...tierOf(999), halo: real.halo } : real;
  return (
    <svg viewBox="0 0 120 110" width={size} height={(size * 110) / 120} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
      {t.wings && !noWings && <WingPair cx={60} cy={62} w={118 * wingScale} />}
      <g transform="translate(60 62)">
        <circle r="34" fill={c.dark} stroke={c.light} strokeWidth="5" />
        <g transform="scale(1.4)"><EmblemGlyph k={emblem} /></g>
      </g>
      {t.halo && <ellipse cx="60" cy="9" rx="20" ry="5.5" fill="none" stroke="#ffd66b" strokeWidth="3" />}
      {t.crown && <CrownShape cx={60} y={crownY ?? (t.halo ? 10 : 4)} w={44 * crownScale} />}
    </svg>
  );
});
