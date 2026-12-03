'use client';
// Toast bergaya balon komik (border tebal, bayangan keras, stiker efek suara).
// Pakai: {toast && <ComicToast msg={toast} />}
//   pos   : 'bottom' (default) | 'top' | 'inline' | 'abs-top' | 'abs-bottom'  (abs-* = di dalam wadah position:relative)
//   kind  : 'info' | 'success' | 'error'  (kalau kosong ditebak dari isi pesan)
//   offset: jarak dari tepi (px / string css), z: z-index, size: ukuran font px
import type { CSSProperties } from 'react';

export type ToastKind = 'info' | 'success' | 'error';

const INK = '#111';
const THEME: Record<ToastKind, { bg: string; tag: string; tagBg: string; sfx: string[] }> = {
  info:    { bg: '#FFF3B0', tag: '#111', tagBg: '#FFD43B', sfx: ['INFO!', 'NAH!'] },
  success: { bg: '#C6F6CF', tag: '#111', tagBg: '#5BE37D', sfx: ['YEAY!', 'MANTAP!'] },
  error:   { bg: '#FFC9C9', tag: '#fff', tagBg: '#FF4D4D', sfx: ['WADUH!', 'YAH!'] },
};

export function guessKind(msg: string): ToastKind {
  if (/\b(gagal|error|ditolak|tidak bisa|nggak bisa|tidak cukup|belum cukup|penuh|dibatalkan)\b/i.test(msg)) return 'error';
  if (/\b(berhasil|terkirim|disalin|terunduh|tersimpan|dihapus|diperbarui|diklaim|dibeli|dipakai|dikirim)\b/i.test(msg)) return 'success';
  return 'info';
}

const KEYFRAMES = `
@keyframes kcToastPop{0%{opacity:0;transform:translateY(14px) scale(.6) rotate(-6deg)}55%{opacity:1;transform:translateY(-3px) scale(1.07) rotate(1deg)}100%{opacity:1;transform:translateY(0) scale(1) rotate(-1.2deg)}}
`;

export default function ComicToast({
  msg, kind, pos = 'bottom', offset, z = 330, size = 15,
}: { msg: string; kind?: ToastKind; pos?: 'bottom' | 'top' | 'inline' | 'abs-top' | 'abs-bottom'; offset?: number | string; z?: number; size?: number }) {
  if (!msg) return null;
  const k = kind ?? guessKind(msg);
  const th = THEME[k];
  const sfx = th.sfx[msg.length % th.sfx.length];
  const bw = Math.max(2, Math.round(size * 0.2));
  const sh = Math.max(3, Math.round(size * 0.3));

  const wrap: CSSProperties = { display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: z };
  if (pos === 'bottom') Object.assign(wrap, { position: 'fixed', left: 12, right: 12, bottom: offset ?? 40 });
  else if (pos === 'top') Object.assign(wrap, { position: 'fixed', left: 12, right: 12, top: offset ?? 84 });
  else if (pos === 'abs-top') Object.assign(wrap, { position: 'absolute', left: 0, right: 0, top: offset ?? 8 });
  else if (pos === 'abs-bottom') Object.assign(wrap, { position: 'absolute', left: 0, right: 0, bottom: offset ?? 8 });
  else Object.assign(wrap, { position: 'relative', marginBottom: offset ?? 12, marginTop: Math.round(size * 1.2) });

  return (
    <div role="status" style={wrap}>
      <style>{KEYFRAMES}</style>
      <div
        key={msg}
        style={{
          position: 'relative', maxWidth: '92%', boxSizing: 'border-box',
          background: th.bg, color: INK,
          border: `${bw}px solid ${INK}`, borderRadius: Math.round(size * 0.9),
          boxShadow: `${sh}px ${sh}px 0 ${INK}`,
          padding: `${Math.round(size * 0.95)}px ${Math.round(size * 1.05)}px ${Math.round(size * 0.6)}px`,
          fontFamily: '"Comic Neue","Comic Sans MS","Chalkboard SE",system-ui,sans-serif',
          fontWeight: 900, fontSize: size, lineHeight: 1.25, textAlign: 'center', overflowWrap: 'anywhere',
          backgroundImage: 'radial-gradient(rgba(0,0,0,.09) 1.1px, transparent 1.5px)', backgroundSize: '7px 7px',
          animation: 'kcToastPop .34s cubic-bezier(.2,.9,.3,1.25) both', transform: 'rotate(-1.2deg)',
        }}
      >
        <span
          style={{
            position: 'absolute', top: -Math.round(size * 1.1), left: Math.round(size * 0.6),
            background: th.tagBg, color: th.tag, border: `${Math.max(2, bw - 1)}px solid ${INK}`, borderRadius: 6,
            padding: `0 ${Math.round(size * 0.45)}px`, fontFamily: '"Bangers","Impact","Arial Narrow",sans-serif',
            fontWeight: 400, fontSize: Math.round(size * 1.05), letterSpacing: 1, lineHeight: 1.25,
            transform: 'rotate(-5deg)', boxShadow: `2px 2px 0 ${INK}`,
          }}
        >{sfx}</span>
        {msg}
        {/* ekor balon */}
        {pos !== 'inline' && (
          <svg width={size * 1.1} height={size * 0.9} viewBox="0 0 22 18" style={{ position: 'absolute', bottom: -(size * 0.9) + bw - 1, right: Math.round(size * 1.6) }} aria-hidden>
            <path d="M1 0 L21 0 L4 17 Z" fill={th.bg} stroke={INK} strokeWidth={bw * 0.9} strokeLinejoin="round" />
            <rect x="0" y="-2" width="22" height={bw + 1} fill={th.bg} />
          </svg>
        )}
      </div>
    </div>
  );
}
