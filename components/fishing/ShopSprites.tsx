'use client';

import type { ReactElement } from 'react';

// Sprite piksel kecil untuk item Toko. '.' = transparan, huruf lain diambil dari palet.
type Pal = Record<string, string>;

export function Px({ g, pal, size }: { g: string[]; pal: Pal; size: number }) {
  const h = g.length;
  const w = Math.max(...g.map((r) => r.length));
  const rects: ReactElement[] = [];
  g.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (c) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.04" height="1.04" fill={c} />);
    }
  });
  return (
    <svg width={(size * w) / h} height={size} viewBox={`0 0 ${w} ${h}`} aria-hidden shapeRendering="crispEdges" style={{ flex: 'none', display: 'block' }}>
      {rects}
    </svg>
  );
}

const NIGHT: string[] = [
  '.....K..K.....',
  '..KKGLNNLGKK..',
  '.KBBKGDDGKBBK.',
  'KCBKDNccNDKBCK',
  'KKKDNNCCNNDKKK',
  '.KGLDNCCNDLGK.',
  'CWKNDGccGDNKWC',
  'NWWKLDNNDLKWWN',
  'NNKGLNNNNLGKNN',
  '.KGDLNNNNLDGK.',
  '.KLNKDNNDKNLK.',
  '.KGGKNNNNKGGK.',
  '..KKGDKKDGKK..',
  '...KNDKKDNK...',
  '..KLNDKKDNLK..',
  '..KKKKKKKKKK..',
];
const NIGHT_P: Pal = { K: '#000000', D: '#0e131e', N: '#1c2331', S: '#334354', L: '#455061', G: '#6c849c', B: '#387f9e', C: '#35e6ff', c: '#bff6ff', W: '#e6f4ff' };

const FLAME: string[] = [
  '......K..K......',
  '....KKKWWKKK....',
  '...KWWWNNWWWK...',
  '..KgwWGDDGWwgK..',
  '.KKkWWGllGWWkKK.',
  '.KNNWWgDDgWWNNK.',
  '..KWWWgNNgWWWK..',
  '..KWWWgNNgWWWK..',
  '.KWWWWgNNgWWWWK.',
  '.KWWRRgNNgRRWWK.',
  'KWRJRRKNNKRRJRWK',
  'KRJJRRKKKKRRJJRK',
  'KRJRRRCKKCRRRJRK',
  'KRRRRRCKKCRRRRRK',
  'CCCKKKKKKKKKKCCC',
  '..KKKKKKKKKKKK..',
];
const FLAME_P: Pal = { K: '#000000', W: '#f4f1ea', w: '#e4e0d2', g: '#b9bcb8', G: '#7b8a63', D: '#4a5d40', l: '#9aae78', N: '#2d3550', k: '#1a1d2e', R: '#e8402a', J: '#ff8a2a', C: '#8a2a2a', M: '#3a4258' };

const STAR: string[] = [
  '.....y.....',
  '....yYy....',
  '....yYy....',
  'yyyyyYyyyyy',
  'yYYYYwYYYYy',
  '.yYYYYYYYy.',
  '..yYYYYYy..',
  '..yYYYYYy..',
  '.yYYyyyYYy.',
  '.yYy...yYy.',
  'yy.......yy',
];
const STAR_P: Pal = { Y: '#ffd23a', y: '#c98a00', w: '#fff3a8' };

const SQUID: string[] = [
  '...PPPP...',
  '..PPPPPP..',
  '.PPPPPPPP.',
  '.PwkPPwkP.',
  '.PPPPPPPP.',
  '.pPPPPPPp.',
  '..pPPPPp..',
  '..P.P.P.P.',
  '..P.P.P.P.',
  '.P..P.P..P',
];
const SQUID_P: Pal = { P: '#ff8fb0', p: '#d9608a', w: '#ffffff', k: '#222030' };

const GLOW: string[] = [
  '...rrrr...',
  '..rRRRRr..',
  '..rRwRRr..',
  '..yyyyyy..',
  '..wwwwww..',
  '..wwwwww..',
  '....kk....',
  '...k..k...',
  '...kkkk...',
];
const GLOW_P: Pal = { r: '#8a1d1d', R: '#e03a3a', w: '#f3efe4', y: '#f5c33a', k: '#3a3f4d' };

const CRICKET: string[] = [
  'y.......y.',
  '.y.....y..',
  '..yYYYy...',
  '.yYwYYYy..',
  'yYYYYYYYy.',
  '.yyyyyyy..',
  'y.y.y.y.y.',
];
const CRICKET_P: Pal = { Y: '#ffd23a', y: '#9a6a00', w: '#fff3a8' };

const WORM: string[] = [
  '...........',
  '..rrr......',
  '.rRRRr.rr..',
  'rR..rRRRRr.',
  'rr...rrrrr.',
];
const WORM_P: Pal = { R: '#e58a8a', r: '#b45a5a' };

const SHRIMP: string[] = [
  '..OOOO....',
  '.OoOOOOo..',
  'OoKwOOOOo.',
  'OO..OOOOO.',
  '.O..OoOOo.',
  '....OO.OO.',
];
const SHRIMP_P: Pal = { O: '#ff8a4a', o: '#d9602a', K: '#222030', w: '#ffffff' };

const GEM: string[] = [
  '..PPPPPP..',
  '.PpPPPPpP.',
  'PPPPPPPPPP',
  '.PPPPPPPP.',
  '..PPPPPP..',
  '...dPPd...',
  '....dd....',
];
const GEM_P: Pal = { P: '#d23fe6', p: '#f08cff', d: '#a51ec0' };

const CRYSTAL: string[] = [
  '...pPPp...',
  '..pPPPPp..',
  '.pPPwPPPp.',
  '.PPwPPPPP.',
  '.PPPPPPPd.',
  '.PPPPPPdd.',
  '..PPPPdd..',
  '..PPPPdd..',
  '...PPdd...',
  '....dd....',
];
const CRYSTAL_P: Pal = { P: '#4db8ff', p: '#b8e6ff', w: '#ffffff', d: '#1f78c8' };

const TICKET: string[] = [
  '.yyyyyyyyy.',
  'yYYYYYYYYYy',
  'yYYYYrYYYYy',
  'yYYYrrrYYYy',
  'yYYYYrYYYYy',
  '.yyyyyyyyy.',
];
const TICKET_P: Pal = { y: '#b87a10', Y: '#ffc83a', r: '#e03a3a' };

const CHEST: string[] = [
  '..SSSSSSSSSS..',
  '.SLLLLLLLLLLS.',
  '.SLsLLLLLLsLS.',
  '.SSSSSSSSSSSS.',
  '.SbbbbPPbbbbS.',
  '.SbbbbPPbbbbS.',
  '.SbsbbbbbbsbS.',
  '.SbbbbbbbbbbS.',
  '.SSSSSSSSSSSS.',
];
const CHEST_P: Pal = { S: '#8e9ab5', L: '#6b7690', s: '#aab4cc', b: '#454d63', P: '#ff5fb0' };

const AQUA: string[] = [
  '.WWWWWWWWWWWW.',
  'WbbbbbbbbbbbbW',
  'WbbBbbbbbbBbbW',
  'WbbbbbbbOObbbW',
  'WbbbbbbOoOObbW',
  'WbbbbbbbOObbbW',
  'WsssssssssssW.',
  '.WWWWWWWWWWWW.',
];
const TKJ_P: Pal = { W: '#a9652a', b: '#5ec8e6', B: '#bff3ff', O: '#ff9a3a', o: '#d96a1a', s: '#f1e4c4' };
const KOLAMES_P: Pal = { W: '#7aa9d6', b: '#cfeeff', B: '#ffffff', O: '#ff9a3a', o: '#d96a1a', s: '#e8f6ff' };
const AKULILIN_P: Pal = { W: '#8a4a2a', b: '#7ab8d8', B: '#d8f0ff', O: '#ffd23a', o: '#e0881a', s: '#d9a35a' };

export type SpriteKey = 'night' | 'flame' | 'star' | 'squid' | 'glow' | 'cricket' | 'worm' | 'shrimp' | 'gem' | 'chest' | 'crystal' | 'ticket'
  | 'lonceng' | 'kado' | 'matagula' | 'rusa' | 'tanduk' | 'karung' | 'hidung' | 'tkj' | 'kolames' | 'akulilin';
const SPRITES: Partial<Record<SpriteKey, [string[], Pal]>> = {
  tkj: [AQUA, TKJ_P], kolames: [AQUA, KOLAMES_P], akulilin: [AQUA, AKULILIN_P],
  night: [NIGHT, NIGHT_P], flame: [FLAME, FLAME_P], star: [STAR, STAR_P], squid: [SQUID, SQUID_P], glow: [GLOW, GLOW_P],
  cricket: [CRICKET, CRICKET_P], worm: [WORM, WORM_P], shrimp: [SHRIMP, SHRIMP_P], gem: [GEM, GEM_P], chest: [CHEST, CHEST_P], crystal: [CRYSTAL, CRYSTAL_P], ticket: [TICKET, TICKET_P],
};

// Sprite item gacha pakai gambar piksel asli (public/shop/*.png), samain dengan referensi.
const IMG: Partial<Record<SpriteKey, string>> = {
  star: '/shop/star.png', squid: '/shop/squid.png', glow: '/shop/glow.png',
  cricket: '/shop/cricket.png', worm: '/shop/worm.png', shrimp: '/shop/shrimp.png', crystal: '/shop/crystal.png',
  lonceng: '/shop/lonceng.png', kado: '/shop/kurirkado.png', matagula: '/shop/matagula.png', rusa: '/shop/rusa.png', tanduk: '/shop/tanduk.png', karung: '/shop/karung.png', hidung: '/shop/hidung.png',
};

export function Sprite({ k, size }: { k: SpriteKey; size: number }) {
  const src = IMG[k];
  if (src) return <img src={src} alt="" draggable={false} style={{ height: size, width: 'auto', display: 'block', flex: 'none', userSelect: 'none' }} />;
  const sp = SPRITES[k];
  if (!sp) return null;
  return <Px g={sp[0]} pal={sp[1]} size={size} />;
}
