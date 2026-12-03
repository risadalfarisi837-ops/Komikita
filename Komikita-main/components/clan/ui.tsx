import type { CSSProperties, ReactNode } from 'react';

export const BLUE = '#2196f3';
export const CARD = '#26272c';
export const MUTED = '#9c9ca4';

export function Gem({ s = 18 }: { s?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={s} height={s} style={{ display: 'block', flex: '0 0 auto' }} aria-hidden>
      <polygon points="6,2 18,2 22,9 12,22 2,9" fill="#3b9cff" />
      <polygon points="6,2 12,9 2,9" fill="#8fd0ff" />
      <polygon points="18,2 22,9 12,9" fill="#5db4ff" />
      <polygon points="2,9 12,9 12,22" fill="#2f7fe0" />
      <polygon points="22,9 12,9 12,22" fill="#1f63c4" />
      <polygon points="6,2 18,2 12,9" fill="#b9e3ff" />
    </svg>
  );
}

export const Back = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Kembali" style={{ width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 0, color: '#fff', cursor: 'pointer' }}>
    <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
  </button>
);

export const Search = ({ s = 22, c = '#fff' }: { s?: number; c?: string }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.4} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
);

export function Toast({ m }: { m: { t: string; k: number } | null }) {
  if (!m) return null;
  return (
    <div key={m.k} style={{ position: 'fixed', left: '50%', top: 84, transform: 'translateX(-50%)', zIndex: 80, background: 'rgba(15,16,20,.94)', border: '1px solid rgba(255,255,255,.14)', color: '#fff', padding: '10px 16px', borderRadius: 999, fontSize: 14, fontWeight: 700, maxWidth: '88vw', textAlign: 'center', animation: 'clToast 2.6s ease forwards' }}>{m.t}</div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxWidth: 448, margin: '0 auto', maxHeight: '86%', overflowY: 'auto', background: '#202126', borderRadius: '24px 24px 0 0', padding: '10px 18px 26px', animation: 'clUp .22s ease-out', border: '1px solid rgba(255,255,255,.08)', borderBottom: 0 }}>
        <div style={{ width: 44, height: 5, borderRadius: 3, background: 'rgba(255,255,255,.22)', margin: '0 auto 14px' }} />
        {title !== '' && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontSize: 19, fontWeight: 800 }}>{title}</div>
          <button type="button" onClick={onClose} aria-label="Tutup" style={{ width: 34, height: 34, borderRadius: 10, border: 0, background: 'rgba(255,255,255,.08)', color: '#fff', fontSize: 18, fontWeight: 800, cursor: 'pointer' }}>×</button>
        </div>
        )}
        {children}
      </div>
    </div>
  );
}

export const CSS = `
@keyframes clToast{0%{opacity:0;transform:translate(-50%,10px)}12%,82%{opacity:1;transform:translate(-50%,0)}100%{opacity:0;transform:translate(-50%,-12px)}}
@keyframes clUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
.cl-tap:active{transform:scale(.975)}
.cl-tap{transition:transform .12s ease}
`;

export const field: CSSProperties = { width: '100%', boxSizing: 'border-box', height: 48, borderRadius: 14, border: '1.5px solid rgba(255,255,255,.14)', background: '#17181c', color: '#fff', fontSize: 16, fontWeight: 600, padding: '0 14px', outline: 'none', fontFamily: 'inherit' };
