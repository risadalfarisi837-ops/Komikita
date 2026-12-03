'use client';

// Dev Tools untuk game Mancing (hanya dirender kalau role user = Developer, lihat FishingGame -> props.dev).
// Dua bagian: <DevFab> (lingkaran yang bisa digeser) dan <DevTools> (panel melayang yang bisa digeser, dilipat, dan tidak menggelapkan game).
import { confirmDialog } from '@/components/Dialog';
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as RPointerEvent, ReactNode } from 'react';
import type { FishingEngine } from './engine';
import { DEFAULT_ROD, GACHA_PITY, MAX_LEVEL, RARITY, RODS, formatNum, levelFromXp, xpForLevel } from '@/lib/fishing';
import type { Rarity, SizeTier } from '@/lib/fishing';
import { MYTHIC_PITY } from '@/lib/limitedGacha';
import { ROD_MYTHIC_PITY } from '@/lib/rodGacha';
import type { LimitedRarity } from '@/lib/limitedGacha';

export type SellMode = 'off' | 'keep' | 'all';

export interface DevStats {
  catches: number; // jumlah tangkapan selama auto
  rare: number;    // Langka ke atas
  xp: number;
  sold: number;    // Crystal dari auto-jual
  since: number;   // waktu auto pertama dinyalakan (ms), 0 = belum
  last: number;    // waktu tangkapan terakhir (ms)
  best: string;    // tangkapan terbaik (rarity tertinggi, lalu berat)
  bestRank: number;
  small: number;   // tangkapan kelas kecil
  mid: number;     // tangkapan kelas sedang
  big: number;     // tangkapan kelas besar
}

export const EMPTY_STATS: DevStats = { catches: 0, rare: 0, xp: 0, sold: 0, since: 0, last: 0, best: '-', bestRank: -1, small: 0, mid: 0, big: 0 };

const HUD = '"Fredoka", "Baloo 2", system-ui, sans-serif';
const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'divine', 'secret'];
const GRAD = 'linear-gradient(90deg,#22d3ee,#818cf8,#e879f9)';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// ---------- geser (drag) ----------
// Posisi disimpan sebagai pecahan (0..1) dari area game, jadi tetap pas di layar berbeda.
// Kalau game diputar 90° (HP portrait), gerak jari dipetakan balik ke sumbu game.
interface Pos { x: number; y: number }
function useDrag(key: string, def: Pos, lim: { x: [number, number]; y: [number, number] }, rot: boolean, getWrap: () => HTMLElement | null, onTap?: () => void) {
  const [pos, setPos] = useState<Pos>(def);
  const st = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      if (v && typeof v.x === 'number' && typeof v.y === 'number') setPos({ x: clamp(v.x, lim.x[0], lim.x[1]), y: clamp(v.y, lim.y[0], lim.y[1]) });
    } catch { /* pakai posisi bawaan */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const bind = {
    onPointerDown: (e: RPointerEvent<HTMLElement>) => {
      e.stopPropagation();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
      st.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
    },
    onPointerMove: (e: RPointerEvent<HTMLElement>) => {
      const s = st.current;
      if (!s) return;
      let dx = e.clientX - s.sx;
      let dy = e.clientY - s.sy;
      if (rot) { const t = dx; dx = dy; dy = -t; }
      if (!s.moved && Math.hypot(dx, dy) < 6) return;
      s.moved = true;
      const w = getWrap();
      const W = w?.offsetWidth || 1;
      const H = w?.offsetHeight || 1;
      setPos({ x: clamp(s.ox + dx / W, lim.x[0], lim.x[1]), y: clamp(s.oy + dy / H, lim.y[0], lim.y[1]) });
    },
    onPointerUp: () => {
      const s = st.current;
      st.current = null;
      if (!s) return;
      if (!s.moved) { onTap?.(); return; }
      setPos((p) => { try { localStorage.setItem(key, JSON.stringify(p)); } catch { /* abaikan */ } return p; });
    },
    onPointerCancel: () => { st.current = null; },
  };
  return { pos, bind };
}

// ---------- lingkaran Dev (bisa digeser, ketuk untuk buka/tutup panel) ----------
export function DevFab(p: { px: (n: number) => number; rot: boolean; getWrap: () => HTMLElement | null; auto: boolean; count: number; open: boolean; onTap: () => void }) {
  const { px } = p;
  const { pos, bind } = useDrag('komikita-dev-fab', { x: 0.93, y: 0.58 }, { x: [0.04, 0.96], y: [0.08, 0.92] }, p.rot, p.getWrap, p.onTap);
  const ring = p.auto ? '#22c55e' : p.open ? '#e879f9' : '#818cf8';
  return (
    <button
      {...bind}
      aria-label="Dev Mancing"
      style={{
        position: 'absolute', zIndex: 24, left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, transform: 'translate(-50%,-50%)',
        width: px(48), height: px(48), borderRadius: '50%', boxSizing: 'border-box', padding: 0, cursor: 'grab', touchAction: 'none',
        display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: px(22), color: '#fff',
        background: 'radial-gradient(circle at 35% 28%,#2a3558,#10162a)', border: `${px(3)}px solid ${ring}`,
        boxShadow: `0 0 ${px(14)}px ${ring}aa, 0 ${px(3)}px ${px(6)}px rgba(0,0,0,.5)`,
      }}
    >
      🛠️
      {p.auto && (
        <span style={{ position: 'absolute', right: px(-5), top: px(-5), minWidth: px(19), height: px(19), padding: `0 ${px(4)}px`, boxSizing: 'border-box', borderRadius: 99, background: '#22c55e', border: `${px(1.5)}px solid #0b1020`, color: '#04210f', fontFamily: HUD, fontWeight: 700, fontSize: px(11), lineHeight: `${px(16)}px`, textAlign: 'center' }}>
          {p.count > 99 ? '99+' : p.count}
        </span>
      )}
    </button>
  );
}

// ---------- panel ----------
interface Props {
  px: (n: number) => number;
  rot: boolean;
  getWrap: () => HTMLElement | null;
  engine: FishingEngine | null;
  auto: boolean;
  onAuto: (on: boolean) => void;
  sellMode: SellMode;
  setSellMode: (m: SellMode) => void;
  speed: number;
  setSpeed: (n: number) => void;
  instant: boolean;
  setInstant: (b: boolean) => void;
  force: Rarity | '';
  setForce: (r: Rarity | '') => void;
  forceSize: SizeTier | '';
  setForceSize: (t: SizeTier | '') => void;
  gachaMin: Rarity | '';
  setGachaMin: (r: Rarity | '') => void;
  gachaFree: boolean;
  setGachaFree: (b: boolean) => void;
  gachaRod: string;
  setGachaRod: (id: string) => void;
  limitedMin: LimitedRarity | '';
  setLimitedMin: (r: LimitedRarity | '') => void;
  rodPity: number;
  limitedPity: number;
  bannerPity: number;
  rods: string[];
  crystal: number;
  gems: number;
  onGive: (kind: 'crystal' | 'gems' | 'rod', v: number | string) => Promise<boolean>;
  onPity: (kind: 'rod' | 'limited' | 'banner', n: number) => Promise<void>;
  stats: DevStats;
  resetStats: () => void;
  xp: number;
  onSetXp: (xp: number) => void;
  onClose: () => void;
  lite?: boolean; // role Teman: cuma tab Hadiah (Crystal & Gems), tanpa joran dan tool lain
}

type Tab = 'auto' | 'uji' | 'gacha' | 'hadiah' | 'level' | 'stat';

export default function DevTools(p: Props) {
  const { px } = p;
  const [tab, setTab] = useState<Tab>(p.lite ? 'hadiah' : 'auto');
  const [min, setMin] = useState(false);
  const [xpIn, setXpIn] = useState('');
  const [lvIn, setLvIn] = useState('');
  const [giveIn, setGiveIn] = useState('');
  const [note, setNote] = useState('');
  const [info, setInfo] = useState<ReturnType<FishingEngine['devInfo']> | null>(null);
  const { pos, bind } = useDrag('komikita-dev-panel', { x: 0.27, y: 0.05 }, { x: [0, 0.72], y: [0, 0.8] }, p.rot, p.getWrap);

  useEffect(() => {
    const t = setInterval(() => { if (p.engine) setInfo(p.engine.devInfo()); }, 500);
    if (p.engine) setInfo(p.engine.devInfo());
    return () => clearInterval(t);
  }, [p.engine]);

  const give = async (kind: 'crystal' | 'gems' | 'rod', v: number | string, label: string) => {
    const ok = await p.onGive(kind, v);
    setNote(ok ? '✓ ' + label : '✕ Gagal / sudah dimiliki');
    setTimeout(() => setNote(''), 2200);
  };
  const mins = p.stats.since && p.stats.last > p.stats.since ? (p.stats.last - p.stats.since) / 60000 : 0;
  const perMin = mins > 0.05 ? (p.stats.catches / mins).toFixed(1) : '-';

  // ----- potongan UI kecil -----
  const seg = <T extends string | number>(items: { v: T; label: ReactNode; color?: string }[], cur: T, set: (v: T) => void) => (
    <div style={{ display: 'flex', background: 'rgba(255,255,255,0.07)', borderRadius: px(11), padding: px(3), gap: px(3) }}>
      {items.map((it) => {
        const on = it.v === cur;
        return (
          <button key={String(it.v)} onClick={() => set(it.v)} style={{ flex: 1, border: 0, borderRadius: px(8), padding: `${px(6)}px ${px(4)}px`, cursor: 'pointer', fontFamily: HUD, fontWeight: 700, fontSize: px(12), whiteSpace: 'nowrap', background: on ? (it.color || 'linear-gradient(180deg,#7c8cff,#5b6cf0)') : 'transparent', boxShadow: on && !it.color ? '0 2px 8px rgba(91,108,240,.5)' : 'none', color: on ? (it.color ? '#111' : '#fff') : '#b4bdd6' }}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
  const H = (t: string) => <div style={{ fontSize: px(11), fontWeight: 700, color: '#8a96b8', letterSpacing: 0.5, margin: `${px(11)}px 0 ${px(5)}px`, textTransform: 'uppercase' }}>{t}</div>;
  const toggle = (on: boolean, set: (b: boolean) => void, title: string, sub: string) => (
    <button onClick={() => set(!on)} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: px(10), border: 0, background: 'rgba(255,255,255,0.06)', borderRadius: px(12), padding: `${px(8)}px ${px(10)}px`, cursor: 'pointer', textAlign: 'left', color: '#fff', fontFamily: HUD }}>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontWeight: 700, fontSize: px(13) }}>{title}</span>
        <span style={{ display: 'block', fontWeight: 500, fontSize: px(11), color: '#8a96b8', marginTop: px(1) }}>{sub}</span>
      </span>
      <span style={{ width: px(38), height: px(22), borderRadius: 99, background: on ? '#22c55e' : '#3a4056', position: 'relative', flex: '0 0 auto', transition: 'background .15s' }}>
        <span style={{ position: 'absolute', top: px(3), left: on ? px(19) : px(3), width: px(16), height: px(16), borderRadius: '50%', background: '#fff', transition: 'left .15s' }} />
      </span>
    </button>
  );
  const card = (icon: string, k: string, v: string, wide = false) => (
    <div style={{ flex: wide ? '1 1 100%' : '1 1 30%', minWidth: 0, background: 'rgba(255,255,255,0.06)', borderRadius: px(11), padding: `${px(7)}px ${px(9)}px`, boxSizing: 'border-box' }}>
      <div style={{ fontSize: px(10.5), fontWeight: 600, color: '#8a96b8' }}>{icon} {k}</div>
      <div style={{ fontSize: px(15), fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</div>
    </div>
  );
  const small = (on: boolean): CSSProperties => ({ border: 0, borderRadius: px(10), padding: `${px(7)}px ${px(10)}px`, cursor: 'pointer', fontFamily: HUD, fontWeight: 700, fontSize: px(12), color: '#fff', background: on ? 'linear-gradient(180deg,#7c8cff,#5b6cf0)' : 'rgba(255,255,255,0.09)', boxShadow: on ? '0 2px 8px rgba(91,108,240,.45)' : 'none' });

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: 'absolute', zIndex: 31, left: `${pos.x * 100}%`, top: `${pos.y * 100}%`, width: px(300), maxWidth: '94%',
        maxHeight: `${(1 - pos.y) * 100}%`, display: 'flex', flexDirection: 'column', boxSizing: 'border-box', color: '#fff', fontFamily: HUD,
        background: 'linear-gradient(165deg,rgba(24,28,52,0.96),rgba(10,13,26,0.97))', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        border: `${px(1.5)}px solid rgba(167,139,250,0.55)`, borderRadius: px(18), boxShadow: '0 12px 36px rgba(0,0,0,.6), 0 0 22px rgba(129,140,248,0.25)', overflow: 'hidden',
      }}
    >
      {/* header (tahan & geser untuk memindah panel) */}
      <div {...bind} style={{ display: 'flex', alignItems: 'center', gap: px(8), padding: `${px(8)}px ${px(10)}px`, cursor: 'grab', touchAction: 'none', background: 'linear-gradient(180deg,rgba(129,140,248,0.22),rgba(129,140,248,0.04))', flex: '0 0 auto' }}>
        <span style={{ fontSize: px(15), color: '#8a96b8', lineHeight: 1 }}>⠿</span>
        <span style={{ fontWeight: 700, fontSize: px(14), flex: 1, background: GRAD, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{p.lite ? 'TEMAN · MANCING' : 'DEV · MANCING'}</span>
        <span style={{ width: px(9), height: px(9), borderRadius: '50%', background: p.auto ? '#22c55e' : '#55607f', boxShadow: p.auto ? '0 0 8px #22c55e' : 'none' }} />
        <button onPointerDown={(e) => e.stopPropagation()} onClick={() => setMin((m) => !m)} aria-label={min ? 'Buka' : 'Lipat'} style={{ ...small(false), padding: `${px(2)}px ${px(9)}px`, fontSize: px(14) }}>{min ? '▸' : '▾'}</button>
        <button onPointerDown={(e) => e.stopPropagation()} onClick={p.onClose} aria-label="Tutup" style={{ ...small(false), padding: `${px(2)}px ${px(9)}px`, fontSize: px(14) }}>✕</button>
      </div>

      {!min && (
        <div style={{ overflowY: 'auto', padding: `${px(8)}px ${px(10)}px ${px(12)}px`, WebkitOverflowScrolling: 'touch' }}>
          {!p.lite && seg<Tab>([{ v: 'auto', label: 'Auto' }, { v: 'uji', label: 'Uji' }, { v: 'gacha', label: 'Gacha' }, { v: 'hadiah', label: 'Hadiah' }, { v: 'level', label: 'Level' }, { v: 'stat', label: 'Stat' }], tab, setTab)}

          {tab === 'auto' && (
            <>
              <button
                onClick={() => p.onAuto(!p.auto)}
                style={{ width: '100%', marginTop: px(10), border: 0, borderRadius: px(14), color: '#fff', fontFamily: HUD, fontWeight: 700, fontSize: px(16), padding: `${px(11)}px 0`, cursor: 'pointer', background: p.auto ? 'linear-gradient(180deg,#f43f5e,#be123c)' : 'linear-gradient(180deg,#22c55e,#15803d)', boxShadow: '0 4px 12px rgba(0,0,0,.35)' }}
              >
                {p.auto ? '⏹  Stop Auto Fishing' : '▶  Mulai Auto Fishing'}
              </button>
              <div style={{ display: 'flex', gap: px(6), marginTop: px(8) }}>
                {card('🐟', 'Ikan', formatNum(p.stats.catches))}
                {card('⏱️', 'Per menit', perMin)}
                {card('💎', 'Crystal', formatNum(p.stats.sold))}
              </div>
              <div style={{ fontSize: px(11), color: '#8a96b8', marginTop: px(6), lineHeight: 1.35 }}>
                Hadapkan karakter ke air dulu. Pintasan: tombol <b>P</b>. Layar tetap nyala selama auto jalan.
              </div>
              {H('Auto-jual saat tas hampir penuh')}
              {seg<SellMode>([{ v: 'off', label: 'Mati' }, { v: 'keep', label: 'Sisakan pamer' }, { v: 'all', label: 'Semua' }], p.sellMode, p.setSellMode)}
              <div style={{ fontSize: px(10.5), color: '#8a96b8', marginTop: px(4) }}>Pamer = XL, Epik, Legendary. Tas penuh isi ikan pamer semua → auto berhenti.</div>
              {H('Kecepatan game')}
              {seg<number>([0.5, 1, 2, 3, 5].map((n) => ({ v: n, label: n + '×' })), p.speed, p.setSpeed)}
            </>
          )}

          {tab === 'uji' && (
            <>
              <div style={{ marginTop: px(10) }}>{toggle(p.instant, p.setInstant, '⚡ Gigitan instan', 'Ikan langsung menggigit setelah lempar')}</div>
              {H('Rarity ikan (Hoki = acak sesuai luck)')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                <button style={small(p.force === '')} onClick={() => p.setForce('')}>🍀 Hoki</button>
                {RARITIES.map((r) => (
                  <button key={r} onClick={() => p.setForce(r)} style={{ ...small(false), background: p.force === r ? RARITY[r].color : 'rgba(255,255,255,0.09)', color: p.force === r ? '#111' : RARITY[r].color }}>
                    {RARITY[r].label}
                  </button>
                ))}
              </div>
              {H('Ukuran ikan (Hoki = acak sesuai luck)')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                <button style={small(p.forceSize === '')} onClick={() => p.setForceSize('')}>🍀 Hoki</button>
                {([['kecil', 'Kecil'], ['sedang', 'Sedang'], ['besar', 'Besar']] as const).map(([v, l]) => (
                  <button key={v} onClick={() => p.setForceSize(v)} style={small(p.forceSize === v)}>{l}</button>
                ))}
              </div>
              <div style={{ fontSize: px(10.5), color: '#8a96b8', marginTop: px(5), lineHeight: 1.35 }}>Berlaku juga saat auto fishing. Rarity dan ukuran bisa dipilih terpisah.</div>
              {H('Panggil event')}
              <div style={{ display: 'flex', gap: px(6) }}>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devShoal('ikan')}>🐟 Gerombolan</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devShoal('hiu')}>🦈 Hiu</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devShoal('raksasa')}>🐋 Raksasa</button>
              </div>
              {H('Cuaca (mutasi ikan)')}
              <div style={{ display: 'flex', gap: px(6), flexWrap: 'wrap' }}>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather(null)}>⏱️ Otomatis</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather('cerah')}>☀️ Cerah</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather('hujan')}>🌧️ Hujan</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather('salju')}>❄️ Salju</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather('pelangi')}>🌈 Pelangi</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.engine?.devWeather('aurora')}>🌌 Aurora</button>
              </div>
            </>
          )}

          {tab === 'gacha' && (
            <>
              <button
                onClick={() => { p.setGachaMin('mythic'); p.setLimitedMin('Mythic'); p.onPity('rod', GACHA_PITY - 1); p.onPity('limited', MYTHIC_PITY - 1); p.onPity('banner', ROD_MYTHIC_PITY - 1); setNote('✓ Semua gacha diset Mythic'); setTimeout(() => setNote(''), 2200); }}
                style={{ width: '100%', marginTop: px(10), border: 0, borderRadius: px(14), color: '#fff', fontFamily: HUD, fontWeight: 700, fontSize: px(15), padding: `${px(10)}px 0`, cursor: 'pointer', background: 'linear-gradient(180deg,#ff6fb8,#c2185b)', boxShadow: '0 4px 12px rgba(0,0,0,.35)' }}
              >
                🔥 Mythic Semua Gacha (1 ketuk)
              </button>
              <div style={{ minHeight: px(14), fontSize: px(11.5), fontWeight: 700, color: '#4ade80', marginTop: px(5) }}>{note}</div>
              {H('Joran · minimal rarity')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                <button style={small(p.gachaMin === '')} onClick={() => p.setGachaMin('')}>🍀 Normal</button>
                {(['epic', 'legendary', 'mythic'] as Rarity[]).map((r) => (
                  <button key={r} onClick={() => p.setGachaMin(r)} style={{ ...small(false), background: p.gachaMin === r ? RARITY[r].color : 'rgba(255,255,255,0.09)', color: p.gachaMin === r ? '#111' : RARITY[r].color }}>
                    {RARITY[r].label}+
                  </button>
                ))}
              </div>
              {H('Joran · target pasti')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                <button style={small(p.gachaRod === '')} onClick={() => p.setGachaRod('')}>Acak</button>
                {RODS.filter((r) => r.id !== DEFAULT_ROD).map((r) => (
                  <button key={r.id} onClick={() => p.setGachaRod(r.id)} style={{ ...small(false), background: p.gachaRod === r.id ? RARITY[r.rarity].color : 'rgba(255,255,255,0.09)', color: p.gachaRod === r.id ? '#111' : RARITY[r.rarity].color }}>
                    {r.name.replace('Joran ', '')}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: px(6), marginTop: px(8), alignItems: 'center' }}>
                {card('🎯', 'Pity joran', p.rodPity + ' / ' + (GACHA_PITY - 1))}
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('rod', GACHA_PITY - 1)}>Pity penuh</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('rod', 0)}>Reset</button>
              </div>

              {H('Baju Limited & Rod Legenda · minimal rarity')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                <button style={small(p.limitedMin === '')} onClick={() => p.setLimitedMin('')}>🍀 Normal</button>
                {([['Epic', 'Epic+'], ['Legendary', 'Legendary+'], ['Mythic', 'Mythic']] as const).map(([v, l]) => (
                  <button key={v} onClick={() => p.setLimitedMin(v)} style={small(p.limitedMin === v)}>{l}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: px(6), marginTop: px(8), alignItems: 'center' }}>
                {card('🎯', 'Pity baju', p.limitedPity + ' / ' + (MYTHIC_PITY - 1))}
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('limited', MYTHIC_PITY - 1)}>Pity penuh</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('limited', 0)}>Reset</button>
              </div>
              <div style={{ display: 'flex', gap: px(6), marginTop: px(8), alignItems: 'center' }}>
                {card('🎯', 'Pity rod legenda', p.bannerPity + ' / ' + (ROD_MYTHIC_PITY - 1))}
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('banner', ROD_MYTHIC_PITY - 1)}>Pity penuh</button>
                <button style={{ ...small(false), flex: 1 }} onClick={() => p.onPity('banner', 0)}>Reset</button>
              </div>

              <div style={{ marginTop: px(10) }}>{toggle(p.gachaFree, p.setGachaFree, '💎 Gacha gratis', 'Joran (Crystal), Baju Limited & Rod Legenda (Gems) tanpa potong saldo')}</div>
              <div style={{ fontSize: px(10.5), color: '#8a96b8', marginTop: px(6), lineHeight: 1.35 }}>Target pasti mengalahkan minimal rarity. Joran yang sudah dimiliki tetap dihitung duplikat. Berlaku untuk 1× dan 5×.</div>
            </>
          )}

          {(p.lite ? 'hadiah' : tab) === 'hadiah' && (() => {
            const field: CSSProperties = { flex: 1, minWidth: 0, boxSizing: 'border-box', background: 'rgba(255,255,255,0.08)', border: `${px(1)}px solid rgba(255,255,255,0.18)`, borderRadius: px(10), padding: `${px(7)}px ${px(9)}px`, color: '#fff', fontFamily: HUD, fontWeight: 700, fontSize: px(13) };
            const chips = (kind: 'crystal' | 'gems', list: number[]) => (
              <div style={{ display: 'flex', gap: px(5) }}>
                {list.map((n) => <button key={n} style={{ ...small(false), flex: 1 }} onClick={() => give(kind, n, '+' + formatNum(n) + (kind === 'crystal' ? ' Crystal' : ' Gems'))}>+{formatNum(n)}</button>)}
              </div>
            );
            const amt = Number(giveIn);
            return (
              <>
                <div style={{ display: 'flex', gap: px(6), marginTop: px(10) }}>
                  {card('💎', 'Crystal', formatNum(p.crystal))}
                  {card('💠', 'Gems', formatNum(p.gems))}
                </div>
                {H('Crystal')}
                {chips('crystal', [1000, 10000, 100000])}
                {H('Gems')}
                {chips('gems', [300, 3000, 30000])}
                {H('Jumlah bebas')}
                <div style={{ display: 'flex', gap: px(6) }}>
                  <input style={field} inputMode="numeric" placeholder="mis. 2500" value={giveIn} onChange={(e) => setGiveIn(e.target.value.replace(/\D/g, ''))} />
                  <button style={small(true)} onClick={() => { if (amt > 0) { give('crystal', amt, '+' + formatNum(amt) + ' Crystal'); setGiveIn(''); } }}>Crystal</button>
                  <button style={small(true)} onClick={() => { if (amt > 0) { give('gems', amt, '+' + formatNum(amt) + ' Gems'); setGiveIn(''); } }}>Gems</button>
                </div>
                {!p.lite && H('Joran (ketuk untuk ambil)')}
                {!p.lite && <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(5) }}>
                  {RODS.filter((r) => r.id !== DEFAULT_ROD).map((r) => {
                    const own = p.rods.includes(r.id);
                    return (
                      <button key={r.id} disabled={own} onClick={() => give('rod', r.id, r.name)} style={{ ...small(false), color: own ? '#6b7592' : RARITY[r.rarity].color, opacity: own ? 0.6 : 1, cursor: own ? 'default' : 'pointer' }}>
                        {own ? '✓ ' : ''}{r.name.replace('Joran ', '')}
                      </button>
                    );
                  })}
                </div>}
                <div style={{ minHeight: px(16), fontSize: px(11.5), fontWeight: 700, color: note.startsWith('✓') ? '#4ade80' : '#fb7185', marginTop: px(8) }}>{note}</div>
                <div style={{ fontSize: px(10.5), color: '#8a96b8', marginTop: px(2), lineHeight: 1.35 }}>Masuk langsung ke akun sendiri.{p.lite ? '' : ' Untuk kirim ke pemain lain, pakai Panel Developer di Profil.'}</div>
              </>
            );
          })()}

          {tab === 'level' && (() => {
            const lv = levelFromXp(p.xp);
            const pct = Math.min(100, Math.round((lv.into / Math.max(1, lv.need)) * 100));
            const field: CSSProperties = { flex: 1, minWidth: 0, boxSizing: 'border-box', background: 'rgba(255,255,255,0.08)', border: `${px(1)}px solid rgba(255,255,255,0.18)`, borderRadius: px(10), padding: `${px(7)}px ${px(9)}px`, color: '#fff', fontFamily: HUD, fontWeight: 700, fontSize: px(13) };
            const setXp = (v: number) => p.onSetXp(Math.max(0, Math.floor(v)));
            const setLv = (l: number) => setXp(xpForLevel(clamp(Math.floor(l) || 1, 1, MAX_LEVEL)));
            return (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(6), marginTop: px(10) }}>
                  {card('🔰', 'Level', lv.level + ' / ' + MAX_LEVEL)}
                  {card('✨', 'Total XP', formatNum(p.xp))}
                  {card('📊', 'Menuju Lv ' + Math.min(MAX_LEVEL, lv.level + 1), lv.level >= MAX_LEVEL ? 'MAKS' : formatNum(lv.into) + ' / ' + formatNum(lv.need))}
                </div>
                <div style={{ height: px(7), borderRadius: 99, background: 'rgba(255,255,255,0.1)', marginTop: px(8), overflow: 'hidden' }}>
                  <div style={{ width: `${pct}%`, height: '100%', background: GRAD }} />
                </div>
                {H('Set XP')}
                <div style={{ display: 'flex', gap: px(6) }}>
                  <input style={field} inputMode="numeric" placeholder="mis. 5000" value={xpIn} onChange={(e) => setXpIn(e.target.value.replace(/\D/g, ''))} />
                  <button style={small(true)} onClick={() => { if (xpIn !== '') { setXp(Number(xpIn)); setXpIn(''); } }}>Set</button>
                </div>
                <div style={{ display: 'flex', gap: px(5), marginTop: px(6) }}>
                  {[100, 1000, 10000].map((n) => <button key={n} style={{ ...small(false), flex: 1 }} onClick={() => setXp(p.xp + n)}>+{formatNum(n)}</button>)}
                </div>
                {H('Set Level (XP ikut menyesuaikan)')}
                <div style={{ display: 'flex', gap: px(6) }}>
                  <input style={field} inputMode="numeric" placeholder={'1 - ' + MAX_LEVEL} value={lvIn} onChange={(e) => setLvIn(e.target.value.replace(/\D/g, ''))} />
                  <button style={small(true)} onClick={() => { if (lvIn !== '') { setLv(Number(lvIn)); setLvIn(''); } }}>Set</button>
                </div>
                <div style={{ display: 'flex', gap: px(5), marginTop: px(6) }}>
                  <button style={{ ...small(false), flex: 1 }} onClick={() => setLv(lv.level - 1)}>− 1 Lv</button>
                  <button style={{ ...small(false), flex: 1 }} onClick={() => setLv(lv.level + 1)}>+ 1 Lv</button>
                  <button style={{ ...small(false), flex: 1 }} onClick={() => setLv(MAX_LEVEL)}>Maks</button>
                </div>
                <button style={{ ...small(false), marginTop: px(8) }} onClick={async () => { if (await confirmDialog('Reset XP ke 0 (Level 1)?')) setXp(0); }}>↺ Reset ke Lv 1</button>
                <div style={{ fontSize: px(10.5), color: '#8a96b8', marginTop: px(5), lineHeight: 1.35 }}>Level dihitung dari total XP, jadi set level = set XP ke awal level itu. Tersimpan ke akun.</div>
              </>
            );
          })()}

          {tab === 'stat' && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(6), marginTop: px(10) }}>
                {card('🐟', 'Tangkapan', formatNum(p.stats.catches))}
                {card('⏱️', 'Per menit', perMin)}
                {card('⭐', 'Langka+', formatNum(p.stats.rare))}
                {card('✨', 'XP', formatNum(p.stats.xp))}
                {card('💎', 'Crystal', formatNum(p.stats.sold))}
                {card('📏', 'Kecil · Sedang · Besar', p.stats.small + ' · ' + p.stats.mid + ' · ' + p.stats.big, true)}
                {card('🏆', 'Terbaik', p.stats.best, true)}
              </div>
              <button style={{ ...small(false), marginTop: px(8) }} onClick={p.resetStats}>↺ Reset statistik</button>
              {info && (
                <>
                  {H('Debug engine')}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(6) }}>
                    {card('📈', 'FPS', String(info.fps))}
                    {card('🎯', 'Fase', info.phase)}
                    {card('🍀', 'Luck', '+' + Math.round(info.luck * 100) + '%')}
                    {card('🧭', 'Tile', info.tileX + ',' + info.tileY)}
                    {card('🔰', 'Level', String(info.level))}
                    {card('🌊', 'Event', info.shoal ? 'ada' : '-')}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
