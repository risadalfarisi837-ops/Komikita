'use client';

import { useState } from 'react';
import { giveawayCall } from '@/lib/giveawayClient';
import { DAY_MS, GV_DURASI, GV_JUMLAH, GV_MAX_JUMLAH, GV_MAX_PESAN, gvSummary } from '@/lib/giveaway';

const GOLD = '#E5A91B';
const fmt = (n: number) => n.toLocaleString('id-ID');
const Crown = ({ s = 26 }: { s?: number }) => (
  <svg width={s} height={s * 0.75} viewBox="0 0 24 18" aria-hidden><path d="M1 5l5 4 6-8 6 8 5-4-2 12H3z" fill="#FFC53D" stroke="#B8860B" strokeWidth={0.8} strokeLinejoin="round" /></svg>
);

// Sheet "Buat Giveaway": durasi per hadiah, jumlah hadiah, pesan, ringkasan biaya.
export default function GiveawayModal({ ch, premiumUntil, isDev, onClose, onDone, onToast }: {
  ch: string; premiumUntil: number; isDev: boolean; onClose: () => void; onDone: (newUntil: number) => void; onToast: (m: string) => void;
}) {
  const [hari, setHari] = useState<number>(7);
  const [jumlah, setJumlah] = useState<number>(10);
  const [pesan, setPesan] = useState('');
  const [busy, setBusy] = useState(false);

  const { cost, xp } = gvSummary(hari, jumlah);
  const sisa = Math.max(0, (premiumUntil - Date.now()) / DAY_MS);
  const kurang = !isDev && sisa < cost;
  const ok = !!pesan.trim() && !busy && !kurang;
  const clamp = (n: number) => Math.min(GV_MAX_JUMLAH, Math.max(1, Math.floor(n) || 1));

  const submit = async () => {
    if (!ok) return;
    setBusy(true);
    try {
      const r = await giveawayCall({ op: 'create', hari, jumlah, pesan: pesan.trim(), ch });
      if (r.status === 'ok') { onToast('Giveaway dibuat!'); onDone(Number(r.premiumUntil) || 0); onClose(); }
      else onToast(r.error || 'Gagal membuat giveaway');
    } catch (e: any) { onToast(e?.message || 'Gagal membuat giveaway'); }
    finally { setBusy(false); }
  };

  const chip = (on: boolean): React.CSSProperties => ({ height: 42, minWidth: 54, padding: '0 16px', borderRadius: 99, border: 0, fontSize: 15, fontWeight: 800, background: on ? GOLD : '#232A3C', color: on ? '#241A02' : '#C8CCD8' });

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 340, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
      <div style={{ position: 'relative', width: 'min(100%, 420px)', maxHeight: '100%', overflowY: 'auto', background: '#121826', borderRadius: 28, padding: '22px 20px 14px', color: '#fff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, fontWeight: 800, letterSpacing: -0.6 }}><Crown />Buat Giveaway</div>

        <div style={{ fontSize: 15, fontWeight: 800, margin: '18px 0 8px' }}>Durasi per hadiah</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {GV_DURASI.map((d) => <button key={d} onClick={() => setHari(d)} style={chip(hari === d)}>{d}h</button>)}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '18px 0 8px', fontSize: 15, fontWeight: 800 }}>
          <span>Jumlah hadiah</span><span style={{ color: GOLD }}>{jumlah} hadiah</span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {GV_JUMLAH.map((n) => <button key={n} onClick={() => setJumlah(n)} style={chip(jumlah === n)}>{n}</button>)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 44, borderRadius: 99, border: '1.5px solid #232A3C', padding: '0 6px' }}>
            <button onClick={() => setJumlah(clamp(jumlah - 1))} aria-label="Kurangi" style={{ width: 36, height: 36, background: 'none', border: 0, color: '#fff', fontSize: 20, fontWeight: 800 }}>-</button>
            <span style={{ minWidth: 30, textAlign: 'center', fontSize: 16, fontWeight: 800 }}>{jumlah}</span>
            <button onClick={() => setJumlah(clamp(jumlah + 1))} aria-label="Tambah" style={{ width: 36, height: 36, background: 'none', border: 0, color: '#fff', fontSize: 20, fontWeight: 800 }}>+</button>
          </div>
        </div>

        <div style={{ fontSize: 15, fontWeight: 800, margin: '14px 0 8px' }}>Isi pesan</div>
        <textarea value={pesan} onChange={(e) => setPesan(e.target.value.slice(0, GV_MAX_PESAN))} rows={3} placeholder="Tulis pesan untuk penonton…"
          style={{ width: '100%', boxSizing: 'border-box', resize: 'none', borderRadius: 18, border: '1.5px solid #232A3C', background: '#0C111C', color: '#fff', padding: '14px 16px', fontSize: 15, fontWeight: 600, outline: 'none', fontFamily: 'inherit' }} />

        <div style={{ marginTop: 14, borderRadius: 18, border: '1.5px solid #232A3C', background: '#0C111C', padding: '14px 16px' }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, color: '#6F7A93' }}>RINGKASAN</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 15, fontWeight: 700 }}>
            <span style={{ color: '#9AA3B8' }}>Penerima</span><span style={{ color: GOLD }}>{hari} hari <span style={{ color: '#6F7A93' }}>×</span> {jumlah} orang</span>
          </div>
          <div style={{ height: 1, background: '#1D2434', margin: '10px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700 }}>
            <span style={{ color: '#9AA3B8' }}>Total Biaya</span><span style={{ color: '#FF6B6B', fontWeight: 800 }}>{isDev ? 'Gratis (Dev)' : `${fmt(cost)} hari`}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 15, fontWeight: 700 }}>
            <span style={{ color: '#9AA3B8' }}>Bonus XP</span><span style={{ color: '#4ADE80', fontWeight: 800 }}>+{fmt(xp)} XP</span>
          </div>
          {!isDev && <div style={{ marginTop: 10, fontSize: 12, fontWeight: 600, color: kurang ? '#FF8A8A' : '#6F7A93' }}>{kurang ? `Sisa Premiummu ${fmt(Math.floor(sisa))} hari, belum cukup.` : `Sisa Premiummu ${fmt(Math.floor(sisa))} hari.`}</div>}
        </div>

        <button onClick={submit} disabled={!ok} style={{ width: '100%', height: 54, marginTop: 16, borderRadius: 18, border: 0, fontSize: 17, fontWeight: 800, background: ok ? GOLD : '#2B3345', color: ok ? '#241A02' : '#7C869C' }}>{busy ? 'Memproses…' : 'Buat Giveaway'}</button>
        <button onClick={onClose} style={{ width: '100%', height: 46, marginTop: 6, background: 'none', border: 0, color: '#38B6FF', fontSize: 16, fontWeight: 700 }}>Batal</button>
      </div>
    </div>
  );
}
