'use client';
// Dialog konfirmasi/pemberitahuan bergaya PANEL KOMIK, pengganti popup bawaan browser ("komikita...vercel.app menyatakan").
// Pakai: const ok = await confirmDialog({ title, message, okText, danger }); await alertDialog('pesan');
// <DialogHost /> dipasang sekali di layout, sekaligus menggantikan window.alert supaya semua alert() lama ikut tampil cantik.
import { useEffect, useState } from 'react';

type Opts = { title?: string; message?: string; okText?: string; cancelText?: string; danger?: boolean };
type Item = Opts & { kind: 'confirm' | 'alert'; resolve: (v: boolean) => void };

let push: ((it: Item) => void) | null = null;
const pending: Item[] = [];
const enqueue = (it: Item) => { if (push) push(it); else pending.push(it); };

export function confirmDialog(o: string | Opts): Promise<boolean> {
  const opts: Opts = typeof o === 'string' ? { message: o } : o;
  const danger = opts.danger ?? /hapus|buang|tolak|reset|batalkan|lepas/i.test(`${opts.title || ''} ${opts.message || ''}`);
  return new Promise((resolve) => enqueue({ kind: 'confirm', title: 'Konfirmasi', okText: danger ? 'Ya, lanjut' : 'Oke', cancelText: 'Batal', ...opts, danger, resolve }));
}

export function alertDialog(o: string | Opts): Promise<void> {
  const opts: Opts = typeof o === 'string' ? { message: o } : o;
  return new Promise((resolve) => enqueue({ kind: 'alert', title: 'Info', okText: 'Oke', ...opts, resolve: () => resolve() }));
}

const INK = '#111';
const YELLOW = '#FFD43B';
const RED = '#FF4D4D';
const BANGERS = '"Bangers","Impact","Arial Narrow",sans-serif';
const COMIC = '"Comic Neue","Comic Sans MS","Chalkboard SE",system-ui,sans-serif';
const STROKE = `-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK}`;

const CSS = `
@keyframes kdFade{from{opacity:0}to{opacity:1}}
@keyframes kdPop{0%{opacity:0;transform:scale(.55) rotate(-5deg)}60%{opacity:1;transform:scale(1.05) rotate(.8deg)}100%{opacity:1;transform:scale(1) rotate(-1deg)}}
@keyframes kdBurst{0%{transform:scale(0) rotate(-40deg)}70%{transform:scale(1.2) rotate(8deg)}100%{transform:scale(1) rotate(-8deg)}}
.kd-btn{transition:transform .08s ease, box-shadow .08s ease}
.kd-btn:active{transform:translateY(4px);box-shadow:0 0 0 ${INK} !important}
`;

// bintang "ledakan" komik untuk ikon di pojok panel
function Burst({ fill, mark }: { fill: string; mark: string }) {
  const pts = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 24 - Math.PI / 2;
    const r = i % 2 === 0 ? 33 : 22;
    return `${(36 + r * Math.cos(a)).toFixed(1)},${(36 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <svg width="68" height="68" viewBox="0 0 72 72" aria-hidden style={{ position: 'absolute', top: -30, left: -16, animation: 'kdBurst .45s cubic-bezier(.2,.9,.3,1.3) .08s both', filter: `drop-shadow(3px 3px 0 ${INK})` }}>
      <polygon points={pts} fill={fill} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <text x="36" y="49" textAnchor="middle" fontFamily={BANGERS} fontSize="40" fill={INK}>{mark}</text>
    </svg>
  );
}

// tebak jenis pesan alert: gagal/peringatan tampil merah, selain itu kuning
const looksBad = (t: string) => /gagal|error|tidak|belum|nggak|ditolak|salah|penuh|maksimal|habis|cukup|harus|wajib|kosong|pilih file|isi /i.test(t);

export function DialogHost() {
  const [queue, setQueue] = useState<Item[]>([]);
  const cur = queue[0];

  useEffect(() => {
    push = (it) => setQueue((q) => [...q, it]);
    if (pending.length) setQueue(pending.splice(0));
    const native = window.alert;
    window.alert = (msg?: unknown) => { void alertDialog(String(msg ?? '')); };
    return () => { push = null; window.alert = native; };
  }, []);

  const close = (v: boolean) => {
    if (!cur) return;
    cur.resolve(v);
    setQueue((q) => q.slice(1));
  };

  useEffect(() => {
    if (!cur) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);

  if (!cur) return null;
  const isConfirm = cur.kind === 'confirm';
  const bad = !isConfirm && looksBad(`${cur.message || ''}`);
  const accent = cur.danger || bad ? RED : YELLOW;
  const mark = isConfirm ? '?' : '!';
  const title = !isConfirm && bad && cur.title === 'Info' ? 'Waduh!' : cur.title;
  const okOnRed = accent === RED;
  return (
    <div
      role="dialog" aria-modal="true"
      onClick={() => close(!isConfirm)}
      style={{
        position: 'fixed', inset: 0, zIndex: 2147483000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        background: 'rgba(6,6,10,.78)', backgroundImage: 'radial-gradient(rgba(255,255,255,.09) 1.3px, transparent 1.7px)', backgroundSize: '9px 9px',
        animation: 'kdFade .14s ease-out',
      }}
    >
      <style>{CSS}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative', width: '100%', maxWidth: 340, boxSizing: 'border-box',
          background: '#FFF8E1', color: INK, border: `4px solid ${INK}`, borderRadius: 10,
          boxShadow: `8px 8px 0 ${accent}, 8px 8px 0 3px ${INK}`,
          padding: '30px 20px 18px', animation: 'kdPop .3s cubic-bezier(.2,.9,.3,1.2) both', transform: 'rotate(-1deg)',
          fontFamily: COMIC, overflow: 'visible',
        }}
      >
        {/* halftone pojok kanan atas */}
        <div aria-hidden style={{ position: 'absolute', top: 0, right: 0, width: 140, height: 110, pointerEvents: 'none', backgroundImage: 'radial-gradient(rgba(0,0,0,.16) 1.6px, transparent 2.1px)', backgroundSize: '9px 9px', WebkitMaskImage: 'linear-gradient(225deg,#000,transparent 70%)', maskImage: 'linear-gradient(225deg,#000,transparent 70%)' }} />
        <Burst fill={accent} mark={mark} />
        {title && (
          <h3 style={{ position: 'relative', margin: '0 0 0 40px', fontFamily: BANGERS, fontWeight: 400, fontSize: 28, letterSpacing: 1.2, lineHeight: 1.05, textTransform: 'uppercase', textShadow: `2px 2px 0 ${accent}` }}>{title}</h3>
        )}
        {cur.message && (
          <p style={{ position: 'relative', margin: title ? '12px 0 0' : '4px 0 0', fontSize: 15.5, lineHeight: 1.4, fontWeight: 700, color: '#2B2B2B', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{cur.message}</p>
        )}
        <div style={{ position: 'relative', display: 'flex', gap: 12, marginTop: 22 }}>
          {isConfirm && (
            <button className="kd-btn" onClick={() => close(false)} style={{ flex: 1, height: 48, borderRadius: 8, border: `3px solid ${INK}`, background: '#fff', color: INK, fontFamily: BANGERS, fontSize: 21, letterSpacing: 1.2, textTransform: 'uppercase', cursor: 'pointer', boxShadow: `0 4px 0 ${INK}` }}>{cur.cancelText}</button>
          )}
          <button autoFocus className="kd-btn" onClick={() => close(true)} style={{ flex: 1, height: 48, borderRadius: 8, border: `3px solid ${INK}`, background: accent, color: okOnRed ? '#fff' : INK, textShadow: okOnRed ? STROKE : 'none', fontFamily: BANGERS, fontSize: 21, letterSpacing: 1.2, textTransform: 'uppercase', cursor: 'pointer', boxShadow: `0 4px 0 ${INK}` }}>{cur.okText}</button>
        </div>
      </div>
    </div>
  );
}
