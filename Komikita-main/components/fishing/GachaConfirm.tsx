'use client';

// Dialog konfirmasi sebelum buka gacha (biar nggak langsung kepotong saldo kalau kepencet).
import type { ReactNode } from 'react';
import { ChestArt, CHEST_PURPLE } from './GachaChestOpen';
import type { ChestColors } from './GachaChestOpen';

export default function GachaConfirm({ title, count, price, balanceLabel, balance, icon, chest = CHEST_PURPLE, px, font, onCancel, onConfirm }: {
  title: string; count: number; price: number; balanceLabel: string; balance: number; icon: (size: number) => ReactNode; chest?: ChestColors;
  px: (n: number) => number; font: string; onCancel: () => void; onConfirm: () => void;
}) {
  const fmt = (n: number) => Math.round(n).toLocaleString('id-ID');
  const cukup = balance >= price;
  return (
    <div onClick={onCancel} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,10,40,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: px(12), fontFamily: font }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: px(440), maxWidth: '100%', borderRadius: px(24), border: `${px(5)}px solid #eac879`, background: '#fff6e1', overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
        <div style={{ background: 'linear-gradient(180deg,#1368d0,#0b4399)', borderBottom: `${px(4)}px solid #0a3170`, color: '#fff', fontWeight: 800, fontSize: px(26), textAlign: 'center', padding: `${px(12)}px ${px(10)}px` }}>{title}</div>
        <div style={{ padding: `${px(16)}px ${px(18)}px ${px(18)}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(10) }}>
          <div style={{ position: 'relative', padding: px(10), background: 'radial-gradient(circle, rgba(255,214,120,.55) 0%, transparent 68%)' }}>
            <ChestArt size={px(110)} open={false} glow="#fff" colors={chest} />
            <span style={{ position: 'absolute', right: px(-4), bottom: px(6), background: '#0f4fa8', color: '#fff', fontWeight: 800, fontSize: px(18), borderRadius: 99, padding: `${px(1)}px ${px(12)}px`, boxShadow: '0 2px 0 #0a3170' }}>×{count}</span>
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: px(8), border: `${px(3)}px solid #f0c04a`, background: '#fff3cf', borderRadius: 99, padding: `${px(4)}px ${px(22)}px`, fontWeight: 800, fontSize: px(32), color: '#3a2410' }}>{icon(px(30))}{fmt(price)}</div>
          <div style={{ fontWeight: 700, fontSize: px(16), color: cukup ? '#7a5c36' : '#b3402a' }}>{cukup ? `${balanceLabel}: ${fmt(balance)}` : `${balanceLabel.replace('Sisa ', '')} kurang (punya ${fmt(balance)})`}</div>
          <div style={{ display: 'flex', gap: px(12), width: '100%', marginTop: px(4) }}>
            <button onClick={onCancel} style={{ flex: 1, border: `${px(3)}px solid #e3cf9c`, background: 'linear-gradient(180deg,#fffaf0,#f1e3c3)', boxShadow: `0 ${px(4)}px 0 #d3bd88`, color: '#4a3a22', fontFamily: font, fontWeight: 800, fontSize: px(20), borderRadius: px(14), padding: `${px(10)}px 0`, cursor: 'pointer' }}>Batal</button>
            <button onClick={cukup ? onConfirm : undefined} disabled={!cukup} style={{ flex: 1.5, border: 0, background: 'linear-gradient(180deg,#ffd45a,#f5a623)', boxShadow: `0 ${px(4)}px 0 #c27d0e`, color: '#5a3200', fontFamily: font, fontWeight: 800, fontSize: px(20), borderRadius: px(14), padding: `${px(10)}px 0`, cursor: cukup ? 'pointer' : 'not-allowed', opacity: cukup ? 1 : 0.5 }}>Buka</button>
          </div>
        </div>
      </div>
    </div>
  );
}
