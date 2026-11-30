'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { getFirebase } from '@/lib/firebase-client';
import { PROMO_PACKS, rewardText } from '@/lib/promoPacks';
import type { PromoPackId } from '@/lib/promoPacks';
import QrisModal from './QrisModal';

const BROWN = '#5a3b1e';
const idn = (n: number) => Math.round(n).toLocaleString('id-ID');

interface Props {
  px: (n: number) => number;
  font: string;
  packId: PromoPackId;
  onClose: () => void;
  /** Dipanggil saat admin sudah menyetujui dan hadiah masuk. */
  onPaid?: () => void;
}

type Order = { id: string; amount: number; createdAt: number; qrUrl: string; redirectUrl: string; ttlSec: number };
type St = 'load' | 'wait' | 'ok' | 'rejected' | 'expired' | 'err';

export default function ShopPay({ px, font, packId, onClose, onPaid }: Props) {
  const pack = PROMO_PACKS[packId];
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<St>('load');
  const [err, setErr] = useState('');

  const token = async () => {
    const f: any = await getFirebase();
    const u = f.auth.currentUser;
    return u ? String(await u.getIdToken()) : '';
  };

  // buat transaksi Duitku di server (harga dicek ulang di server), lalu tampilkan QRIS
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const tk = await token();
        if (!tk) { if (alive) { setErr('Masuk dulu lewat halaman Profil.'); setState('err'); } return; }
        const r = await fetch('/api/topup/create', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ kind: 'promo', packId }) });
        const d: any = await r.json().catch(() => ({}));
        if (!r.ok) { if (alive) { setErr(d?.error || 'Gagal membuat pembayaran'); setState('err'); } return; }
        if (alive) { setOrder({ id: d.orderId, amount: d.rupiah || pack.rupiah, createdAt: Date.now(), qrUrl: d.qrUrl || '', redirectUrl: d.redirectUrl || '', ttlSec: Number(d.expiresIn) || 900 }); setState('wait'); }
      } catch (e: any) {
        if (alive) { setErr('Gagal membuat pesanan: ' + (e?.message || 'coba lagi')); setState('err'); }
      }
    })();
    return () => { alive = false; };
  }, [packId]); // eslint-disable-line react-hooks/exhaustive-deps

  // cek status ke server tiap 3 detik: saat lunas, hadiah masuk dan layar berubah sendiri
  useEffect(() => {
    if (!order || state !== 'wait') return;
    let alive = true;
    const poll = setInterval(async () => {
      try {
        const tk = await token();
        const r = await fetch('/api/topup/status?orderId=' + encodeURIComponent(order.id), { headers: { Authorization: 'Bearer ' + tk }, cache: 'no-store' });
        const d: any = await r.json().catch(() => ({}));
        if (!alive) return;
        if (d.status === 'paid') { setState('ok'); onPaid?.(); }
        else if (d.status === 'failed') setState('expired');
      } catch { /* coba lagi di putaran berikutnya */ }
    }, 3000);
    return () => { alive = false; clearInterval(poll); };
  }, [order, state]); // eslint-disable-line react-hooks/exhaustive-deps

  const bigBtn = (bg: string, edge: string, color: string): CSSProperties => ({
    width: '100%', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(20), color, padding: `${px(9)}px 0`,
    borderRadius: px(12), background: bg, boxShadow: `0 ${px(3)}px 0 ${edge}`,
  });
  const GOLD = bigBtn('linear-gradient(180deg,#ffd45a,#f5a623)', '#b97a12', '#4a2f00');
  const GREEN = bigBtn('linear-gradient(180deg,#58e89a,#1fa85a)', '#167a40', '#fff');
  const SAND: CSSProperties = { ...bigBtn('#f5e6c8', '#e6d4b0', BROWN), fontSize: px(16), padding: `${px(7)}px 0`, boxShadow: 'inset 0 0 0 2px #e6d4b0' };

  const msgBox = (title: string, desc: string, emoji: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(8), textAlign: 'center', padding: `${px(14)}px ${px(10)}px` }}>
      <div style={{ fontSize: px(46) }}>{emoji}</div>
      <div style={{ fontWeight: 800, fontSize: px(24) }}>{title}</div>
      <div style={{ fontWeight: 700, fontSize: px(15), color: '#8a7a68', maxWidth: px(560), lineHeight: 1.4 }}>{desc}</div>
      <div style={{ width: px(260), marginTop: px(8) }}><button onClick={onClose} style={state === 'ok' ? GREEN : SAND}>{state === 'ok' ? 'Selesai' : 'Tutup'}</button></div>
    </div>
  );

  // QRIS tampil sebagai jendela "Scan QRIS" berwaktu
  if (state === 'wait' && order?.qrUrl) {
    return (
      <QrisModal px={px} font={font} qrUrl={order.qrUrl} amount={order.amount} ttlSec={order.ttlSec} fileName={`qris-${order.id}.png`}
        note={<>{pack.nama} · Hadiah: <b style={{ color: '#1f7a30' }}>{rewardText(pack)}</b></>}
        onClose={onClose} onExpire={() => setState('expired')} />
    );
  }

  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 80, background: 'rgba(0,12,40,.66)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: px(10), fontFamily: font, color: BROWN }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: px(980), maxHeight: '100%', display: 'flex', flexDirection: 'column', background: '#fdf6e6', borderRadius: px(24), border: `${px(4)}px solid #1362cf`, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: px(12), background: 'linear-gradient(180deg,#1d7bea,#1362cf)', padding: `${px(8)}px ${px(14)}px`, boxShadow: '0 3px 0 #0d4aa0', flex: 'none' }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: px(26) }}>Bayar · {pack.nama}</span>
          <button onClick={onClose} aria-label="Tutup" style={{ marginLeft: 'auto', width: px(52), height: px(46), borderRadius: px(12), border: 0, background: 'linear-gradient(180deg,#ee5a4a,#d0392b)', boxShadow: `0 ${px(3)}px 0 #a02a20`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
            <svg width={px(26)} height={px(26)} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="kk-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: px(14) }}>
          {state === 'load' && <div style={{ textAlign: 'center', fontWeight: 800, fontSize: px(18), padding: px(40), color: '#8a6d4a' }}>Membuat pesanan…</div>}
          {state === 'err' && msgBox('Gagal', err || 'Coba lagi nanti.', '⚠️')}
          {state === 'ok' && msgBox('Pembayaran diterima!', `Hadiah ${rewardText(pack)} sudah masuk ke akunmu. Terima kasih sudah mendukung Komikita!`, '✅')}
          {state === 'rejected' && msgBox('Pembayaran ditolak', 'Pembayaran gagal atau dibatalkan.', '❌')}
          {state === 'expired' && msgBox('Pesanan kedaluwarsa', 'Pesanan berlaku 15 menit. Buat pesanan baru kalau belum bayar.', '⌛')}

          {state === 'wait' && order && (
            <div style={{ display: 'flex', gap: px(18), alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
              <div style={{ flex: 'none', textAlign: 'center' }}>
                <div style={{ background: '#fff', borderRadius: px(14), padding: px(8), border: '3px solid #eadfc7', width: px(250), height: px(250), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'content-box' }}>
                  <span style={{ color: '#333', fontWeight: 700, fontSize: px(14), textAlign: 'center' }}>QRIS otomatis belum bisa dibuat. Buka Saweria dan isi nominal PERSIS Rp {idn(order.amount)}</span>
                </div>
                <div style={{ fontWeight: 800, fontSize: px(14), color: '#8a6d4a', marginTop: px(6) }}>QRIS</div>
              </div>

              <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: px(6) }}>
                <div style={{ fontWeight: 800, fontSize: px(14), color: '#8a6d4a' }}>Total bayar</div>
                <div style={{ color: '#c47f10', fontWeight: 800, fontSize: px(40), lineHeight: 1.05 }}>Rp {idn(order.amount)}</div>
                <div style={{ fontWeight: 800, fontSize: px(15), marginTop: px(2) }}>Hadiah: <span style={{ color: '#1f7a30' }}>{rewardText(pack)}</span></div>
                <div style={{ fontWeight: 700, fontSize: px(14), lineHeight: 1.5, color: '#6a5a48', marginTop: px(2) }}>
                  1. Buka Saweria lewat tombol di bawah<br />
                  2. Isi nominal sama persis seperti di atas, lalu bayar<br />
                  Pembayaran terdeteksi otomatis, hadiah langsung masuk dan layar ini berubah sendiri.
                </div>
                {order.redirectUrl && <button onClick={() => window.open(order.redirectUrl, '_blank')} style={GOLD}>Buka Saweria</button>}
                <div style={{ fontWeight: 800, fontSize: px(16), color: '#1f7a30', marginTop: px(4) }}>Menunggu pembayaran…</div>
                <button onClick={onClose} style={SAND}>Tutup</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
