'use client';

// Tab "Gacha Gaya" di Toko: banner (gaya unggulan + peti + Epic 5%), peluang, tombol Buka 1x / 5x (Crystal),
// lalu isi peti per rarity. Tampilan mengikuti screenshot referensi.
import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import GachaConfirm from './GachaConfirm';
import GayaIcon from './GayaIcon';
import { ChestArt } from './GachaChestOpen';
import {
  GAYA_BY_KEY, GAYA_PITY, GAYA_PRICE, GAYA_RATE, GAYA_STYLES, GAYA_TOTAL, gayaColorCount, gayaCountOf, gayaMainColor, gayaOneIn, gayaPants, parseGayaId,
} from '@/lib/gayaGacha';
import type { GayaBadgeKind, GayaDrop, GayaRarity, GayaStyle } from '@/lib/gayaGacha';

interface Props {
  px: (n: number) => number;
  font: string;
  crystal: number;
  onOpen?: (n: 1 | 5) => Promise<GayaDrop[] | 'kurang' | 'gagal'>;
  /** Dev: gratis (tombol tetap aktif, Crystal tidak terpotong). */
  free?: boolean;
  /** Jumlah peti sejak Epic terakhir. */
  pity?: number;
  /** Id item yang sudah dimiliki ('ninja.5' atau 'pramuka'). */
  owned?: string[];
}

const BROWN = '#5a3b1e';
const CHEST = { body: '#d9609a', lid: '#f08abf', bow: '#ffd0e4' };
const R_COLOR: Record<GayaRarity, { name: string; border: string }> = {
  Epic: { name: '#8e44d6', border: '#9a5fd8' },
  Rare: { name: '#1f64cc', border: '#5a93e0' },
  Common: { name: '#6a7280', border: '#b4bcc8' },
};
const fmt = (n: number) => Math.round(n).toLocaleString('id-ID');

export function CrystalGem({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M12 1.5l7 6.2v8.6L12 22.5 5 16.3V7.7z" fill="#2f9bff" />
      <path d="M12 1.5l7 6.2-7 3.2-7-3.2z" fill="#8fd2ff" />
      <path d="M12 10.9l7-3.2v8.6l-7 6.2z" fill="#1c6fe0" />
      <path d="M8 7.2l4-3.4" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

/** Lencana bulat di pojok kartu gaya (bonus gaya). */
export function GayaBadge({ kind, size }: { kind: GayaBadgeKind; size: number }) {
  const inner: ReactNode =
    kind === 'luck' ? <span style={{ fontSize: size * 0.62, lineHeight: 1 }}>🍀</span>
    : kind === 'night' ? <span style={{ fontSize: size * 0.58, lineHeight: 1 }}>🌙</span>
    : kind === 'fish' ? <span style={{ fontSize: size * 0.58, lineHeight: 1 }}>🐟</span>
    : kind === 'xp' ? <span style={{ background: '#2f6fd0', color: '#fff', fontSize: size * 0.36, fontWeight: 900, borderRadius: size * 0.14, padding: `0 ${size * 0.1}px`, lineHeight: 1.3 }}>XP</span>
    : (
      <svg width={size * 0.66} height={size * 0.66} viewBox="0 0 24 24" aria-hidden>
        <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="#fff" stroke="#8e44d6" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M19 2l.8 2.2L22 5l-2.2.8L19 8l-.8-2.2L16 5l2.2-.8z" fill="#8e44d6" />
      </svg>
    );
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', background: '#fff3cf', border: `${Math.max(2, size * 0.09)}px solid #d9a032`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}>{inner}</span>
  );
}

export default function ShopGaya({ px, font, crystal, onOpen, free, pity = 0, owned = [] }: Props) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState<1 | 5 | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sisaPeti = Math.max(1, GAYA_PITY - Math.max(0, Math.floor(pity)));
  const pityPct = Math.min(100, (Math.max(0, pity) / GAYA_PITY) * 100);

  const ownedSet = new Set(owned);
  const ownedCount = owned.filter((id) => parseGayaId(id)).length;
  const ownedColors = (s: GayaStyle) => (s.colors ? owned.filter((id) => parseGayaId(id)?.style.key === s.key).length : ownedSet.has(s.key) ? 1 : 0);

  const open = async (n: 1 | 5) => {
    if (busy) return;
    if (!onOpen) { setNote('Gacha belum tersambung'); return; }
    setBusy(true); setNote('');
    try {
      const r = await onOpen(n);
      if (Array.isArray(r)) { /* hasil ditampilkan oleh animasi buka peti di layar game */ }
      else if (r === 'kurang') setNote('Crystal kurang, top up dulu');
      else setNote('Gagal membuka peti, coba lagi');
    } catch { setNote('Gagal membuka peti, coba lagi'); }
    setBusy(false);
  };
  const askOpen = (n: 1 | 5) => { if (busy) return; if (free) open(n); else setAsk(n); };
  const noCash = (n: number) => busy || (!free && crystal < n);

  const btn = (bg: string, edge: string, color: string): CSSProperties => ({
    flex: 1, border: 0, background: bg, boxShadow: `0 ${px(5)}px 0 ${edge}`, color, fontFamily: font, fontWeight: 800, borderRadius: px(18),
    cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: px(1), padding: `${px(4)}px ${px(8)}px`, height: px(69),
  });
  const price = (n: number): ReactNode => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(5), fontSize: px(23), lineHeight: 1.1 }}><CrystalGem size={px(22)} />{fmt(n)}</span>
  );

  // gaya unggulan di banner (dua baju Tengah Malam)
  const feat = (key: string) => {
    const s = GAYA_BY_KEY[key];
    const main = gayaMainColor(s, 0);
    return (
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: `0 ${px(6)}px` }}>
        <div style={{ position: 'relative', height: px(82), width: px(92), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span aria-hidden style={{ position: 'absolute', left: '50%', bottom: px(-4), width: px(130), height: px(30), transform: 'translateX(-50%)', borderRadius: '50%', background: 'radial-gradient(ellipse at center, rgba(160,100,255,.75) 0%, rgba(120,70,230,.3) 48%, transparent 72%)' }} />
          <span style={{ position: 'relative', display: 'block' }}><GayaIcon shape={s.shape} color={main} accent={s.accent} pants={gayaPants(s, main)} size={px(92)} /></span>
        </div>
        <div style={{ fontWeight: 700, fontSize: px(17.5), lineHeight: 1.12, color: '#fff', marginTop: px(8) }}>{s.name}</div>
        <div style={{ fontWeight: 800, fontSize: px(16), color: '#d4c4ff', marginTop: px(2) }}>Baju</div>
      </div>
    );
  };

  const cardOf = (s: GayaStyle) => {
    const n = gayaColorCount(s);
    const got = ownedColors(s);
    const sub = !s.colors ? 'Baju' : got > 0 ? `${got}/${n} warna` : `${n} warna`;
    const main = s.colors ? gayaMainColor(s, 0) : s.main;
    return (
      <div key={s.key} style={{ position: 'relative', boxSizing: 'border-box', height: px(150), borderRadius: px(15), border: `${px(2.5)}px solid ${R_COLOR[s.rarity].border}`, background: '#fbf0da', padding: `${px(11)}px ${px(5)}px 0`, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        {s.badge && <span style={{ position: 'absolute', top: px(4), left: px(4) }}><GayaBadge kind={s.badge} size={px(28)} /></span>}
        <div style={{ height: px(68), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <GayaIcon shape={s.shape} color={main} accent={s.accent} pants={gayaPants(s, main)} size={px(76)} />
        </div>
        <div style={{ fontWeight: 800, fontSize: px(17), lineHeight: 1.04, marginTop: px(6), color: BROWN }}>{s.name}</div>
        <div style={{ fontWeight: 700, fontSize: px(16.5), lineHeight: 1.1, color: '#8a7a68', marginTop: px(3) }}>{sub}</div>
      </div>
    );
  };

  const section = (r: GayaRarity) => {
    const list = GAYA_STYLES.filter((s) => s.rarity === r);
    if (!list.length) return null;
    return (
      <div key={r}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: px(12), margin: `${px(11)}px 0 ${px(9)}px`, fontWeight: 800 }}>
          <span style={{ fontSize: px(20), color: R_COLOR[r].name }}>{r}</span>
          <span style={{ fontSize: px(20), color: BROWN }}>{GAYA_RATE[r]}%</span>
          <span style={{ fontSize: px(16.5), color: '#8a7a68' }}>{fmt(gayaCountOf(r))} gaya</span>
          <span style={{ marginLeft: 'auto', fontSize: px(16.5), color: '#8a7a68' }}>1 in {fmt(gayaOneIn(r))} tiap gaya</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', columnGap: px(12), rowGap: px(13) }}>{list.map(cardOf)}</div>
      </div>
    );
  };

  return (
    <div style={{ fontFamily: font }}>
      <div style={{ display: 'flex', height: px(232), borderRadius: px(18), overflow: 'hidden', border: `${px(2)}px solid #e6d4b0`, background: '#fffdf7', boxSizing: 'border-box' }}>
        {/* kiri: gaya unggulan + peti */}
        <div style={{ position: 'relative', width: '50%', flexShrink: 0, display: 'flex', alignItems: 'flex-start', padding: `${px(46)}px 0 0`, color: '#fff', boxSizing: 'border-box',
          background: 'repeating-conic-gradient(from 0deg at 50% 40%, #123a86 0deg 9deg, #0d2f72 9deg 18deg)' }}>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 58% at 50% 45%, rgba(80,150,255,.55), transparent 72%)', pointerEvents: 'none' }} />
          {([[22, 16, 9], [41, 9, 8], [58, 18, 7], [80, 8, 9], [72, 52, 7], [30, 56, 7], [90, 38, 7]] as [number, number, number][]).map(([x, y, z], i) => (
            <span key={i} aria-hidden style={{ position: 'absolute', left: x + '%', top: y + '%', fontSize: px(z), color: '#cfe0ff', opacity: 0.8, lineHeight: 1, pointerEvents: 'none' }}>✦</span>
          ))}
          {feat('pramuka')}
          <div style={{ position: 'relative', flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: px(-2) }}>
            <ChestArt size={px(112)} open={false} glow="#bcd8ff" colors={CHEST} />
            <span style={{ marginTop: px(6), background: '#8e44d6', color: '#fff', fontWeight: 800, fontSize: px(16), lineHeight: 1.1, borderRadius: 99, padding: `${px(5)}px ${px(14)}px`, boxShadow: `0 ${px(2)}px 0 #5a2a96`, whiteSpace: 'nowrap' }}>Epic · {GAYA_RATE.Epic}%</span>
          </div>
          {feat('koboi')}
        </div>
        {/* kanan: info + tombol */}
        <div style={{ flex: 1, minWidth: 0, padding: `${px(14)}px ${px(20)}px ${px(14)}px ${px(19)}px`, display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: px(8) }}>
            <span style={{ fontWeight: 800, fontSize: px(26), color: BROWN, flex: 1, minWidth: 0 }}>Gacha Gaya</span>
            <button onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} style={{ border: `${px(2)}px solid #e3cf9c`, background: 'linear-gradient(180deg,#fffaf0,#f1e3c3)', boxShadow: `0 ${px(3)}px 0 #d3bd88`, color: '#4a3a22', fontFamily: font, fontWeight: 800, fontSize: px(18), lineHeight: 1.1, borderRadius: px(14), padding: `${px(9)}px ${px(18)}px`, cursor: 'pointer', whiteSpace: 'nowrap' }}>Lihat peluang</button>
          </div>
          <div style={{ fontWeight: 700, fontSize: px(17), lineHeight: 1.2, color: '#6a5a48', marginTop: px(14) }}>Epic dijamin dalam <b style={{ color: '#8e44d6', fontSize: px(23) }}>{fmt(sisaPeti)}</b> peti</div>
          <div style={{ height: px(9), borderRadius: 99, background: '#e6e0dc', overflow: 'hidden', marginTop: px(6) }}>
            <div style={{ width: `${Math.max(pityPct, 6)}%`, height: '100%', borderRadius: 99, background: 'linear-gradient(90deg,#8e44d6,#a96af0)' }} />
          </div>
          <div style={{ display: 'flex', gap: px(12), marginTop: 'auto', paddingBottom: px(5) }}>
            <button onClick={() => askOpen(1)} disabled={noCash(GAYA_PRICE.one)} style={{ ...btn('linear-gradient(180deg,#1a7af0,#0b5ad0)', '#083f8f', '#fff'), opacity: noCash(GAYA_PRICE.one) ? 0.6 : 1 }}>
              <span style={{ fontSize: px(18), lineHeight: 1.1 }}>Buka 1×</span>{free ? <span style={{ fontSize: px(23) }}>Gratis</span> : price(GAYA_PRICE.one)}
            </button>
            <button onClick={() => askOpen(5)} disabled={noCash(GAYA_PRICE.five)} style={{ ...btn('linear-gradient(180deg,#ffd45a,#f5a623)', '#b9740c', '#6a3a00'), opacity: noCash(GAYA_PRICE.five) ? 0.6 : 1 }}>
              <span style={{ fontSize: px(18), lineHeight: 1.1 }}>Buka 5×</span>{free ? <span style={{ fontSize: px(23) }}>Gratis</span> : price(GAYA_PRICE.five)}
            </button>
          </div>
        </div>
      </div>

      {note && <div style={{ marginTop: px(8), textAlign: 'center', fontWeight: 800, fontSize: px(16), color: '#b3402a' }}>{note}</div>}
      {busy && <div style={{ marginTop: px(8), textAlign: 'center', fontWeight: 800, fontSize: px(16), color: '#8a6d4a' }}>Membuka peti…</div>}

      <div ref={listRef} style={{ scrollMarginTop: px(8) }}>
        <div style={{ margin: `${px(14)}px 0 0`, fontWeight: 800, fontSize: px(17), color: BROWN }}>Isi peti · {fmt(ownedCount)}/{fmt(GAYA_TOTAL)} dimiliki</div>
        {(['Epic', 'Rare', 'Common'] as GayaRarity[]).map(section)}
        <ul style={{ listStyle: 'none', margin: `${px(12)}px 0 ${px(6)}px`, padding: 0, fontSize: px(15), fontWeight: 700, color: '#6a5a48', display: 'flex', flexDirection: 'column', gap: px(5) }}>
          <li>⭐ Epic dijamin paling lambat di peti ke-{GAYA_PITY}</li>
          <li>💙 Item dobel diganti Crystal: Epic +120, Rare +40, Common +15</li>
          <li>👕 Gaya yang kamu dapat terbuka di Lemari &gt; Baju &gt; Gaya</li>
        </ul>
      </div>

      {ask && (
        <GachaConfirm
          title={`Buka ${ask} Gacha Gaya?`} count={ask} price={ask === 5 ? GAYA_PRICE.five : GAYA_PRICE.one}
          balanceLabel="Sisa Crystal" balance={crystal} icon={(z) => <CrystalGem size={z} />}
          chest={CHEST} px={px} font={font} onCancel={() => setAsk(null)} onConfirm={() => { const n = ask; setAsk(null); open(n); }}
        />
      )}
    </div>
  );
}
