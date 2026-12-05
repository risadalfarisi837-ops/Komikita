'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, X } from 'lucide-react';
import { getFirebase } from '@/lib/firebase-client';
import { PREMIUM_PLANS, hematPersen } from '@/lib/premiumPlans';
import { CONTACT_WA } from '@/lib/site';
import { PAY_NUMBER, QRIS_IMAGE, QRIS_NAME, TOPUP_PACKS, rp } from '@/lib/payment';

const BG = '#0F1218', PANEL = '#181D27', ITEM = '#141922', LINE = '#262D3B', MUTED = '#9AA3B5', BLUE = '#1E90FF';
type Opt = { id: string; title: string; sub: string; harga: number; badge?: string; hemat?: number; crystal?: number };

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

const Gem = () => (<svg width="18" height="18" viewBox="0 0 24 24"><path d="M12 2l8 6-8 14L4 8z" fill="#3B9BFF" /><path d="M12 2l3 6H9z" fill="#8CC8FF" /></svg>);
const FITUR = ['Badge Premium', 'Nama Berefek Emas', 'Poin Musim +30%', 'Bonus Crystal', 'Masuk Top Premium', 'Efek Nama di Mancing'];

export default function PayFlow({ mode }: { mode: 'premium' | 'topup' }) {
  const router = useRouter();
  const isPrem = mode === 'premium';
  const [sel, setSel] = useState(isPrem ? '6bulan' : 'g350');
  const [me, setMe] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [wa, setWa] = useState('');

  const opts: Opt[] = isPrem
    ? PREMIUM_PLANS.map((p) => ({ id: p.id, title: p.nama, sub: `${p.hari} hari premium`, harga: p.harga, badge: p.best ? 'Best' : undefined, hemat: hematPersen(p), crystal: p.crystal }))
    : TOPUP_PACKS.map((p) => ({ id: p.id, title: `${p.jumlah.toLocaleString('id-ID')} ${p.kind === 'gems' ? 'Gems' : 'Crystal'}`, sub: p.kind === 'gems' ? 'Gems' : 'Crystal', harga: p.harga }));
  const pick = opts.find((o) => o.id === sel);

  const load = async () => { try { setOrders((await call({ op: 'mine' })).orders || []); } catch { /* belum login */ } };
  useEffect(() => {
    load();
    (async () => {
      const { auth, db } = await getFirebase();
      const off = auth.onAuthStateChanged(async (u: any) => {
        if (!u) return setMe(null);
        const v = (await db.ref(`users/${u.uid}`).get()).val() || {};
        setMe({ name: v.displayName || u.displayName || 'Pengguna', photo: v.photoURL || u.photoURL || '', shortId: v.shortId, role: v.role, until: Number(v.premiumUntil) || 0 });
      });
      return off;
    })();
  }, []);

  const aktif = me && me.until > Date.now();
  const kirim = async () => {
    if (!pick) return;
    setBusy(true); setMsg('');
    try {
      const r = await call({ op: 'create', kind: mode, item: pick.id, note });
      const label = isPrem ? `Premium ${pick.title}` : pick.title;
      const teks = `Halo, aku sudah bayar ${label} (${rp(pick.harga)}) di Komikita.\nAkun: ${me?.name || '-'}${me?.shortId ? '#' + me.shortId : ''}\nKode pesanan: ${r.oid}\nBukti bayar aku kirim di chat ini.`;
      setWa(`${CONTACT_WA}?text=${encodeURIComponent(teks)}`);
      setMsg('Pesanan terkirim. Kirim bukti bayar lewat WhatsApp biar cepat dicek.');
      setNote(''); load();
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  };
  const closePop = () => { setOpen(false); setMsg(''); setWa(''); };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: BG, color: '#fff', overflowY: 'auto', fontFamily: "'Montserrat', sans-serif" }}>
      <div style={{ maxWidth: 448, margin: '0 auto', padding: '0 20px calc(110px + env(safe-area-inset-bottom, 0px))' }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ marginTop: 'calc(14px + env(safe-area-inset-top, 0px))', width: 52, height: 52, borderRadius: 26, border: 0, background: '#0A0C10', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ArrowLeft size={24} /></button>
        <h1 style={{ margin: '34px 0 6px', fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>{isPrem ? 'Komikita Premium' : 'Top Up'}</h1>
        <p style={{ margin: '0 0 20px', fontSize: 15, color: MUTED }}>{isPrem ? 'Pilih paket premium kamu, tenang ini bukan berlangganan' : 'Pilih jumlah Gems atau Crystal yang mau dibeli'}</p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, background: PANEL, border: `1px solid ${LINE}`, borderRadius: 24, padding: '16px 18px' }}>
          <div style={{ width: 58, height: 58, borderRadius: 29, overflow: 'hidden', background: '#2A3142', flex: '0 0 58px' }}>{me?.photo && <img src={me.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 18, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me ? `${me.name}${me.shortId ? '#' + me.shortId : ''}` : 'Belum login'}</div>
            <div style={{ fontSize: 14, color: MUTED }}>{!me ? 'Login dulu di Pengaturan' : aktif ? `Premium sampai ${new Date(me.until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Belum Premium'}</div>
          </div>
        </div>

        <div style={{ marginTop: 18, background: PANEL, border: `1px solid ${LINE}`, borderRadius: 28, padding: 20 }}>
          <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 16 }}>Pilih Paket</div>
          {opts.map((o) => (
            <button key={o.id} onClick={() => setSel(o.id)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', textAlign: 'left', color: '#fff', marginBottom: 12, padding: '16px 18px', borderRadius: 22, border: `1.5px solid ${sel === o.id ? '#2AA8D8' : LINE}`, background: sel === o.id ? 'linear-gradient(100deg,#1B3A55,#1A3550)' : ITEM, cursor: 'pointer' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 21, fontWeight: 800 }}>{o.title}{o.badge && <span style={{ background: BLUE, borderRadius: 14, padding: '3px 12px', fontSize: 13 }}>{o.badge}</span>}</div>
                <div style={{ fontSize: 14, color: MUTED, margin: '4px 0 8px' }}>{o.sub}</div>
                {o.crystal ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: `1px solid ${LINE}`, borderRadius: 18, padding: '5px 12px', fontSize: 15, fontWeight: 800 }}><Gem />+{o.crystal.toLocaleString('id-ID')}</span> : null}
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{rp(o.harga).replace('Rp', 'Rp ')}</div>
                {o.hemat ? <span style={{ display: 'inline-block', marginTop: 6, background: 'rgba(46,204,113,.14)', color: '#3DDC84', borderRadius: 10, padding: '4px 12px', fontSize: 15, fontWeight: 800 }}>Hemat {o.hemat}%</span> : null}
              </div>
            </button>
          ))}
        </div>

        {isPrem && (
          <div style={{ marginTop: 18, background: PANEL, border: `1px solid ${LINE}`, borderRadius: 28, padding: 20 }}>
            <div style={{ fontSize: 24, fontWeight: 800, marginBottom: 14 }}>Fitur Premium</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {FITUR.map((f) => <div key={f} style={{ border: `1px solid ${LINE}`, background: ITEM, borderRadius: 18, padding: '16px 14px', fontSize: 15 }}>{f}</div>)}
            </div>
            <div style={{ marginTop: 14, border: '1px solid #6B5420', background: 'rgba(245,196,81,.08)', borderRadius: 18, padding: '14px 16px', fontSize: 15, textAlign: 'center' }}>1x pembayaran, bukan perpanjangan otomatis. No refund.</div>
          </div>
        )}

        {orders.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: MUTED, marginBottom: 8 }}>PESANAN TERAKHIR</div>
            {orders.slice(0, 5).map((o) => (
              <div key={o.oid} style={{ display: 'flex', justifyContent: 'space-between', background: PANEL, borderRadius: 16, padding: '12px 16px', marginBottom: 8, fontSize: 14 }}>
                <span>{o.label} · {rp(o.harga)}</span>
                <b style={{ color: o.status === 'approved' ? '#3DDC84' : o.status === 'rejected' ? '#FF6B6B' : '#F5C451' }}>{o.status === 'approved' ? 'Berhasil' : o.status === 'rejected' ? 'Ditolak' : 'Menunggu'}</b>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 20px calc(14px + env(safe-area-inset-bottom, 0px))', background: 'linear-gradient(transparent, #0F1218 38%)' }}>
        <button onClick={() => setOpen(true)} disabled={!pick} style={{ display: 'block', width: '100%', maxWidth: 408, margin: '0 auto', height: 54, borderRadius: 27, border: 0, background: BLUE, color: '#fff', fontSize: 17, fontWeight: 800 }}>Bayar {pick ? rp(pick.harga) : ''}</button>
      </div>

      {open && pick && (
        <div onClick={closePop} style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(0,0,0,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: '100%', maxWidth: 340, background: PANEL, borderRadius: 26, padding: 20, textAlign: 'center', border: `1px solid ${LINE}` }}>
            <button onClick={closePop} aria-label="Tutup" style={{ position: 'absolute', top: 12, right: 12, width: 34, height: 34, borderRadius: 17, border: 0, background: '#0A0C10', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18} /></button>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{isPrem ? `Premium ${pick.title}` : pick.title}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: '#F5C451', margin: '2px 0 12px' }}>{rp(pick.harga)}</div>
            <img src={QRIS_IMAGE} alt={`QRIS ${QRIS_NAME}`} style={{ width: '100%', borderRadius: 14, background: '#fff', padding: 8, boxSizing: 'border-box' }} />
            <div style={{ fontSize: 12.5, color: MUTED, margin: '10px 0 12px' }}>Scan pakai e-wallet / m-banking · a.n. {QRIS_NAME}{PAY_NUMBER ? ` · ${PAY_NUMBER}` : ''}</div>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Catatan (nama pengirim, opsional)" style={{ width: '100%', boxSizing: 'border-box', background: ITEM, border: `1px solid ${LINE}`, borderRadius: 14, padding: '12px 14px', color: '#fff', fontSize: 14, outline: 'none' }} />
            <button onClick={kirim} disabled={busy} style={{ width: '100%', marginTop: 12, height: 48, borderRadius: 24, border: 0, background: BLUE, color: '#fff', fontWeight: 800, fontSize: 15, opacity: busy ? 0.6 : 1 }}>{busy ? 'Mengirim...' : 'Saya sudah bayar'}</button>
            {msg && <p style={{ fontSize: 13, color: '#CBD3E6', margin: '10px 0 0' }}>{msg}</p>}
            {wa && <a href={wa} target="_blank" rel="noopener noreferrer" style={{ display: 'block', marginTop: 10, height: 48, lineHeight: '48px', borderRadius: 24, background: '#25D366', color: '#062B14', fontWeight: 800, fontSize: 15, textDecoration: 'none' }}>Kirim bukti ke WhatsApp</a>}
          </div>
        </div>
      )}
    </div>
  );
}
