'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getFirebase } from '@/lib/leaderboard';

const MUTED = '#8F8D9B';

// Bar "Global" di beranda: pesan terakhir Chat Global + jumlah pesan belum dibaca
export default function GlobalChatBar() {
  const [last, setLast] = useState<{ uid: string; teks: string } | null>(null);
  const [who, setWho] = useState<{ nama: string; foto: string } | null>(null);
  const [unread, setUnread] = useState(0);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    let off: (() => void) | null = null;
    let offAuth: any = null;
    let dead = false;
    (async () => {
      try {
        const { auth, db } = await getFirebase();
        offAuth = auth.onAuthStateChanged((u: any) => {
          if (off) { off(); off = null; }
          if (!u || dead) { setOk(false); return; }
          const ref = db.ref('chatGlobal/ch1').limitToLast(30);
          const cb = async (snap: any) => {
            const arr: any[] = [];
            snap.forEach((s: any) => { const v = s.val(); if (v && v.uid && typeof v.teks === 'string') arr.push(v); });
            if (!arr.length) { setLast(null); setUnread(0); setOk(true); return; }
            arr.sort((a, b) => (Number(a.waktu) || 0) - (Number(b.waktu) || 0));
            const l = arr[arr.length - 1];
            let seen = 0;
            try { seen = Number(localStorage.getItem('komikita:chatSeen')) || 0; } catch { /* abaikan */ }
            setUnread(arr.filter((m) => (Number(m.waktu) || 0) > seen && m.uid !== u.uid).length);
            setLast({ uid: String(l.uid), teks: String(l.teks) });
            setOk(true);
            try {
              const p = (await db.ref(`users/${l.uid}`).get()).val() || {};
              if (!dead) setWho({ nama: p.displayName || 'User', foto: p.photoURL || '' });
            } catch { /* nama tidak terbaca: tampil bawaan */ }
          };
          ref.on('value', cb, () => setOk(false));
          off = () => ref.off('value', cb);
        });
      } catch { /* tanpa chat */ }
    })();
    return () => { dead = true; if (off) off(); if (typeof offAuth === 'function') offAuth(); };
  }, []);

  if (!ok) return null;
  return (
    <Link href="/chat" aria-label="Buka Chat Global" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px 16px 0', padding: '6px 8px', borderRadius: 18, background: '#25242B', border: '1px solid rgba(255,255,255,.1)' }}>
      <span style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px 0 7px', borderRadius: 10, background: 'rgba(29,155,240,.16)', color: '#5BB6F7', fontSize: 13, fontWeight: 800 }}>
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#5BB6F7" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></svg>Global
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        {last ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={who?.foto || 'https://placehold.co/64/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover', background: '#2A2931', flex: '0 0 auto' }} />
            <div style={{ minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ fontWeight: 800, color: '#F472B6' }}>{who?.nama || 'User'}</span>: {last.teks}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, fontWeight: 600, color: MUTED }}>Belum ada pesan. Mulai obrolan!</div>
        )}
      </div>
      {unread > 0 && <span style={{ flex: '0 0 auto', minWidth: 18, height: 18, padding: '0 5px', boxSizing: 'border-box', borderRadius: 99, background: '#E5383B', color: '#fff', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{unread > 99 ? '99+' : unread}</span>}
      <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><path d="M9 5l7 7-7 7" /></svg>
    </Link>
  );
}
