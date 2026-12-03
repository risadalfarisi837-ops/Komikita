'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Confetti } from '@/components/GiftEffect';

const COLORS = ['#FFD23F', '#FFE9A0', '#FF4FD8', '#B65CFF', '#4682FF', '#34D399', '#FFFFFF'];

const CSS = `
@keyframes gvFade{from{opacity:0}to{opacity:1}}
@keyframes gvDrop{0%{transform:translateY(-320px) scale(.7) rotate(-8deg);opacity:0}60%{transform:translateY(14px) scale(1.04) rotate(2deg);opacity:1}80%{transform:translateY(-8px) scale(.99)}100%{transform:none;opacity:1}}
@keyframes gvShake{0%,100%{transform:rotate(0)}15%{transform:rotate(-9deg) scale(1.03)}35%{transform:rotate(9deg) scale(1.05)}55%{transform:rotate(-7deg) scale(1.06)}75%{transform:rotate(6deg) scale(1.07)}}
@keyframes gvLid{0%{transform:translateY(0) rotate(0);opacity:1}100%{transform:translateY(-120px) rotate(-32deg) translateX(-30px);opacity:0}}
@keyframes gvBody{0%{transform:scale(1);opacity:1}100%{transform:scale(.9) translateY(26px);opacity:0}}
@keyframes gvBeam{0%{opacity:0;transform:scaleY(.2)}40%{opacity:1}100%{opacity:.0;transform:scaleY(1.6)}}
@keyframes gvRise{0%{transform:translateY(40px) scale(.3);opacity:0}60%{transform:translateY(-34px) scale(1.18);opacity:1}100%{transform:translateY(-22px) scale(1);opacity:1}}
@keyframes gvPulse{0%,100%{filter:drop-shadow(0 0 14px rgba(255,210,63,.85))}50%{filter:drop-shadow(0 0 30px rgba(255,79,216,.95))}}
@keyframes gvRays{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes gvRing{0%{transform:translate(-50%,-50%) scale(.2);opacity:.95}100%{transform:translate(-50%,-50%) scale(3.4);opacity:0}}
@keyframes gvPop{0%{transform:scale(.5) translateY(18px);opacity:0}70%{transform:scale(1.08)}100%{transform:none;opacity:1}}
@keyframes gvSpark{0%,100%{transform:scale(.2);opacity:0}50%{transform:scale(1);opacity:1}}
`;

const SPARKS = [[-120, -70, 0], [130, -40, 0.3], [-90, 60, 0.6], [110, 80, 0.15], [-20, -140, 0.45], [60, -120, 0.75]];

/** Animasi klaim giveaway: kotak jatuh, goyang, terbuka, mahkota naik, confetti meledak, angka hari menghitung naik. */
export default function GiveawayClaimFx({ hari, until, onDone, duration = 4600 }: { hari: number; until?: number; onDone: () => void; duration?: number }) {
  const [mounted, setMounted] = useState(false);
  const [burst, setBurst] = useState(false);
  const [n, setN] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    try { navigator.vibrate?.([60, 40, 60, 40, 140]); } catch { /* abaikan */ }
    const a = setTimeout(() => setBurst(true), 1250);
    const b = setTimeout(() => done.current(), duration);
    // hitung naik 0 -> hari setelah kotak terbuka
    let raf = 0;
    const start = performance.now() + 1350;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / 900));
      setN(Math.round(hari * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { clearTimeout(a); clearTimeout(b); cancelAnimationFrame(raf); };
  }, [hari, duration]);

  if (!mounted) return null;
  const tgl = until ? new Date(until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return createPortal(
    <div onClick={() => done.current()} style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(70% 55% at 50% 45%, rgba(75,31,168,.55) 0%, rgba(12,6,34,.93) 70%)', animation: 'gvFade .35s ease-out both' }}>
      <style>{CSS}</style>

      {/* sinar berputar */}
      <div aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', width: 620, height: 620, borderRadius: '50%', background: 'repeating-conic-gradient(from 0deg, rgba(255,210,63,.20) 0deg 8deg, rgba(255,210,63,0) 8deg 24deg)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 68%)', maskImage: 'radial-gradient(circle, #000 0%, transparent 68%)', transform: 'translate(-50%,-50%)', animation: 'gvRays 14s linear infinite, gvFade 1s 1.2s ease-out both', opacity: 0 }} />
      {/* gelombang kejut saat terbuka */}
      {[0, 0.18, 0.36].map((d) => <span key={d} aria-hidden style={{ position: 'absolute', left: '50%', top: '42%', width: 150, height: 150, borderRadius: '50%', border: '3px solid rgba(255,210,63,.8)', opacity: 0, animation: `gvRing 1.3s ${1.2 + d}s ease-out both` }} />)}

      <div style={{ position: 'relative', width: 240, height: 300, marginTop: -60 }}>
        {/* bintang kecil */}
        {SPARKS.map(([x, y, d], i) => (
          <svg key={i} aria-hidden width={18} height={18} viewBox="0 0 24 24" style={{ position: 'absolute', left: `calc(50% + ${x}px)`, top: `calc(48% + ${y}px)`, opacity: 0, animation: `gvSpark 1.4s ${1.4 + d}s ease-in-out infinite` }}><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="#FFE27A" /></svg>
        ))}

        {/* cahaya dari kotak */}
        <div aria-hidden style={{ position: 'absolute', left: '50%', bottom: 118, width: 130, height: 240, marginLeft: -65, background: 'linear-gradient(to top, rgba(255,226,122,.95), rgba(255,226,122,0))', clipPath: 'polygon(30% 100%, 70% 100%, 100% 0, 0 0)', transformOrigin: '50% 100%', opacity: 0, animation: 'gvBeam 1.3s 1.2s ease-out both' }} />

        {/* mahkota keluar dari kotak */}
        <svg aria-hidden width={110} height={84} viewBox="0 0 24 18" style={{ position: 'absolute', left: '50%', bottom: 150, marginLeft: -55, opacity: 0, animation: 'gvRise .9s 1.25s cubic-bezier(.2,1.3,.4,1) both, gvPulse 1.6s 2.2s ease-in-out infinite' }}>
          <defs><linearGradient id="gvCrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFF3B0" /><stop offset="1" stopColor="#F59E0B" /></linearGradient></defs>
          <path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="url(#gvCrown)" stroke="#B45309" strokeWidth={0.7} strokeLinejoin="round" />
          <circle cx="12" cy="1.4" r="1.2" fill="#fff" /><circle cx="1" cy="5" r="1" fill="#fff" /><circle cx="23" cy="5" r="1" fill="#fff" />
        </svg>

        {/* kotak hadiah */}
        <div style={{ position: 'absolute', left: '50%', bottom: 40, width: 150, height: 130, marginLeft: -75, animation: 'gvDrop .8s cubic-bezier(.3,1.2,.5,1) both' }}>
          <div style={{ position: 'absolute', inset: 0, animation: 'gvShake .55s .85s ease-in-out both' }}>
            <div style={{ position: 'absolute', inset: 0, animation: 'gvBody .6s 1.25s ease-in forwards' }}>
              <svg width={150} height={130} viewBox="0 0 150 130" aria-hidden style={{ overflow: 'visible', filter: 'drop-shadow(0 10px 22px rgba(0,0,0,.55))' }}>
                <defs>
                  <linearGradient id="gvBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD66B" /><stop offset="1" stopColor="#C98F12" /></linearGradient>
                  <linearGradient id="gvBoxV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#B65CFF" /><stop offset="1" stopColor="#FF4FD8" /></linearGradient>
                </defs>
                <rect x="10" y="48" width="130" height="80" rx="10" fill="url(#gvBox)" />
                <rect x="62" y="48" width="26" height="80" fill="url(#gvBoxV)" />
              </svg>
            </div>
            {/* tutup kotak: terlempar saat dibuka */}
            <div style={{ position: 'absolute', left: 0, top: 0, width: 150, height: 56, transformOrigin: '20% 100%', animation: 'gvLid .7s 1.2s cubic-bezier(.3,.6,.4,1) forwards' }}>
              <svg width={150} height={56} viewBox="0 0 150 56" aria-hidden style={{ overflow: 'visible' }}>
                <rect x="2" y="22" width="146" height="30" rx="9" fill="#FFE08A" />
                <rect x="62" y="22" width="26" height="30" fill="url(#gvBoxV)" />
                <path d="M75 22c-18-26-46-8-30 4 8 6 30 3 30-4zM75 22c18-26 46-8 30 4-8 6-30 3-30-4z" fill="none" stroke="#FF4FD8" strokeWidth={7} strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* teks hasil */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: '15%', textAlign: 'center', color: '#fff', padding: '0 24px' }}>
        <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: 3, color: '#FFE27A', opacity: 0, animation: 'gvPop .5s 1.45s ease-out both' }}>SELAMAT!</div>
        <div style={{ fontSize: 46, fontWeight: 900, letterSpacing: -1.5, lineHeight: 1.05, marginTop: 4, background: 'linear-gradient(180deg,#FFF3B0,#FFC83D)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', opacity: 0, animation: 'gvPop .6s 1.5s ease-out both' }}>+{n} hari</div>
        <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -0.4, opacity: 0, animation: 'gvPop .5s 1.7s ease-out both' }}>Premium aktif!</div>
        {tgl && <div style={{ fontSize: 13, fontWeight: 600, color: '#CBB8FF', marginTop: 6, opacity: 0, animation: 'gvPop .5s 1.9s ease-out both' }}>Aktif sampai {tgl}</div>}
        <div style={{ fontSize: 11, fontWeight: 600, color: 'rgba(255,255,255,.45)', marginTop: 16, opacity: 0, animation: 'gvPop .4s 2.6s ease-out both' }}>Ketuk untuk menutup</div>
      </div>

      {burst && <Confetti colors={COLORS} count={170} duration={3200} origin={0.4} />}
    </div>,
    document.body,
  );
}
