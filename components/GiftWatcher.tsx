'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import GiftEffect from '@/components/GiftEffect';
import GiftVisual from '@/components/GiftVisual';
import { getFirebase } from '@/lib/firebase-client';
import { claimGift, type Gift } from '@/lib/gifts';

// Pengamat global (dipasang di layout):
//  1. hadiah Crystal dari Developer langsung diklaim otomatis ke saldo (tanpa animasi, tanpa perlu buka Notifikasi), dan
//  2. memutar animasi saat Premium baru saja aktif (setelah pesanan disetujui atau diberikan Developer).
// Hadiah jenis lain (level, EXP, poin, border, wallpaper, efek) tetap menunggu diklaim di Notifikasi.

type Fx = { id: number; title: string; sub?: string; duration: number; visual?: ReactNode };

const premSeenKey = (uid: string) => `komiku-prem-seen:${uid}`;

export default function GiftWatcher() {
  const [queue, setQueue] = useState<Fx[]>([]);
  const counter = useRef(0);
  const fx = queue[0] || null;

  useEffect(() => {
    let alive = true;
    let unAuth: (() => void) | null = null;
    let detach: (() => void) | null = null;
    const push = (f: Omit<Fx, 'id'>) => { if (alive) setQueue((q) => [...q, { ...f, id: ++counter.current }]); };

    (async () => {
      try {
        const { auth, db } = await getFirebase();
        unAuth = auth.onAuthStateChanged((u: any) => {
          detach?.(); detach = null;
          if (!u || !alive) return;
          const uid: string = u.uid;
          const gRef = db.ref(`users/${uid}/gifts`);
          const pRef = db.ref(`users/${uid}/premiumUntil`);

          const onGifts = (snap: any) => {
            const v = snap.val() || {};
            Object.entries(v).forEach(([id, g]: any) => {
              if (!g || g.claimed || g.type !== 'koin') return;
              const gift: Gift = { id, type: 'koin', amount: Number(g.amount) || 0, itemName: g.itemName || 'Crystal', from: g.from || 'Developer', timestamp: Number(g.timestamp) || 0 };
              claimGift(db, uid, gift).catch(() => {}); // gagal: tetap bisa diklaim manual di Notifikasi
            });
          };

          const onPremium = (snap: any) => {
            const val = Number(snap.val()) || 0;
            let prev: number | null = null;
            try { const raw = localStorage.getItem(premSeenKey(uid)); prev = raw === null ? null : Number(raw); } catch {}
            // simpan nilai tertinggi: nilai sesaat 0 (saat data pengguna ditulis ulang) tidak boleh menurunkan catatan
            try { localStorage.setItem(premSeenKey(uid), String(Math.max(prev ?? 0, val))); } catch {}
            if (prev === null) return; // pertama kali: hanya catat
            if (((window as any).__gvSkipPremiumFx || 0) > Date.now()) return; // klaim giveaway punya animasi sendiri
            if (val > prev && val > Date.now()) {
              const until = new Date(val).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
              push({ title: 'Premium aktif!', sub: `Aktif sampai ${until}. Terima kasih sudah mendukung Komiku!`, duration: 4500, visual: <GiftVisual type="premium" /> });
            }
          };

          gRef.on('value', onGifts);
          pRef.on('value', onPremium);
          detach = () => { gRef.off('value', onGifts); pRef.off('value', onPremium); };
        });
      } catch {}
    })();

    return () => { alive = false; detach?.(); unAuth?.(); };
  }, []);

  // getar singkat saat animasi mulai (kalau perangkat mendukung)
  useEffect(() => {
    if (fx) { try { navigator.vibrate?.([70, 40, 70]); } catch {} }
  }, [fx?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <GiftEffect
      key={fx?.id ?? 0}
      show={!!fx}
      title={fx?.title}
      sub={fx?.sub}
      duration={fx?.duration}
      visual={fx?.visual}
      onDone={() => setQueue((q) => q.slice(1))}
    />
  );
}
