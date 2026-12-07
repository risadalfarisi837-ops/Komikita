'use client';
import ComicToast from '@/components/ComicToast';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, X } from 'lucide-react';
import { getFirebase } from '@/lib/firebase-client';
import { BORDER_CATALOG } from '@/components/BorderSheet';
import { previewAvatar } from '@/lib/borderScale';
import '@/app/glass.css';

type Item = { key: string; nama: string; harga: number; url: string };
const AV = 0.86;

// Ikon KomikGem & tombol Beli: sama dengan halaman Gacha
function Gem({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
      <polygon points="6,2 18,2 22,9 12,22 2,9" fill="#3b9cff" />
      <polygon points="6,2 12,9 2,9" fill="#8fd0ff" />
      <polygon points="18,2 22,9 12,9" fill="#5db4ff" />
      <polygon points="2,9 12,9 12,22" fill="#2f7fe0" />
      <polygon points="22,9 12,9 12,22" fill="#1f63c4" />
      <polygon points="6,2 18,2 12,9" fill="#b9e3ff" />
    </svg>
  );
}
const BLUE = { border: '#34a2f5', face: 'linear-gradient(180deg,#6eaeed 0%,#75bdef 8%,#8fcdfd 36%,#96d3ff 50%,#8cc6eb 55%,#6e9dbc 66%,#547388 80%,#323e4d 93%,#2f3a48 100%)', text: '#12305a', pill: 'rgba(38,52,72,.82)' };
const BuyBtn = ({ cost, onClick, disabled, dim }: { cost: number; onClick: () => void; disabled: boolean; dim: boolean }) => (
  <button onClick={onClick} disabled={disabled} className="relative mt-2 h-[65px] w-full overflow-hidden rounded-[13px] active:scale-95 transition-transform"
    style={{ border: '2px solid ' + BLUE.border, background: BLUE.face, filter: dim ? 'brightness(.6) saturate(.9)' : 'none' }}>
    <span className="pointer-events-none absolute inset-[3px] rounded-[9px]" style={{ border: '1.5px solid rgba(255,255,255,.5)' }} />
    <span className="absolute inset-x-0 top-[6px] block text-center text-[20px] font-extrabold leading-6" style={{ color: BLUE.text }}>Beli</span>
    <span className="absolute left-[14px] right-[14px] top-[36px] flex h-[19px] items-center justify-center gap-1 rounded-full text-[13px] font-extrabold leading-none text-white"
      style={{ background: BLUE.pill, border: '1.5px solid rgba(255,255,255,.35)' }}><Gem size={12} />{cost.toLocaleString('id-ID')}</span>
  </button>
);

// Foto profil + border di sekelilingnya (sama seperti di profil)
function Preview({ it, photo, size }: { it?: Item; photo: string; size: number }) {
  const av = previewAvatar(it?.key, AV);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div className="absolute rounded-full overflow-hidden bg-white/10" style={{ inset: ((1 - av) / 2) * 100 + '%' }}>
        {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : null}
      </div>
      {it?.url ? <img src={it.url} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-contain pointer-events-none" /> : null}
    </div>
  );
}

export default function BorderShop() {
  const router = useRouter();
  const [fb, setFb] = useState<any>(null);
  const [uid, setUid] = useState('');
  const [ready, setReady] = useState(false);
  const [d, setD] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'shop' | 'koleksi'>('shop');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let stop = false;
    let off: (() => void) | undefined;
    let ref: any = null;
    getFirebase().then((f: any) => {
      if (stop) return;
      setFb(f);
      off = f.auth.onAuthStateChanged((u: any) => {
        if (ref) { ref.off(); ref = null; }
        if (stop) return;
        setReady(true);
        if (!u) { setUid(''); setD({}); return; }
        setUid(u.uid);
        ref = f.db.ref('users/' + u.uid);
        ref.on('value', (s: any) => { const v = s.val() || {}; setD({ ...v, photoURL: v.photoURL || u.photoURL || '' }); });
      });
    }).catch(() => setReady(true));
    return () => { stop = true; if (off) off(); if (ref) ref.off(); };
  }, []);

  const items: Item[] = useMemo(
    () => (Object.entries(BORDER_CATALOG) as [string, { nama: string; harga: number; url: string }][]).map(([key, v]) => ({ key, nama: v.nama, harga: v.harga, url: v.url })).sort((a, b) => a.harga - b.harga),
    [],
  );
  const byKey = useMemo(() => Object.fromEntries(items.map((i) => [i.key, i])) as Record<string, Item>, [items]);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2200); };
  const koin = Number(d.koin) || 0;
  const owned: Record<string, any> = d.ownedBorders || {};
  const active: string = d.activeBorder || '';
  const photo: string = d.photoURL || '';
  const ref = () => fb.db.ref('users/' + uid);

  const shopItems = items.filter((i) => !owned[i.key]);
  const ownedItems = items.filter((i) => owned[i.key]);

  const buy = async (key: string) => {
    const it = byKey[key];
    if (!it) return;
    if (!uid) { say('Login dulu'); return; }
    if (!fb || busy) return;
    if (owned[key]) { say('Sudah dimiliki'); return; }
    if (koin < it.harga) { say('Crystal kurang'); return; }
    setBusy(true);
    try {
      const paid = await ref().child('koin').transaction((cur: any) => (typeof cur !== 'number' ? cur : cur >= it.harga ? cur - it.harga : undefined));
      if (!paid.committed) { say('Crystal kurang'); return; }
      await ref().update({ ['ownedBorders/' + key]: true, activeBorder: key });
      say('Border dibeli & dipakai');
      setTab('koleksi');
    } catch (e: any) { say('Gagal: ' + (e?.message || 'coba lagi')); }
    finally { setBusy(false); }
  };

  const equip = async (key: string) => {
    if (!fb || !uid) return;
    try {
      await ref().update({ activeBorder: active === key ? '' : key });
      say(active === key ? 'Dilepas' : 'Dipakai di Profil');
    } catch (e: any) { say('Gagal: ' + (e?.message || 'coba lagi')); }
  };

  const card = 'rounded-2xl kg-card';

  return (
    <div className="fixed inset-0 overflow-y-auto text-white">
      <div className="max-w-md mx-auto pb-28">
        <div className="flex items-center gap-3 px-5 pt-6 pb-3">
          <button onClick={() => router.back()} aria-label="Kembali" className="kg-glass flex h-10 w-10 items-center justify-center rounded-full active:scale-90 transition-transform"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="whitespace-nowrap text-[19px] font-extrabold leading-tight">Shop Border</h1>
        </div>

        {ready && !uid && <p className="px-5 pt-6 text-white/60">Login dulu buat beli border.</p>}

        {uid && (
          <>
            <div className={card + ' mx-4 flex items-center px-4 py-3'}>
              <Preview it={byKey[active]} photo={photo} size={72} />
              <div className="flex-1 pl-4">
                <p className="text-[13px] font-extrabold">{active && byKey[active] ? byKey[active].nama : 'Belum pakai border'}</p>
                <p className="mt-0.5 text-[12px] font-medium text-white/50">{active && byKey[active] ? 'Sedang dipakai' : 'Pilih border di bawah'}</p>
              </div>
            </div>

            <div className="kg-glass mx-4 mt-4 mb-4 flex rounded-full p-1">
              {(['shop', 'koleksi'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className="flex-1 py-2 rounded-full text-sm font-extrabold transition-colors"
                  style={{ background: tab === t ? 'linear-gradient(180deg,#60a5fa,#2563eb)' : 'transparent', boxShadow: tab === t ? 'inset 0 1px 0 rgba(255,255,255,.4), 0 4px 12px rgba(37,99,235,.45)' : 'none', color: tab === t ? '#fff' : 'rgba(255,255,255,.6)' }}>
                  {t === 'shop' ? `Shop (${shopItems.length})` : `Dimiliki (${ownedItems.length})`}
                </button>
              ))}
            </div>

            <div className="px-4">
              {tab === 'koleksi' && active && (
                <button onClick={() => equip(active)} className="mb-3 rounded-full kg-glass px-4 py-2 text-[13px] font-extrabold active:scale-95 transition-transform">Lepas border</button>
              )}

              {tab === 'shop' && shopItems.length === 0 && <p className="text-center text-sm font-bold text-white/45 py-10">Semua border sudah dimiliki!</p>}
              {tab === 'koleksi' && ownedItems.length === 0 && <p className="text-center text-sm font-bold text-white/45 py-10">Belum punya border. Beli di Shop!</p>}

              <div className="grid grid-cols-2 gap-3">
                {(tab === 'shop' ? shopItems : ownedItems).map((it) => {
                  const isOwned = !!owned[it.key];
                  const canAfford = koin >= it.harga;
                  return (
                    <div key={it.key} className={card + ' flex flex-col items-center px-3 py-3'}>
                      <Preview it={it} photo={photo} size={100} />
                      <p className="mt-1 w-full truncate text-center text-[13px] font-extrabold">{it.nama}</p>
                      {isOwned ? (
                        <button onClick={() => equip(it.key)} className="mt-2 w-full rounded-full border py-2.5 text-[13px] font-extrabold active:scale-95 transition-transform"
                          style={{ background: active === it.key ? 'rgba(52,211,153,.18)' : 'rgba(255,255,255,.08)', borderColor: active === it.key ? 'rgba(52,211,153,.5)' : 'rgba(255,255,255,.1)', color: active === it.key ? '#34D399' : '#fff' }}>
                          {active === it.key ? '✓ Dipakai' : 'Pakai'}
                        </button>
                      ) : (
                        <BuyBtn cost={it.harga} onClick={() => setConfirm(it.key)} disabled={busy} dim={!canAfford} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {uid && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40">
          <div className="relative mx-auto flex max-w-md items-center justify-end px-4">
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl kg-glass px-4 py-2">
              <Gem size={22} /><span className="text-[17px] font-extrabold">{koin.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      )}

      {confirm && byKey[confirm] && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70" onClick={() => setConfirm(null)}>
          <div className="relative w-full max-w-md rounded-t-3xl kg-sheet p-5 text-center" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setConfirm(null)} aria-label="Tutup" className="absolute top-4 right-4 p-1"><X className="h-5 w-5" /></button>
            <p className="text-xl font-black">Konfirmasi Pembelian</p>
            <div className="mt-3 flex justify-center"><Preview it={byKey[confirm]} photo={photo} size={110} /></div>
            <p className="mt-1 text-sm font-extrabold text-white/80">{byKey[confirm].nama}</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-xl font-black"><Gem size={22} />{byKey[confirm].harga.toLocaleString('id-ID')}</p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setConfirm(null)} className="flex-1 rounded-2xl border border-white/15 bg-white/10 py-3 font-extrabold text-white/80">Batal</button>
              <button disabled={busy} onClick={() => { const k = confirm; setConfirm(null); buy(k); }} className="flex-1 rounded-2xl py-3 font-extrabold disabled:opacity-50" style={{ background: 'linear-gradient(180deg,#60a5fa,#2563eb)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.4)' }}>Beli!</button>
            </div>
          </div>
        </div>
      )}

      {toast && <ComicToast msg={toast} offset={96} z={60} />}
    </div>
  );
}
