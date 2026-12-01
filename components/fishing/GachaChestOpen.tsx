'use client';

// Animasi buka gacha (dipakai semua gacha di Mancing), mengikuti video referensi:
// peti bergetar -> tutup terbuka + sinar -> kartu telungkup dibagi + konfeti -> kartu dibuka satu per satu (kiri ke kanan)
// -> kartu Epic ke atas di-zoom ke tengah -> semua hasil + tombol Tutup / Buka lagi. Maksimal 5 kartu.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

type Stage = 'shake' | 'open' | 'cards' | 'done';

export interface ChestItem {
  key: string;
  name: string;
  label: string;                 // teks rarity pada pil
  color: string;                 // warna rarity
  rank: number;                  // makin besar makin langka (dipakai buat cari yang terbaik)
  zoom: boolean;                 // true = kartu di-zoom ke tengah (Epic ke atas)
  rainbow?: boolean;             // true = border pelangi (Legendary / Mythic)
  isNew?: boolean;               // lencana "Baru"
  note?: ReactNode;              // teks kecil di bawah pil (Dobel +10, ×10, dst.)
  icon: (size: number) => ReactNode;
}

export interface ChestColors { body: string; lid: string; bow?: string }
export const CHEST_PURPLE: ChestColors = { body: '#a23fc4', lid: '#c25be0', bow: '#f59ad0' };

const BAND = '#f0b83a';
const BAND_L = '#ffe08a';

export function ChestArt({ size, open, glow, colors = CHEST_PURPLE }: { size: number; open: boolean; glow: string; colors?: ChestColors }) {
  const bow = colors.bow ?? '#f59ad0';
  return (
    <svg width={size} height={size * 0.9} viewBox="0 0 32 29" aria-hidden shapeRendering="crispEdges" style={{ flex: 'none', overflow: 'visible' }}>
      <rect x="3" y="12" width="26" height="15" fill={colors.body} />
      {open && <rect x="4" y="12" width="24" height="3" fill={glow} />}
      <rect x="3" y="12" width="26" height="2" fill="#00000033" />
      <rect x="5" y="12" width="4" height="15" fill={BAND} />
      <rect x="23" y="12" width="4" height="15" fill={BAND} />
      <rect x="5" y="12" width="1" height="15" fill={BAND_L} />
      <rect x="23" y="12" width="1" height="15" fill={BAND_L} />
      <rect x="14" y="11" width="4" height="6" fill={BAND} />
      <rect x="15" y="12.5" width="2" height="3" fill="#5ee7ff" />
      <rect x="15" y="12.5" width="1" height="1" fill="#e8fcff" />
      <rect x="3" y="25" width="26" height="2" fill="#00000040" />
      <g style={{ transformBox: 'fill-box', transformOrigin: '50% 100%', animation: open ? 'gcLid .55s cubic-bezier(.2,1.7,.4,1) forwards' : 'none' }}>
        <rect x="3" y="4" width="26" height="9" rx="2" fill={colors.lid} />
        <rect x="3" y="4" width="26" height="2" rx="1" fill="#ffffff30" />
        <rect x="5" y="4" width="4" height="9" fill={BAND} />
        <rect x="23" y="4" width="4" height="9" fill={BAND} />
        <rect x="5" y="4" width="1" height="9" fill={BAND_L} />
        <rect x="23" y="4" width="1" height="9" fill={BAND_L} />
        <rect x="3" y="11" width="26" height="2" fill="#00000033" />
        <rect x="9" y="1" width="6" height="5" fill={bow} />
        <rect x="17" y="1" width="6" height="5" fill={bow} />
        <rect x="9" y="1" width="6" height="1" fill="#ffffff66" />
        <rect x="17" y="1" width="6" height="1" fill="#ffffff66" />
        <rect x="14" y="2" width="4" height="5" fill="#d96aa8" />
      </g>
    </svg>
  );
}


export default function GachaChestOpen({ items, chest = CHEST_PURPLE, px, font, onClose, onAgain }: {
  items: ChestItem[]; chest?: ChestColors; px: (n: number) => number; font: string; onClose: () => void; onAgain?: () => void;
}) {
  const single = items.length === 1;
  const best = useMemo(() => items.reduce((b, it) => (it.rank > b.rank ? it : b), items[0]), [items]);
  const glow = best.color;

  const [stage, setStage] = useState<Stage>('shake');
  const [flipped, setFlipped] = useState<boolean[]>(() => items.map(() => false));
  const [focus, setFocus] = useState<number | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const ids: number[] = [];
    const T = (fn: () => void, ms: number) => ids.push(window.setTimeout(fn, ms));
    const flip = (i: number) => setFlipped((f) => { const n = f.slice(); n[i] = true; return n; });
    T(() => setStage('open'), 1050);
    T(() => setStage('cards'), 1800);
    let at = 2600;
    if (single) {
      T(() => flip(0), at);
      at += 750;
    } else {
      // kartu biasa dibuka dulu dari kiri ke kanan, yang Epic ke atas ditahan buat di-zoom
      items.forEach((it, i) => { if (!it.zoom) { T(() => flip(i), at); at += 380; } });
      items.forEach((it, i) => {
        if (!it.zoom) return;
        at += 250;
        T(() => setFocus(i), at);
        T(() => flip(i), at + 700);
        at += 700 + 1500;
        T(() => setFocus(null), at);
        at += 350;
      });
      at += 150;
    }
    T(() => setStage('done'), at);
    timers.current = ids;
    return () => ids.forEach((t) => clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skip = () => {
    timers.current.forEach((t) => clearTimeout(t));
    setFlipped(items.map(() => true));
    setFocus(null);
    setStage('done');
  };

  const cy = '46%';
  const rays: CSSProperties = {
    position: 'absolute', left: '50%', top: cy, width: px(2200), height: px(2200), marginLeft: -px(1100), marginTop: -px(1100), borderRadius: '50%',
    background: 'repeating-conic-gradient(from 0deg, rgba(255,255,255,.075) 0deg 14deg, transparent 14deg 28deg)',
    pointerEvents: 'none',
  };
  const topBorder = 'linear-gradient(180deg,#14233f,#0b1426) padding-box, linear-gradient(90deg,#fcd34d,#f472b6,#7dd3fc,#fcd34d) border-box';

  const card = (it: ChestItem, i: number, s: number, deal: boolean) => {
    const up = flipped[i];
    const face: CSSProperties = { position: 'absolute', inset: 0, boxSizing: 'border-box', borderRadius: px(16 * s), overflow: 'hidden', backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' };
    return (
      <div key={'c' + i} style={{ position: 'relative', flex: 'none', width: px(112 * s), height: px(150 * s), perspective: px(900), animation: deal ? `gcDeal .45s cubic-bezier(.2,1.3,.4,1) ${i * 0.09}s both` : undefined }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', transformStyle: 'preserve-3d', transition: 'transform .5s cubic-bezier(.3,1.25,.5,1)', transform: up ? 'rotateY(180deg)' : 'none' }}>
          {/* punggung kartu */}
          <div style={{ ...face, border: `${px(3 * s)}px solid #e9c46a`, background: `repeating-linear-gradient(135deg, #1b4390 0 ${px(6)}px, #214da2 ${px(6)}px ${px(12)}px)`, boxShadow: `0 ${px(4 * s)}px 0 rgba(0,0,0,.35)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ChestArt size={px(46 * s)} open={false} glow={it.color} colors={chest} />
          </div>
          {/* muka kartu */}
          <div style={{
            ...face, transform: 'rotateY(180deg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: px(3 * s), padding: `${px(8 * s)}px ${px(4 * s)}px`,
            border: `${px(3 * s)}px solid ${it.rainbow ? 'transparent' : it.color}`,
            background: it.rainbow ? topBorder : 'linear-gradient(180deg,#14233f,#0b1426)', backgroundSize: it.rainbow ? '100% 100%, 200% 100%' : undefined,
            boxShadow: `0 ${px(5 * s)}px 0 rgba(0,0,0,.35), 0 0 ${px(22 * s)}px ${it.color}66`,
          }}>
            {up && <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(100deg, transparent 35%, rgba(255,255,255,.3) 50%, transparent 65%)', animation: 'gcShine .9s ease-out .25s both' }} />}
            <div style={{ height: px(70 * s), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{it.icon(px(62 * s))}</div>
            <div style={{ fontSize: px(12.5 * s), fontWeight: 800, lineHeight: 1.1, minHeight: px(28 * s), display: 'flex', alignItems: 'center', textAlign: 'center', color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,.7)' }}>{it.name}</div>
            <span style={{ background: it.color, color: '#10182b', fontWeight: 800, fontSize: px(11 * s), borderRadius: 99, padding: `${px(1.5 * s)}px ${px(12 * s)}px` }}>{it.label}</span>
            <div style={{ fontSize: px(11 * s), fontWeight: 800, lineHeight: 1.1, minHeight: px(13 * s), textAlign: 'center', color: 'rgba(255,255,255,.78)' }}>{it.note}</div>
          </div>
        </div>
        {up && it.isNew && (
          <span style={{ position: 'absolute', top: -px(9 * s), right: -px(6 * s), background: '#2f9a4a', color: '#fff', fontWeight: 800, fontSize: px(12 * s), borderRadius: 99, padding: `${px(1 * s)}px ${px(11 * s)}px`, boxShadow: '0 2px 0 #1d6a30', animation: 'gcPop .35s cubic-bezier(.2,1.5,.4,1) .3s both', zIndex: 2 }}>Baru</span>
        )}
      </div>
    );
  };

  const btn = (bg: string, edge: string, color: string): CSSProperties => ({
    border: 0, background: bg, boxShadow: `0 ${px(4)}px 0 ${edge}`, color, fontFamily: font, fontWeight: 800, fontSize: px(17), borderRadius: px(12), padding: `${px(10)}px ${px(34)}px`, cursor: 'pointer',
  });

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40, overflow: 'hidden', background: 'radial-gradient(circle at 50% 46%, #2a63c4 0%, #174093 52%, #0c2459 100%)', fontFamily: font }}>
      <style>{`
        @keyframes gcRays{to{transform:rotate(360deg)}}
        @keyframes gcChestShake{0%{transform:translate(0,0) rotate(0)}10%{transform:translate(${px(-1)}px,0) rotate(-1.5deg)}20%{transform:translate(${px(1)}px,0) rotate(1.5deg)}30%{transform:translate(${px(-2)}px,0) rotate(-2.5deg)}40%{transform:translate(${px(2)}px,0) rotate(2.5deg)}50%{transform:translate(${px(-3)}px,0) rotate(-4deg)}60%{transform:translate(${px(3)}px,0) rotate(4deg)}70%{transform:translate(${px(-4)}px,${px(-3)}px) rotate(-5deg)}80%{transform:translate(${px(4)}px,${px(-3)}px) rotate(5deg)}90%{transform:translate(${px(-5)}px,${px(-5)}px) rotate(-6deg)}100%{transform:translate(0,${px(-4)}px) rotate(0) scale(1.06)}}
        @keyframes gcLeak{0%{opacity:0}100%{opacity:1}}
        @keyframes gcLid{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(-6px) rotate(-16deg)}}
        @keyframes gcBeam{0%{transform:scaleY(0);opacity:0}40%{opacity:1}100%{transform:scaleY(1);opacity:.9}}
        @keyframes gcSpark{0%{transform:translateY(0) scale(.4);opacity:0}30%{opacity:1}100%{transform:translateY(${px(-60)}px) scale(1);opacity:0}}
        @keyframes gcDeal{0%{transform:translateY(${px(50)}px) scale(.5);opacity:0}100%{transform:none;opacity:1}}
        @keyframes gcZoom{0%{transform:scale(.55);opacity:0}100%{transform:scale(1);opacity:1}}
        @keyframes gcPop{0%{transform:scale(.4);opacity:0}100%{transform:scale(1);opacity:1}}
        @keyframes gcShine{0%{transform:translateX(-120%)}100%{transform:translateX(220%)}}
        @keyframes gcBorder{to{background-position:200% 0}}
        @keyframes gcFall{0%{top:-6%;opacity:1}100%{top:106%;opacity:1}}
        @keyframes gcFadeIn{0%{opacity:0;transform:translateY(${px(8)}px)}100%{opacity:1;transform:none}}
      `}</style>

      <div style={rays} />

      {(stage === 'shake' || stage === 'open') && (
        <div style={{ position: 'absolute', left: '50%', top: cy, transform: 'translate(-50%,-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(16) }}>
          <div style={{ position: 'relative', width: px(170), height: px(170) * 0.9 }}>
            {stage === 'open' && (
              <>
                <div style={{ position: 'absolute', left: '50%', bottom: '58%', width: px(150), height: px(340), marginLeft: -px(75), transformOrigin: '50% 100%', clipPath: 'polygon(36% 100%, 64% 100%, 100% 0, 0 0)', background: `linear-gradient(0deg, #fff 0%, ${glow} 38%, ${glow}00 100%)`, animation: 'gcBeam .5s ease-out forwards', pointerEvents: 'none' }} />
                {[[-18, -6], [108, -10], [4, -30], [88, -34]].map(([l, t], i) => (
                  <span key={i} style={{ position: 'absolute', left: `${l}%`, top: `${t}%`, fontSize: px(18), color: '#fff', textShadow: `0 0 ${px(8)}px ${glow}`, animation: `gcSpark 1.1s ease-out ${i * 0.12}s both`, pointerEvents: 'none' }}>✦</span>
                ))}
              </>
            )}
            <div style={{ position: 'relative', animation: stage === 'shake' ? 'gcChestShake 1.05s ease-in forwards' : 'none', filter: 'none' }}>
              {stage === 'shake' && <div style={{ position: 'absolute', left: '8%', right: '8%', top: '36%', height: px(6), borderRadius: 99, background: glow, boxShadow: `0 0 ${px(18)}px ${glow}`, opacity: 0, animation: 'gcLeak 1s ease-in forwards', pointerEvents: 'none' }} />}
              <ChestArt size={px(170)} open={stage === 'open'} glow={glow} colors={chest} />
            </div>
          </div>
        </div>
      )}

      {(stage === 'cards' || stage === 'done') && (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: cy, transform: 'translateY(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(30) }}>
            <div style={{ display: 'flex', flexWrap: items.length > 5 ? 'wrap' : 'nowrap', rowGap: px(10), justifyContent: 'center', alignItems: 'center', gap: px(10), padding: `0 ${px(12)}px`, opacity: focus !== null ? 0.28 : 1, transition: 'opacity .3s' }}>
              {items.map((it, i) => card(it, i, single ? 1.9 : items.length > 5 ? 0.8 : 1, true))}
            </div>
            <div style={{ display: 'flex', gap: px(14), opacity: stage === 'done' ? 1 : 0, pointerEvents: stage === 'done' ? 'auto' : 'none', animation: stage === 'done' ? 'gcFadeIn .35s ease-out both' : undefined }}>
              <button onClick={onClose} style={btn('linear-gradient(180deg,#fbf8f1,#e7e1d3)', '#a79f8d', '#3a2f22')}>Tutup</button>
              {onAgain && <button onClick={onAgain} style={btn('linear-gradient(180deg,#ffd45a,#f5a623)', '#b9740c', '#5a3200')}>{`Buka lagi ${items.length}×`}</button>}
            </div>
          </div>

          {!single && focus !== null && (
            <div style={{ position: 'absolute', left: 0, right: 0, top: cy, transform: 'translateY(-50%)', display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 5 }}>
              <div key={'f' + focus} style={{ position: 'relative', animation: 'gcZoom .4s cubic-bezier(.2,1.3,.4,1) both' }}>
                <div style={{ position: 'absolute', left: '50%', top: '50%', width: px(360), height: px(360), marginLeft: -px(180), marginTop: -px(180), borderRadius: '50%', background: `radial-gradient(circle, ${items[focus].color}66 0%, transparent 66%)` }} />
                {card(items[focus], focus, 1.9, false)}
              </div>
            </div>
          )}

        </>
      )}

      {stage !== 'done' && (
        <button onClick={skip} style={{ position: 'absolute', right: px(20), bottom: px(18), zIndex: 10, border: `${px(2)}px solid rgba(255,255,255,.35)`, background: 'rgba(30,50,95,.78)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: px(15), borderRadius: px(12), padding: `${px(8)}px ${px(22)}px`, boxShadow: `0 ${px(3)}px 0 rgba(0,0,0,.35)`, cursor: 'pointer' }}>Lewati</button>
      )}
    </div>
  );
}
