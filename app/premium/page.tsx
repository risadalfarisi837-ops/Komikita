'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebase, getUser } from '@/lib/leaderboard';
import { setPremiumCache } from '@/lib/premium';
import { formatShortId } from '@/lib/utils';
import { PREMIUM_PLANS, getPremiumPlan, hematPersen, type PremiumPlanId } from '@/lib/premiumPlans';

const TITLE = 'Wibuku Premium';

const GOLD = '#F5C84B';
const MUTED = '#8F8D9B';

type Plan = PremiumPlanId;

// Ukuran halaman ini mengikuti lebar layar (desain 1080 px), jadi tampilannya sama di semua HP
const S = (n: number) => `calc(var(--w) * ${n} / 1080)`;

const FITUR = ['Badge Premium', 'Unlimited Energy', 'Menghilangkan Iklan', 'Komentar lebih dari 1x', 'Kualitas 1080P', 'Mini Videoplayer', 'Foto Profil Bergerak', 'Bonus EXP Level 50%'];

const Crown = ({ size = 22, color = GOLD, filled = true }: { size?: number; color?: string; filled?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'} stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8z" />
  </svg>
);

const Gem = ({ size }: { size: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={{ flex: '0 0 auto' }}>
    <path d="M7 3h10l4 6-9 12L3 9z" fill="#2f8cf0" />
    <path d="M7 3h10l4 6H3z" fill="#8ccaff" />
    <path d="M12 21L8.5 9h7z" fill="#1d62c8" />
  </svg>
);

// Nomor WhatsApp admin (format internasional tanpa + / spasi / 0 di depan), contoh: '6281234567890'
const ADMIN_WA = '6281315059849';
const WA_READY = /^\d{9,15}$/.test(ADMIN_WA);
const QRIS_NAME = 'Risyadh All Store';

const K_ORDER = 'komiku-premium-order';
const ORDER_TTL = 24 * 60 * 60 * 1000; // pesanan berlaku 24 jam

export default function PremiumPage() {
  const router = useRouter();
  const [isPremium, setIsPremium] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState(0);
  const [me, setMe] = useState<{ name: string; photo: string; id: string } | null>(null);
  const [pay, setPay] = useState<null | { orderId: string; amount: number; plan: Plan; createdAt: number; before: number; claimed: boolean }>(null);
  const [payState, setPayState] = useState<'wait' | 'ok' | 'rejected' | 'expired'>('wait');
  const [qrMissing, setQrMissing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [payName, setPayName] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const u: any = await getUser();
        if (!u) return;
        const { db } = await getFirebase();
        const v = (await db.ref(`users/${u.uid}`).get()).val() || {};
        const name = v.displayName || u.displayName || 'User';
        if (alive) { setPayName(name); setMe({ name, photo: v.photoURL || u.photoURL || '', id: formatShortId(v.shortId, u.uid) }); }
        const role = v.role;
        const pu = Number(v.premiumUntil) || 0;
        // aktif kalau role Premium dan (tanpa batas waktu atau belum lewat)
        const aktif = role === 'Developer' || (role === 'Komikita Premium' && (!pu || pu > Date.now()));
        setPremiumCache(role === 'Komikita Premium' && (!pu || pu > Date.now()), pu);
        // lanjutkan pesanan yang masih menunggu
        try {
          const oid = localStorage.getItem(K_ORDER);
          if (oid) {
            const o = (await db.ref(`premiumOrders/${oid}`).get()).val();
            if (o && o.status === 'pending' && Date.now() - o.createdAt < ORDER_TTL) {
              if (alive) { setPay({ orderId: oid, amount: o.amount, plan: o.plan, createdAt: o.createdAt, before: pu, claimed: !!o.claimed }); setPayState('wait'); }
            } else localStorage.removeItem(K_ORDER);
          }
        } catch {}
        if (alive) { setUntil(pu); setIsPremium(aktif); }
      } catch {}
    })();
    return () => { alive = false; };
  }, []);

  const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  // Buat pesanan dengan nominal unik (harga + 3 digit) supaya pembayarannya mudah dicocokkan admin
  const lanjut = async (plan: Plan) => {
    if (busy) return;
    const paket = getPremiumPlan(plan);
    if (!paket) return;
    setMsg('');
    setBusy(true);
    try {
      const u: any = await getUser();
      if (!u) { setMsg('Masuk dulu lewat halaman Profil.'); setBusy(false); return; }
      setPayName(u.displayName || '');
      const { db } = await getFirebase();
      const amount = paket.harga + 100 + Math.floor(Math.random() * 900);
      const ref = db.ref('premiumOrders').push();
      const createdAt = Date.now();
      await ref.set({ uid: u.uid, name: u.displayName || 'User', plan, amount, base: paket.harga, status: 'pending', createdAt });
      try { localStorage.setItem(K_ORDER, String(ref.key)); } catch {}
      setPay({ orderId: String(ref.key), amount, plan, createdAt, before: until, claimed: false });
      setPayState('wait');
      setQrMissing(false);
    } catch (e: any) { setMsg('Gagal membuat pesanan: ' + (e?.message || 'coba lagi')); }
    setBusy(false);
  };

  // Chat WhatsApp admin dengan ringkasan pesanan sudah terisi; bukti bayar dilampirkan user di chat
  const waUrl = () => {
    if (!pay || !WA_READY) return '';
    const paket = getPremiumPlan(pay.plan)?.nama || pay.plan;
    const teks = `Halo, saya sudah bayar Komikita Premium.\n\nPaket: ${paket}\nNominal: Rp ${pay.amount.toLocaleString('id-ID')}\nNama: ${payName || 'User'}\nID pesanan: ${pay.orderId}\n\nBukti pembayaran saya kirim di chat ini.`;
    return `https://wa.me/${ADMIN_WA}?text=${encodeURIComponent(teks)}`;
  };
  const bukaWa = () => { const url = waUrl(); if (url) window.open(url, '_blank'); };

  const sudahBayar = async () => {
    if (!pay) return;
    bukaWa(); // dibuka sebelum proses async supaya tidak diblokir browser
    try {
      const { db } = await getFirebase();
      await db.ref(`premiumOrders/${pay.orderId}/claimed`).set(true);
      setPay({ ...pay, claimed: true });
    } catch { setMsg('Gagal mengirim. Coba lagi.'); }
  };

  const salinNominal = () => {
    if (!pay) return;
    try { navigator.clipboard.writeText(String(pay.amount)); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch {}
  };

  // Pantau pesanan: saat admin menyetujui, status berubah dan layar ini ikut berubah
  useEffect(() => {
    if (!pay || payState !== 'wait') return;
    let alive = true;
    const poll = setInterval(async () => {
      try {
        if (Date.now() - pay.createdAt > ORDER_TTL) { setPayState('expired'); try { localStorage.removeItem(K_ORDER); } catch {} return; }
        const { db } = await getFirebase();
        const o = (await db.ref(`premiumOrders/${pay.orderId}`).get()).val();
        if (!alive || !o) return;
        if (o.status === 'approved') {
          const u: any = await getUser();
          const pu = u ? Number((await db.ref(`users/${u.uid}/premiumUntil`).get()).val()) || 0 : 0;
          setUntil(pu); setIsPremium(true); setPayState('ok'); setPremiumCache(true, pu);
          try { localStorage.removeItem(K_ORDER); } catch {}
        } else if (o.status === 'rejected') {
          setPayState('rejected');
          try { localStorage.removeItem(K_ORDER); } catch {}
        }
      } catch {}
    }, 4000);
    return () => { alive = false; clearInterval(poll); };
  }, [pay, payState]);

  const statusText = isPremium ? (until > Date.now() ? `Premium aktif sampai ${fmtDate(until)}` : 'Premium aktif') : 'Belum Premium';
  const card = (extra: CSSProperties = {}): CSSProperties => ({ margin: `${S(40)} ${S(43)} 0`, background: '#141921', border: `${S(3)} solid #232b38`, borderRadius: S(66), boxSizing: 'border-box', ...extra });

  return (
    <div style={{ '--w': 'min(100vw, 520px)', width: 'var(--w)', margin: '0 auto', minHeight: '100vh', background: '#0f1218', color: '#fff', fontFamily: 'Roboto, Inter, system-ui, sans-serif', letterSpacing: 0, paddingBottom: `calc(${S(160)} + env(safe-area-inset-bottom, 0px))`, boxSizing: 'border-box', position: 'relative' } as CSSProperties}>
      <style>{`html,body{background:#0f1218} button { font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }`}</style>

      {/* Tombol kembali (tetap di layar saat digulir) */}
      <button onClick={() => router.back()} aria-label="Kembali" style={{ position: 'fixed', zIndex: 20, top: `calc(${S(22)} + env(safe-area-inset-top, 0px))`, left: `calc(50% - var(--w) / 2 + ${S(22)})`, width: S(125), height: S(125), borderRadius: '50%', border: 0, background: 'rgba(8,9,12,.94)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
        <svg width="46%" height="46%" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M20 12H4M10.5 5.5L4 12l6.5 6.5" /></svg>
      </button>

      <h1 style={{ margin: 0, padding: `calc(${S(174)} + env(safe-area-inset-top, 0px)) ${S(43)} 0`, fontSize: S(97), lineHeight: S(116), fontWeight: 700, color: '#fff' }}>{TITLE}</h1>
      <p style={{ margin: 0, padding: `${S(6)} ${S(43)} 0`, fontSize: S(37), lineHeight: S(52), fontWeight: 400, color: '#9ca4b2' }}>Pilih paket premium kamu, tenang ini bukan berlangganan</p>

      {/* Kartu akun */}
      <div style={card({ marginTop: S(44), height: S(189), background: 'linear-gradient(135deg,#1c2430,#181e28)', border: `${S(3)} solid #29313f`, display: 'flex', alignItems: 'center', padding: `0 ${S(33)}`, gap: S(30) })}>
        <span style={{ width: S(116), height: S(116), borderRadius: '50%', background: '#2a3140', overflow: 'hidden', flex: `0 0 ${S(116)}`, display: 'block' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {me?.photo ? <img src={me.photo} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : null}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: S(42), lineHeight: S(50), fontWeight: 700, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{me ? me.name + me.id : 'Belum masuk'}</div>
          <div style={{ fontSize: S(32), lineHeight: S(40), marginTop: S(8), fontWeight: 400, color: '#98a2b3' }}>{me ? statusText : 'Masuk lewat halaman Profil'}</div>
        </div>
      </div>

      {/* Pilih paket */}
      <div style={card({ padding: `${S(42)} ${S(42)} ${S(68)}` })}>
        <h2 style={{ margin: 0, fontSize: S(58.5), lineHeight: S(70), fontWeight: 700 }}>Pilih Paket</h2>
        <div style={{ marginTop: S(30), display: 'flex', flexDirection: 'column', gap: S(29) }}>
          {PREMIUM_PLANS.map((p) => {
            const hemat = hematPersen(p);
            return (
              <button key={p.id} onClick={() => lanjut(p.id)} disabled={busy} style={{ width: '100%', height: S(263), boxSizing: 'border-box', textAlign: 'left', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${S(38)}`, borderRadius: S(54), border: p.best ? `${S(5)} solid #1b8fb8` : `${S(3)} solid #212836`, background: p.best ? 'linear-gradient(135deg,#1d3a52,#1c4259)' : '#161b24', opacity: busy ? 0.7 : 1 }}>
                <div style={{ alignSelf: 'flex-start', marginTop: S(32) }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: S(23) }}>
                    <span style={{ fontSize: S(50), lineHeight: S(60), fontWeight: 700 }}>{p.nama}</span>
                    {p.best && <span style={{ height: S(54), padding: `0 ${S(21)}`, borderRadius: S(27), background: '#1a98ff', color: '#fff', fontSize: S(29.7), lineHeight: S(54), fontWeight: 700 }}>Best</span>}
                  </div>
                  <div style={{ marginTop: S(8), fontSize: S(32), lineHeight: S(40), color: '#98a2b3', fontWeight: 400 }}>{p.hari} hari premium</div>
                  <div style={{ marginTop: S(22), height: S(63), boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: S(20), padding: `0 ${S(24)} 0 ${S(30)}`, border: `${S(3)} solid #2c3443`, borderRadius: S(32), fontSize: S(35), fontWeight: 700 }}>
                    <Gem size={S(30)} />+{p.crystal.toLocaleString('id-ID')}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: S(15) }}>
                  <span style={{ fontSize: S(54.5), lineHeight: S(66), fontWeight: 700, whiteSpace: 'nowrap' }}>Rp {p.harga.toLocaleString('id-ID')}</span>
                  {hemat > 0 && <span style={{ height: S(55), padding: `0 ${S(22)}`, borderRadius: S(20), background: '#173826', color: '#44d97c', fontSize: S(35.7), lineHeight: S(55), fontWeight: 700 }}>Hemat {hemat}%</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fitur */}
      <div style={card({ padding: `${S(42)} ${S(42)} ${S(41)}` })}>
        <h2 style={{ margin: 0, fontSize: S(59.4), lineHeight: S(70), fontWeight: 700 }}>Fitur Premium</h2>
        <div style={{ marginTop: S(41), padding: `0 ${S(11)}`, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: S(24) }}>
          {FITUR.map((t) => (
            <div key={t} style={{ height: S(108), boxSizing: 'border-box', display: 'flex', alignItems: 'center', padding: `0 ${S(32)}`, border: `${S(3)} solid #29303d`, borderRadius: S(38), background: '#161b24', fontSize: S(32), color: '#dde2ea', fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden' }}>{t}</div>
          ))}
        </div>
        <div style={{ marginTop: S(50), minHeight: S(99), boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: `${S(10)} ${S(20)}`, border: `${S(3)} solid #6f6126`, borderRadius: S(38), background: '#2a2613', fontSize: S(32), lineHeight: S(40), color: '#ece4c6', fontWeight: 400 }}>1x pembayaran, bukan perpanjangan otomatis. No refund.</div>
      </div>

      {(msg || busy) && <div style={{ textAlign: 'center', color: GOLD, fontSize: S(34), lineHeight: S(46), fontWeight: 700, padding: `${S(36)} ${S(60)} 0` }}>{busy ? 'Membuat pesanan QRIS...' : msg}</div>}

      {/* Lembar pembayaran manual (QRIS + nominal unik) */}
      {pay && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <div onClick={() => payState !== 'ok' && setPay(null)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.65)' }} />
          <div style={{ position: 'relative', background: '#16151A', borderRadius: '28px 28px 0 0', padding: '16px 20px 28px', width: 'min(100%, 448px)', margin: '0 auto', textAlign: 'center', maxHeight: '92vh', overflowY: 'auto' }}>
            <div style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.2)', margin: '0 auto 14px' }} />
            {payState === 'ok' ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'center' }}><Crown size={56} /></div>
                <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -1, color: GOLD, marginTop: 10 }}>Premium aktif!</div>
                {until > 0 && <div style={{ color: '#D6D4DE', fontSize: 17, fontWeight: 700, marginTop: 6 }}>Berlaku sampai {fmtDate(until)}</div>}
                <button onClick={() => setPay(null)} style={{ marginTop: 22, width: '100%', height: 52, borderRadius: 26, border: 0, background: GOLD, color: '#2A2208', fontSize: 19, fontWeight: 800 }}>Selesai</button>
              </>
            ) : payState === 'rejected' || payState === 'expired' ? (
              <>
                <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: -0.8 }}>{payState === 'rejected' ? 'Pembayaran ditolak' : 'Pesanan kedaluwarsa'}</div>
                <div style={{ color: MUTED, fontSize: 16, fontWeight: 700, marginTop: 6, lineHeight: 1.4 }}>{payState === 'rejected' ? 'Admin belum menemukan pembayaran dengan nominal itu. Kalau kamu sudah bayar, hubungi admin.' : 'Pesanan berlaku 24 jam. Buat pesanan baru kalau belum bayar.'}</div>
                <button onClick={() => setPay(null)} style={{ marginTop: 20, width: '100%', height: 52, borderRadius: 26, border: 0, background: '#2A2931', color: '#fff', fontSize: 18, fontWeight: 800 }}>Tutup</button>
              </>
            ) : (
              <>
                <div style={{ color: MUTED, fontSize: 15, fontWeight: 800 }}>Bayar TEPAT sebesar</div>
                <button onClick={salinNominal} style={{ background: 'none', border: 0, color: GOLD, fontSize: 36, fontWeight: 800, letterSpacing: -1.5, marginTop: 2 }}>Rp {pay.amount.toLocaleString('id-ID')}</button>
                <div style={{ color: MUTED, fontSize: 13.5, fontWeight: 700, lineHeight: 1.4 }}>{copied ? 'Nominal disalin ✓' : 'Tap nominal untuk menyalin. 3 digit terakhir dipakai untuk mencocokkan pembayaranmu.'}</div>
                <div style={{ background: '#fff', borderRadius: 20, padding: 10, margin: '14px auto 0', width: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {qrMissing
                    ? <span style={{ color: '#333', fontWeight: 700, fontSize: 14 }}>Gambar QRIS belum dipasang (public/qris.png)</span>
                    // eslint-disable-next-line @next/next/no-img-element
                    : <img src="/qris.png" alt="QRIS" onError={() => setQrMissing(true)} style={{ width: '100%', objectFit: 'contain' }} />}
                </div>
                <div style={{ color: '#D6D4DE', fontSize: 15, fontWeight: 800, marginTop: 8 }}>QRIS · {QRIS_NAME}</div>
                <div style={{ color: '#D6D4DE', fontSize: 14.5, fontWeight: 700, lineHeight: 1.5, marginTop: 12, textAlign: 'left' }}>
                  1. Scan QRIS dengan DANA atau e-wallet apa saja<br />
                  2. Isi nominal persis seperti di atas<br />
                  {WA_READY
                    ? <>3. Setelah bayar, tap “Saya sudah bayar”. WhatsApp admin terbuka, kirim screenshot bukti bayarnya<br /></>
                    : <>3. Setelah bayar, tap “Saya sudah bayar”<br /></>}
                  Admin akan mengecek lalu mengaktifkan Premium. Layar ini berubah sendiri.
                </div>
                {pay.claimed
                  ? <>
                      <div style={{ marginTop: 16, color: '#6FD6B2', fontWeight: 800, fontSize: 16 }}>✓ Menunggu persetujuan admin</div>
                      {WA_READY && <button onClick={bukaWa} style={{ marginTop: 12, width: '100%', height: 48, borderRadius: 24, border: 0, background: '#25D366', color: '#0B2E17', fontSize: 17, fontWeight: 800 }}>Kirim bukti ke WhatsApp</button>}
                    </>
                  : <button onClick={sudahBayar} style={{ marginTop: 16, width: '100%', height: 52, borderRadius: 26, border: 0, background: GOLD, color: '#2A2208', fontSize: 19, fontWeight: 800 }}>Saya sudah bayar</button>}
                <button onClick={() => setPay(null)} style={{ marginTop: 10, width: '100%', height: 46, borderRadius: 23, border: 0, background: '#2A2931', color: '#fff', fontSize: 16, fontWeight: 800 }}>Tutup (pesanan tetap tersimpan)</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
