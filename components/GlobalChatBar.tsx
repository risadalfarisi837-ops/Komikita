'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getFirebase } from '@/lib/leaderboard';
import { useU } from '@/components/useU';

const MUTED = '#A9A7B8';

// Bar "Global" di beranda: pesan terakhir Chat Global + jumlah pesan belum dibaca
export default function GlobalChatBar() {
  const u = useU();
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
    <Link href="/chat" aria-label="Buka Chat Global" style={{ display: 'flex', alignItems: 'center', gap: u(22), margin: `${u(40)}px ${u(42)}px 0`, padding: `${u(20)}px`, borderRadius: u(34), background: 'linear-gradient(135deg, rgba(255,255,255,.13), rgba(255,255,255,.04) 48%, rgba(255,255,255,.08))', backdropFilter: 'blur(22px) saturate(170%)', WebkitBackdropFilter: 'blur(22px) saturate(170%)', border: '1px solid rgba(255,255,255,.17)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.38), 0 10px 30px rgba(0,0,0,.55)' }}>
      <span style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: u(14), height: u(62), padding: `0 ${u(26)}px 0 ${u(20)}px`, borderRadius: u(18), background: 'rgba(33,150,243,.20)', color: '#6DB4FF', fontSize: u(34), fontWeight: 700 }}>
        <svg width={u(40)} height={u(40)} viewBox="0 0 24 24" fill="none" stroke="#6DB4FF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></svg>Public Diskusi
      </span>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: u(20) }}>
        {last ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={who?.foto || 'https://placehold.co/64/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: u(58), height: u(58), borderRadius: '50%', objectFit: 'cover', background: '#2E2D37', flex: '0 0 auto' }} />
            <div style={{ minWidth: 0, fontSize: u(36), fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ fontWeight: 700, color: '#F472B6' }}>{who?.nama || 'User'}</span>: {last.teks}
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, fontWeight: 600, color: MUTED }}>Belum ada pesan. Mulai obrolan!</div>
        )}
      </div>
      {unread > 0 && <span style={{ flex: '0 0 auto', minWidth: u(54), height: u(54), padding: '0 5px', boxSizing: 'border-box', borderRadius: 99, background: '#F00000', color: '#fff', fontSize: u(30), fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{unread > 99 ? '99+' : unread}</span>}
      <svg width={u(36)} height={u(36)} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><path d="M9 5l7 7-7 7" /></svg>
    </Link>
  );
}
