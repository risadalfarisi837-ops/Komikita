'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { getFirebase } from '@/lib/firebase-client';
import { watchBalance } from '@/lib/gifts';
import { primeGameFullscreen } from '@/components/GameMode';

// Font mirip desain acuan (geometris, tebal)

// 1u = 1% lebar layar (maks. selebar kolom 448px) → seluruh tata letak ikut mengecil/membesar
const U = (n: number) => `calc(var(--u) * ${n})`;

// ---------- latar: bintang & garis melayang (deterministik, server = klien) ----------
const rng = (seed: number) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const STAR_COLORS = ['#5aa9e6', '#e0b84c', '#8fb7d9', '#6c7a99'];
const STARS = (() => {
  const r = rng(20260);
  return Array.from({ length: 60 }, (_, i) => {
    const k = r() < 0.2 ? 'plus' : r() < 0.22 ? 'ring' : 'dot';
    return { g: i % 3, x: r() * 100, y: r() * 100, k, z: k === 'plus' ? 2.5 + r() * 2.5 : k === 'ring' ? 1.6 + r() * 1.2 : 0.8 + r() * 1.4, c: STAR_COLORS[Math.floor(r() * 4)] };
  });
})();
const DASHES = (() => {
  const r = rng(777);
  return Array.from({ length: 14 }, (_, i) => ({ g: i % 2, x: r() * 100, y: r() * 100, len: 4 + r() * 7, rot: (r() < 0.5 ? 40 : 130) + r() * 30, c: STAR_COLORS[Math.floor(r() * 4)], o: 0.25 + r() * 0.4 }));
})();

// Bintang dikelompokkan jadi 3 lapisan (bukan 64 elemen beranimasi) → jauh lebih ringan
const StarLayer = memo(function StarLayer({ g }: { g: number }) {
  return (
    <div className={'k-sl k-sl' + g}>
      {STARS.filter((s) => s.g === g).map((s, i) => (
        <span key={i} style={{ position: 'absolute', left: s.x + '%', top: s.y + '%', width: U(s.z), height: U(s.z), color: s.c }}>
          {s.k === 'plus' ? (<><i style={{ position: 'absolute', left: 0, right: 0, top: '50%', height: 1, background: 'currentColor' }} /><i style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1, background: 'currentColor' }} /></>)
            : <i style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: s.k === 'dot' ? 'currentColor' : 'transparent', border: s.k === 'ring' ? '1.5px solid currentColor' : 'none', opacity: 0.8 }} />}
        </span>
      ))}
    </div>
  );
});
const DashLayer = memo(function DashLayer({ g }: { g: number }) {
  return (
    <div className={'k-dl k-dr' + (g + 1)}>
      {DASHES.filter((d) => d.g === g).map((d, i) => (
        <i key={i} style={{ position: 'absolute', left: d.x + '%', top: d.y + '%', width: U(d.len), height: 1, background: `linear-gradient(90deg, transparent, ${d.c})`, opacity: d.o, transform: `rotate(${d.rot}deg)`, transformOrigin: '0 50%' }} />
      ))}
    </div>
  );
});

// ---------- ilustrasi beranimasi ----------
// Tiap bagian yang bergerak = 1 lapisan HTML sendiri (transform/opacity saja) → jalan di GPU, tidak repaint SVG tiap frame.
const Layer = ({ cls, children, style }: { cls?: string; children: ReactNode; style?: CSSProperties }) => (
  <div className={'k-l' + (cls ? ' ' + cls : '')} style={style}>{children}</div>
);
const Sparkle = ({ x, y, size, d, vb }: { x: number; y: number; size: number; d: number; vb: number }) => (
  <div className="k-tw" style={{ position: 'absolute', left: ((x - size) / vb) * 100 + '%', top: ((y - size) / vb) * 100 + '%', width: ((size * 2) / vb) * 100 + '%', height: ((size * 2) / vb) * 100 + '%', animationDelay: d + 's' }}>
    <svg viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`}>
      <path d={`M0 ${-size}C1 ${-size / 4} ${size / 4} -1 ${size} 0 ${size / 4} 1 1 ${size / 4} 0 ${size} -1 ${size / 4} ${-size / 4} 1 ${-size} 0 ${-size / 4} -1 -1 ${-size / 4}Z`} fill="#fff" stroke="#79b7ff" strokeWidth="1" />
    </svg>
  </div>
);

const GachaArt = memo(function GachaArt() {
  const small: [number, number, number, number][] = [[24, 40, 9, 0], [98, 38, 8, 0.7], [30, 92, 9, 1.4], [92, 96, 11, 0.35], [14, 14, 6, 1.1]];
  return (
    <div className="k-art">
      <Layer cls="k-glow"><svg viewBox="0 0 120 120"><defs><radialGradient id="kg-glow"><stop offset="0" stopColor="#bfe3ff" stopOpacity="0.95" /><stop offset="1" stopColor="#5aaeff" stopOpacity="0" /></radialGradient></defs><circle cx="60" cy="60" r="46" fill="url(#kg-glow)" /></svg></Layer>
      <Layer cls="k-spin"><svg viewBox="0 0 120 120"><path d="M60 14C62 42 78 58 106 60 78 62 62 78 60 106 58 78 42 62 14 60 42 58 58 42 60 14Z" fill="none" stroke="#8fd0ff" strokeWidth="1.2" opacity="0.7" /></svg></Layer>
      <Layer cls="k-pulse"><svg viewBox="0 0 120 120"><defs><linearGradient id="kg-star" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#7fc0ff" /></linearGradient></defs><path d="M60 8C63 40 80 57 112 60 80 63 63 80 60 112 57 80 40 63 8 60 40 57 57 40 60 8Z" fill="url(#kg-star)" stroke="#5aaeff" strokeWidth="2" strokeLinejoin="round" /><path d="M60 34C61.5 48 72 58.5 86 60 72 61.5 61.5 72 60 86 58.5 72 48 61.5 34 60 48 58.5 58.5 48 60 34Z" fill="#2f86ff" opacity="0.9" /></svg></Layer>
      {small.map(([x, y, s, d], i) => <Sparkle key={i} x={x} y={y} size={s} d={d} vb={120} />)}
    </div>
  );
});

const ClanArt = memo(function ClanArt() {
  return (
    <div className="k-art">
      <Layer cls="k-shadow"><svg viewBox="0 0 100 100"><ellipse cx="50" cy="90" rx="26" ry="4.5" fill="#000" opacity="0.28" /></svg></Layer>
      <Layer cls="k-bob">
        <svg viewBox="0 0 100 100">
          <path d="M14 46C8 30 20 18 30 20c-2 8 0 16 6 22-6 8-14 10-22 4z" fill="#ebddb0" stroke="#cdbb88" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M86 46C92 30 80 18 70 20c2 8 0 16-6 22 6 8 14 10 22 4z" fill="#ebddb0" stroke="#cdbb88" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M50 14l30 10v26c0 20-13 32-30 40-17-8-30-20-30-40V24z" fill="#2f86f0" stroke="#14305e" strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 14l30 10v26c0 20-13 32-30 40z" fill="#1f63c4" opacity="0.55" />
          <path d="M50 30l5.5 14.5L70 50l-14.5 5.5L50 70l-5.5-14.5L30 50l14.5-5.5z" fill="#f4f7ff" stroke="#14305e" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="50" cy="50" r="3.6" fill="#ffd84d" />
          <path d="M33 14l6-9 6 6 5-9 5 9 6-6 6 9z" fill="#f2b01e" stroke="#b8860b" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      </Layer>
    </div>
  );
});

const FishArt = memo(function FishArt() {
  const bub: [number, number, number][] = [[20, 78, 0], [34, 84, 1.1], [14, 62, 2]];
  return (
    <div className="k-art">
      <Layer cls="k-line"><svg viewBox="0 0 120 90"><path d="M104 -6V40" stroke="#dff7ee" strokeWidth="1.4" /><path d="M104 40v10a5 5 0 01-10 0" stroke="#dff7ee" strokeWidth="2" fill="none" strokeLinecap="round" /></svg></Layer>
      <Layer cls="k-swim">
        <Layer cls="k-tail"><svg viewBox="0 0 120 90"><path d="M30 46C16 30 8 34 6 28c-1 8 1 14 4 18-3 4-5 10-4 18 2-6 10-2 24-18z" fill="#ff8a3d" stroke="#e0631a" strokeWidth="1.2" strokeLinejoin="round" /></svg></Layer>
        <svg viewBox="0 0 120 90" style={{ position: 'absolute', inset: 0 }}>
          <path d="M28 46c6-18 24-26 42-22 16 3 26 14 26 22s-10 20-26 22c-18 3-36-4-42-22z" fill="#fff6ea" stroke="#f0d3b4" strokeWidth="1.4" />
          <path d="M34 36c10-10 28-14 42-6-6 2-10 6-12 10-8-4-18-5-30-4z" fill="#ff8a3d" opacity="0.95" />
          <path d="M70 26c12-1 24 6 26 20-4-3-8-5-12-6 0-6-6-11-14-14z" fill="#ff8a3d" />
          <path d="M52 62c6 6 16 8 24 4-6-1-10-3-14-8z" fill="#ffb27a" />
          <circle cx="84" cy="42" r="6" fill="#fff" stroke="#c9a47a" strokeWidth="1" /><circle cx="85.5" cy="42" r="3.2" fill="#2b2b2b" /><circle cx="86.5" cy="40.8" r="1" fill="#fff" />
          <path d="M95 50c-3 2-6 2-8 1" stroke="#e0631a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </svg>
      </Layer>
      {bub.map(([x, y, d], i) => (
        <div key={i} className="k-bubble" style={{ position: 'absolute', left: ((x - 3) / 120) * 100 + '%', top: (0.125 + (y - 3) / 120) * 100 + '%', width: '5%', aspectRatio: '1', animationDelay: d + 's' }}>
          <svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.6" fill="none" stroke="#c8fff0" strokeWidth="1.3" /></svg>
        </div>
      ))}
    </div>
  );
});

const GemIcon = memo(function GemIcon() {
  // sama persis dengan ikon KomikGem di halaman Gacha
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" style={{ display: 'block' }}>
      <polygon points="6,2 18,2 22,9 12,22 2,9" fill="#3b9cff" />
      <polygon points="6,2 12,9 2,9" fill="#8fd0ff" />
      <polygon points="18,2 22,9 12,9" fill="#5db4ff" />
      <polygon points="2,9 12,9 12,22" fill="#2f7fe0" />
      <polygon points="22,9 12,9 12,22" fill="#1f63c4" />
      <polygon points="6,2 18,2 12,9" fill="#b9e3ff" />
    </svg>
  );
});

const ART_GACHA = <GachaArt />;
const ART_CLAN = <ClanArt />;
const ART_FISH = <FishArt />;
const ART_GEM = <GemIcon />;
const ART_BORDER = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ width: '100%', height: '100%' }}>
    <circle cx="12" cy="12" r="10" /><circle cx="12" cy="9.5" r="3" /><path d="M5.8 18.6c1.3-2.6 3.6-3.9 6.2-3.9s4.9 1.3 6.2 3.9" />
  </svg>
);

// ---------- kartu kaca (menggantikan ubin berlian miring) ----------
// Kartu tegak berbingkai kaca bertinta. Tanpa backdrop-filter (ringan); hidup lewat ilustrasi beranimasi di dalamnya.
const tint = (rgb: string): CSSProperties => ({
  position: 'relative', overflow: 'hidden', width: '100%', textAlign: 'left', color: '#fff', cursor: 'pointer', padding: 0, font: 'inherit',
  borderRadius: U(7),
  background: `linear-gradient(150deg, rgba(${rgb},.82) 0%, rgba(${rgb},.36) 56%, rgba(${rgb},.55) 100%)`,
  border: '1px solid rgba(255,255,255,.28)',
  boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(255,255,255,.06), 0 ${U(2.2)} ${U(6)} rgba(${rgb},.3)`,
});
const SHEEN: CSSProperties = { position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(155deg, rgba(255,255,255,.26) 0%, rgba(255,255,255,.06) 32%, rgba(255,255,255,0) 55%)' };
const TEXT_SH = '0 1px 3px rgba(0,0,0,.4)';

const Card = memo(function Card({ rgb, title, sub, art, artSize, onClick, delay = 0, layout, tag }: {
  rgb: string; title: string; sub?: string; art: ReactNode; artSize: number; onClick: () => void; delay?: number; layout: 'wide' | 'tall'; tag?: string;
}) {
  const wide = layout === 'wide';
  return (
    <div className="k-in-p" style={{ animationDelay: delay + 's' }}>
      <div className="k-press">
        <button type="button" aria-label={title} onClick={onClick} className="k-tile" style={{ ...tint(rgb), display: 'flex', flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: wide ? 'space-between' : 'flex-start', gap: U(wide ? 3 : 1.5), padding: wide ? `${U(5)} ${U(5.5)}` : `${U(5)} ${U(4)} ${U(5.5)}`, minHeight: wide ? U(38) : U(58) }}>
          <span aria-hidden style={SHEEN} />
          <div style={{ position: 'relative', minWidth: 0, flex: wide ? 1 : '0 0 auto', textAlign: wide ? 'left' : 'center', order: wide ? 0 : 1, textShadow: TEXT_SH, marginTop: wide ? 0 : U(1) }}>
            <div style={{ fontWeight: 800, fontSize: U(wide ? 7.4 : 5.8), lineHeight: 1.05 }}>{title}</div>
            {sub && <div style={{ fontWeight: 600, fontSize: U(wide ? 3.5 : 2.9), lineHeight: 1.3, marginTop: U(1.2), opacity: 0.92 }}>{sub}</div>}
            {tag && <span style={{ display: 'inline-block', marginTop: U(2.6), padding: `${U(1)} ${U(3)}`, borderRadius: 99, fontSize: U(3), fontWeight: 800, background: 'rgba(255,255,255,.2)', border: '1px solid rgba(255,255,255,.35)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.4)' }}>{tag}</span>}
          </div>
          <div style={{ position: 'relative', flex: '0 0 auto', width: U(artSize), height: U(artSize), order: wide ? 1 : 0, pointerEvents: 'none' }}>{art}</div>
        </button>
      </div>
    </div>
  );
});

// Semua animasi hanya memakai transform & opacity (di-composite GPU) → tidak ngelag.
const CSS = `
@keyframes kfloat{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-1.6%,0)}}
@keyframes ktwk{0%,100%{opacity:.3}50%{opacity:1}}
@keyframes kspin{to{transform:rotate(360deg)}}
@keyframes kpulse{0%,100%{transform:scale(1)}50%{transform:scale(1.09)}}
@keyframes kglow{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.1)}}
@keyframes ktw2{0%,100%{opacity:.15;transform:scale(.5) rotate(0)}50%{opacity:1;transform:scale(1.15) rotate(25deg)}}
@keyframes kbob{0%,100%{transform:translate3d(0,0,0) scale(1,1)}50%{transform:translate3d(0,-4%,0) scale(1.02,.97)}}
@keyframes kshadow{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.88);opacity:.75}}
@keyframes kblink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes kswim{0%,100%{transform:translate3d(-3%,1%,0) rotate(-2deg)}50%{transform:translate3d(4%,-3%,0) rotate(2deg)}}
@keyframes ktail{0%,100%{transform:rotate(-12deg)}50%{transform:rotate(14deg)}}
@keyframes kline{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}
@keyframes kbubble{0%{transform:translate3d(0,0,0);opacity:0}20%{opacity:.9}100%{transform:translate3d(0,calc(var(--u)*-7),0);opacity:0}}
@keyframes kinl{from{transform:translate3d(-75%,0,0) scale(.9);opacity:0}55%{opacity:1}to{transform:none;opacity:1}}
@keyframes kinr{from{transform:translate3d(75%,0,0) scale(.9);opacity:0}55%{opacity:1}to{transform:none;opacity:1}}
@keyframes kinp{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@keyframes kinf{from{transform:translate3d(0,25%,0) scale(.4);opacity:0}to{transform:none;opacity:1}}
@keyframes kinh{from{transform:translate3d(0,-30%,0);opacity:0}to{transform:none;opacity:1}}
@keyframes kfade{from{opacity:0}to{opacity:1}}
@keyframes kct{from{transform:translate3d(0,8%,0) scale(.82);opacity:0}to{transform:none;opacity:1}}
@keyframes kdr1{from{transform:translate3d(0,0,0)}to{transform:translate3d(calc(var(--u)*-7),calc(var(--u)*9),0)}}
@keyframes kdr2{from{transform:translate3d(0,0,0)}to{transform:translate3d(calc(var(--u)*6),calc(var(--u)*-8),0)}}
.k-art{position:relative;width:100%;height:100%}
.k-l{position:absolute;inset:0;will-change:transform,opacity}
.k-l svg,.k-tw svg,.k-bubble svg{display:block;width:100%;height:100%;overflow:visible}
.k-spin{animation:kspin 14s linear infinite}
.k-pulse{animation:kpulse 2.6s ease-in-out infinite}
.k-glow{animation:kglow 2.6s ease-in-out infinite}
.k-tw{animation:ktw2 2.2s ease-in-out infinite;will-change:transform,opacity}
.k-bob{animation:kbob 1.6s ease-in-out infinite;transform-origin:50% 100%}
.k-shadow{animation:kshadow 1.6s ease-in-out infinite}
.k-blink{animation:kblink 4s infinite;transform-origin:50% 57%}
.k-swim{animation:kswim 3.2s ease-in-out infinite}
.k-tail{animation:ktail .9s ease-in-out infinite;transform-origin:25% 51%}
.k-line{animation:kline 3s ease-in-out infinite;transform-origin:87% 8%}
.k-bubble{animation:kbubble 3s ease-in infinite;will-change:transform,opacity}
.k-float{animation:kfloat 5s ease-in-out infinite;will-change:transform}
.k-sl{position:absolute;inset:0;animation:ktwk 3.4s ease-in-out infinite;will-change:opacity}
.k-sl1{animation-delay:-1.1s}.k-sl2{animation-delay:-2.2s}
.k-dl{position:absolute;inset:0;will-change:transform}
.k-dr1{animation:kdr1 24s ease-in-out infinite alternate}
.k-dr2{animation:kdr2 31s ease-in-out infinite alternate}
.k-in-l,.k-in-r,.k-in-p,.k-in-f{animation-duration:.75s;animation-timing-function:cubic-bezier(.2,.9,.25,1.08);animation-fill-mode:both}
.k-in-l{animation-name:kinl}.k-in-r{animation-name:kinr}.k-in-p{animation-name:kinp}.k-in-f{animation-name:kinf;animation-timing-function:cubic-bezier(.3,1.5,.5,1)}
.k-ct{animation:kct .55s cubic-bezier(.3,1.35,.5,1) both}
.k-head{animation:kinh .45s ease-out both}
.k-bg{animation:kfade .8s ease-out both}
.k-press{transition:transform .18s cubic-bezier(.3,1.5,.5,1)}
.k-press:has(.k-tile:active){transform:scale(.94)}
.k-tile{-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.k-paused *{animation-play-state:paused!important}
@media (prefers-reduced-motion:reduce){.k-root *{animation:none!important}}
`;

export default function KomikStorePage() {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [name, setName] = useState<string>('');
  const [photo, setPhoto] = useState<string>('');
  const [koin, setKoin] = useState<number | null>(null);

  useEffect(() => {
    let stop = false;
    let off: (() => void) | undefined;
    let balOff: (() => void) | null = null;
    getFirebase().then(({ auth, db }: any) => {
      if (stop) return;
      off = auth.onAuthStateChanged(async (u: any) => {
        if (stop) return;
        if (balOff) { balOff(); balOff = null; }
        setName(u?.displayName || '');
        setPhoto(u?.photoURL || '');
        if (!u) { setKoin(null); return; }
        balOff = watchBalance(db, u.uid, (b) => { if (!stop && b.koin !== undefined) setKoin(b.koin); });
        try {
          const v = (await db.ref('users/' + u.uid).get()).val();
          if (stop || !v) return;
          if (typeof v.displayName === 'string' && v.displayName) setName(v.displayName);
          if (typeof v.photoURL === 'string' && v.photoURL) setPhoto(v.photoURL);
          setKoin(typeof v.koin === 'number' ? v.koin : 0);
        } catch {}
      });
    }).catch(() => {});
    return () => { stop = true; if (balOff) balOff(); if (off) off(); };
  }, []);

  // Hentikan semua animasi saat tab/app tidak terlihat (hemat baterai & CPU)
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const f = () => el.classList.toggle('k-paused', document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  // handler stabil supaya <Card> (memo) tidak render ulang tiap data masuk
  const nav = useMemo(() => ({
    profile: () => router.push('/profile'),
    border: () => router.push('/komikstore/avatar-border'),
    gacha: () => router.push('/komikstore/gacha-wallpaper'),
    clan: () => router.push('/komikstore/clan'),
    mancing: () => { primeGameFullscreen(); router.push('/komikstore/mancing'); }, // masuk mode game langsung dari sentuhan ini
  }), [router]);

  const avatar = useMemo(() => (
    photo ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo} alt="" decoding="async" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(255,255,255,0.15)' }} />
    ) : <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Sparkles style={{ width: '50%', height: '50%', opacity: 0.6 }} /></div>
  ), [photo]);

  const first = (name || 'Tamu').split(' ')[0];

  return (
    <div ref={rootRef} className={'k-root fixed inset-0 text-white max-w-md mx-auto  font-mont'} style={{ '--u': 'min(1vw, 4.48px)', background: 'radial-gradient(70% 32% at 10% 4%, rgba(111,92,255,.30), rgba(111,92,255,0) 100%), radial-gradient(60% 30% at 100% 46%, rgba(31,182,201,.18), rgba(31,182,201,0) 100%), radial-gradient(70% 34% at 0% 100%, rgba(255,170,40,.16), rgba(255,170,40,0) 100%), linear-gradient(180deg, #0a0c11 0%, #05070b 70%, #030508 100%)' } as CSSProperties}>
      <style>{CSS}</style>

      {/* latar bintang + garis melayang (diam di layar, tidak ikut scroll) */}
      <div aria-hidden className="k-bg" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        <StarLayer g={0} /><StarLayer g={1} /><StarLayer g={2} />
        <DashLayer g={0} /><DashLayer g={1} />
      </div>

      <div className="absolute inset-0 overflow-y-auto overflow-x-hidden" style={{ overscrollBehavior: 'contain' }}>
        {/* header */}
        <div className="relative flex items-center k-head" style={{ gap: U(4.3), padding: `${U(3.6)} ${U(3.5)} 0` }}>
          <button onClick={() => router.back()} aria-label="Kembali" className="flex items-center justify-center active:scale-90 transition-transform" style={{ width: U(12.5), height: U(12.5), borderRadius: U(4.2), background: 'linear-gradient(145deg, rgba(255,255,255,.16), rgba(255,255,255,.05))', border: '1px solid rgba(255,255,255,.22)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35)' }}>
            <ArrowLeft style={{ width: U(5.2), height: U(5.2) }} />
          </button>
          <h1 className="font-extrabold tracking-tight relative" style={{ fontSize: U(7.8) }}>
            KomikStore<sup style={{ position: 'absolute', top: U(2.8), right: U(-9.7), fontSize: U(3.3), fontWeight: 800, color: '#3fb34f', letterSpacing: 0.5 }}>BETA</sup>
          </h1>
        </div>

        <div className="relative" style={{ padding: `${U(5)} ${U(4)} ${U(12)}`, display: 'flex', flexDirection: 'column', gap: U(3.5) }}>
          {/* profil + saldo */}
          <div className="k-in-p">
            <div className="k-press">
              <button type="button" onClick={nav.profile} className="k-tile" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: U(3.5), padding: `${U(3.2)} ${U(4)}`, borderRadius: U(7), color: '#fff', font: 'inherit', textAlign: 'left', cursor: 'pointer', background: 'linear-gradient(145deg, rgba(255,255,255,.14), rgba(255,255,255,.04) 55%, rgba(255,255,255,.08))', border: '1px solid rgba(255,255,255,.18)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.35), 0 8px 22px rgba(0,0,0,.35)' }}>
                <div style={{ width: U(13), height: U(13), flex: '0 0 auto' }}>{avatar}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: U(4.8), lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{first}</div>
                  <div style={{ fontWeight: 600, fontSize: U(3), opacity: 0.65, marginTop: U(0.8) }}>Lihat profil ›</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: U(2), padding: `${U(1.8)} ${U(3.4)}`, borderRadius: 99, background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.2)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', flex: '0 0 auto' }}>
                  <div style={{ width: U(5.2), height: U(5.2) }}>{ART_GEM}</div>
                  <div style={{ lineHeight: 1.1 }}>
                    <div style={{ fontWeight: 800, fontSize: U(3.9) }}>{koin === null ? '–' : koin.toLocaleString('id-ID')}</div>
                    <div style={{ fontWeight: 600, fontSize: U(2.6), opacity: 0.65 }}>Crystal</div>
                  </div>
                </div>
              </button>
            </div>
          </div>

          <Card layout="wide" rgb="19,148,238" title="Gacha" sub="Wallpaper" tag="Buka ›" art={ART_GACHA} artSize={32} onClick={nav.gacha} delay={0.06} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: U(3.5) }}>
            <Card layout="tall" rgb="255,178,30" title="Clan" sub="Gabung Clan, donasi, dan naik level" art={ART_CLAN} artSize={26} onClick={nav.clan} delay={0.12} />
            <Card layout="tall" rgb="19,184,138" title="Mancing" sub="Mancing ikan dan hangout bareng teman" art={ART_FISH} artSize={28} onClick={nav.mancing} delay={0.18} />
          </div>

          <Card layout="wide" rgb="7,150,130" title="Border" sub="Bingkai avatar" art={<div style={{ width: '100%', height: '100%', color: '#fff' }}>{ART_BORDER}</div>} artSize={15} onClick={nav.border} delay={0.24} />
        </div>
      </div>
    </div>
  );
}
