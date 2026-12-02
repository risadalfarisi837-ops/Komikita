'use client';

// Skill: pohon skill 6 cabang (Hoki, Raksasa, Mutasi, Cepat, Rezeki, Teknik).
// Tampilan mengikuti desain acuan 2400x1080: semua ukuran dihitung dari skala `s` (sama seperti Buku Koleksi).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { confirmDialog } from '@/components/Dialog';
import {
  SKILL_BRANCHES, SKILL_EDGES, SKILL_MAX, SKILL_POS, STAT_ICON, STAT_LABEL,
  branchSpent, nodeLevel, nodeOpen, nodePct, skillKey, skillPoints,
} from '@/lib/fishingSkills';
import type { BranchId, SkillLv } from '@/lib/fishingSkills';

const fmt = (n: number) => String(Math.round(n * 10) / 10);
const DIAMOND = new Set([4, 7]); // node berbentuk belah ketupat, seperti desain acuan

export default function SkillModal({ font, lv, playerLevel, onUp, onReset, onClose }: {
  font: string;
  lv: SkillLv;
  playerLevel: number;
  onUp: (key: string) => Promise<boolean>;
  onReset: () => Promise<void>;
  onClose: () => void;
}) {
  const [bid, setBid] = useState<BranchId>('hoki');
  const [sel, setSel] = useState(0);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const [note, setNote] = useState('');
  const [s, setS] = useState(0.4);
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

  const u = (n: number) => n * s;
  const F = `"Nunito", ${font}`;
  const br = SKILL_BRANCHES.find((b) => b.id === bid) || SKILL_BRANCHES[0];
  const node = br.nodes[sel];
  const L = nodeLevel(bid, sel, lv);
  const open = nodeOpen(bid, sel, lv);
  const pts = skillPoints(playerLevel, lv);

  const flash = (m: string) => { setNote(m); setTimeout(() => setNote(''), 2200); };
  const up = async () => {
    if (busy || L >= SKILL_MAX || !open || pts <= 0) return;
    setBusy(true);
    const ok = await onUp(skillKey(bid, sel)).catch(() => false);
    setBusy(false);
    if (!ok) flash('Gagal naik level, coba lagi');
  };
  const reset = async () => {
    if (busy) return;
    if (!(await confirmDialog({ title: 'Reset skill?', message: 'Semua poin skill dikembalikan, lalu kamu bisa membaginya ulang.', okText: 'Reset', danger: true }))) return;
    setBusy(true);
    await onReset().catch(() => undefined);
    setBusy(false);
    setSel(0);
    flash('Skill direset');
  };

  const cream: CSSProperties = { background: '#f5e6cd' };
  const topBtn: CSSProperties = { height: u(92), padding: `0 ${u(34)}px`, borderRadius: u(30), border: 0, background: '#fbf0dc', boxShadow: `0 ${u(7)}px 0 #cfb581`, color: '#4a3a2c', fontFamily: 'inherit', fontWeight: 800, fontSize: u(40), cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: u(10) };

  let cta: { label: string; kind: 'go' | 'max' | 'off' };
  let hint = '';
  if (L >= SKILL_MAX) cta = { label: '✓ Maks', kind: 'max' };
  else if (!open) { cta = { label: '🔒 Terkunci', kind: 'off' }; hint = 'Maksimalkan node di sebelahnya dulu.'; }
  else if (pts <= 0) { cta = { label: 'Poin habis', kind: 'off' }; hint = 'Naikkan level pemain untuk dapat poin skill.'; }
  else cta = { label: busy ? 'Memproses...' : 'Naik Level · 1 poin', kind: 'go' };

  return (
    <div ref={rootRef} onPointerDown={(e) => e.stopPropagation()} style={{ position: 'absolute', inset: 0, zIndex: 34, background: 'rgba(5,12,28,.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F }}>
      <div style={{ width: u(2360), height: u(1064), boxSizing: 'border-box', borderRadius: u(52), border: `${u(4)}px solid #0a3373`, background: '#eac984', padding: u(9), boxShadow: '0 12px 40px rgba(0,0,0,.55)' }}>
        <div style={{ width: '100%', height: '100%', borderRadius: u(42), overflow: 'hidden', background: '#fff9ec', display: 'flex', flexDirection: 'column', position: 'relative' }}>
          {/* header */}
          <div style={{ height: u(150), flex: '0 0 auto', background: 'linear-gradient(180deg,#1280f0,#0a62c8)', borderBottom: `${u(6)}px solid #084aa0`, display: 'flex', alignItems: 'center', padding: `0 ${u(30)}px`, gap: u(24) }}>
            <div style={{ width: u(92), height: u(92), borderRadius: '50%', background: '#fff3d9', border: `${u(4)}px solid #e8c77b`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: u(54) }}>🌳</div>
            <div style={{ fontSize: u(60), fontWeight: 900, color: '#fff', flex: 1, textShadow: '0 2px 0 rgba(0,0,0,.25)' }}>Skill</div>
            <div style={{ height: u(92), padding: `0 ${u(30)}px`, borderRadius: u(46), background: '#dff0ff', border: `${u(4)}px solid #8fc4f5`, color: '#0a4a86', fontWeight: 900, fontSize: u(46), display: 'inline-flex', alignItems: 'center', gap: u(12) }}>🌳 {pts}</div>
            <button onClick={reset} style={topBtn}>Reset</button>
            <button onClick={() => setHelp((h) => !h)} aria-label="Bantuan" style={{ ...topBtn, padding: `0 ${u(34)}px` }}>?</button>
            <button onClick={onClose} aria-label="Tutup" style={{ width: u(104), height: u(104), borderRadius: u(30), border: 0, background: 'linear-gradient(180deg,#e5604a,#c4402e)', boxShadow: `0 ${u(7)}px 0 #8f2a1d`, color: '#fff', fontSize: u(60), fontWeight: 900, cursor: 'pointer', fontFamily: 'inherit', lineHeight: 1 }}>×</button>
          </div>

          {/* isi */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: u(26), padding: u(26) }}>
            {/* daftar cabang */}
            <div style={{ ...cream, width: u(360), flex: '0 0 auto', borderRadius: u(44), padding: u(16), display: 'flex', flexDirection: 'column', gap: u(8), boxSizing: 'border-box' }}>
              {SKILL_BRANCHES.map((b) => {
                const on = b.id === bid;
                const sp = branchSpent(b.id, lv);
                return (
                  <button key={b.id} onClick={() => { setBid(b.id); setSel(0); }} style={{ flex: 1, minHeight: 0, border: 0, borderRadius: u(34), cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: u(16), padding: `0 ${u(22)}px`, background: on ? 'linear-gradient(180deg,#0f74da,#0a5fbd)' : 'transparent', boxShadow: on ? `0 ${u(8)}px 0 #093f87` : 'none', color: on ? '#fff' : '#5a4a3a', fontWeight: 900, fontSize: u(46) }}>
                    <span style={{ fontSize: u(60), lineHeight: 1 }}>{b.icon}</span>
                    <span style={{ flex: 1, textAlign: 'left' }}>{b.name}</span>
                    <span style={{ minWidth: u(56), height: u(48), borderRadius: 99, padding: `0 ${u(12)}px`, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: u(34), background: on ? '#0a4a96' : '#e7d6b8', color: on ? '#fff' : '#7a6a58' }}>{sp}</span>
                  </button>
                );
              })}
            </div>

            {/* kanvas pohon */}
            <div style={{ flex: 1, minWidth: 0, position: 'relative', background: '#eef5ff', border: `${u(5)}px solid #cfe0f5`, borderRadius: u(40), boxSizing: 'border-box' }}>
              <div style={{ position: 'absolute', inset: `${u(64)}px ${u(80)}px` }}>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
                  {SKILL_EDGES.map(([a, c]) => {
                    const lit = nodeLevel(bid, a, lv) >= SKILL_MAX || nodeLevel(bid, c, lv) >= SKILL_MAX;
                    return <line key={a + '-' + c} x1={SKILL_POS[a][0]} y1={SKILL_POS[a][1]} x2={SKILL_POS[c][0]} y2={SKILL_POS[c][1]} stroke={lit ? br.color : '#c3cee0'} strokeWidth={u(14)} strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
                  })}
                </svg>
                {br.nodes.map((n, i) => {
                  const nl = nodeLevel(bid, i, lv);
                  const op = nodeOpen(bid, i, lv);
                  const isSel = i === sel;
                  const max = nl >= SKILL_MAX;
                  const size = u(112);
                  const bg = !op ? '#e6e0d3' : max ? br.color + '55' : nl > 0 ? br.color + '30' : '#fbf0dc';
                  return (
                    <div key={i} style={{ position: 'absolute', left: `${SKILL_POS[i][0]}%`, top: `${SKILL_POS[i][1]}%`, width: 0, height: 0 }}>
                      <button onClick={() => setSel(i)} aria-label={n.name} style={{ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size, boxSizing: 'border-box', border: `${u(7)}px solid ${isSel ? '#e8a91e' : max ? '#e8b923' : '#d8c8a6'}`, borderRadius: u(28), background: bg, boxShadow: isSel ? `0 0 0 ${u(8)}px #0a4fa3, 0 ${u(6)}px 0 rgba(0,0,0,.12)` : `0 ${u(6)}px 0 rgba(0,0,0,.12)`, transform: DIAMOND.has(i) ? 'rotate(45deg)' : undefined, cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: u(58), lineHeight: 1, transform: DIAMOND.has(i) ? 'rotate(-45deg)' : undefined, opacity: op ? 1 : 0.5, filter: op ? 'none' : 'grayscale(1)' }}>{n.icon}</span>
                      </button>
                      <span style={{ position: 'absolute', left: size / 2 - u(70), top: size / 2 - u(24), minWidth: u(88), height: u(46), padding: `0 ${u(12)}px`, boxSizing: 'border-box', borderRadius: 99, background: '#2b3a4f', color: '#fff', fontWeight: 900, fontSize: u(30), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>{nl}/{SKILL_MAX}</span>
                      {!op && <span style={{ position: 'absolute', left: -size / 2 - u(12), top: -size / 2 - u(14), width: u(46), height: u(46), borderRadius: u(12), background: '#f3c63a', border: `${u(3)}px solid #b8860b`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: u(28), pointerEvents: 'none' }}>🔒</span>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* detail node */}
            <div style={{ width: u(800), flex: '0 0 auto', display: 'flex', flexDirection: 'column', gap: u(22) }}>
              <div style={{ background: '#fffdf8', border: `${u(6)}px solid #e6d3ac`, borderRadius: u(36), padding: `${u(30)}px ${u(34)}px`, boxShadow: `0 ${u(8)}px 0 #d6c19a`, display: 'flex', flexDirection: 'column', gap: u(14) }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: u(16) }}>
                  <div style={{ flex: 1, fontSize: u(54), fontWeight: 900, color: '#3a2c1b', lineHeight: 1.1 }}>{node.name}</div>
                  <span style={{ background: '#dcebfb', color: '#2a64b0', fontWeight: 900, fontSize: u(34), borderRadius: 99, padding: `${u(6)}px ${u(20)}px`, whiteSpace: 'nowrap' }}>Lv {L}/{SKILL_MAX}</span>
                </div>
                <div style={{ fontSize: u(38), fontWeight: 600, color: '#6e5e4a', lineHeight: 1.3 }}>{node.desc}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: u(14) }}>
                  <span style={{ fontSize: u(52) }}>{STAT_ICON[node.stat]}</span>
                  <span style={{ fontSize: u(50), fontWeight: 900, color: '#2c7a3a' }}>+{fmt(nodePct(bid, sel, L))}%</span>
                  <span style={{ fontSize: u(32), fontWeight: 700, color: '#8a7a66' }}>{STAT_LABEL[node.stat]}</span>
                </div>
                {L < SKILL_MAX && <div style={{ fontSize: u(32), fontWeight: 700, color: '#8a7a66' }}>Level berikutnya: +{fmt(nodePct(bid, sel, L + 1))}%</div>}
                <button
                  onClick={up}
                  disabled={cta.kind !== 'go' || busy}
                  style={{ marginTop: u(6), height: u(100), borderRadius: u(30), border: 0, fontFamily: 'inherit', fontWeight: 900, fontSize: u(44), cursor: cta.kind === 'go' ? 'pointer' : 'default', color: cta.kind === 'go' ? '#fff' : cta.kind === 'max' ? '#2f6b1c' : '#8a8576', background: cta.kind === 'go' ? 'linear-gradient(180deg,#0f74da,#0a5fbd)' : cta.kind === 'max' ? '#e3f1d8' : '#e8e3d6', boxShadow: cta.kind === 'go' ? `0 ${u(8)}px 0 #093f87` : 'none' }}
                >
                  {cta.label}
                </button>
                {hint && <div style={{ fontSize: u(30), fontWeight: 700, color: '#9a8a74', textAlign: 'center' }}>{hint}</div>}
              </div>
              {help && (
                <div style={{ background: '#fffdf8', border: `${u(6)}px solid #e6d3ac`, borderRadius: u(36), padding: `${u(24)}px ${u(34)}px`, fontSize: u(34), fontWeight: 700, color: '#6e5e4a', lineHeight: 1.4 }}>
                  • Dapat 1 poin skill tiap naik 1 level pemain.<br />
                  • Satu poin = naik 1 level di node yang dipilih (maks. {SKILL_MAX}).<br />
                  • Node terbuka kalau salah satu node di sebelahnya sudah Maks.<br />
                  • Reset mengembalikan semua poin.
                </div>
              )}
            </div>
          </div>

          {note && (
            <div style={{ position: 'absolute', left: '50%', bottom: u(40), transform: 'translateX(-50%)', background: 'rgba(30,24,16,.88)', color: '#fff', fontWeight: 800, fontSize: u(38), padding: `${u(14)}px ${u(34)}px`, borderRadius: 99 }}>{note}</div>
          )}
        </div>
      </div>
    </div>
  );
}
