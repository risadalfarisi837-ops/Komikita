'use client';

import { useEffect, useId, useState } from 'react';
import { getFirebase } from '@/lib/firebase-client';
import { giveawayCall } from '@/lib/giveawayClient';
import type { Giveaway } from '@/lib/giveaway';


// Gambar kartu giveaway: SVG inline (tajam di layar mana pun) + animasi ringan (transform/opacity saja).
const SPARKS: [number, number, number, number][] = [[288, 26, 1, 0], [268, 98, 0.8, 0.5], [302, 82, 0.7, 1], [238, 22, 0.75, 1.4], [112, 16, 0.9, 0.8], [18, 100, 0.7, 1.2]];
function GiveawayArt() {
  const k = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (n: string) => `gv${n}${k}`;
  return (
    <svg className="gvc-art" viewBox="0 0 320 120" width="320" height="120" role="img" aria-label="Giveaway Premium" style={{ display: 'block', width: '100%', height: 'auto' }}>
      <defs>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#47360F" /><stop offset="1" stopColor="#1B1608" /></linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFDD7E" /><stop offset="1" stopColor="#C98F12" /></linearGradient>
        <linearGradient id={id('lid')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF0B0" /><stop offset="1" stopColor="#F2C246" /></linearGradient>
        <linearGradient id={id('txt')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF3BD" /><stop offset=".55" stopColor="#FFD66B" /><stop offset="1" stopColor="#E5A91B" /></linearGradient>
        <radialGradient id={id('glow')} cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#FFD66B" stopOpacity=".6" /><stop offset="1" stopColor="#FFD66B" stopOpacity="0" /></radialGradient>
        <linearGradient id={id('shine')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFF3BD" stopOpacity="0" /><stop offset=".5" stopColor="#FFF3BD" stopOpacity=".5" /><stop offset="1" stopColor="#FFF3BD" stopOpacity="0" /></linearGradient>
        <clipPath id={id('clip')}><rect width="320" height="120" rx="16" /></clipPath>
      </defs>
      <g clipPath={`url(#${id('clip')})`}>
        <rect width="320" height="120" fill={`url(#${id('bg')})`} />
        <circle className="gvc-glow" cx="64" cy="64" r="74" fill={`url(#${id('glow')})`} />
        <g className="gvc-rays" fill="#FFD66B" fillOpacity=".13">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} d="M64 64 L57 -10 L71 -10 Z" transform={`rotate(${i * 45} 64 64)`} />)}
        </g>
        <ellipse cx="64" cy="108" rx="34" ry="5" fill="#000" fillOpacity=".35" />
        <g className="gvc-float">
          <g transform="translate(26 18)">
            <rect x="0" y="26" width="76" height="58" rx="6" fill={`url(#${id('gold')})`} />
            <rect x="0" y="26" width="20" height="58" rx="6" fill="#fff" fillOpacity=".16" />
            <rect x="31" y="26" width="14" height="58" fill="#B8760B" />
            <g className="gvc-lid">
              <rect x="-6" y="16" width="88" height="20" rx="5" fill={`url(#${id('lid')})`} />
              <rect x="31" y="16" width="14" height="20" fill="#B8760B" />
              <path d="M38 16c-14-18-34-6-22 4 6 5 22 2 22-4zM38 16c14-18 34-6 22 4-6 5-22 2-22-4z" fill="none" stroke="#FFE08A" strokeWidth="5" strokeLinejoin="round" />
              <path d="M36 14c-9-10-21-5-16 0" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        </g>
        <text x="128" y="50" fontFamily="Montserrat, Roboto, Arial, sans-serif" fontSize="12" fontWeight="700" letterSpacing="2.4" fill="#E9D9A6">GIVEAWAY</text>
        <text x="127" y="84" fontFamily="Montserrat, Roboto, Arial, sans-serif" fontSize="29" fontWeight="900" fill={`url(#${id('txt')})`}>Premium</text>
        <rect x="128" y="92" width="64" height="2.5" rx="1.25" fill={`url(#${id('txt')})`} fillOpacity=".8" />
        {SPARKS.map(([x, y, sc, d], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${sc})`}>
            <path className="gvc-star" style={{ animationDelay: `${d}s` }} d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z" fill="#FFE9A0" />
          </g>
        ))}
        <g className="gvc-shine"><rect x="-70" y="-10" width="46" height="140" transform="skewX(-20)" fill={`url(#${id('shine')})`} /></g>
      </g>
    </svg>
  );
}

// Kartu klaim giveaway Premium di dalam bubble chat: gambar klaim + sisa hadiah + tombol Klaim.
export default function GiveawayCard({ id, meUid, onToast, onClaimed }: { id: string; meUid?: string; onToast: (m: string) => void; onClaimed?: (premiumUntil: number, hari: number, role?: string) => void }) {
  const [g, setG] = useState<Giveaway | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off: (() => void) | null = null;
    let dead = false;
    (async () => {
      try {
        const { db } = await getFirebase();
        const ref = db.ref(`giveaways/${id}`);
        const cb = (s: any) => { if (!dead) setG(s.val() || null); };
        ref.on('value', cb, () => { if (!dead) setG(null); });
        off = () => ref.off('value', cb);
      } catch { if (!dead) setG(null); }
    })();
    return () => { dead = true; if (off) off(); };
  }, [id]);

  if (g === undefined) return null;
  if (g === null) return <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#A9A7B8' }}>Giveaway sudah tidak tersedia</div>;

  const mine = !!meUid && g.uid === meUid;
  const claimed = !!meUid && !!g.claims?.[meUid];
  const habis = !(Number(g.sisa) > 0);
  const disabled = busy || mine || claimed || habis || !meUid;
  const label = mine ? 'Giveaway kamu' : claimed ? 'Sudah diklaim' : habis ? 'Hadiah habis' : busy ? 'Memproses…' : `Klaim ${g.hari} hari Premium`;

  const claim = async (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (disabled) return;
    setBusy(true);
    // animasi klaim sendiri yang dipakai, jadi animasi "Premium aktif!" bawaan GiftWatcher dilewati sebentar
    try { (window as any).__gvSkipPremiumFx = Date.now() + 15000; } catch { /* abaikan */ }
    try {
      const r = await giveawayCall({ op: 'claim', id });
      if (r.status === 'ok') { if (onClaimed) onClaimed(Number(r.premiumUntil) || 0, Number(r.hari) || 0, typeof r.role === 'string' ? r.role : undefined); else onToast(`Berhasil! Premium +${r.hari} hari`); }
      else onToast(r.error || 'Gagal mengklaim');
    } catch (err: any) { onToast(err?.message || 'Gagal mengklaim'); }
    finally { setBusy(false); }
  };

  return (
    <div className="gvc-card" onClick={(e) => e.stopPropagation()} style={{ position: 'relative', marginTop: 8, width: 'min(260px, 100%)', borderRadius: 14, overflow: 'hidden', background: '#1B1608', border: '1px solid rgba(245,200,75,.45)' }}>
      <GiveawayArt />
      <div className="gvc-edge" />
      <div style={{ padding: '8px 10px 10px' }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#F3E3AE', marginBottom: 7 }}>Sisa {Math.max(0, Number(g.sisa) || 0)} dari {g.jumlah} hadiah</div>
        <div
          role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
          className={disabled ? 'gvc-btn' : 'gvc-btn gvc-btn-on'}
          onClick={claim} onKeyDown={(e) => { if (e.key === 'Enter') claim(e); }}
          style={{ textAlign: 'center', height: 34, lineHeight: '34px', borderRadius: 99, fontSize: 13, fontWeight: 800, background: disabled ? '#3A3942' : '#E5A91B', color: disabled ? '#A9A7B8' : '#241A02', cursor: disabled ? 'default' : 'pointer' }}
        >{label}</div>
      </div>
    </div>
  );
}
