'use client';

// Buku Koleksi: daftar ikan per daerah, progres, bintang, peluang "1 in N", ikan terbaik, dan syarat joran.
// Tampilan mengikuti desain referensi 2400x1080: semua ukuran dihitung dari skala `s` (lebar/tinggi layar game ÷ 2400/1080),
// jadi proporsinya selalu sama persis di semua ukuran layar.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { SPECIES, formatNum, powerNeed, sizeRatio } from '@/lib/fishing';
import type { Rarity, Species } from '@/lib/fishing';
import { IMG_FISH, fishSprite } from './art';
import { ICONS, ICON_PAL } from './bookIcons';

export const BOOK_REWARD = { crystal: 15, gems: 40, title: 'Penguasa Kolam' } as const;

const ZONES: { k: 'kolam' | 'raksasa'; label: string; icon: string; ik: number }[] = [
  { k: 'kolam', label: 'Kolam', icon: 'pond', ik: 7 },
  { k: 'raksasa', label: 'Raksasa', icon: 'whale', ik: 8 },
];

// Tab atas (kelompok koleksi). Baru "Rumah" yang berisi data; sisanya tampilan saja.
const TABS: { k: string; label: string; icon: string; lv?: number }[] = [
  { k: 'rumah', label: 'Rumah', icon: 'palm' },
  { k: 'karang', label: 'Karang', icon: 'coral' },
  { k: 'shinobi', label: 'Shinobi', icon: 'band' },
  { k: 'manji', label: 'Manji Gang', icon: 'hood' },
  { k: 'wibu', label: 'Wibu Society', icon: 'mask', lv: 35 },
  { k: 'bajak', label: 'Bajak Laut', icon: 'hat', lv: 50 },
  { k: 'remedial', label: 'Pahlawan Remedial', icon: 'hero', lv: 75 },
];

const RAR: Record<Rarity, { label: string; color: string; edge: string }> = {
  common: { label: 'Common', color: '#5f6670', edge: '#9da4ac' },
  uncommon: { label: 'Uncommon', color: '#2f7d36', edge: '#5ea360' },
  rare: { label: 'Rare', color: '#2468c8', edge: '#3e8fe0' },
  epic: { label: 'Epic', color: '#7c4fd0', edge: '#9a5fe0' },
  legendary: { label: 'Legendary', color: '#a87400', edge: '#e8a91e' },
  mythic: { label: 'Mythic', color: '#c2185b', edge: '#ff6fb8' },
  divine: { label: 'Divine', color: '#168a9c', edge: '#2ec0d9' },
  secret: { label: 'Secret', color: '#a21caf', edge: '#e879f9' },
};

// stars 1..5 dari ukuran tangkapan terbaik
export const starsOf = (sp: Species, best: number) => (best > 0 ? Math.max(1, Math.min(5, Math.ceil(sizeRatio(sp, best) * 5))) : 0);
export const bookStats = (caught: Record<string, number>, best: Record<string, number>) => {
  const list = SPECIES.filter((s) => s.zone);
  const stars = list.reduce((a, s) => a + (caught[s.id] ? starsOf(s, best[s.id] || s.min) : 0), 0);
  return { stars, max: list.length * 5 };
};

// Format berat khusus buku: <1 kg → gr, <10 kg → 2 desimal, <100 kg → 1 desimal, selebihnya bulat.
const bookWeight = (kg: number) => {
  if (kg < 1) return Math.max(1, Math.round(kg * 1000)) + ' gr';
  if (kg >= 1000) return (kg / 1000).toFixed(2).replace('.', ',') + ' ton';
  if (kg >= 100) return Math.round(kg) + ' kg';
  if (kg >= 10) return kg.toFixed(1).replace('.', ',') + ' kg';
  return kg.toFixed(2).replace('.', ',') + ' kg';
};


// Ikon pixel art: digambar dari peta karakter (bookIcons.ts), k = ukuran satu piksel seni di desain acuan.
const iconUrls = new Map<string, string>();
function iconUrl(name: string): string {
  const hit = iconUrls.get(name);
  if (hit) return hit;
  const rows = ICONS[name] || [];
  const w = Math.max(1, ...rows.map((r) => r.length));
  const c = document.createElement('canvas');
  c.width = w; c.height = Math.max(1, rows.length);
  const g = c.getContext('2d');
  if (g) rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = ICON_PAL[r[x]]; if (col) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } } });
  const url = c.toDataURL();
  iconUrls.set(name, url);
  return url;
}
function Pix({ name, k, s, style }: { name: string; k: number; s: number; style?: CSSProperties }) {
  const rows = ICONS[name] || [];
  const w = Math.max(1, ...rows.map((r) => r.length));
  const [src, setSrc] = useState('');
  useEffect(() => setSrc(iconUrl(name)), [name]);
  const box: CSSProperties = { width: w * k * s, height: rows.length * k * s, flex: '0 0 auto', display: 'block', imageRendering: 'pixelated', ...style };
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" draggable={false} style={box} /> : <span style={box} />;
}
const Chev = ({ size, dir }: { size: number; dir: 'r' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block', transform: dir === 'r' ? 'none' : undefined }}><path d="M9 4.5l7.5 7.5L9 19.5" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

// Semua ikan dipotong sesuai bentuknya lalu dimuat ke kotak yang sama (±110x104 di desain) → ukuran ikan seragam.
const FISH_BOX_W = 110;
const FISH_BOX_H = 104;

function FishPic({ sp, known, s }: { sp: Species; known: boolean; s: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const src = fishSprite(sp);
    const isImg = !!(src as any).__img;
    let dead = false;
    const run = () => {
    if (dead) return;
    // cari kotak piksel yang terisi
    const tmp = document.createElement('canvas');
    tmp.width = src.width; tmp.height = src.height;
    const tg = tmp.getContext('2d');
    if (!tg) return;
    tg.drawImage(src, 0, 0);
    const d = tg.getImageData(0, 0, tmp.width, tmp.height).data;
    let x0 = tmp.width, y0 = tmp.height, x1 = -1, y1 = -1;
    for (let y = 0; y < tmp.height; y++) for (let x = 0; x < tmp.width; x++) {
      if (d[(y * tmp.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = tmp.width - 1; y1 = tmp.height - 1; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    c.width = bw; c.height = bh;
    const g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = isImg && !!(src as any).__img;
    g.clearRect(0, 0, bw, bh);
    g.drawImage(src, x0, y0, bw, bh, 0, 0, bw, bh);
    if (!known) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#c3c5c9'; g.fillRect(0, 0, bw, bh); g.globalCompositeOperation = 'source-over'; }
    const k = Math.min(FISH_BOX_W / bw, FISH_BOX_H / bh);
    c.style.width = bw * k * s + 'px';
    c.style.height = bh * k * s + 'px';
    };
    const rd = (src as any).__ready as Promise<void> | undefined;
    if (rd && !(src as any).__done) rd.then(run); else run();
    return () => { dead = true; };
  }, [sp, known, s]);
  return <canvas ref={ref} style={{ imageRendering: IMG_FISH[sp.id] && ['hiurahang', 'pausfosil', 'pausretak'].includes(sp.id) ? 'auto' : 'pixelated', display: 'block' }} />;
}

export default function FishBook({ font, caught, best, claimed, onClaim, onClose }: {
  px?: (n: number) => number; font: string;
  caught: Record<string, number>; best: Record<string, number>;
  claimed: boolean; onClaim: () => Promise<boolean>; onClose: () => void;
}) {
  const [zone, setZone] = useState<'kolam' | 'raksasa'>('kolam');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(claimed);
  const [note, setNote] = useState('');
  const [s, setS] = useState(0.4);
  const rootRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => setDone(claimed), [claimed]);

  // font Nunito (sama dengan lobi)
  useEffect(() => {
    if (document.getElementById('fishbook-font')) return;
    const l = document.createElement('link');
    l.id = 'fishbook-font'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap';
    document.head.appendChild(l);
  }, []);

  // skala dari ukuran layar game (desain acuan 2400x1080)
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const upd = () => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setS(Math.min(r.width / 2400, r.height / 1080)); };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const u = (n: number) => n * s;
  const F = `"Nunito", ${font}`;

  const stat = useMemo(() => bookStats(caught, best), [caught, best]);
  const zoneList = (k: string) => SPECIES.filter((sp) => sp.zone === k).sort((a, b) => (a.odds ?? 1e9) - (b.odds ?? 1e9));
  const list = zoneList(zone);
  const got = list.filter((sp) => caught[sp.id] > 0).length;
  const complete = zone === 'kolam' && got >= list.length && list.length > 0;

  const claim = async () => {
    if (busy || done || !complete) return;
    setBusy(true);
    const ok = await onClaim().catch(() => false);
    setBusy(false);
    if (ok) { setDone(true); setNote(''); } else { setNote('Gagal klaim, coba lagi'); setTimeout(() => setNote(''), 2500); }
  };

  const blueBtn: CSSProperties = { background: 'linear-gradient(180deg,#0f74da,#0a5fbd)', boxShadow: `0 ${u(8)}px 0 #093f87`, border: `${u(2.5)}px solid #0a4fa3` };
  const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: u(10), background: '#f5ead6', borderRadius: 999, height: u(58), padding: `0 ${u(22)}px 0 ${u(16)}px`, fontWeight: 800, fontSize: u(38), color: '#4a3a2c', whiteSpace: 'nowrap' };

  return (
    <div ref={rootRef} onPointerDown={(e) => e.stopPropagation()} style={{ position: 'absolute', inset: 0, zIndex: 34, background: 'rgba(5,12,28,.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F }}>
      <style>{`.fbk-scroll{scrollbar-width:thin;scrollbar-color:#8b7663 transparent}.fbk-scroll::-webkit-scrollbar{width:${Math.max(4, u(16))}px;height:0}.fbk-scroll::-webkit-scrollbar-thumb{background:#8b7663;border-radius:99px}.fbk-scroll::-webkit-scrollbar-track{background:transparent}.fbk-hide{scrollbar-width:none}.fbk-hide::-webkit-scrollbar{display:none}`}</style>
      {/* bingkai luar: garis biru tua + cincin emas */}
      <div style={{ width: u(2360), height: u(1064), boxSizing: 'border-box', borderRadius: u(52), border: `${u(4)}px solid #0a3373`, background: '#eac984', padding: u(9), boxShadow: '0 12px 40px rgba(0,0,0,.55)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: u(42), overflow: 'hidden', background: '#fff9ec', display: 'flex', flexDirection: 'column' }}>
          {/* header */}
          <div style={{ flex: '0 0 auto', height: u(145), boxSizing: 'border-box', display: 'flex', alignItems: 'center', padding: `0 ${u(30)}px`, background: 'linear-gradient(180deg,#0d74e0,#0a5db9)', borderBottom: `${u(6)}px solid #094490`, color: '#fff' }}>
            <span style={{ width: u(90), height: u(90), boxSizing: 'border-box', borderRadius: '50%', background: '#fef7e5', border: `${u(6)}px solid #ecc877`, display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}><Pix name="book" k={4} s={s} /></span>
            <span style={{ flex: 1, marginLeft: u(24), fontWeight: 900, fontSize: u(46), textShadow: `0 ${u(4)}px 0 #0a3f8c` }}>Buku Koleksi</span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: u(14), height: u(90), boxSizing: 'border-box', padding: `0 ${u(34)}px 0 ${u(24)}px`, borderRadius: 999, background: '#0a4e9f', border: `${u(3)}px solid #1763b8`, fontWeight: 900, fontSize: u(38) }}>
              <Pix name="star" k={4.6} s={s} />{formatNum(stat.stars)}/{formatNum(stat.max)}
            </span>
            <button onClick={onClose} aria-label="Tutup" style={{ marginLeft: u(36), width: u(105), height: u(96), boxSizing: 'border-box', border: 0, borderRadius: u(24), background: 'linear-gradient(180deg,#d9573f,#c9452e)', color: '#fff', fontWeight: 900, fontSize: u(52), lineHeight: 1, cursor: 'pointer', boxShadow: `0 ${u(7)}px 0 #7c3231`, fontFamily: F, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width={u(50)} height={u(50)} viewBox="0 0 24 24" style={{ display: 'block' }}><path d="M4.5 4.5l15 15M19.5 4.5l-15 15" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /></svg></button>
          </div>
          {/* tab atas */}
          <div style={{ flex: '0 0 auto', position: 'relative', height: u(165), boxSizing: 'border-box', background: '#fff9ec' }}>
            <div ref={tabsRef} className="fbk-hide" style={{ display: 'flex', alignItems: 'flex-start', gap: u(14), padding: `${u(30)}px ${u(80)}px 0 ${u(30)}px`, overflowX: 'auto' }}>
              {TABS.map((t, i) => {
                const on = i === 0;
                const locked = !!t.lv;
                return (
                  <button key={t.k} onClick={() => { if (!on) { setNote(locked ? `Terbuka di level ${t.lv}` : 'Segera hadir'); setTimeout(() => setNote(''), 1800); } }} style={{ flex: '0 0 auto', height: u(118), boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: u(12), padding: `0 ${u(22)}px 0 ${u(18)}px`, borderRadius: u(32), cursor: 'pointer', fontFamily: F, color: on ? '#fff' : '#685544', ...(on ? { ...blueBtn, boxShadow: `0 ${u(8)}px 0 #093f87, 0 0 0 ${u(2)}px #004290` } : { background: '#fffdf2', border: `${u(4.5)}px solid #e2cfa5` }) }}>
                    <Pix name={t.icon} k={6} s={s} />
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: locked ? 'flex-end' : 'flex-start', gap: u(2) }}>
                      <span style={{ fontWeight: 900, fontSize: u(36), lineHeight: 1.1, whiteSpace: 'nowrap' }}>{t.label}</span>
                      {locked && <span style={{ display: 'inline-flex', alignItems: 'center', gap: u(6), background: '#f1ebe0', borderRadius: 999, padding: `${u(2)}px ${u(14)}px`, fontWeight: 900, fontSize: u(30), color: '#645649' }}><Pix name="lock" k={3.4} s={s} />Lv{t.lv}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
            <button onClick={() => tabsRef.current?.scrollBy({ left: u(700), behavior: 'smooth' })} aria-label="Berikutnya" style={{ position: 'absolute', right: u(30), top: u(40), width: u(92), height: u(92), borderRadius: '50%', border: `${u(5)}px solid #fff`, background: 'linear-gradient(180deg,#1a7de6,#0b62c8)', color: '#fff', fontWeight: 900, fontSize: u(54), lineHeight: 1, cursor: 'pointer', boxShadow: `0 ${u(7)}px 0 #093f87`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F }}><Chev size={u(52)} dir="r" /></button>
            <div style={{ position: 'absolute', left: u(20), right: u(20), bottom: u(8), height: u(2), background: '#e8d9b5' }} />
          </div>
          {/* badan */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: u(22), padding: `${u(10)}px ${u(13)}px ${u(20)}px ${u(19)}px` }}>
            {/* sidebar daerah */}
            <div className="fbk-hide" style={{ width: u(441), flex: '0 0 auto', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: u(10), background: '#f5e6c9', borderRadius: u(38), padding: `${u(15)}px ${u(16)}px`, overflowY: 'auto' }}>
              {ZONES.map((z) => {
                const l = zoneList(z.k);
                const n = l.filter((sp) => caught[sp.id] > 0).length;
                const on = zone === z.k;
                return (
                  <button key={z.k} onClick={() => setZone(z.k)} style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: u(17), textAlign: 'left', boxSizing: 'border-box', height: u(120), padding: `0 ${u(20)}px 0 ${u(24)}px`, border: on ? `${u(2.5)}px solid #0a4aa0` : 0, borderRadius: u(26), cursor: 'pointer', fontFamily: F, background: on ? 'linear-gradient(180deg,#1175dc,#0a5fbd)' : 'transparent', color: on ? '#fff' : '#685640', boxShadow: on ? `0 ${u(7)}px 0 #004290` : 'none' }}>
                    <span style={{ width: u(68), display: 'flex', justifyContent: 'center' }}><Pix name={z.icon} k={z.ik} s={s} /></span>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: u(4) }}>
                      <span style={{ fontWeight: 900, fontSize: u(36), lineHeight: 1.1 }}>{z.label}</span>
                      <span style={{ fontWeight: 900, fontSize: u(28), lineHeight: 1, padding: `${u(5)}px ${u(13)}px`, borderRadius: 999, background: on ? 'rgba(0,30,90,.32)' : '#eadcc0' }}>{n}/{l.length}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            {/* isi */}
            <div className="fbk-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: `${u(20)}px ${u(8)}px ${u(30)}px ${u(20)}px` }}>
              <div style={{ boxSizing: 'border-box', background: 'linear-gradient(180deg,#fffbe9,#fffaee)', border: `${u(5)}px solid #e6cf9d`, borderRadius: u(38), boxShadow: `0 ${u(8)}px 0 #dcc38d`, padding: `${u(26)}px ${u(34)}px ${u(26)}px`, marginBottom: u(52) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: u(20) }}>
                  <span style={{ fontWeight: 800, fontSize: u(46), color: '#423429', whiteSpace: 'nowrap' }}>{got} dari {list.length} ikan</span>
                  <span style={{ width: u(56), height: u(56), boxSizing: 'border-box', borderRadius: '50%', border: `${u(4.5)}px solid #e6cf9d`, background: '#fffdf5', color: '#0d4e9e', fontWeight: 900, fontSize: u(34), display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>?</span>
                  <div style={{ flex: 1, height: u(30), borderRadius: 99, background: '#eee3c5', overflow: 'hidden' }}>
                    <div style={{ width: (list.length ? (got / list.length) * 100 : 0) + '%', height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#4eb84a,#8dd67d)' }} />
                  </div>
                </div>
                {zone === 'kolam' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: u(20), marginTop: u(24) }}>
                    <Pix name="gift" k={4.2} s={s} />
                    <span style={pill}><Pix name="crystal" k={5} s={s} />{BOOK_REWARD.crystal}</span>
                    <span style={pill}><Pix name="gem" k={5} s={s} />{BOOK_REWARD.gems}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', whiteSpace: 'nowrap' }}>
                      <span style={{ position: 'relative', zIndex: 2, width: u(50), height: u(50), boxSizing: 'border-box', borderRadius: '50%', background: '#eef3f6', border: `${u(3)}px solid #6e7b86`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: u(-12) }}><Pix name="lotus" k={3.2} s={s} /></span>
                      <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', height: u(42), padding: `0 ${u(34)}px 0 ${u(20)}px`, background: '#1f4337', clipPath: `polygon(0 0,100% 0,calc(100% - ${u(12)}px) 50%,100% 100%,0 100%)`, fontWeight: 900, fontSize: u(30), color: '#1f4337' }}>
                        <span style={{ position: 'absolute', left: u(3), right: u(5), top: u(3), bottom: u(3), background: 'linear-gradient(180deg,#eafaf2,#a5dcc3)', clipPath: `polygon(0 0,100% 0,calc(100% - ${u(10)}px) 50%,100% 100%,0 100%)` }} />
                        <span style={{ position: 'relative' }}>{BOOK_REWARD.title}</span>
                      </span>
                    </span>
                    <span style={{ flex: 1 }} />
                    <button onClick={claim} disabled={!complete || done || busy} style={{ boxSizing: 'border-box', minWidth: u(210), height: u(92), padding: `0 ${u(30)}px`, borderRadius: u(30), fontFamily: F, fontWeight: 900, fontSize: u(38), color: '#fff', whiteSpace: 'nowrap', cursor: complete && !done ? 'pointer' : 'default', ...(done ? { background: '#9aa3b2', border: `${u(2.5)}px solid #7d8696`, boxShadow: `0 ${u(8)}px 0 #6b7384` } : complete ? blueBtn : { background: '#b7bfcc', border: `${u(2.5)}px solid #9aa3b2`, boxShadow: `0 ${u(8)}px 0 #8b94a3` }) }}>
                      {done ? 'Sudah diklaim' : busy ? '...' : complete ? 'Klaim hadiah' : 'Lengkapi dulu'}
                    </button>
                  </div>
                )}
                {note && <div style={{ marginTop: u(10), fontWeight: 800, fontSize: u(26), color: '#c0392b' }}>{note}</div>}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', columnGap: u(27), rowGap: u(44) }}>
                {list.map((sp) => {
                  const n = caught[sp.id] || 0;
                  const known = n > 0;
                  const b = best[sp.id] || 0;
                  const r = RAR[sp.rarity];
                  const stars = known ? starsOf(sp, b || sp.min) : 0;
                  const need = powerNeed(sp.rarity);
                  const showStars = known && sp.id !== 'wader';
                  return (
                    <div key={sp.id} style={{ boxSizing: 'border-box', border: `${u(5)}px solid ${r.edge}`, borderBottomWidth: u(10), borderRadius: u(28), background: '#fefdf8', padding: `${u(17)}px ${u(8)}px ${u(17)}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                      <div style={{ height: u(110), width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: u(4) }}><FishPic sp={sp} known={known} s={s} /></div>
                      <div style={{ fontWeight: 800, fontSize: u(30), color: '#423429', lineHeight: u(37) + 'px' }}>{known ? sp.name : '???'}</div>
                      <div style={{ fontWeight: 800, fontSize: u(27), color: r.color, lineHeight: u(38) + 'px' }}>{r.label}</div>
                      {showStars && <div style={{ fontSize: u(30), letterSpacing: u(3), color: '#996100', lineHeight: u(36) + 'px' }}>{'★'.repeat(stars)}<span style={{ color: '#c9b98f' }}>{'☆'.repeat(5 - stars)}</span></div>}
                      <div style={{ fontWeight: 800, fontSize: u(30), color: '#5a4838', lineHeight: u(36) + 'px' }}>1 in {formatNum(sp.odds || 0)}</div>
                      {known && <div style={{ fontWeight: 700, fontSize: u(27), color: '#766354', lineHeight: u(35) + 'px', marginTop: u(5) }}>Terbaik <span style={{ whiteSpace: 'nowrap' }}>{bookWeight(b || sp.min)} · {n}×</span></div>}
                      {need > 0 && <div style={{ fontWeight: 800, fontSize: u(28), color: '#6b4a00', lineHeight: u(43) + 'px', marginTop: u(3), display: 'flex', alignItems: 'center', justifyContent: 'center', gap: u(8) }}><span>Butuh rod</span><Pix name="bolt" k={4.4} s={s} /><span>{need}</span></div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
