'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { RARITY, RODS, ROD_MAX_LV, clampRodLv, formatNum, rodAt, rodUpgradeCost } from '@/lib/fishing';
import type { Rarity, Rod } from '@/lib/fishing';
import { CrystalIcon, PermataIcon } from './Shop';
import RodArt from './RodArt';
import { ROD_SKINS } from './art';

interface Props {
  px: (n: number) => number;
  font: string;
  crystal: number;
  gems?: number;
  rodLuck?: number; // hoki joran terpasang (1 = +100%)
  baitLuck?: number; // hoki umpan terpasang
  rods: string[];
  rodLv: Record<string, number>;
  equippedRod: string;
  buying: string;
  upgrading: string;
  onClose: () => void;
  onBuy: (id: string) => void;
  onEquip: (id: string) => void;
  onUpgrade: (id: string) => void;
  onOpenBait?: () => void;
}

const BROWN = '#5a3b1e';
const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

// ---------- ikon statistik (piksel kecil, sama gayanya dengan HUD) ----------
const CloverI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 16 16" style={{ flex: 'none' }}><g fill="#2fae4f" stroke="rgba(0,0,0,0.3)" strokeWidth="0.8"><rect x="1" y="5" width="6" height="6" rx="2" /><rect x="9" y="5" width="6" height="6" rx="2" /><rect x="5" y="1" width="6" height="6" rx="2" /><rect x="5" y="9" width="6" height="6" rx="2" /></g></svg>
);
const CoinI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 16 16" style={{ flex: 'none' }}><circle cx="8" cy="8" r="6.5" fill="#f5c451" stroke="#9a6a10" strokeWidth="1.4" /><path d="M8 4.5v7M6 6.6c0-1 4-1 4 0s-4 1.2-4 2.6 4 1.1 4 0" stroke="#9a6a10" strokeWidth="1.2" fill="none" strokeLinecap="round" /></svg>
);
const XpI = ({ s }: { s: number }) => (
  <svg width={s * 1.3} height={s} viewBox="0 0 26 20" style={{ flex: 'none' }}><rect x="1" y="2" width="24" height="16" rx="3" fill="#3b7fe0" stroke="#9cc4ff" strokeWidth="1.4" /><text x="13" y="14.2" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">XP</text></svg>
);
const BoltI = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 16 16" style={{ flex: 'none' }}><path d="M9.5 1L3 9h4l-1 6 7-8.5H9z" fill="#f5a623" stroke="#a86b00" strokeWidth="1" strokeLinejoin="round" /></svg>
);

// Julukan efek khas tiap joran (sama dengan yang terlihat di tangan karakter)
const FX_LABEL: Record<string, string> = {
  default: 'Serat kayu',
  fiber: 'Garis fiber',
  karbon: 'Anyaman karbon',
  perak: 'Kilau berjalan',
  emas: 'Permata & kilau emas',
  kristal: 'Kristal berkedip',
  bulan: 'Bulan & bintang',
  naga: 'Naga melilit batang',
  sisik: 'Sisik naga & api',
  tentakel: 'Tentakel bercahaya',
};
const RARITY_GLOW: Record<Rarity, number> = { common: 0, uncommon: 0, rare: 1, epic: 2, legendary: 3, mythic: 4, divine: 4, secret: 4 };


const CoinWorm = ({ s }: { s: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" style={{ flex: 'none' }}><path d="M3 15c3-6 6 2 9-3s6 1 9-4" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" /><path d="M3 15c3-6 6 2 9-3s6 1 9-4" fill="none" stroke="#ff8fa3" strokeWidth="2.4" strokeLinecap="round" /></svg>
);

export default function RodScreen(p: Props) {
  const { px, font, crystal, rods, rodLv, equippedRod, buying, upgrading } = p;
  const list = RODS.filter((r) => !r.gachaOnly || rods.includes(r.id));
  const [sel, setSel] = useState(list.find((r) => r.id === equippedRod)?.id || list[0]?.id || RODS[0].id);
  const gridRef = useRef<HTMLDivElement>(null);

  // buka langsung di joran yang sedang dipakai
  useEffect(() => {
    const box = gridRef.current;
    const el = box?.querySelector<HTMLElement>('[data-sel="1"]');
    if (box && el) box.scrollTop = Math.max(0, el.offsetTop - (box.clientHeight - el.offsetHeight) / 2);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pct = (n: number) => '+' + Math.round(n * 100) + '%';
  const totalLuck = (p.rodLuck ?? 0) + (p.baitLuck ?? 0);

  const yellow = (can: boolean, busy: boolean): CSSProperties => ({
    flex: 1, border: 0, borderRadius: px(14), cursor: can && !busy ? 'pointer' : 'default', fontFamily: font, fontWeight: 800, color: '#5a3a00',
    background: 'linear-gradient(180deg,#ffd869,#f5b82e)', boxShadow: `0 ${px(4)}px 0 #c98a10`, padding: `${px(7)}px ${px(4)}px`,
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(1), opacity: can ? 1 : 0.5, filter: can ? 'none' : 'grayscale(.4)',
  });
  const blue = (busy: boolean): CSSProperties => ({
    flex: 1, border: 0, borderRadius: px(14), cursor: busy ? 'default' : 'pointer', fontFamily: font, fontWeight: 800, color: '#fff',
    background: 'linear-gradient(180deg,#3b8cf0,#1f64cc)', boxShadow: `0 ${px(4)}px 0 #164b9c`, padding: `${px(7)}px ${px(4)}px`,
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(1), opacity: busy ? 0.6 : 1,
  });
  const tab = (on: boolean): CSSProperties => ({
    display: 'flex', alignItems: 'center', gap: px(8), width: '100%', boxSizing: 'border-box', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(19),
    borderRadius: px(16), padding: `${px(12)}px ${px(12)}px`, color: on ? '#fff' : BROWN,
    background: on ? 'linear-gradient(180deg,#3b8cf0,#1f64cc)' : 'transparent', boxShadow: on ? `0 ${px(4)}px 0 #164b9c` : 'none',
  });
  const counter: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: px(6), background: 'rgba(0,30,90,0.35)', borderRadius: 99, padding: `${px(5)}px ${px(12)}px`, fontWeight: 800, fontSize: px(18), color: '#fff' };

  const StatRow = ({ icon, value, label, frac, c1, c2 }: { icon: ReactNode; value: string; label: string; frac: number; c1: string; c2: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: px(6), minHeight: px(24), width: '100%' }} aria-label={label}>
      <span style={{ width: px(28), display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0, height: px(10), borderRadius: 99, background: '#f5e5c4', overflow: 'hidden' }}>
        <div style={{ width: Math.min(100, Math.max(0, frac * 100)) + '%', height: '100%', borderRadius: 99, background: `linear-gradient(180deg,${c1},${c2})`, minWidth: frac > 0 ? px(8) : 0 }} />
      </div>
      <span style={{ width: px(54), textAlign: 'right', fontWeight: 800, fontSize: px(16), color: value === '0' || value === '+0%' ? '#a89270' : '#7a5c36' }}>{value}</span>
    </div>
  );

  // Skala bar = nilai tertinggi di semua joran (Lv maks), supaya beda antar joran kelihatan
  const top = RODS.reduce((m, r) => { const x = rodAt(r, ROD_MAX_LV); return { luck: Math.max(m.luck, x.luck), money: Math.max(m.money, x.money), xp: Math.max(m.xp, x.xp) }; }, { luck: 0.01, money: 0.01, xp: 0.01 });
  const maxPower = Math.max(...RODS.map((r) => r.power));

  const cur = RODS.find((r) => r.id === sel) || list[0] || RODS[0];
  const owned = rods.includes(cur.id);
  const isEq = equippedRod === cur.id;
  const lv = clampRodLv(rodLv[cur.id]);
  const e = rodAt(cur, owned ? lv : 1);
  const rar = RARITY[cur.rarity];
  const sk = ROD_SKINS[cur.id] || ROD_SKINS.default;
  const aura = sk.glow || rar.color;
  const stars = RARITY_ORDER.indexOf(cur.rarity) + 1;
  const maxed = lv >= ROD_MAX_LV;
  const cost = rodUpgradeCost(cur, lv);
  const upBusy = upgrading === cur.id;
  const buyBusy = buying === cur.id;

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 40, background: 'rgba(0,0,0,0.6)' }} onClick={p.onClose}>
      <style>{`@keyframes rodPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.08) saturate(1.15)}}`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', width: `min(96%, ${px(1000)}px)`, height: `min(94%, ${px(560)}px)`,
          display: 'flex', flexDirection: 'column', borderRadius: px(26), overflow: 'hidden', border: `${px(4)}px solid #0b4aa8`, background: '#fff6e2', boxShadow: '0 12px 40px rgba(0,0,0,0.5)', fontFamily: font, color: BROWN,
        }}
      >
        {/* header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: px(10), padding: `${px(8)}px ${px(14)}px`, background: 'linear-gradient(180deg,#1b7ae8,#0f5fc4)', color: '#fff', flex: 'none' }}>
          <div style={{ width: px(40), height: px(40), borderRadius: '50%', background: '#fff6e2', display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${px(2)}px solid #cfe2fb`, fontSize: px(22) }}>🎣</div>
          <div style={{ fontWeight: 800, fontSize: px(24), flex: 1 }}>Perlengkapan</div>
          <span style={counter}><CrystalIcon size={px(22)} />{formatNum(crystal)}</span>
          <span style={counter}><PermataIcon size={px(22)} />{formatNum(p.gems ?? 0)}</span>
          <button onClick={p.onClose} aria-label="Tutup" style={{ width: px(42), height: px(42), borderRadius: px(12), border: 0, cursor: 'pointer', background: 'linear-gradient(180deg,#f0604d,#cf3a2a)', boxShadow: `0 ${px(3)}px 0 #8f2417`, color: '#fff', fontWeight: 800, fontSize: px(24), fontFamily: font, lineHeight: 1 }}>✕</button>
        </div>

        {/* isi */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: px(10), padding: px(10) }}>
          {/* kiri: tab + ringkasan hoki */}
          <div style={{ width: px(150), flex: 'none', display: 'flex', flexDirection: 'column', gap: px(6), background: '#f6ead0', borderRadius: px(18), padding: px(8), boxSizing: 'border-box' }}>
            <button style={tab(false)} onClick={p.onOpenBait}><CoinWorm s={px(24)} />Umpan</button>
            <button style={tab(true)}><span style={{ fontSize: px(22), lineHeight: 1 }}>🎣</span>Rod</button>
            <div style={{ flex: 1 }} />
            <div style={{ background: '#e4f5dc', borderRadius: px(12), padding: `${px(8)}px ${px(8)}px`, display: 'flex', alignItems: 'flex-start', gap: px(6), fontWeight: 800, fontSize: px(15), color: '#2a7a3a', lineHeight: 1.25 }}>
              <CloverI s={px(20)} />
              <span>Hoki {pct(totalLuck)}<br /><span style={{ fontSize: px(12), opacity: 0.8 }}>joran {pct(p.rodLuck ?? 0)} + umpan {pct(p.baitLuck ?? 0)}</span></span>
            </div>
          </div>

          {/* tengah: detail joran */}
          <div style={{ width: px(262), flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(6), background: '#f6ead0', borderRadius: px(18), padding: px(10), boxSizing: 'border-box' }}>
            <div style={{ width: px(120), height: px(120), borderRadius: '50%', flex: 'none', marginTop: px(4), position: 'relative', overflow: 'hidden', border: `${px(3)}px solid ${rar.color}`, boxSizing: 'border-box', background: `radial-gradient(circle at 50% 40%, ${aura}66, #0b1222 74%)`, boxShadow: `0 0 ${px(12)}px ${aura}88`, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: owned ? 1 : 0.6, filter: owned ? 'none' : 'grayscale(.6)' }}>
              <RodArt id={cur.id} size={px(120)} animate />
            </div>
            <div style={{ fontWeight: 800, fontSize: px(24), lineHeight: 1.1, textAlign: 'center' }}>{cur.name}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: px(8), flexWrap: 'wrap', justifyContent: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: px(16), color: rar.color }}>{rar.label}</span>
              {isEq ? (
                <span style={{ background: '#2fae4f', color: '#fff', fontWeight: 800, fontSize: px(15), borderRadius: 99, padding: `${px(2)}px ${px(10)}px` }}>✓ Dipakai</span>
              ) : owned ? (
                <button onClick={() => p.onEquip(cur.id)} style={{ border: 0, cursor: 'pointer', fontFamily: font, background: 'linear-gradient(180deg,#3b8cf0,#1f64cc)', boxShadow: `0 ${px(3)}px 0 #164b9c`, color: '#fff', fontWeight: 800, fontSize: px(15), borderRadius: 99, padding: `${px(3)}px ${px(14)}px` }}>Pakai</button>
              ) : (
                <span style={{ background: '#d9cdb4', color: '#7a6a4a', fontWeight: 800, fontSize: px(14), borderRadius: 99, padding: `${px(2)}px ${px(10)}px` }}>Belum punya</span>
              )}
            </div>
            <div style={{ fontSize: px(15), letterSpacing: px(1), color: '#f2a516', lineHeight: 1 }} aria-label={`${stars} bintang`}>{'★'.repeat(stars)}</div>
            <div style={{ fontSize: px(14), fontWeight: 700, opacity: 0.75, textAlign: 'center', lineHeight: 1.2 }}>{FX_LABEL[cur.id] || 'Biasa'}</div>
            <div style={{ display: 'grid', gap: px(1), width: '100%', opacity: owned ? 1 : 0.7 }}>
              <StatRow icon={<CloverI s={px(18)} />} label="Hoki" value={pct(e.luck)} frac={e.luck / top.luck} c1="#7be08f" c2="#2fae4f" />
              <StatRow icon={<CoinI s={px(18)} />} label="Harga jual" value={pct(e.money)} frac={e.money / top.money} c1="#ffd869" c2="#e29a12" />
              <StatRow icon={<XpI s={px(14)} />} label="XP" value={pct(e.xp)} frac={e.xp / top.xp} c1="#6fb2ff" c2="#2a6fe0" />
              <StatRow icon={<BoltI s={px(18)} />} label="Kekuatan tarik" value={String(cur.power)} frac={cur.power / maxPower} c1="#ffb84d" c2="#e8710a" />
            </div>
            <div style={{ flex: 1 }} />
            <div style={{ display: 'flex', gap: px(8), width: '100%' }}>
              {owned ? (
                maxed ? (
                  <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: px(14), background: '#fff1c4', border: `${px(2.5)}px solid #f2cf6a`, color: '#a86b00', fontWeight: 800, fontSize: px(17), padding: `${px(10)}px 0` }}>Lv {lv} · Maks</div>
                ) : (
                  <button disabled={upBusy} onClick={() => p.onUpgrade(cur.id)} aria-label={`Upgrade ${cur.name}`} style={blue(upBusy)}>
                    <span style={{ fontSize: px(18) }}>Upgrade Lv {lv}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(4), fontSize: px(17), opacity: crystal >= cost ? 1 : 0.6 }}><CrystalIcon size={px(18)} />{formatNum(cost)}</span>
                  </button>
                )
              ) : cur.price > 0 ? (
                <button disabled={buyBusy || crystal < cur.price} onClick={() => p.onBuy(cur.id)} style={yellow(crystal >= cur.price, buyBusy)}>
                  <span style={{ fontSize: px(18) }}>Beli</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: px(4), fontSize: px(17) }}><CrystalIcon size={px(18)} />{formatNum(cur.price)}</span>
                </button>
              ) : (
                <div style={{ flex: 1, textAlign: 'center', color: '#9a8a6a', fontWeight: 800, fontSize: px(15), padding: `${px(10)}px 0` }}>Belum dimiliki</div>
              )}
            </div>
          </div>

          {/* kanan: kisi joran */}
          <div ref={gridRef} style={{ flex: 1, minWidth: 0, overflowY: 'auto', background: '#fff8ea', borderRadius: px(18), padding: px(8), boxSizing: 'border-box' }}>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(${px(78)}px, 1fr))`, gap: px(8) }}>
              {list.map((r) => {
                const o = rods.includes(r.id);
                const on = sel === r.id;
                const col = RARITY[r.rarity].color;
                const rl = clampRodLv(rodLv[r.id]);
                return (
                  <button
                    key={r.id}
                    data-sel={on ? '1' : '0'}
                    onClick={() => { setSel(r.id); if (rods.includes(r.id) && equippedRod !== r.id) p.onEquip(r.id); }}
                    style={{
                      position: 'relative', aspectRatio: '1 / 1', borderRadius: px(16), cursor: 'pointer', padding: 0, fontFamily: font, overflow: 'visible',
                      border: `${px(on ? 4 : 3)}px solid ${col}`, background: on ? '#e8f2ff' : o ? '#fff' : '#ece4d3',
                      boxShadow: on ? `0 0 0 ${px(2)}px #fff, 0 0 ${px(10)}px ${col}` : `0 ${px(3)}px 0 ${col}55`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    <span style={{ display: 'block', borderRadius: px(10), overflow: 'hidden', opacity: o ? 1 : 0.5, filter: o ? 'none' : 'grayscale(.6)' }}>
                      <RodArt id={r.id} size={px(56)} />
                    </span>
                    <span style={{ position: 'absolute', right: px(4), bottom: px(3), minWidth: px(22), textAlign: 'center', background: '#fff', border: `${px(1.5)}px solid #d9d2c0`, borderRadius: 99, padding: `0 ${px(6)}px`, fontWeight: 800, fontSize: px(14), color: o ? BROWN : '#a89270', lineHeight: 1.35 }}>{o ? 'Lv ' + rl : '0'}</span>
                    {equippedRod === r.id && <span style={{ position: 'absolute', right: px(-6), top: px(-6), width: px(24), height: px(24), borderRadius: '50%', background: '#2fae4f', border: `${px(2)}px solid #fff`, color: '#fff', fontWeight: 800, fontSize: px(15), display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>✓</span>}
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
