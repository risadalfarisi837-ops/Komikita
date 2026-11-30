'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { getFirebase } from '@/lib/firebase-client';
import { TOPUP_PACKS as PACKS } from '@/lib/topupPacks';
import type { QrOrder, TopUpCurrency, TopUpPoll } from '@/lib/topupPacks';
export type { TopUpCurrency };

type BuyResult = string | QrOrder | void | Promise<string | QrOrder | void>;

// Pesanan via payment gateway (Midtrans): QRIS dibuat server lewat /api/topup/create, status dicek lewat /api/topup/status.
type GwOrder = { orderId: string; qrUrl: string; rupiah: number; total: number; cur: TopUpCurrency; expiresAt?: string };

interface Props {
  px: (n: number) => number;
  font: string;
  initial?: TopUpCurrency;
  gems: number;
  crystal: number;
  gemIcon: (size: number) => ReactNode;
  crystalIcon: (size: number) => ReactNode;
  onClose: () => void;
  /** Tidak dipakai lagi (top up sekarang manual via QRIS + persetujuan admin). Dibiarkan supaya pemanggil lama tetap valid. */
  onBuy?: (currency: TopUpCurrency, packId: string, amount: number, bonus: number, rupiah: number) => BuyResult;
  /** Tidak dipakai lagi. */
  onPoll?: (orderId: string) => Promise<TopUpPoll>;
  /** Dipanggil saat admin menyetujui pembayaran (muat ulang saldo). */
  onPaid?: () => void;
}

// Gems = ungu, Crystal = biru. Seluruh jendela (bingkai, header, kartu, tombol tab) ikut berganti warna.
const THEME = {
  gems: {
    name: 'Gems', sub: 'Mata uang premium',
    main: '#b02ad0', grad: 'linear-gradient(180deg,#e060f5,#b02ad0)', edge: '#7a1a96',
    head: 'linear-gradient(180deg,#c957e8,#9a1fbb)', headEdge: '#6e1088', frame: '#b02ad0', frameEdge: '#5e0d78',
    card: '#e9b6f2', bg: 'linear-gradient(180deg,#ffffff,#fbeefd)', page: '#fbf0fd', chip: '#f6dbfb',
    use: ['Baju Limited', 'Gacha Rumah', 'Pet', 'Etalase'],
  },
  crystal: {
    name: 'Crystal', sub: 'Mata uang utama',
    main: '#1f7fe0', grad: 'linear-gradient(180deg,#5cc6ff,#1f86e8)', edge: '#15609f',
    head: 'linear-gradient(180deg,#1479ec,#0b62cc)', headEdge: '#0a4fa8', frame: '#1a74e4', frameEdge: '#0b3f8f',
    card: '#a9d8f5', bg: 'linear-gradient(180deg,#ffffff,#eef8ff)', page: '#eef8ff', chip: '#d3ebfb',
    use: ['Gacha Rod', 'Gacha Gaya', 'Etalase'],
  },
} as const;

const idn = (n: number) => n.toLocaleString('id-ID');
const rupiah = (n: number) => 'Rp' + idn(n);
const BROWN = '#5a3b1e';

export default function ShopTopUp({ px, font, initial = 'gems', gems, crystal, gemIcon, crystalIcon, onClose, onPaid }: Props) {
  const [cur, setCur] = useState<TopUpCurrency>(initial);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [qr, setQr] = useState<GwOrder | null>(null);
  const [paid, setPaid] = useState(false);
  const [qrMissing, setQrMissing] = useState(false);
  const paidRef = useRef(false);
  const t = THEME[cur];

  const token = async () => {
    const f: any = await getFirebase();
    const u = f.auth.currentUser;
    return u ? String(await u.getIdToken()) : '';
  };

  // cek status ke server tiap 3 detik: saat lunas, saldo ditambah server dan layar berubah sendiri
  useEffect(() => {
    if (!qr || paid) return;
    let alive = true;
    const tick = async () => {
      try {
        const tk = await token();
        const r = await fetch('/api/topup/status?orderId=' + encodeURIComponent(qr.orderId), { headers: { Authorization: 'Bearer ' + tk }, cache: 'no-store' });
        const d: any = await r.json().catch(() => ({}));
        if (!alive) return;
        if (d.status === 'paid') { if (!paidRef.current) { paidRef.current = true; setPaid(true); onPaid?.(); } }
        else if (d.status === 'failed') { setQr(null); setMsg('Pembayaran gagal atau kedaluwarsa. Pilih paket lagi untuk membuat pesanan baru.'); }
      } catch { /* coba lagi di putaran berikutnya */ }
    };
    const id = setInterval(tick, 3000);
    return () => { alive = false; clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qr, paid, onPaid]);
  const icon = (c: TopUpCurrency, s: number) => (c === 'gems' ? gemIcon(s) : crystalIcon(s));

  // buat transaksi di server (harga dicek ulang di server), lalu tampilkan QRIS
  const buy = async (pk: (typeof PACKS)[TopUpCurrency][number]) => {
    if (busy) return;
    setMsg('');
    setBusy(pk.id);
    try {
      const tk = await token();
      if (!tk) { setMsg('Masuk dulu lewat halaman Profil untuk top up.'); setBusy(''); return; }
      const r = await fetch('/api/topup/create', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ currency: cur, packId: pk.id }) });
      const d: any = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg(d?.error || 'Gagal membuat pembayaran'); setBusy(''); return; }
      paidRef.current = false;
      setPaid(false);
      setQrMissing(false);
      if (d.qrUrl) {
        setQr({ orderId: d.orderId, qrUrl: d.qrUrl, rupiah: d.rupiah || pk.rupiah, total: pk.amount + pk.bonus, cur, expiresAt: d.expiresAt });
      } else if (d.redirectUrl) {
        // cadangan: halaman bayar Midtrans, layar ini tetap memantau status
        window.open(d.redirectUrl, '_blank');
        setQr({ orderId: d.orderId, qrUrl: '', rupiah: pk.rupiah, total: pk.amount + pk.bonus, cur });
      }
    } catch (e: any) {
      setMsg('Gagal membuat pesanan: ' + (e?.message || 'coba lagi'));
    }
    setBusy('');
  };

  const tabBtn = (c: TopUpCurrency): CSSProperties => {
    const on = cur === c;
    const th = THEME[c];
    return {
      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: px(10), border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(20),
      borderRadius: px(16), padding: `${px(10)}px ${px(14)}px`, background: on ? th.grad : '#f5e6c8', color: on ? '#fff' : BROWN,
      boxShadow: on ? `0 ${px(4)}px 0 ${th.edge}` : 'inset 0 0 0 2px #e6d4b0', textShadow: on ? '0 1.5px 0 rgba(0,0,0,.25)' : 'none',
    };
  };

  return (
    <div onClick={onClose} style={{ position: 'absolute', inset: 0, zIndex: 70, background: 'rgba(0,12,40,.62)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: px(10), fontFamily: font, color: BROWN }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: px(980), maxHeight: '100%', display: 'flex', flexDirection: 'column', background: t.page, borderRadius: px(24), border: `${px(4)}px solid ${t.frame}`, boxShadow: `0 0 0 2px ${t.frameEdge}`, overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: px(12), background: t.head, padding: `${px(8)}px ${px(14)}px`, boxShadow: `0 3px 0 ${t.headEdge}`, flex: 'none' }}>
          {icon(cur, px(34))}
          <span style={{ color: '#fff', fontWeight: 700, fontSize: px(26) }}>Top Up {t.name}</span>
          <button onClick={onClose} aria-label="Tutup" style={{ marginLeft: 'auto', width: px(52), height: px(46), borderRadius: px(12), border: 0, background: 'linear-gradient(180deg,#ee5a4a,#d0392b)', boxShadow: `0 ${px(3)}px 0 #a02a20`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0 }}>
            <svg width={px(26)} height={px(26)} viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" /></svg>
          </button>
        </div>

        {msg && <div style={{ flex: 'none', background: '#fde4df', color: '#9c2a18', borderBottom: '2px solid #f3b4a8', textAlign: 'center', fontWeight: 800, fontSize: px(15), padding: `${px(8)}px ${px(12)}px` }}>{msg}</div>}
        <div className="kk-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: px(14) }}>
          {qr ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: px(10), background: '#121214', borderRadius: px(18), padding: px(12), color: '#fff' }}>
              <div style={{ borderRadius: px(20), padding: `${px(14)}px ${px(16)}px`, background: 'linear-gradient(135deg,#1565c0,#0d47a1)', boxShadow: '0 6px 24px rgba(21,101,192,.35)' }}>
                <div style={{ fontWeight: 600, fontSize: px(14), opacity: 0.85 }}>{paid ? 'Pembayaran berhasil' : 'Menunggu pembayaran'}</div>
                <div style={{ fontWeight: 800, fontSize: px(18), marginTop: px(2) }}>Total Bayar</div>
                <div style={{ fontWeight: 800, fontSize: px(40), lineHeight: 1.1, marginTop: px(8) }}>{rupiah(qr.rupiah)}</div>
                <div style={{ fontWeight: 600, fontSize: px(14), opacity: 0.85, marginTop: px(4) }}>{paid ? 'Saldo sudah masuk' : 'QRIS · otomatis terdeteksi'}</div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: px(12), background: '#20202e', borderRadius: px(18), padding: `${px(10)}px ${px(14)}px` }}>
                <div style={{ width: px(46), height: px(46), borderRadius: px(14), background: 'rgba(76,175,80,.14)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon(qr.cur, px(30))}</div>
                <span style={{ fontWeight: 700, fontSize: px(17), flex: 1 }}>Kamu dapat</span>
                <span style={{ fontWeight: 800, fontSize: px(20), color: '#43a047' }}>+{idn(qr.total)} {THEME[qr.cur].name}</span>
              </div>

              {paid ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: px(8), padding: `${px(10)}px 0` }}>
                  <div style={{ fontSize: px(46) }}>✅</div>
<<<<<<< HEAD
                  <div style={{ fontWeight: 800, fontSize: px(24), color: '#1f7a30' }}>Pembayaran berhasil!</div>
                  <div style={{ fontWeight: 800, fontSize: px(18), display: 'inline-flex', alignItems: 'center', gap: px(8) }}>+{idn(qr.total)} {THEME[qr.cur].name} {icon(qr.cur, px(26))}</div>
                  <button onClick={onClose} style={{ marginTop: px(8), border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(19), color: '#fff', padding: `${px(8)}px ${px(40)}px`, borderRadius: px(12), background: 'linear-gradient(180deg,#58e89a,#1fa85a)', boxShadow: `0 ${px(3)}px 0 #167a40` }}>Selesai</button>
                </>
              ) : (
                <div style={{ display: 'flex', gap: px(18), alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center', textAlign: 'left', width: '100%' }}>
                  <div style={{ flex: 'none', textAlign: 'center' }}>
                    <div style={{ background: '#fff', borderRadius: px(14), padding: px(8), border: `${px(3)}px solid ${THEME[qr.cur].card}`, width: px(250), height: px(250), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'content-box' }}>
                      {qrMissing
                        ? <span style={{ color: '#333', fontWeight: 700, fontSize: px(13) }}>Gambar QRIS belum dipasang (public/qris.png)</span>
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src="/qris.png" alt="QRIS" onError={() => setQrMissing(true)} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />}
                    </div>
                    <div style={{ fontWeight: 800, fontSize: px(14), color: '#8a6d4a', marginTop: px(6) }}>QRIS · {PROMO_QRIS_NAME}</div>
                  </div>
                  <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: px(6) }}>
                    <div style={{ fontWeight: 800, fontSize: px(14), color: '#8a6d4a' }}>Bayar TEPAT sebesar</div>
                    <button onClick={salin} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', fontFamily: font, color: '#c47f10', fontWeight: 800, fontSize: px(40), lineHeight: 1.05 }}>Rp {idn(qr.amount)}</button>
                    <div style={{ fontWeight: 700, fontSize: px(13), color: '#8a7a68', lineHeight: 1.35 }}>{copied ? 'Nominal disalin ✓' : 'Tap nominal untuk menyalin. 3 digit terakhir dipakai sistem untuk mengenali pembayaranmu secara otomatis.'}</div>
                    <div style={{ fontWeight: 800, fontSize: px(15), marginTop: px(2), display: 'flex', alignItems: 'center', gap: px(8) }}>Dapat: <span style={{ color: '#1f7a30', display: 'inline-flex', alignItems: 'center', gap: px(6) }}>{idn(qr.total)} {THEME[qr.cur].name} {icon(qr.cur, px(22))}</span></div>
                    <div style={{ fontWeight: 700, fontSize: px(14), lineHeight: 1.5, color: '#6a5a48', marginTop: px(2) }}>
                      1. Scan QRIS dengan DANA atau e-wallet apa saja<br />
                      2. Isi nominal persis seperti di atas<br />
                      {WA_READY ? <>3. Tap “Saya sudah bayar”, WhatsApp admin terbuka, kirim screenshot bukti bayarnya<br /></> : <>3. Tap “Saya sudah bayar”<br /></>}
                      Pembayaran terdeteksi otomatis (Saweria), saldo masuk dan layar ini berubah sendiri. Kalau lebih dari 5 menit belum masuk, tap “Saya sudah bayar” dan kirim bukti ke admin.
                    </div>
                    {qr.claimed ? (
                      <>
                        <div style={{ fontWeight: 800, fontSize: px(16), color: '#1f7a30', marginTop: px(4) }}>✓ Menunggu pembayaran terdeteksi</div>
                        {WA_READY && <button onClick={bukaWa} style={{ width: '100%', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(18), color: '#06301a', padding: `${px(9)}px 0`, borderRadius: px(12), background: 'linear-gradient(180deg,#3ee07a,#1fa85a)', boxShadow: `0 ${px(3)}px 0 #167a40` }}>Kirim bukti ke WhatsApp</button>}
                      </>
                    ) : (
                      <button onClick={sudahBayar} style={{ width: '100%', marginTop: px(4), border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(20), color: '#4a2f00', padding: `${px(9)}px 0`, borderRadius: px(12), background: 'linear-gradient(180deg,#ffd45a,#f5a623)', boxShadow: `0 ${px(3)}px 0 #b97a12` }}>Saya sudah bayar</button>
                    )}
                    <button onClick={() => { setQr(null); setMsg(''); }} style={{ width: '100%', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(16), color: BROWN, padding: `${px(7)}px 0`, borderRadius: px(12), background: '#f5e6c8', boxShadow: 'inset 0 0 0 2px #e6d4b0' }}>Kembali (pesanan tetap tersimpan)</button>
                  </div>
=======
                  <button onClick={onClose} style={{ marginTop: px(4), border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(19), color: '#fff', padding: `${px(10)}px ${px(44)}px`, borderRadius: 99, background: '#42a5f5' }}>Selesai</button>
>>>>>>> 185daae (Top up pakai payment gateway Midtrans (QRIS otomatis))
                </div>
              ) : (
                <>
                  {qr.qrUrl ? (
                    <div style={{ alignSelf: 'center', background: '#fff', borderRadius: px(18), padding: px(10), width: px(250), height: px(250), display: 'flex', alignItems: 'center', justifyContent: 'center', boxSizing: 'content-box' }}>
                      {qrMissing
                        ? <span style={{ color: '#333', fontWeight: 700, fontSize: px(13), textAlign: 'center' }}>QR gagal dimuat. Tutup lalu coba lagi.</span>
                        // eslint-disable-next-line @next/next/no-img-element
                        : <img src={qr.qrUrl} alt="QRIS" onError={() => setQrMissing(true)} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />}
                    </div>
                  ) : (
                    <div style={{ background: '#20202e', borderRadius: px(18), padding: px(14), fontWeight: 700, fontSize: px(15), textAlign: 'center' }}>Halaman pembayaran dibuka di tab baru. Selesaikan pembayaran di sana, layar ini berubah sendiri.</div>
                  )}
                  <div style={{ background: '#20202e', borderRadius: px(18), padding: px(14), fontWeight: 600, fontSize: px(14), lineHeight: 1.55, color: '#cfd2dc' }}>
                    1. Scan QRIS dengan DANA, GoPay, OVO atau e-wallet/m-banking apa saja<br />
                    2. Bayar sesuai nominal di atas<br />
                    3. Saldo masuk otomatis, tidak perlu kirim bukti
                  </div>
                  <button onClick={() => { setQr(null); setMsg(''); }} style={{ width: '100%', border: 0, cursor: 'pointer', fontFamily: font, fontWeight: 700, fontSize: px(16), color: '#42a5f5', padding: `${px(10)}px 0`, borderRadius: px(16), background: '#20202e' }}>Kembali</button>
                </>
              )}
            </div>
          ) : (<>
          <div style={{ display: 'flex', gap: px(12) }}>
            {(['gems', 'crystal'] as TopUpCurrency[]).map((c) => (
              <button key={c} onClick={() => { if (busy) return; setCur(c); setMsg(''); }} style={tabBtn(c)}>
                {icon(c, px(30))}
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.05 }}>
                  <span>{THEME[c].name}</span>
                  <span style={{ fontSize: px(13), opacity: 0.9 }}>Saldo {idn(c === 'gems' ? gems : crystal)}</span>
                </span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: px(6), margin: `${px(12)}px 0 ${px(10)}px` }}>
            <span style={{ fontWeight: 800, fontSize: px(14), color: t.main }}>{t.sub} · dipakai untuk:</span>
            {t.use.map((u) => (
              <span key={u} style={{ background: t.chip, color: t.main, fontWeight: 800, fontSize: px(13), borderRadius: 99, padding: `${px(2)}px ${px(10)}px` }}>{u}</span>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: px(12) }}>
            {PACKS[cur].map((pk, i) => (
              <div key={pk.id} style={{ position: 'relative', borderRadius: px(18), border: `${px(3)}px solid ${t.card}`, background: t.bg, boxShadow: `0 ${px(3)}px 0 ${t.card}`, padding: `${px(14)}px ${px(10)}px ${px(10)}px`, textAlign: 'center' }}>
                {pk.tag && <span style={{ position: 'absolute', top: px(-1), left: px(-1), background: t.grad, color: '#fff', fontWeight: 800, fontSize: px(12), padding: `${px(2)}px ${px(10)}px`, borderRadius: `${px(16)}px 0 ${px(10)}px 0`, textShadow: '0 1px 0 rgba(0,0,0,.3)' }}>{pk.tag}</span>}
                <div style={{ height: px(64), display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: px(8) }}>{icon(cur, px(40 + i * 5))}</div>
                <div style={{ fontWeight: 800, fontSize: px(26), lineHeight: 1.1, color: t.main }}>{idn(pk.amount)}</div>
                <div style={{ display: 'inline-block', marginTop: px(4), background: '#dff5e3', color: '#1f7a30', border: '1.5px solid #8bd89b', fontWeight: 800, fontSize: px(13), borderRadius: 99, padding: `${px(1)}px ${px(10)}px` }}>
                  +{idn(pk.bonus)} bonus · {Math.round((pk.bonus / pk.amount) * 100)}%
                </div>
                <div style={{ fontWeight: 700, fontSize: px(13), color: '#8a7a68', margin: `${px(4)}px 0 ${px(8)}px` }}>Total {idn(pk.amount + pk.bonus)} {t.name}</div>
                <button
                  onClick={() => buy(pk)}
                  disabled={!!busy}
                  style={{ width: '100%', border: 0, cursor: busy ? 'default' : 'pointer', fontFamily: font, fontWeight: 800, fontSize: px(busy === pk.id ? 15 : 19), color: '#4a2f00', padding: `${px(7)}px 0`, borderRadius: px(10), background: 'linear-gradient(180deg,#ffd45a,#f5a623)', boxShadow: `0 ${px(3)}px 0 #b97a12`, opacity: busy && busy !== pk.id ? 0.55 : 1 }}
                >
                  {busy === pk.id ? 'Membuat pesanan…' : rupiah(pk.rupiah)}
                </button>
              </div>
            ))}
          </div>

          <div style={{ marginTop: px(12), textAlign: 'center', fontWeight: 700, fontSize: px(12.5), color: '#8a7a68' }}>Gems dan Crystal dibeli terpisah, saldonya tidak bisa saling ditukar.</div>
          </>)}
        </div>
      </div>
    </div>
  );
}
