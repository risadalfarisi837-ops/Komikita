'use client';

import { useEffect } from 'react';
import { getFirebase } from '@/lib/firebase-client';

// Pelacak online global (dipasang di layout): tulis presence/{uid} saat user login,
// otomatis jadi offline lewat onDisconnect saat tab ditutup / koneksi putus.
export default function PresenceTracker() {
  useEffect(() => {
    let alive = true;
    let unAuth: (() => void) | null = null;
    let timer: any = null;
    let detach: (() => void) | null = null;

    (async () => {
      try {
        const { auth, db } = await getFirebase();
        const fb = (window as any).firebase;
        unAuth = auth.onAuthStateChanged((u: any) => {
          if (detach) { detach(); detach = null; }
          if (!alive || !u) return;
          const ref = db.ref('presence/' + u.uid);
          const conn = db.ref('.info/connected');
          const info = { name: u.displayName || 'Tanpa nama', photo: u.photoURL || '' };
          const onConn = (s: any) => {
            if (s.val() !== true) return;
            ref.onDisconnect().update({ online: false, lastSeen: fb.database.ServerValue.TIMESTAMP }).then(() => {
              ref.update({ ...info, online: true, lastSeen: fb.database.ServerValue.TIMESTAMP }).catch(() => {});
            }).catch(() => {});
          };
          conn.on('value', onConn);
          timer = setInterval(() => { if (document.visibilityState === 'visible') ref.update({ online: true, lastSeen: fb.database.ServerValue.TIMESTAMP }).catch(() => {}); }, 60000);
          detach = () => { conn.off('value', onConn); clearInterval(timer); };
        });
      } catch {}
    })();

    return () => { alive = false; if (unAuth) unAuth(); if (detach) detach(); };
  }, []);
  return null;
}
