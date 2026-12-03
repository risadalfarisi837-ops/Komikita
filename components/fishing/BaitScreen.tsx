'use client';

import { useState } from 'react';
import type { CSSProperties, ReactElement } from 'react';
import { BAITS, BAITS_BY_ID, RARITY, formatNum } from '@/lib/fishing';
import type { Rarity } from '@/lib/fishing';
import { CrystalIcon, PermataIcon } from './Shop';

interface Props {
  px: (n: number) => number;
  font: string;
  crystal: number;
  gems: number;
  baits: Record<string, number>;
  equipped: string; // id umpan yang sedang dipakai ('' = belum ada)
  rodLuck: number; // hoki joran (1 = +100%), untuk ringkasan total
  Sprite: (p: { id: string; size: number; dim?: boolean }) => ReactElement;
  onClose: () => void;
  onEquip: (id: string) => void;
  onBuy: (id: string, qty: number) => Promise<'ok' | 'kurang' | 'gagal'>;
  onOpenRod: () => void;
}

const BROWN = '#5a3b1e';
const RAR_COLOR: Partial<Record<Rarity, string>> = { common: '#b3bfd2', uncommon: '#4fbf5a', rare: '#3b8cf0', epic: '#9b6bff', legendary: '#f5a623' };
const rc = (r: Rarity) => RAR_COLOR[r] || '#b3bfd2';

const CloverI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 16 16" style={{ flex: 'none' }}><g fill="#2fae4f" stroke="rgba(0,0,0,0.3)" strokeWidth="0.8"><rect x="1" y="5" width="6" height="6" rx="2" /><rect x="9" y="5" width="6" height="6" rx="2" /><rect x="5" y="1" width="6" height="6" rx="2" /><rect x="5" y="9" width="6" height="6" rx="2" /></g></svg>
);
const BobberI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 20 20" style={{ flex: 'none' }}><path d="M10 1v4" stroke="#9aa6b5" strokeWidth="1.6" strokeLinecap="round" /><path d="M5.2 10.6a4.8 4.8 0 019.6 0z" fill="#ff4d4d" stroke="#fff" strokeWidth="1" /><path d="M5.2 10.6a4.8 4.8 0 009.6 0z" fill="#fff" stroke="#c9c9c9" strokeWidth="1" /><path d="M10 15.6V19" stroke="#9aa6b5" strokeWidth="1.6" strokeLinecap="round" /></svg>
);
const WormI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ flex: 'none' }}><path d="M3 15c3-6 6 2 9-3s6 1 9-4" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /><path d="M3 15c3-6 6 2 9-3s6 1 9-4" fill="none" stroke="#ff8fa3" strokeWidth="2.4" strokeLinecap="round" /></svg>
);

export default function BaitScreen(p: Props) {
  const { px, font, crystal, gems, baits, equipped, rodLuck, Sprite } = p;
  const [sel, setSel] = useState(equipped || BAITS.find((b) => (baits[b.id] ?? 0) > 0)?.id || BAITS[0].id);
  const [busy, setBusy] = useState(false);

  const cur = BAITS_BY_ID[sel] || BAITS[0];
  const have = baits[cur.id] ?? 0;
  const eq = BAITS_BY_ID[equipped];
  const pct = (n: number) => '+' + Math.round(n * 100) + '%';
  const totalLuck = rodLuck + (eq ? eq.luck : 0);

  const buy = async (qty: number) => {
    if (busy) return;
    setBusy(true);
    try { await p.onBuy(cur.id, qty); } finally { setBusy(false); }
  };

  const yellow = (can: boolean): CSSProperties => ({
    flex: 1, border: 0, borderRadius: px(14), cursor: can && !busy ? 'pointer' : 'default', fontFamily: font, fontWeight: 800, color: '#5a3a00',
    background: 'linear-gradient(180deg,#ffd869,#f5b82e)', boxShadow: `0 ${px(4)}px 0 #c98a10`, padding: `${px(7)}px ${px(4)}px`,
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(1), opacity: can ? 1 : 0.5, filter: can ? 'none' : 'grayscale(.4)',
  });
  const tab = (on: boolean): CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: px(8), width: '100%', boxSizing: 'border-box', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(19),
    borderRadius: px(16), padding: `${px(12)}px ${px(12)}px`, color: on ? '#fff' : BROWN,
    background: on ? 'linear-gradient(180deg,#3b8cf0,#1f64cc)' : 'transparent', boxShadow: on ? `0 ${px(4)}px 0 #164b9c` : 'none',
  });
  const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: px(5), background: '#e9f3ff', border: `${px(1.5)}px solid #cfe2fb`, borderRadius: 99, padding: `${px(3)}px ${px(10)}px`, fontWeight: 800, fontSize: px(16), color: '#1d6b3c' };
  const counter: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: px(6), background: 'rgba(0,30,90,0.35)', borderRadius: 99, padding: `${px(5)}px ${px(12)}px`, fontWeight: 800, fontSize: px(18), color: '#fff' };

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.6)' }} onClick={p.onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: `min(96%, ${px(1000)}px)`, height: `min(94%, ${px(560)}px)`,
          display: 'flex', flexDirection: 'column', borderRadius: px(26), overflow: 'hidden', border: `${px(4)}px solid #0b4aa8`, background: '#fff6e2', boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: font, color: BROWN,
        }}
      >
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: px(10), padding: `${px(8)}px ${px(14)}px`, background: 'linear-gradient(180deg,#1b7ae8,#0f5fc4)', color: '#fff', flex: 'none' }}>
          <div style={{ width: px(40), height: px(40), borderRadius: '50%', background: '#fff6e2', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${px(2)}px solid #cfe2fb` }}><WormI s={px(26)} /></div>
          <div style={{ fontWeight: 800, fontSize: px(24), flex: 1 }}>Perlengkapan</div>
          <span style={counter}><CrystalIcon size={px(22)} />{formatNum(crystal)}</span>
          <span style={counter}><PermataIcon size={px(22)} />{formatNum(gems)}</span>
          <button onClick={p.onClose} aria-label="Tutup" style={{ width: px(42), height: px(42), borderRadius: px(12), border: 0, cursor: 'pointer', background: 'linear-gradient(180deg,#f0604d,#cf3a2a)', boxShadow: `0 ${px(3)}px 0 #8f2417`, color: '#fff', fontWeight: 800, fontSize: px(24), fontFamily: font, lineHeight: 1 }}>✕</button>
        </div>

        {/* isi */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: px(10), padding: px(10) }}>
          {/* kiri: tab + ringkasan hoki */}
          <div style={{ width: px(150), flex: 'none', display: 'flex', flexDirection: 'column', gap: px(6), background: '#f6ead0', borderRadius: px(18), padding: px(8), boxSizing: 'border-box' }}>
            <button style={tab(true)}><WormI s={px(24)} />Umpan</button>
            <button style={tab(false)} onClick={p.onOpenRod}><span style={{ fontSize: px(22), lineHeight: 1 }}>🎣</span>Rod</button>
            <div style={{ flex: 1 }} />
            <div style={{ background: '#e4f5dc', borderRadius: px(12), padding: `${px(8)}px ${px(8)}px`, display: 'flex', alignItems: 'flex-start', gap: px(6), fontWeight: 800, fontSize: px(15), color: '#2a7a3a', lineHeight: 1.25 }}>
              <CloverI s={px(20)} />
              <span>Hoki {pct(totalLuck)}{eq ? <><br /><span style={{ fontSize: px(12), opacity: 0.8 }}>joran {pct(rodLuck)} + umpan {pct(eq.luck)}</span></> : null}</span>
            </div>
          </div>

          {/* tengah: detail umpan */}
          <div style={{ width: px(262), flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(6), background: '#f6ead0', borderRadius: px(18), padding: px(10), boxSizing: 'border-box' }}>
            <div style={{ width: px(120), height: px(120), borderRadius: '50%', background: `radial-gradient(circle at 50% 45%, #fff 0, ${rc(cur.rarity)}33 70%, transparent 72%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: px(4) }}>
              <Sprite id={cur.id} size={px(84)} dim={have <= 0} />
            </div>
            <div style={{ fontWeight: 800, fontSize: px(24), lineHeight: 1.1, textAlign: 'center' }}>{cur.name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: px(8), flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: px(16), color: rc(cur.rarity) === '#b3bfd2' ? '#7a8799' : rc(cur.rarity) }}>{RARITY[cur.rarity].label}</span>
              {equipped === cur.id ? (
                <span style={{ background: '#2fae4f', color: '#fff', fontWeight: 800, fontSize: px(15), borderRadius: 99, padding: `${px(2)}px ${px(10)}px` }}>✓ Dipakai</span>
              ) : have > 0 ? (
                <button onClick={() => p.onEquip(cur.id)} style={{ border: 0, cursor: 'pointer', fontFamily: font, background: 'linear-gradient(180deg,#3b8cf0,#1f64cc)', boxShadow: `0 ${px(3)}px 0 #164b9c`, color: '#fff', fontWeight: 800, fontSize: px(15), borderRadius: 99, padding: `${px(3)}px ${px(14)}px` }}>Pakai</button>
              ) : (
                <span style={{ background: '#d9cdb4', color: '#7a6a4a', fontWeight: 800, fontSize: px(14), borderRadius: 99, padding: `${px(2)}px ${px(10)}px` }}>Stok kosong · beli dulu</span>
              )}
            </div>
            <div style={{ display: 'flex', gap: px(6), flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={pill}><BobberI s={px(18)} />{pct(cur.speed)}</span>
              <span style={pill}><CloverI s={px(18)} />{pct(cur.luck)}</span>
            </div>
            <div style={{ fontSize: px(14), fontWeight: 700, opacity: 0.75, textAlign: 'center', lineHeight: 1.2 }}>{cur.desc}</div>
            <div style={{ fontSize: px(14), fontWeight: 800, opacity: 0.85 }}>Punya: {formatNum(have)}</div>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', gap: px(8), width: '100%' }}>
              {[10, 50].map((q) => {
                const cost = cur.price * q;
                const can = crystal >= cost;
                return (
                  <button key={q} disabled={!can || busy} onClick={() => buy(q)} style={yellow(can)}>
                    <span style={{ fontSize: px(18) }}>Beli {q}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(4), fontSize: px(17) }}><CrystalIcon size={px(18)} />{formatNum(cost)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* kanan: kisi umpan */}
          <div style={{ flex: 1, minWidth: 0, overflowY: 'auto', background: '#fff8ea', borderRadius: px(18), padding: px(8), boxSizing: 'border-box' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${px(78)}px, 1fr))`, gap: px(8) }}>
              {BAITS.map((b) => {
                const n = baits[b.id] ?? 0;
                const on = sel === b.id;
                const col = rc(b.rarity);
                return (
                  <button
                    key={b.id}
                    onClick={() => { setSel(b.id); if ((baits[b.id] ?? 0) > 0 && equipped !== b.id) p.onEquip(b.id); }}
                    style={{
                      position: 'relative', aspectRatio: '1 / 1', borderRadius: px(16), cursor: 'pointer', padding: 0, fontFamily: font,
                      border: `${px(on ? 4 : 3)}px solid ${col}`, background: on ? '#e8f2ff' : n > 0 ? '#fff' : '#ece4d3',
                      boxShadow: on ? `0 0 0 ${px(2)}px #fff, 0 0 ${px(10)}px ${col}` : `0 ${px(3)}px 0 ${col}55`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <Sprite id={b.id} size={px(44)} dim={n <= 0} />
                    <span style={{ position: 'absolute', right: px(4), bottom: px(3), minWidth: px(22), textAlign: 'center', background: '#fff', border: `${px(1.5)}px solid #d9d2c0`, borderRadius: 99, padding: `0 ${px(6)}px`, fontWeight: 800, fontSize: px(14), color: n > 0 ? BROWN : '#a89270', lineHeight: 1.35 }}>{formatNum(n)}</span>
                    {equipped === b.id && <span style={{ position: 'absolute', right: px(-6), top: px(-6), width: px(24), height: px(24), borderRadius: '50%', background: '#2fae4f', border: `${px(2)}px solid #fff`, color: '#fff', fontWeight: 800, fontSize: px(15), display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>✓</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
