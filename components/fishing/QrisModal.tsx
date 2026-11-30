'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

const BROWN = '#5a3b1e';
const idn = (n: number) => Math.round(n).toLocaleString('id-ID');
const two = (n: number) => String(n).padStart(2, '0');

interface Props {
  /** Skala ukuran (di game pakai px dari Shop; di halaman biasa pakai (n) => n). */
  px: (n: number) => number;
  font: string;
  qrUrl: string;
  amount: number;
  /** Lama berlaku dalam detik, dihitung dari saat QR muncul (default 900 = 15 menit). */
  ttlSec?: number;
  title?: string;
  /** Teks tambahan di bawah hitung mundur (mis. hadiah yang didapat). */
  note?: ReactNode;
  /** true = menutupi seluruh layar (halaman biasa); false = menutupi area game (position: absolute). */
  fixed?: boolean;
  fileName?: string;
  onClose: () => void;
  /** Dipanggil sekali saat waktu habis. */
  onExpire?: () => void;
}

// Jendela "Scan QRIS": QR, nominal, "Bayar sebelum HH.MM · sisa MM:SS", tombol Tutup dan Simpan QR.
export default function QrisModal({ px, font, qrUrl, amount, ttlSec = 900, title = 'Scan QRIS', note, fixed, fileName = 'qris-komikita.png', onClose, onExpire }: Props) {
  const [end] = useState(() => Date.now() + ttlSec * 1000);
  const [now, setNow] = useState(() => Date.now());
  const [imgErr, setImgErr] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const expired = useRef(false);
  const left = Math.max(0, end - now);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left <= 0 && !expired.current) { expired.current = true; onExpire?.(); }
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps

  const deadline = new Date(end);
  const clock = `${two(deadline.getHours())}.${two(deadline.getMinutes())}`;
  const sec = Math.ceil(left / 1000);
  const remain = `${two(Math.floor(sec / 60))}:${two(sec % 60)}`;
  const urgent = left <= 60 * 1000;

  const saveQr = async () => {
    setSaveMsg('');
    try {
      const r = await fetch(qrUrl);
      const blob = await r.blob();
      const file = new File([blob], fileName, { type: blob.type || 'image/png' });
      const nav: any = navigator;
      if (nav.canShare && nav.canShare({ files: [file] })) { await nav.share({ files: [file], title: 'QRIS Komikita' }); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setSaveMsg('QR tersimpan');
    } catch (e: any) {
      if (e?.name === 'AbortError') return; // pengguna membatalkan menu bagikan
      try { window.open(qrUrl, '_blank'); setSaveMsg('Tekan lama gambar QR untuk menyimpan'); } catch { setSaveMsg('Gagal menyimpan QR'); }
    }
  };

  const btn = (bg: string, edge: string, color: string): CSSProperties => ({
    flex: 1, border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(19), color, padding: `${px(10)}px 0`,
    borderRadius: px(14), background: bg, boxShadow: `0 ${px(4)}px 0 ${edge}`,
  });

  return (
    <div onClick={onClose} style={{ position: fixed ? 'fixed' : 'absolute', inset: 0, zIndex: 90, background: 'rgba(0,12,40,.66)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: px(10), fontFamily: font, color: BROWN }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: px(460), maxHeight: '100%', display: 'flex', flexDirection: 'column', background: '#fdf6e6', borderRadius: px(22), border: `${px(4)}px solid #1362cf`, boxShadow: '0 0 0 2px #f2cf6b', overflow: 'hidden' }}>
        <div style={{ flex: 'none', textAlign: 'center', background: 'linear-gradient(180deg,#1d7bea,#1362cf)', padding: `${px(8)}px ${px(14)}px`, boxShadow: '0 3px 0 #0d4aa0', color: '#fff', fontWeight: 800, fontSize: px(24) }}>{title}</div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: px(14), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(10) }}>
          <div style={{ background: '#fff', borderRadius: px(16), border: `${px(3)}px solid #eadfc7`, padding: px(8), width: px(210), height: px(210), boxSizing: 'content-box', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {imgErr
              ? <span style={{ color: '#333', fontWeight: 700, fontSize: px(14), textAlign: 'center' }}>QR gagal dimuat. Tutup lalu coba lagi.</span>
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={qrUrl} alt="QRIS" crossOrigin="anonymous" onError={() => setImgErr(true)} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', imageRendering: 'pixelated' }} />}
          </div>

          <div style={{ background: '#fff3c4', border: `${px(3)}px solid #f2b52a`, borderRadius: 999, padding: `${px(2)}px ${px(26)}px`, fontWeight: 800, fontSize: px(34), color: '#3b2608', lineHeight: 1.25 }}>Rp{idn(amount)}</div>

          <div style={{ fontWeight: 800, fontSize: px(16), color: urgent ? '#c0392b' : '#8a7a68', textAlign: 'center' }}>
            {left > 0 ? `Bayar sebelum ${clock} · sisa ${remain}` : 'Waktu pembayaran habis'}
          </div>
          {note && <div style={{ fontWeight: 700, fontSize: px(14), color: '#6a5a48', textAlign: 'center', lineHeight: 1.4 }}>{note}</div>}
          <div style={{ fontWeight: 700, fontSize: px(13), color: '#8a7a68', textAlign: 'center' }}>Dibayar? Layar ini berubah sendiri, tidak perlu kirim bukti.</div>
          {saveMsg && <div style={{ fontWeight: 800, fontSize: px(13), color: '#1f7a30' }}>{saveMsg}</div>}

          <div style={{ display: 'flex', gap: px(12), width: '100%', marginTop: px(2) }}>
            <button onClick={onClose} style={btn('#f5e6c8', '#e0c995', BROWN)}>Tutup</button>
            <button onClick={saveQr} disabled={imgErr} style={{ ...btn('linear-gradient(180deg,#58e89a,#1fa85a)', '#167a40', '#fff'), opacity: imgErr ? 0.5 : 1 }}>Simpan QR</button>
          </div>
        </div>
      </div>
    </div>
  );
}
