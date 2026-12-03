'use client';

// Hadiah Harian: 7 kartu hari beruntun (+5 +5 +5 +5 +10 +10 +20 Gems), tombol Klaim, Weekly Gem Pass,
// dan daftar "Permata gratis lainnya". Tampilan mengikuti desain acuan 2400x1080 (skala `s`, sama seperti Skill / Buku Koleksi).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { PermataIcon } from './Shop';

export const DAILY_GEMS = [5, 5, 5, 5, 10, 10, 20] as const;
export interface DailyState { day: string; streak: number }

const pad2 = (n: number) => String(n).padStart(2, '0');
const keyOf = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };

/** Status streak untuk hari ini: sudah diklaim? streak yang masih hidup? posisi kartu hari ini (0..6) */
export function dailyInfo(d: DailyState, now = Date.now()) {
  const today = keyOf(now);
  const yest = keyOf(now - 86400000);
  const claimed = d.day === today;
  const alive = claimed || d.day === yest;
  const streak = alive ? Math.max(0, d.streak) : 0;
  const idx = claimed ? Math.max(0, streak - 1) % 7 : streak % 7; // kartu hari ini (yang sudah / akan diklaim)
  return { claimed, streak, idx, reward: DAILY_GEMS[idx] };
}

function FlameIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden style={{ flex: 'none' }}>
      <path d="M8 1c1 2.6 4.4 4 4.4 8A4.4 4.4 0 0 1 3.6 9c0-1.7.9-2.8 1.8-3.6.1 1 .5 1.6 1.1 1.9C6.3 5 6.8 2.7 8 1z" fill="#ff5a1f" />
      <path d="M8 7c.6 1.3 2.1 1.9 2.1 3.5A2.1 2.1 0 0 1 5.9 10.5C5.9 9 7.3 8.6 8 7z" fill="#ffd23f" />
    </svg>
  );
}
function TicketIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 0.7} viewBox="0 0 40 28" aria-hidden style={{ flex: 'none' }}>
      <rect x="1.5" y="2" width="37" height="24" rx="3" fill="#2f8ef0" stroke="#0a3373" strokeWidth="2.4" />
      <rect x="6" y="6" width="10" height="9" fill="#bfe0ff" />
      <path d="M8 8h6v2H8zM10 10h2v4h-2z" fill="#0a3373" />
      <path d="M22 8h10l2 3-7 7-7-7z" fill="#d63bf0" stroke="#5a1a7a" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="6" y="19" width="28" height="3" fill="#0a3373" opacity=".35" />
    </svg>
  );
}
function XpIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 40 25" aria-hidden style={{ flex: 'none' }}>
      <rect x="1.5" y="1.5" width="37" height="22" rx="6" fill="#2f8ef0" stroke="#0a3373" strokeWidth="2.6" />
      <text x="20" y="18" textAnchor="middle" fontSize="15" fontWeight="900" fill="#fff" stroke="#0a3373" strokeWidth="1.2" paintOrder="stroke" fontFamily="Nunito, sans-serif">XP</text>
    </svg>
  );
}
function BookIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M5 2h14a1 1 0 0 1 1 1v17H6.5A1.5 1.5 0 0 0 5 21.5z" fill="#2f6fd0" stroke="#0a2a66" strokeWidth="1.6" strokeLinejoin="round" />
      <rect x="8" y="6" width="9" height="4" fill="#f7c948" stroke="#0a2a66" strokeWidth="1" />
      <path d="M5 21.5A1.5 1.5 0 0 1 6.5 20H20v2H6.5A1.5 1.5 0 0 1 5 21.5z" fill="#e8dcc0" stroke="#0a2a66" strokeWidth="1.2" />
    </svg>
  );
}
function TrophyIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: 'none' }}>
      <path d="M7 3h10v6a5 5 0 0 1-10 0z" fill="#f7c948" stroke="#7a4b08" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M7 5H3.5v2A3.5 3.5 0 0 0 7 10.5M17 5h3.5v2A3.5 3.5 0 0 1 17 10.5" fill="none" stroke="#7a4b08" strokeWidth="1.5" />
      <path d="M10.5 14h3v4h-3z" fill="#e0a82a" stroke="#7a4b08" strokeWidth="1.2" />
      <rect x="7.5" y="18" width="9" height="3" rx=".8" fill="#8a5a2b" stroke="#4a2c0a" strokeWidth="1.2" />
    </svg>
  );
}

const FREE_GEMS: { icon: (z: number) => ReactNode; title: string; value: string; help: string }[] = [
  { icon: (z) => <XpIcon size={z} />, title: 'Naik level', value: '+3', help: 'Dapat Gems setiap level pemain naik.' },
  { icon: (z) => <BookIcon size={z} />, title: 'Spesies baru', value: '+2–40', help: 'Dapat Gems saat pertama kali menangkap spesies baru. Makin langka, makin banyak.' },
  { icon: (z) => <TrophyIcon size={z} />, title: 'Daerah lengkap', value: '+0–50rb', help: 'Dapat hadiah saat melengkapi semua ikan di satu daerah di Buku Koleksi.' },
];

export default function DailyGift({ font, daily, gemPassDays, onClaim, onClose }: {
  font: string;
  daily: DailyState;
  gemPassDays?: number; // sisa hari Weekly Gem Pass (0 / kosong = belum aktif)
  onClaim: () => Promise<boolean>;
  onClose: () => void;
}) {
  const [s, setS] = useState(0.4);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [tip, setTip] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (document.getElementById('fishbook-font')) return;
    const l = document.createElement('link');
    l.id = 'fishbook-font'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&display=swap';
    document.head.appendChild(l);
  }, []);
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const upd = () => { const r = el.getBoundingClientRect(); if (r.width > 0 && r.height > 0) setS(Math.min(r.width / 2400, r.height / 1080)); };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(''), 3500); return () => clearTimeout(t); }, [tip]);

  const u = (n: number) => n * s;
  const F = `"Nunito", ${font}`;
  const info = dailyInfo(daily, now);
  const mid = new Date(now); mid.setHours(24, 0, 0, 0);
  const left = Math.max(0, Math.floor((mid.getTime() - now) / 1000));
  const reset = `${pad2(Math.floor(left / 3600))}:${pad2(Math.floor((left % 3600) / 60))}:${pad2(left % 60)}`;

  const claim = async () => {
    if (busy || info.claimed) return;
    setBusy(true);
    const ok = await onClaim().catch(() => false);
    setBusy(false);
    if (!ok) setTip('Gagal klaim, coba lagi');
  };

  const pill: CSSProperties = { display: 'inline-flex', alignItems: 'center', borderRadius: 99, fontWeight: 800 };
  const helpBtn = (text: string): ReactNode => (
    <button onClick={() => setTip(text)} aria-label="Bantuan" style={{ width: u(58), height: u(58), borderRadius: '50%', border: `${u(3)}px solid #d8c9a6`, background: '#fffaf0', color: '#0a4a96', fontFamily: 'inherit', fontWeight: 900, fontSize: u(36), cursor: 'pointer', flex: 'none', lineHeight: 1, padding: 0 }}>?</button>
  );

  return (
    <div ref={rootRef} onPointerDown={(e) => e.stopPropagation()} style={{ position: 'absolute', inset: 0, zIndex: 34, background: 'rgba(5,12,28,.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F }}>
      <div style={{ width: u(2360), height: u(1064), boxSizing: 'border-box', borderRadius: u(52), border: `${u(4)}px solid #0a3373`, background: '#eac984', padding: u(9), boxShadow: '0 12px 40px rgba(0,0,0,.55)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: u(42), overflow: 'hidden', background: '#fff9ec', display: 'flex', flexDirection: 'column', position: 'relative' }}>
          {/* header */}
          <div style={{ height: u(150), flex: '0 0 auto', background: 'linear-gradient(180deg,#1280f0,#0a62c8)', borderBottom: `${u(6)}px solid #084aa0`, display: 'flex', alignItems: 'center', padding: `0 ${u(30)}px`, gap: u(24) }}>
            <div style={{ width: u(92), height: u(92), borderRadius: '50%', background: '#fff3d9', border: `${u(4)}px solid #e8c77b`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: u(54) }}>🎁</div>
            <div style={{ fontSize: u(60), fontWeight: 900, color: '#fff', flex: 1, textShadow: '0 2px 0 rgba(0,0,0,.25)' }}>Hadiah Harian</div>
            <button onClick={onClose} aria-label="Tutup" style={{ width: u(104), height: u(104), borderRadius: u(30), border: 0, background: 'linear-gradient(180deg,#e5604a,#c4402e)', boxShadow: `0 ${u(7)}px 0 #8f2a1d`, color: '#fff', fontSize: u(60), fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1 }}>✕</button>
          </div>

          {/* isi */}
          <div style={{ flex: 1, minHeight: 0, padding: `${u(22)}px ${u(32)}px 0`, display: 'flex', flexDirection: 'column', gap: u(20), boxSizing: 'border-box' }}>
            {/* streak + reset */}
            <div style={{ display: 'flex', alignItems: 'center', gap: u(18), flex: '0 0 auto' }}>
              <div style={{ ...pill, height: u(78), padding: `0 ${u(32)}px`, gap: u(14), background: '#fdd9a8', color: '#b5460f', fontSize: u(44) }}>
                <FlameIcon size={u(44)} /><span style={{ fontSize: u(54), fontWeight: 900 }}>{info.streak}</span><span style={{ color: '#a34210' }}>hari beruntun</span>
              </div>
              <div style={{ flex: 1 }} />
              <div style={{ ...pill, height: u(58), padding: `0 ${u(34)}px`, gap: u(12), background: '#f3ead6', color: '#7a6a52', fontSize: u(36) }}>⟳ Reset <b style={{ color: '#4a3a2c', fontVariantNumeric: 'tabular-nums' }}>{reset}</b></div>
              {helpBtn('Klaim tiap hari tanpa putus supaya hadiah naik. Kalau sehari terlewat, hari beruntun mulai lagi dari Hari 1. Reset tiap tengah malam.')}
            </div>

            {/* 7 kartu hari */}
            <div style={{ display: 'flex', gap: u(22), flex: '0 0 auto' }}>
              {DAILY_GEMS.map((g, i) => {
                const done = info.claimed ? i <= info.idx : i < info.idx;
                const today = !info.claimed && i === info.idx;
                const big = i === 6;
                return (
                  <div key={i} style={{ flex: 1, height: u(236), borderRadius: u(36), boxSizing: 'border-box', position: 'relative', background: big ? 'linear-gradient(180deg,#fff0a8,#ffe07a)' : '#fffaf0', border: `${u(5)}px solid ${today ? '#3fbf5f' : big ? '#f0cf6a' : '#ecdcb8'}`, boxShadow: `0 ${u(9)}px 0 ${today ? '#2c9a48' : big ? '#e0b94a' : '#e2cd9b'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: u(6), opacity: done ? 0.55 : 1 }}>
                    <div style={{ fontSize: u(36), fontWeight: 800, color: '#7a6a52', marginTop: u(-4) }}>Hari {i + 1}</div>
                    <PermataIcon size={u(82)} />
                    <div style={{ fontSize: u(50), fontWeight: 900, color: '#3a2c1f' }}>+{g}</div>
                    {done && <div style={{ position: 'absolute', top: u(10), right: u(22), fontSize: u(56), fontWeight: 900, color: '#4f9a5e', lineHeight: 1 }}>✓</div>}
                  </div>
                );
              })}
            </div>

            {/* tombol klaim */}
            <div style={{ display: 'flex', justifyContent: 'center', flex: '0 0 auto', marginTop: u(4) }}>
              <button onClick={claim} disabled={info.claimed || busy} style={{ width: u(735), height: u(118), borderRadius: u(40), border: 0, fontFamily: 'inherit', fontWeight: 900, fontSize: u(52), color: '#fff', cursor: info.claimed ? 'default' : 'pointer', background: info.claimed ? '#b4b3a5' : 'linear-gradient(180deg,#46d36a,#2bb04e)', boxShadow: `0 ${u(9)}px 0 ${info.claimed ? '#8d8c80' : '#1f8a3a'}`, textShadow: '0 2px 0 rgba(0,0,0,.2)' }}>
                {info.claimed ? '✓ Diklaim' : busy ? 'Memproses...' : `Klaim +${info.reward} Gems`}
              </button>
            </div>

            {/* Weekly Gem Pass */}
            <div style={{ alignSelf: 'center', width: u(1375), height: u(124), flex: '0 0 auto', boxSizing: 'border-box', borderRadius: u(36), background: '#fffdf6', border: `${u(5)}px solid #efe2c2`, boxShadow: `0 ${u(7)}px 0 #e8d8aa`, display: 'flex', alignItems: 'center', padding: `0 ${u(34)}px`, gap: u(26) }}>
              <TicketIcon size={u(96)} />
              <div style={{ flex: 1, lineHeight: 1.1 }}>
                <div style={{ fontSize: u(46), fontWeight: 900, color: '#3a2c1f' }}>Weekly Gem Pass</div>
                <div style={{ fontSize: u(34), fontWeight: 700, color: '#7a6a52' }}>{gemPassDays && gemPassDays > 0 ? `Sisa ${gemPassDays} hari` : 'Belum aktif'}</div>
              </div>
              <div style={{ fontSize: u(42), fontWeight: 900, color: gemPassDays && gemPassDays > 0 ? '#1f7a35' : '#9a8a70' }}>{gemPassDays && gemPassDays > 0 ? '✓ Besok lagi' : 'Segera hadir'}</div>
            </div>

            {/* Permata gratis lainnya */}
            <div style={{ fontSize: u(40), fontWeight: 900, color: '#6b5a42', flex: '0 0 auto', marginTop: u(2) }}>Permata gratis lainnya</div>
            <div style={{ display: 'flex', gap: u(24), flex: 1, minHeight: 0, paddingBottom: u(14) }}>
              {FREE_GEMS.map((f) => (
                <div key={f.title} style={{ flex: 1, minWidth: 0, borderRadius: u(36), background: '#fffdf6', border: `${u(5)}px solid #efe2c2`, boxShadow: `0 ${u(7)}px 0 #e8d8aa`, boxSizing: 'border-box', display: 'flex', alignItems: 'center', padding: `0 ${u(26)}px`, gap: u(24) }}>
                  <div style={{ width: u(112), display: 'flex', justifyContent: 'center', flex: 'none' }}>{f.icon(u(96))}</div>
                  <div style={{ flex: 1, minWidth: 0, lineHeight: 1.1 }}>
                    <div style={{ fontSize: u(38), fontWeight: 800, color: '#4a3a2c', whiteSpace: 'nowrap' }}>{f.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: u(10), marginTop: u(6) }}>
                      <PermataIcon size={u(44)} />
                      <span style={{ fontSize: u(46), fontWeight: 900, color: '#7a3fd0', whiteSpace: 'nowrap' }}>{f.value}</span>
                    </div>
                  </div>
                  {helpBtn(f.help)}
                </div>
              ))}
            </div>
          </div>

          {tip && (
            <div style={{ position: 'absolute', left: '50%', bottom: u(40), transform: 'translateX(-50%)', maxWidth: u(1500), padding: `${u(16)}px ${u(36)}px`, borderRadius: u(30), background: 'rgba(20,28,48,.92)', color: '#fff', fontSize: u(36), fontWeight: 800, textAlign: 'center' }}>{tip}</div>
          )}
        </div>
      </div>
    </div>
  );
}
