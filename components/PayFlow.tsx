'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getFirebase } from '@/lib/firebase-client';
import { PREMIUM_PLANS, hematPersen } from '@/lib/premiumPlans';
import { PAY_NUMBER, QRIS_IMAGE, QRIS_NAME, TOPUP_PACKS, rp } from '@/lib/payment';

const BG = '#151619', CARD = '#202124', LINE = '#2E2F32', MUTED = '#9EA0A3', GOLD = '#F5B400';
type Opt = { id: string; title: string; sub: string; harga: number; badge?: string };

async function call(body: Record<string, unknown>) {
  const { auth } = await getFirebase();
  const u = auth.currentUser;
  if (!u) throw new Error('Login dulu di Pengaturan');
  const token = await u.getIdToken();
  const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Terjadi kesalahan');
  return d;
}

export default function PayFlow({ mode }: { mode: 'premium' | 'topup' }) {
  const router = useRouter();
  const [sel, setSel] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [orders, setOrders] = useState<any[]>([]);

  const opts: Opt[] = mode === 'premium'
    ? PREMIUM_PLANS.map((p) => ({ id: p.id, title: `Premium ${p.nama}`, sub: `${p.hari} hari + ${p.crystal.toLocaleString('id-ID')} Crystal`, harga: p.harga, badge: p.best ? 'Terbaik' : hematPersen(p) > 0 ? `Hemat ${hematPersen(p)}%` : undefined }))
    : TOPUP_PACKS.map((p) => ({ id: p.id, title: `${p.jumlah.toLocaleString('id-ID')} ${p.kind === 'gems' ? 'Gems' : 'Crystal'}`, sub: p.kind === 'gems' ? 'Gems' : 'Crystal', harga: p.harga }));
  const pick = opts.find((o) => o.id === sel);

  const load = async () => { try { setOrders((await call({ op: 'mine' })).orders || []); } catch { /* belum login */ } };
  useEffect(() => { load(); }, []);

  const kirim = async () => {
    if (!pick) return setMsg('Pilih paket dulu.');
    setBusy(true); setMsg('');
    try {
      await call({ op: 'create', kind: mode, item: pick.id, note });
      setMsg('Pesanan terkirim. Setelah kamu bayar, kami cek lalu item masuk ke akunmu.');
      setSel(''); setNote(''); load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: BG, color: '#fff', overflowY: 'auto', fontFamily: "'Montserrat', sans-serif" }}>
      <div style={{ maxWidth: 448, margin: '0 auto', paddingBottom: 'calc(36px + env(safe-area-inset-bottom, 0px))' }}>
        <div style={{ position: 'sticky', top: 0, background: BG, paddingTop: 'env(safe-area-inset-top, 0px)', zIndex: 2 }}>
          <div style={{ position: 'relative', height: 52, borderBottom: `1px solid ${LINE}` }}>
            <button onClick={() => router.back()} aria-label="Kembali" style={{ position: 'absolute', left: 0, top: 0, width: 52, height: 52, background: 'none', border: 0, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ArrowLeft size={22} /></button>
            <h1 style={{ margin: 0, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17.5, fontWeight: 800 }}>{mode === 'premium' ? 'Komikita Premium' : 'Top Up'}</h1>
          </div>
        </div>

        <div style={{ padding: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: MUTED, marginBottom: 8 }}>1. PILIH PAKET</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {opts.map((o) => (
              <button key={o.id} onClick={() => setSel(o.id)} style={{ textAlign: 'left', background: CARD, color: '#fff', borderRadius: 16, padding: '12px 12px', border: `2px solid ${sel === o.id ? GOLD : 'transparent'}`, position: 'relative', cursor: 'pointer' }}>
                {o.badge && <span style={{ position: 'absolute', top: -8, right: 8, background: GOLD, color: '#000', fontSize: 10, fontWeight: 800, borderRadius: 8, padding: '2px 6px' }}>{o.badge}</span>}
                <div style={{ fontSize: 14, fontWeight: 800 }}>{o.title}</div>
                <div style={{ fontSize: 11.5, color: MUTED, margin: '2px 0 6px' }}>{o.sub}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: GOLD }}>{rp(o.harga)}</div>
              </button>
            ))}
          </div>

          <div style={{ fontSize: 12, fontWeight: 800, color: MUTED, margin: '18px 0 8px' }}>2. BAYAR PAKAI QRIS</div>
          <div style={{ background: CARD, borderRadius: 18, padding: 14, textAlign: 'center' }}>
            <img src={QRIS_IMAGE} alt={`QRIS ${QRIS_NAME}`} style={{ width: '100%', borderRadius: 12, background: '#fff' }} />
            <div style={{ marginTop: 10, fontSize: 15, fontWeight: 800 }}>{pick ? `Transfer tepat ${rp(pick.harga)}` : 'Pilih paket dulu'}</div>
            <div style={{ fontSize: 12, color: MUTED, marginTop: 2 }}>a.n. {QRIS_NAME}{PAY_NUMBER ? ` · ${PAY_NUMBER}` : ''}</div>
          </div>

          <div style={{ fontSize: 12, fontWeight: 800, color: MUTED, margin: '18px 0 8px' }}>3. KONFIRMASI</div>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Catatan (nama pengirim / 4 digit akhir ref)" style={{ width: '100%', boxSizing: 'border-box', background: CARD, border: `1px solid ${LINE}`, borderRadius: 14, padding: '12px 14px', color: '#fff', fontSize: 14, outline: 'none' }} />
          <button onClick={kirim} disabled={busy || !pick} style={{ width: '100%', marginTop: 12, height: 48, borderRadius: 14, border: 0, background: GOLD, color: '#000', fontWeight: 800, fontSize: 15, opacity: busy || !pick ? 0.5 : 1 }}>{busy ? 'Mengirim...' : 'Saya sudah bayar'}</button>
          {msg && <p style={{ fontSize: 13, color: '#CCCAD1', marginTop: 10 }}>{msg}</p>}
          <p style={{ fontSize: 11.5, color: MUTED, marginTop: 8 }}>Bayar dulu, baru tekan tombol di atas. Item masuk setelah pembayaran dicek. Kendala? Lihat halaman Kontak. Pembelian tidak bisa di-refund.</p>

          {orders.length > 0 && (<>
            <div style={{ fontSize: 12, fontWeight: 800, color: MUTED, margin: '18px 0 8px' }}>PESANAN TERAKHIR</div>
            {orders.map((o) => (
              <div key={o.oid} style={{ display: 'flex', justifyContent: 'space-between', background: CARD, borderRadius: 14, padding: '10px 14px', marginBottom: 8, fontSize: 13 }}>
                <span>{o.label} · {rp(o.harga)}</span>
                <b style={{ color: o.status === 'approved' ? '#2ECC71' : o.status === 'rejected' ? '#E74C3C' : GOLD }}>{o.status === 'approved' ? 'Berhasil' : o.status === 'rejected' ? 'Ditolak' : 'Menunggu'}</b>
              </div>
            ))}
          </>)}
        </div>
      </div>
    </div>
  );
}
