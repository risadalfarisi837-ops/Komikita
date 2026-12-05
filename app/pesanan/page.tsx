'use client';

import { useEffect, useState } from 'react';
import { getFirebase } from '@/lib/firebase-client';
import { rp } from '@/lib/payment';

async function call(body: Record<string, unknown>) {
  const { auth } = await getFirebase();
  const u = auth.currentUser;
  if (!u) throw new Error('Login dulu');
  const token = await u.getIdToken();
  const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Gagal');
  return d;
}

// Khusus Developer: setujui / tolak pesanan Premium dan Top Up.
export default function Pesanan() {
  const [list, setList] = useState<any[]>([]);
  const [msg, setMsg] = useState('Memuat...');
  const [busy, setBusy] = useState('');

  const load = async () => {
    try { const d = await call({ op: 'list' }); setList(d.orders || []); setMsg(d.orders?.length ? '' : 'Tidak ada pesanan menunggu.'); }
    catch (e: any) { setMsg(e.message); }
  };
  useEffect(() => { (async () => { const { auth } = await getFirebase(); const off = auth.onAuthStateChanged(() => load()); return off; })(); }, []);

  const act = async (o: any, op: 'approve' | 'reject') => {
    setBusy(o.oid);
    setMsg('');
    try { await call({ op, kind: o.kind, oid: o.oid }); setList((l) => l.filter((x) => x.oid !== o.oid)); setMsg(op === 'approve' ? 'Pesanan disetujui, item sudah masuk.' : 'Pesanan ditolak.'); }
    catch (e: any) { setMsg('Gagal: ' + e.message); }
    setBusy('');
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: '#151619', color: '#fff', overflowY: 'auto', padding: 16, fontFamily: "'Montserrat', sans-serif" }}>
      <div style={{ maxWidth: 448, margin: '0 auto' }}>
        <h1 style={{ fontSize: 18, fontWeight: 800 }}>Pesanan Masuk</h1>
        {msg && <p style={{ color: '#9EA0A3' }}>{msg}</p>}
        {list.map((o) => (
          <div key={o.oid} style={{ background: '#202124', borderRadius: 16, padding: 14, marginBottom: 10 }}>
            <div style={{ fontWeight: 800 }}>{o.label} · {rp(o.harga)}</div>
            <div style={{ fontSize: 12.5, color: '#9EA0A3', margin: '4px 0 8px' }}>{o.name || 'Tanpa nama'}{o.shortId ? ` (#${o.shortId})` : ''} · uid {String(o.uid).slice(0, 6)} · {new Date(o.createdAt).toLocaleString('id-ID')}{o.note ? ` · "${o.note}"` : ''}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled={busy === o.oid} onClick={() => act(o, 'approve')} style={{ flex: 1, height: 40, border: 0, borderRadius: 12, background: '#0E8A6A', color: '#fff', fontWeight: 800 }}>Setujui</button>
              <button disabled={busy === o.oid} onClick={() => act(o, 'reject')} style={{ flex: 1, height: 40, border: 0, borderRadius: 12, background: '#B91C1C', color: '#fff', fontWeight: 800 }}>Tolak</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
