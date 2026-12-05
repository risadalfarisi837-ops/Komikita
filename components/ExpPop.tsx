'use client';
// Animasi "+XX EXP" saat EXP bertambah (mis. ganti/buka chapter). Dipicu lewat window event 'kc-exp'
// (lihat addReadExp di lib/leaderboard.ts). Dipasang sekali di layout.
import { useEffect, useRef, useState } from 'react';

type Pop = { id: number; amount: number };

export default function ExpPop() {
  const [pops, setPops] = useState<Pop[]>([]);
  const seq = useRef(0);

  useEffect(() => {
    const on = (e: Event) => {
      const amount = Math.floor(Number((e as CustomEvent).detail?.amount) || 0);
      if (amount <= 0) return;
      const id = ++seq.current;
      setPops((p) => [...p.slice(-2), { id, amount }]);
      setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 2100);
    };
    window.addEventListener('kc-exp', on);
    return () => window.removeEventListener('kc-exp', on);
  }, []);

  if (!pops.length) return null;
  return (
    <div aria-hidden style={{ position: 'fixed', left: 0, right: 0, top: 'max(env(safe-area-inset-top), 12px)', zIndex: 400, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, pointerEvents: 'none' }}>
      <style>{`
        @keyframes kcExpPop{0%{opacity:0;transform:translateY(-14px) scale(.6)}18%{opacity:1;transform:translateY(0) scale(1.12)}30%{transform:translateY(0) scale(1)}78%{opacity:1;transform:translateY(0) scale(1)}100%{opacity:0;transform:translateY(-26px) scale(.96)}}
        @keyframes kcExpStar{0%,100%{transform:rotate(0) scale(1)}50%{transform:rotate(25deg) scale(1.25)}}
      `}</style>
      {pops.map((p) => (
        <div key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 16px 8px 10px', borderRadius: 99, background: 'linear-gradient(135deg,#6d28d9,#a78bfa)', border: '1.5px solid rgba(255,255,255,.55)', boxShadow: '0 6px 22px rgba(109,40,217,.55)', color: '#fff', fontWeight: 800, fontSize: 15, letterSpacing: 0.2, animation: 'kcExpPop 2.1s ease-out forwards' }}>
          <svg width={22} height={22} viewBox="0 0 64 64" style={{ animation: 'kcExpStar .9s ease-in-out 2' }}><polygon points="32,6 39,25 58,27 44,40 48,59 32,49 16,59 20,40 6,27 25,25" fill="#FFD43B" stroke="#fff" strokeWidth="3" strokeLinejoin="round" /></svg>
          +{p.amount} EXP
        </div>
      ))}
    </div>
  );
}
