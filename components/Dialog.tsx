'use client';
// Dialog konfirmasi/pemberitahuan bergaya Komikita, pengganti popup bawaan browser ("komikita...vercel.app menyatakan").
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

const CORAL = '#FF6B6B';
const RED = '#E5484D';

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
  const accent = cur.danger ? RED : CORAL;
  return (
    <div
      role="dialog" aria-modal="true"
      onClick={() => close(!isConfirm)}
      style={{ position: 'fixed', inset: 0, zIndex: 2147483000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'rgba(8,8,12,.66)', backdropFilter: 'blur(3px)', animation: 'kdFade .16s ease-out' }}
    >
      <style>{`@keyframes kdFade{from{opacity:0}to{opacity:1}}@keyframes kdPop{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 340, background: '#26252C', border: '1px solid rgba(255,255,255,.07)', borderRadius: 26, padding: '24px 22px 18px', boxShadow: '0 24px 60px rgba(0,0,0,.55)', animation: 'kdPop .2s cubic-bezier(.2,.9,.3,1.2)', color: '#fff', fontFamily: 'inherit' }}
      >
        <div style={{ width: 46, height: 46, borderRadius: 15, background: `${accent}22`, color: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
          {isConfirm
            ? (cur.danger
                ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" /></svg>
                : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>)
            : <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16.5v.01" /></svg>}
        </div>
        {cur.title && <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800, letterSpacing: -0.4, lineHeight: 1.25 }}>{cur.title}</h3>}
        {cur.message && <p style={{ margin: '8px 0 0', fontSize: 14.5, lineHeight: 1.5, fontWeight: 500, color: 'rgba(255,255,255,.62)', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{cur.message}</p>}
        <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
          {isConfirm && (
            <button onClick={() => close(false)} style={{ flex: 1, height: 46, borderRadius: 99, border: 0, background: '#34333C', color: '#fff', fontSize: 14.5, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{cur.cancelText}</button>
          )}
          <button autoFocus onClick={() => close(true)} style={{ flex: 1, height: 46, borderRadius: 99, border: 0, background: accent, color: '#fff', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', fontFamily: 'inherit' }}>{cur.okText}</button>
        </div>
      </div>
    </div>
  );
}
