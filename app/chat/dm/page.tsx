'use client';

import ComicToast from '@/components/ComicToast';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { getFirebase } from '@/lib/leaderboard';
import { formatShortId } from '@/lib/utils';
import { Linkify, hasLink, isDeveloper, LINK_BLOCKED_MSG } from '@/lib/links';
import { nameRoleOf } from '@/lib/premium';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import MaouBadge from '@/components/MaouBadge';
import AngelBadge from '@/components/AngelBadge';
import { DM_MAX, dmChatId, getRel, markDMRead, sendDM } from '@/lib/friends';

const BG = '#1B1A20';
const BUBBLE = '#26252C';
const MUTED = '#A9A7B8';
const BLUE = '#1D9BF0';

type Msg = { id: string; uid: string; teks: string; waktu: number };
const p2 = (n: number) => String(n).padStart(2, '0');
const hhmm = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
const dayKey = (t: number) => new Date(t).toDateString();
const dayLabel = (t: number) => {
  const d = new Date(t); const n = new Date();
  if (d.toDateString() === n.toDateString()) return 'Hari ini';
  const y = new Date(n.getTime() - 86400000);
  if (d.toDateString() === y.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
};

function DMContent() {
  const router = useRouter();
  const other = useSearchParams().get('uid') || '';
  const [me, setMe] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [prof, setProf] = useState<any>(null);
  const [isFriend, setIsFriend] = useState<boolean | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const dbRef = useRef<any>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastSend = useRef(0);

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  useEffect(() => {
    let off: any = null;
    (async () => {
      try {
        const { auth, db } = await getFirebase();
        dbRef.current = db;
        off = auth.onAuthStateChanged((u: any) => { setMe(u); setReady(true); });
      } catch { setReady(true); }
    })();
    return () => { if (typeof off === 'function') off(); };
  }, []);

  // Profil lawan bicara + status berteman
  useEffect(() => {
    const db = dbRef.current;
    if (!me || !db || !other) return;
    (async () => {
      try { setProf((await db.ref(`users/${other}`).get()).val() || {}); } catch { setProf({}); }
      try { setIsFriend((await getRel(db, me.uid, other)) === 'friends'); } catch { setIsFriend(false); }
    })();
  }, [me, other]);

  // Pesan realtime (80 terakhir)
  useEffect(() => {
    const db = dbRef.current;
    if (!me || !db || !other || isFriend !== true) return;
    const ref = db.ref(`dm/${dmChatId(me.uid, other)}`).limitToLast(80);
    const cb = (snap: any) => {
      const arr: Msg[] = [];
      snap.forEach((s: any) => {
        const v = s.val();
        if (v && typeof v.teks === 'string' && v.uid) arr.push({ id: s.key, uid: String(v.uid), teks: v.teks, waktu: Number(v.waktu) || 0 });
      });
      arr.sort((a, b) => a.waktu - b.waktu);
      setMsgs(arr); setLoaded(true);
      markDMRead(db, me.uid, other);
    };
    ref.on('value', cb, () => { setLoaded(true); say('Chat gagal dimuat.'); });
    return () => ref.off('value', cb);
  }, [me, other, isFriend]);

  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs, loaded]);
  const onScroll = () => {
    const el = listRef.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const send = async () => {
    const t = text.trim();
    if (!t || busy || !me) return;
    try {
      if (hasLink(t) && !isDeveloper((await dbRef.current.ref(`users/${me.uid}/role`).get()).val())) { say(LINK_BLOCKED_MSG); return; }
    } catch { if (hasLink(t)) { say(LINK_BLOCKED_MSG); return; } }
    if (Date.now() - lastSend.current < 800) { say('Pelan-pelan ya.'); return; }
    setBusy(true);
    try {
      await sendDM(dbRef.current, me.uid, other, t);
      lastSend.current = Date.now(); stick.current = true; setText('');
    } catch (e: any) { say('Gagal kirim: ' + (e?.message || 'izin ditolak')); }
    finally { setBusy(false); }
  };

  const role: string = prof?.role || 'Member';
  const nr = nameRoleOf(role, Number(prof?.premiumUntil) || 0);

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: BG, color: '#fff', display: 'flex', flexDirection: 'column' }}>
      <style>{`button { font-family: inherit; cursor: pointer; } input { font-family: inherit; }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 'max(10px, env(safe-area-inset-top)) 12px 10px', borderBottom: '1px solid rgba(255,255,255,.06)' }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ background: 'none', border: 0, padding: 6, display: 'flex' }}>
          <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
        </button>
        <button onClick={() => router.push(`/user?uid=${other}`)} style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, background: 'none', border: 0, padding: 0, color: '#fff', textAlign: 'left' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={prof?.photoURL || 'https://placehold.co/40/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', background: '#2E2D37', flex: '0 0 40px' }} />
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <PremiumName premium={nr === 'premium'} dev={nr === 'dev'} admin={nr === 'admin'} streamer={role === 'Streamer'} teman={role === 'Teman'} maou={role === 'Maou'} malaikat={role === 'Malaikat'} sultan={role === 'Sultan'} style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{prof?.displayName || 'User'}</PremiumName>
              {nr === 'premium' && <VerifiedBadge size={15} />}
              {nr === 'dev' && <DevBadge size={17} />}
              {nr === 'admin' && <AdminBadge size={17} />}
              {role === 'Streamer' && <StreamerBadge size={17} />}
              {role === 'Teman' && <TemanBadge size={17} />}
              {role === 'Maou' && <MaouBadge size={17} />}
              {role === 'Malaikat' && <AngelBadge size={17} />}
            </span>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: MUTED }}>{formatShortId(prof?.shortId, other)}</span>
          </span>
        </button>
      </div>

      {/* Isi */}
      {ready && !me ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTED, fontWeight: 700, padding: 30, textAlign: 'center' }}>Masuk dulu untuk mengobrol.</div>
      ) : !other ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTED, fontWeight: 700 }}>Obrolan tidak ditemukan.</div>
      ) : isFriend === false ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: MUTED, fontWeight: 700, padding: 30, textAlign: 'center', lineHeight: 1.5 }}>
          Kalian belum berteman.<br />Tambah teman dulu dari profilnya untuk mulai ngobrol.
        </div>
      ) : (
        <>
          <div ref={listRef} onScroll={onScroll} style={{ flex: 1, overflowY: 'auto', padding: '8px 12px' }}>
            {!loaded ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="w-6 h-6 border-2 border-white/20 border-t-transparent rounded-full animate-spin" /></div>
            ) : msgs.length === 0 ? (
              <div style={{ textAlign: 'center', color: MUTED, fontSize: 14, fontWeight: 700, padding: '70px 24px' }}>Belum ada pesan. Sapa temanmu!</div>
            ) : msgs.map((m, i) => {
              const mine = m.uid === me?.uid;
              const newDay = i === 0 || dayKey(msgs[i - 1].waktu) !== dayKey(m.waktu);
              return (
                <div key={m.id}>
                  {newDay && <div style={{ textAlign: 'center', margin: '12px 0 6px' }}><span style={{ fontSize: 11.5, fontWeight: 700, color: MUTED, background: 'rgba(255,255,255,.06)', borderRadius: 99, padding: '3px 12px' }}>{dayLabel(m.waktu)}</span></div>}
                  <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', alignItems: 'flex-end', gap: 6, margin: '4px 0' }}>
                    {mine && <span style={{ fontSize: 10, fontWeight: 600, color: MUTED, marginBottom: 3 }}>{hhmm(m.waktu)}</span>}
                    <div style={{ maxWidth: '76%', background: mine ? BLUE : BUBBLE, color: '#fff', borderRadius: mine ? '18px 18px 4px 18px' : '18px 18px 18px 4px', padding: '8px 13px', fontSize: 14.5, fontWeight: 600, letterSpacing: -0.2, lineHeight: 1.35, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}><Linkify text={m.teks} /></div>
                    {!mine && <span style={{ fontSize: 10, fontWeight: 600, color: MUTED, marginBottom: 3 }}>{hhmm(m.waktu)}</span>}
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ background: BG, padding: '6px 10px calc(8px + env(safe-area-inset-bottom, 0px))' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                value={text} onChange={(e) => setText(e.target.value.slice(0, DM_MAX))}
                onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
                maxLength={DM_MAX} placeholder="Tulis pesan…"
                style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 99, border: 0, outline: 'none', background: '#25242B', color: '#fff', padding: '0 16px', fontSize: 14, fontWeight: 600, letterSpacing: -0.2 }}
              />
              <button onClick={send} disabled={busy || !text.trim()} aria-label="Kirim" style={{ flex: '0 0 42px', width: 42, height: 42, borderRadius: '50%', border: 0, background: BLUE, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: busy || !text.trim() ? 0.55 : 1 }}>
                <svg width={19} height={19} viewBox="0 0 24 24" fill="#fff"><path d="M3.4 20.4l17.5-7.5a1 1 0 000-1.8L3.4 3.6a.8.8 0 00-1.1.9L3.8 10l9 2-9 2-1.5 5.5a.8.8 0 001.1.9z" /></svg>
              </button>
            </div>
          </div>
        </>
      )}

      {toast && <ComicToast msg={toast} offset={100} z={330} />}
    </div>
  );
}

export default function DMPage() {
  return (
    <Suspense fallback={null}>
      <DMContent />
    </Suspense>
  );
}
