'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Sprite } from './ShopSprites';
import type { SpriteKey } from './ShopSprites';
import GachaConfirm from './GachaConfirm';
import { CHEST_PURPLE } from './GachaChestOpen';
import { NATAL_GROUPS, NATAL_PITY, NATAL_POOL, NATAL_PRICE, natalGroupPct } from '@/lib/natalGacha';
import type { NatalBonusKind, NatalDrop, NatalItem } from '@/lib/natalGacha';

interface Props {
  px: (n: number) => number;
  font: string;
  gems: number;
  onOpen?: (n: 1 | 10) => Promise<NatalDrop[] | 'kurang' | 'gagal'>;
  /** Dev: gratis (tombol tetap aktif, Gems tidak terpotong). */
  free?: boolean;
  banner?: string;
  /** Jumlah peti sejak Mythic terakhir. */
  pity?: number;
  /** Item unik yang sudah dimiliki (kunci NATAL_POOL). */
  owned?: string[];
  /** Waktu banner berakhir (ms). Kosong = 1 Januari 2027. */
  endsAt?: number;
}

const BROWN = '#5a3b1e';
const RARITY_COLOR: Record<string, string> = { Mythic: '#e0529c', Legendary: '#c9961f', Epic: '#8e44d6', Rare: '#1f64cc', Common: '#7a6a58' };
const fmtPct = (n: number) => n.toLocaleString('id-ID', { maximumFractionDigits: 2 });

function Permata({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M6 3h12l4.500 6L12 21.500 1.500 9z" fill="#d23fe6" />
      <path d="M6 3h12l4.500 6h-21z" fill="#f08cff" />
      <path d="M12 21.500L7.500 9h9z" fill="#a51ec0" />
      <path d="M6 3h12l4.500 6L12 21.500 1.500 9z" fill="none" stroke="#7a1090" strokeWidth="1.100" strokeLinejoin="round" />
    </svg>
  );
}

function Star4({ s, fill, stroke }: { s: number; fill: string; stroke: string }) {
  return (
    <svg width={s} height={s} viewBox="0 0 16 16" aria-hidden style={{ flex: 'none' }}>
      <path d="M8 1l1.800 5.200L15 8l-5.200 1.800L8 15l-1.800-5.200L1 8l5.200-1.800z" fill={fill} stroke={stroke} strokeWidth="1" strokeLinejoin="round" />
      <path d="M13 1.500l.5 1.500 1.500.5-1.500.5-.5 1.500-.5-1.500L11 3.500l1.500-.5z" fill="#fff" opacity=".9" />
    </svg>
  );
}

function BonusIcon({ kind, s }: { kind: NatalBonusKind; s: number }) {
  const base = { width: s, height: s, viewBox: '0 0 16 16', 'aria-hidden': true, style: { flex: 'none' as const } };
  if (kind === 'gem')
    return (<svg {...base}><path d="M3 2h10l3 4-8 9L0 6z" fill="#ff4d86" stroke="#a8123f" strokeWidth="1" strokeLinejoin="round" /><path d="M5 4h6l1.500 2H3.500z" fill="#ffb3cc" /></svg>);
  if (kind === 'luck')
    return (<svg {...base}>{[[5, 5], [11, 5], [5, 11], [11, 11]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="3.300" fill="#3fbf55" stroke="#1d7a30" strokeWidth="1" />)}<rect x="7.200" y="7.200" width="1.600" height="1.600" fill="#1d7a30" /></svg>);
  if (kind === 'xp')
    return (<svg {...base}><rect x="0.500" y="1.500" width="15" height="13" rx="3" fill="#3b7bff" stroke="#1b3f9a" strokeWidth="1" /><text x="8" y="11.500" textAnchor="middle" fontSize="8.500" fontWeight="900" fill="#fff" fontFamily="sans-serif">XP</text></svg>);
  if (kind === 'crystal')
    return (<svg {...base}><path d="M5 1h6l4 5-7 9L1 6z" fill="#4db8ff" stroke="#1f78c8" strokeWidth="1" strokeLinejoin="round" /><path d="M5 1l3 5 3-5M1 6h14M8 6v9" fill="none" stroke="#b8e6ff" strokeWidth=".8" /></svg>);
  if (kind === 'power')
    return (<svg {...base}><path d="M9.500 1L3 9h4l-1 6 7-9H9z" fill="#ffd23a" stroke="#b9740c" strokeWidth="1" strokeLinejoin="round" /></svg>);
  if (kind === 'fish')
    return (<svg {...base}><path d="M1 10q4-6 9-2l3-2-.5 3 .5 3-3-2q-5 3-9-0z" fill="#4aa8ff" stroke="#1b5fb0" strokeWidth="1" strokeLinejoin="round" /><path d="M12 1v4M10 3l2-2 2 2" fill="none" stroke="#ffc83a" strokeWidth="1.400" strokeLinecap="round" strokeLinejoin="round" /></svg>);
  if (kind === 'lure')
    return (<svg {...base}><circle cx="8" cy="9" r="4.500" fill="#ff5a4a" stroke="#a8201a" strokeWidth="1" /><path d="M3.500 9h9" stroke="#fff" strokeWidth="1.400" /><path d="M8 1v3.500" stroke="#8a7a68" strokeWidth="1.200" strokeLinecap="round" /></svg>);
  if (kind === 'mut') return <Star4 s={s} fill="#b78bff" stroke="#5a2aa0" />;
  return <Star4 s={s} fill="#9a7bff" stroke="#4a2a9a" />;
}

function Chip({ px, kind, v, dark }: { px: (n: number) => number; kind: NatalBonusKind; v: string; dark?: boolean }) {
  const mut = kind === 'mut';
  const bg = dark ? (mut ? 'rgba(120,24,48,.72)' : 'rgba(46,24,70,.78)') : (mut ? '#ffd9df' : '#f1e8fb');
  const fg = dark ? '#fff' : '#4a2a6a';
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(4), background: bg, color: fg, fontWeight: 800, fontSize: px(13), borderRadius: 99, padding: `${px(2)}px ${px(8)}px ${px(2)}px ${px(4)}px`, whiteSpace: 'nowrap', boxShadow: mut ? `inset 0 0 0 ${px(1.5)}px ${dark ? '#d8455f' : '#e0788a'}` : undefined }}>
      <BonusIcon kind={kind} s={px(16)} />{v}
    </span>
  );
}

const byKey = (k: string) => NATAL_POOL.find((i) => i.key === k) as NatalItem;

export default function ShopNatal({ px, font, gems, onOpen, free, banner = '/banner/natal-bagi-kado.jpg', pity = 0, owned = [], endsAt }: Props) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [ask, setAsk] = useState<1 | 10 | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const endMs = endsAt ?? new Date(2027, 0, 1).getTime();
  const leftMs = Math.max(0, endMs - now);
  const leftD = Math.floor(leftMs / 86400000);
  const leftH = Math.floor((leftMs % 86400000) / 3600000);
  const sisaPeti = Math.max(1, NATAL_PITY - Math.max(0, Math.floor(pity)));
  const pityPct = Math.min(100, (Math.max(0, pity) / NATAL_PITY) * 100);

  const open = async (n: 1 | 10) => {
    if (busy) return;
    if (!onOpen) { setNote('Gacha belum tersambung'); return; }
    setBusy(true); setNote('');
    try {
      const r = await onOpen(n);
      if (Array.isArray(r)) { /* hasil ditampilkan oleh animasi buka peti di layar game */ }
      else if (r === 'kurang') setNote('Gems kurang, top up dulu');
      else setNote('Gagal membuka peti, coba lagi');
    } catch { setNote('Gagal membuka peti, coba lagi'); }
    setBusy(false);
  };
  const askOpen = (n: 1 | 10) => { if (busy) return; if (free) open(n); else setAsk(n); };

  const btn = (bg: string, edge: string, color: string): CSSProperties => ({
    border: 0, background: bg, boxShadow: `0 ${px(4)}px 0 ${edge}`, color, fontFamily: font, fontWeight: 800, borderRadius: px(12),
    cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: px(2), padding: `${px(8)}px ${px(18)}px`,
  });
  const price = (n: number): ReactNode => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(6), fontSize: px(24) }}><Permata size={px(24)} />{n.toLocaleString('id-ID')}</span>
  );
  const noCash = (n: number) => busy || (!free && gems < n);

  // kartu info di atas banner: posisi mengikuti kartu pada gambar (persen dari banner)
  const card = (it: NatalItem, pos: CSSProperties, border: string, align: 'left' | 'center' | 'right') => (
    <div style={{ position: 'absolute', boxSizing: 'border-box', borderRadius: px(14), border: `${px(2.5)}px solid ${border}`, background: 'rgba(6,8,34,.94)', padding: `${px(6)}px ${px(10)}px`, textAlign: align, color: '#fff', ...pos }}>
      <div style={{ fontWeight: 800, fontSize: px(17) }}>{it.name}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(4), alignItems: 'center', justifyContent: align === 'right' ? 'flex-end' : align === 'center' ? 'center' : 'flex-start', marginTop: px(2) }}>
        <span style={{ color: '#ff7fc0', fontWeight: 800, fontSize: px(13) }}>{it.rarity}</span>
        {(it.bonus ?? []).map(([k, v]) => <Chip key={k + v} px={px} kind={k} v={v} dark />)}
      </div>
    </div>
  );

  const label = (t: string) => <div style={{ fontSize: px(15), fontWeight: 800, color: '#6a5a48', margin: `${px(10)}px 0 ${px(4)}px` }}>{t}</div>;
  const panel: CSSProperties = { borderRadius: px(16), border: `${px(2)}px solid #e6d4b0`, background: '#fffdf7', overflow: 'hidden', marginBottom: px(8) };

  return (
    <div>
      <div style={{ position: 'relative', borderRadius: px(20), overflow: 'hidden', border: `${px(3)}px solid #2a2158`, background: '#0b1030', color: '#fff', fontFamily: font }}>
        <div style={{ position: 'relative', width: '100%', aspectRatio: '1824 / 558' }}>
          <img src={banner} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }} />
          <div style={{ position: 'absolute', top: px(8), left: 0, right: 0, textAlign: 'center' }}>
            <div style={{ fontSize: px(30), fontWeight: 800, textShadow: '0 2px 8px rgba(0,0,0,.85)' }}>Natal Bagi Kado</div>
            <span style={{ display: 'inline-block', background: '#d4283f', borderRadius: 99, fontWeight: 800, fontSize: px(13), padding: `${px(1)}px ${px(14)}px` }}>{leftMs > 0 ? `Berakhir ${leftD} hari ${leftH} jam lagi` : 'Banner sudah berakhir'}</span>
          </div>
          <button onClick={() => listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })} style={{ position: 'absolute', top: px(10), right: px(10), background: 'rgba(10,14,40,.62)', border: '1.5px solid rgba(255,255,255,.6)', color: '#fff', fontFamily: font, fontWeight: 800, fontSize: px(14), borderRadius: 99, padding: `${px(6)}px ${px(16)}px`, cursor: 'pointer' }}>Lihat peluang</button>
          {card(byKey('kado'), { left: '1.1%', top: '72.9%', width: '31.1%', height: '25.4%' }, '#4fc3d0', 'left')}
          {card(byKey('rusa'), { left: '35.5%', top: '72.9%', width: '30%', height: '25.4%' }, '#d9a032', 'center')}
          {card(byKey('lonceng'), { left: '68.6%', top: '65.2%', width: '31%', height: '33.2%' }, '#d9a032', 'right')}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: px(12), padding: `${px(12)}px ${px(14)}px`, background: 'linear-gradient(90deg,#102a22,#3a1418 60%,#4a1620)' }}>
          <Sprite k="chest" size={px(50)} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: px(17), marginBottom: px(6) }}>Mythic dijamin dalam <b style={{ color: '#ffd45a', fontSize: px(20) }}>{sisaPeti.toLocaleString('id-ID')}</b> peti</div>
            <div style={{ height: px(9), borderRadius: 99, background: 'rgba(255,255,255,.2)', overflow: 'hidden' }}><div style={{ width: pityPct + '%', height: '100%', background: 'linear-gradient(90deg,#3fbf55,#ffd45a,#ff6f6f)' }} /></div>
          </div>
          <button onClick={() => askOpen(1)} disabled={noCash(NATAL_PRICE.one)} style={{ ...btn('linear-gradient(180deg,#2f86f0,#1458b8)', '#0d3f8a', '#fff'), opacity: noCash(NATAL_PRICE.one) ? 0.6 : 1 }}>
            <span style={{ fontSize: px(16) }}>Buka 1×</span>{free ? <span style={{ fontSize: px(24) }}>Gratis</span> : price(NATAL_PRICE.one)}
          </button>
          <button onClick={() => askOpen(10)} disabled={noCash(NATAL_PRICE.ten)} style={{ ...btn('linear-gradient(180deg,#ffd45a,#f5a623)', '#b9740c', '#6a1a0a'), position: 'relative', opacity: noCash(NATAL_PRICE.ten) ? 0.6 : 1 }}>
            <span style={{ position: 'absolute', top: -px(13), left: '50%', transform: 'translateX(-50%)', background: '#2fa24a', color: '#fff', fontSize: px(13), fontWeight: 800, borderRadius: 99, padding: `${px(1)}px ${px(12)}px`, whiteSpace: 'nowrap', boxShadow: `0 ${px(2)}px 0 #176a2a` }}>Hemat 20%</span>
            <span style={{ fontSize: px(16) }}>Buka 10×</span>{free ? <span style={{ fontSize: px(24) }}>Gratis</span> : price(NATAL_PRICE.ten)}
          </button>
        </div>
      </div>

      {note && <div style={{ marginTop: px(8), textAlign: 'center', fontWeight: 800, fontSize: px(15), color: '#b3402a' }}>{note}</div>}
      {busy && <div style={{ marginTop: px(8), textAlign: 'center', fontWeight: 800, fontSize: px(15), color: '#8a6d4a' }}>Membuka peti…</div>}

      <div ref={listRef} style={{ scrollMarginTop: px(8) }}>
        {NATAL_GROUPS.map(({ g, label: gl }) => (
          <div key={g}>
            {label(`${gl} · ${fmtPct(natalGroupPct(g))}%`)}
            <div style={panel}>
              {NATAL_POOL.filter((i) => i.group === g).map((it, i) => (
                <div key={it.key} style={{ display: 'flex', alignItems: 'center', gap: px(14), padding: `${px(9)}px ${px(16)}px`, borderTop: i ? '1px solid #ecdfc4' : 'none' }}>
                  <span style={{ width: px(52), display: 'flex', justifyContent: 'center', flex: 'none' }}><Sprite k={it.key as SpriteKey} size={px(44)} /></span>
                  <div style={{ flex: 'none', minWidth: px(150) }}>
                    <div style={{ fontWeight: 800, fontSize: px(18), color: BROWN }}>{it.name}</div>
                    <div style={{ fontWeight: 800, fontSize: px(13), color: '#8a7a68' }}>
                      <span style={{ color: RARITY_COLOR[it.rarity] }}>{it.rarity}</span> · {fmtPct(it.weight)}%
                      {owned.includes(it.key) && <> · <span style={{ color: '#2a8a3a' }}>Punyamu</span></>}
                    </div>
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: px(5), alignItems: 'center', justifyContent: 'flex-end' }}>
                    {it.bonus ? it.bonus.map(([k, v]) => <Chip key={k + v} px={px} kind={k} v={v} />)
                      : it.kind === 'item' ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(5) }}>{it.crystal && <Sprite k="crystal" size={px(22)} />}<b style={{ fontSize: px(19), color: BROWN }}>{it.crystal ? it.crystal : `×${it.qty}`}</b></span> : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        <ul style={{ listStyle: 'none', margin: `${px(10)}px 0 ${px(6)}px`, padding: 0, fontSize: px(14), fontWeight: 700, color: '#6a5a48', display: 'flex', flexDirection: 'column', gap: px(5) }}>
          <li>⭐ Mythic dijamin paling lambat di peti ke-{NATAL_PITY.toLocaleString('id-ID')}</li>
          <li>💜 Item dobel diganti Gems: Mythic +800, Epic +150, Rare +50</li>
        </ul>
      </div>

      {ask && (
        <GachaConfirm
          title={`Buka ${ask} Gacha Natal?`} count={ask} price={ask === 10 ? NATAL_PRICE.ten : NATAL_PRICE.one}
          balanceLabel="Sisa Gems" balance={gems} icon={(z) => <Permata size={z} />}
          chest={{ ...CHEST_PURPLE, body: '#d9609a', lid: '#f08abf' }} px={px} font={font} onCancel={() => setAsk(null)} onConfirm={() => { const n = ask; setAsk(null); open(n); }}
        />
      )}
    </div>
  );
}
