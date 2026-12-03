'use client';

import { useEffect, useState } from 'react';
import { getFirebase } from '@/lib/firebase-client';
import { giveawayCall } from '@/lib/giveawayClient';
import type { Giveaway } from '@/lib/giveaway';

// Kartu klaim giveaway Premium di dalam bubble chat: gambar klaim + sisa hadiah + tombol Klaim.
export default function GiveawayCard({ id, meUid, onToast, onClaimed }: { id: string; meUid?: string; onToast: (m: string) => void; onClaimed?: (premiumUntil: number, hari: number) => void }) {
  const [g, setG] = useState<Giveaway | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let off: (() => void) | null = null;
    let dead = false;
    (async () => {
      try {
        const { db } = await getFirebase();
        const ref = db.ref(`giveaways/${id}`);
        const cb = (s: any) => { if (!dead) setG(s.val() || null); };
        ref.on('value', cb, () => { if (!dead) setG(null); });
        off = () => ref.off('value', cb);
      } catch { if (!dead) setG(null); }
    })();
    return () => { dead = true; if (off) off(); };
  }, [id]);

  if (g === undefined) return null;
  if (g === null) return <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: '#8F8D9B' }}>Giveaway sudah tidak tersedia</div>;

  const mine = !!meUid && g.uid === meUid;
  const claimed = !!meUid && !!g.claims?.[meUid];
  const habis = !(Number(g.sisa) > 0);
  const disabled = busy || mine || claimed || habis || !meUid;
  const label = mine ? 'Giveaway kamu' : claimed ? 'Sudah diklaim' : habis ? 'Hadiah habis' : busy ? 'Memproses…' : `Klaim ${g.hari} hari Premium`;

  const claim = async (e: React.SyntheticEvent) => {
    e.stopPropagation();
    if (disabled) return;
    setBusy(true);
    // animasi klaim sendiri yang dipakai, jadi animasi "Premium aktif!" bawaan GiftWatcher dilewati sebentar
    try { (window as any).__gvSkipPremiumFx = Date.now() + 15000; } catch { /* abaikan */ }
    try {
      const r = await giveawayCall({ op: 'claim', id });
      if (r.status === 'ok') { if (onClaimed) onClaimed(Number(r.premiumUntil) || 0, Number(r.hari) || 0); else onToast(`Berhasil! Premium +${r.hari} hari`); }
      else onToast(r.error || 'Gagal mengklaim');
    } catch (err: any) { onToast(err?.message || 'Gagal mengklaim'); }
    finally { setBusy(false); }
  };

  return (
    <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8, width: 'min(260px, 100%)', borderRadius: 14, overflow: 'hidden', background: '#1B1608', border: '1px solid rgba(245,200,75,.35)' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/giveaway/claim.svg" alt="Klaim giveaway Premium" style={{ display: 'block', width: '100%', height: 'auto' }} />
      <div style={{ padding: '8px 10px 10px' }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: '#E9D9A6', marginBottom: 7 }}>Sisa {Math.max(0, Number(g.sisa) || 0)} dari {g.jumlah} hadiah</div>
        <div
          role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled}
          onClick={claim} onKeyDown={(e) => { if (e.key === 'Enter') claim(e); }}
          style={{ textAlign: 'center', height: 34, lineHeight: '34px', borderRadius: 99, fontSize: 13, fontWeight: 800, background: disabled ? '#3A3942' : '#E5A91B', color: disabled ? '#8F8D9B' : '#241A02', cursor: disabled ? 'default' : 'pointer' }}
        >{label}</div>
      </div>
    </div>
  );
}
