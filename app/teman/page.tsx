'use client';

import { confirmDialog } from '@/components/Dialog';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getFirebase } from '@/lib/leaderboard';
import { formatShortId } from '@/lib/utils';
import { nameRoleOf, isStaffRole } from '@/lib/premium';
import { findLencana } from '@/lib/lencana';
import { LevelPill } from '@/components/LevelPill';
import { LencanaPill } from '@/components/LencanaBadge';
import PremiumName from '@/components/PremiumName';
import VerifiedBadge from '@/components/VerifiedBadge';
import DevBadge from '@/components/DevBadge';
import AdminBadge from '@/components/AdminBadge';
import StreamerBadge from '@/components/StreamerBadge';
import TemanBadge from '@/components/TemanBadge';
import {
  MAX_FRIENDS, Rel, getRel, sendRequest, cancelRequest, declineRequest, acceptRequest, removeFriend,
} from '@/lib/friends';

const BG = '#1B1A20';
const CARD = '#26252C';
const LINE = '#3A3942';
const MUTED = '#8F8D9B';
const BLUE = '#1976D2';

type Row = { uid: string; t: number };

const ago = (t: number) => {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return m + ' menit lalu';
  const h = Math.floor(m / 60);
  if (h < 24) return h + ' jam lalu';
  return Math.floor(h / 24) + ' hari lalu';
};

const Back = () => (
  <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 5l-7 7 7 7" /></svg>
);
const AddUser = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff"><path d="M15 12a4 4 0 100-8 4 4 0 000 8zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.7 0-8 1.3-8 4v2h16v-2c0-2.7-5.3-4-8-4z" /></svg>
);

function PeopleIcon({ size = 30, color = '#6E6D76' }: { size?: number; color?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={color}><path d="M16 11a3 3 0 100-6 3 3 0 000 6zM8 11a3 3 0 100-6 3 3 0 000 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z" /></svg>;
}

export default function TemanPage() {
  const router = useRouter();
  const [me, setMe] = useState<any>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<'teman' | 'req'>('teman');
  const [friends, setFriends] = useState<Row[]>([]);
  const [incoming, setIncoming] = useState<Row[]>([]);
  const [sent, setSent] = useState<Row[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [busy, setBusy] = useState('');
  const [toast, setToast] = useState('');
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState('');
  const lp = useRef<any>(null);
  const dbRef = useRef<any>(null);
  const asked = useRef<Set<string>>(new Set());

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 2600); };

  // Login + dengarkan 3 daftar secara realtime
  useEffect(() => {
    let offAuth: any = null; const offs: (() => void)[] = [];
    (async () => {
      try {
        const { auth, db } = await getFirebase();
        dbRef.current = db;
        offAuth = auth.onAuthStateChanged((u: any) => {
          offs.splice(0).forEach((f) => f());
          setMe(u); setReady(true);
          if (!u) return;
          const listen = (path: string, set: (r: Row[]) => void) => {
            const ref = db.ref(`${path}/${u.uid}`);
            const cb = (snap: any) => {
              const arr: Row[] = [];
              snap.forEach((c: any) => { arr.push({ uid: String(c.key), t: Number(c.val()?.t) || 0 }); });
              arr.sort((a, b) => b.t - a.t);
              set(arr);
            };
            ref.on('value', cb, () => set([]));
            offs.push(() => ref.off('value', cb));
          };
          listen('friends', setFriends);
          listen('friendReq', setIncoming);
          listen('friendSent', setSent);
        });
      } catch { setReady(true); }
    })();
    return () => { offs.forEach((f) => f()); if (typeof offAuth === 'function') offAuth(); };
  }, []);

  // Ambil profil tiap akun yang muncul (sekali per akun)
  useEffect(() => {
    const db = dbRef.current;
    if (!db) return;
    const need = Array.from(new Set([...friends, ...incoming, ...sent].map((r) => r.uid))).filter((u) => !asked.current.has(u));
    if (!need.length) return;
    need.forEach((u) => asked.current.add(u));
    (async () => {
      const got: Record<string, any> = {};
      await Promise.all(need.map(async (u) => { try { got[u] = (await db.ref(`users/${u}`).get()).val() || {}; } catch { got[u] = {}; } }));
      setProfiles((p) => ({ ...p, ...got }));
    })();
  }, [friends, incoming, sent]);

  const act = async (key: string, fn: () => Promise<void>, ok?: string) => {
    if (busy) return;
    setBusy(key);
    try { await fn(); if (ok) say(ok); } catch (e: any) { say(e?.message || 'Gagal, coba lagi.'); }
    finally { setBusy(''); }
  };

  const reqCount = incoming.length + sent.length;
  const goUser = (uid: string) => router.push(`/user?uid=${uid}`);

  const Person = ({ uid, sub, children, big, right }: { uid: string; sub?: string; children?: React.ReactNode; big?: boolean; right?: React.ReactNode }) => {
    const p = profiles[uid] || {};
    const role: string = p.role || 'Member';
    const nr = nameRoleOf(role, Number(p.premiumUntil) || 0);
    const lk = findLencana(p.lencana);
    return (
      <div style={{ background: CARD, border: `1px solid ${LINE}`, borderRadius: 20, padding: big ? '14px 16px' : '14px 16px', display: 'flex', gap: 14, alignItems: big ? 'center' : 'flex-start' }}>
        <button onClick={() => goUser(uid)} aria-label="Lihat profil" style={{ flex: '0 0 auto', background: 'none', border: 0, padding: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.photoURL || 'https://placehold.co/46/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: big ? 64 : 46, height: big ? 64 : 46, borderRadius: '50%', objectFit: 'cover', background: '#2A2931', display: 'block' }} />
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <button onClick={() => goUser(uid)} style={{ background: 'none', border: 0, padding: 0, color: '#fff', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 6, maxWidth: '100%' }}>
            <PremiumName premium={nr === 'premium'} dev={nr === 'dev'} admin={nr === 'admin'} streamer={role === 'Streamer'} teman={role === 'Teman'} style={{ fontSize: big ? 20 : 16, fontWeight: 800, letterSpacing: -0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.displayName || 'User'}</PremiumName>
            {nr === 'premium' && <VerifiedBadge size={16} />}
            {nr === 'dev' && <DevBadge size={18} />}
            {nr === 'admin' && <AdminBadge size={18} />}
            {role === 'Streamer' && <StreamerBadge size={18} />}
            {role === 'Teman' && <TemanBadge size={18} />}
          </button>
          <div style={{ fontSize: big ? 16 : 13, fontWeight: 600, color: MUTED, marginTop: 2 }}>{formatShortId(p.shortId, uid)}{sub ? ` · ${sub}` : ''}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {lk && <span style={{ display: 'inline-flex', zoom: 0.8 } as React.CSSProperties}><LencanaPill l={lk} /></span>}
            <LevelPill level={Number(p.level) || 1} admin={isStaffRole(role)} label="Lvl." fontSize="12.5px" iconSize={14} />
          </div>
          {children && <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>{children}</div>}
        </div>
        {right}
      </div>
    );
  };

  const btn = (primary: boolean): React.CSSProperties => ({ height: 42, padding: '0 22px', borderRadius: 99, border: primary ? 0 : `1px solid ${LINE}`, background: primary ? BLUE : '#33323A', color: primary ? '#fff' : '#C9C7D3', fontSize: 15, fontWeight: 800, letterSpacing: -0.2, opacity: busy ? 0.6 : 1 });

  const Heading = ({ children }: { children: React.ReactNode }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0 10px' }}>
      <span style={{ width: 4, height: 20, borderRadius: 2, background: '#E5383B' }} />
      <span style={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.5, textTransform: 'uppercase' }}>{children}</span>
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 300, background: BG, color: '#fff', display: 'flex', flexDirection: 'column' }}>
      <style>{`button { font-family: inherit; cursor: pointer; } input { font-family: inherit; }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 'max(14px, env(safe-area-inset-top)) 16px 0' }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ background: 'none', border: 0, padding: 4, display: 'flex' }}><Back /></button>
        <div style={{ flex: 1, fontSize: 22, fontWeight: 800, letterSpacing: -0.6 }}>Daftar Teman</div>
        <button onClick={() => { if (me) setSearch(true); else say('Masuk dulu ya.'); }} aria-label="Tambah teman" style={{ background: 'none', border: 0, padding: 4, display: 'flex' }}><AddUser /></button>
        <span style={{ background: '#2E2D34', color: MUTED, fontSize: 15, fontWeight: 700, borderRadius: 99, padding: '8px 14px' }}>{friends.length}/{MAX_FRIENDS}</span>
      </div>

      {/* Tab */}
      <div style={{ display: 'flex', marginTop: 12 }}>
        {([['teman', `Teman (${friends.length})`], ['req', reqCount ? `Permintaan (${reqCount})` : 'Permintaan']] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} style={{ flex: 1, background: 'none', border: 0, padding: '12px 0 0', color: tab === k ? '#fff' : MUTED, fontSize: 18, fontWeight: 500 }}>
            <span style={{ display: 'inline-block', paddingBottom: 9, borderBottom: `3.5px solid ${tab === k ? '#fff' : 'transparent'}`, borderRadius: 2 }}>{l}</span>
          </button>
        ))}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '14px 14px calc(30px + env(safe-area-inset-bottom, 0px))' }}>
        {ready && !me ? (
          <div style={{ textAlign: 'center', color: MUTED, fontWeight: 700, padding: '120px 24px' }}>Masuk dulu untuk melihat daftar temanmu.</div>
        ) : tab === 'teman' ? (
          friends.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 220 }}>
              <span style={{ width: 84, height: 84, borderRadius: '50%', background: '#26272B', border: `2px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><PeopleIcon /></span>
              <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5, marginTop: 18 }}>Belum ada teman</div>
              <button onClick={() => { if (me) setSearch(true); }} style={{ marginTop: 20, height: 46, padding: '0 40px', borderRadius: 99, border: 0, background: BLUE, color: '#fff', fontSize: 17, fontWeight: 800 }}>Cari teman</button>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, height: 56, borderRadius: 20, border: `1px solid ${LINE}`, background: BG, padding: '0 18px', marginBottom: 14 }}>
                <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2.2} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau ID" style={{ flex: 1, minWidth: 0, background: 'none', border: 0, outline: 'none', color: '#fff', fontSize: 18, fontWeight: 500 }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {friends.filter((f) => {
                  const t = q.trim().toLowerCase().replace(/^#/, '');
                  if (!t) return true;
                  const p = profiles[f.uid] || {};
                  return String(p.displayName || '').toLowerCase().includes(t) || formatShortId(p.shortId, f.uid).toLowerCase().replace('#', '').includes(t);
                }).map((f) => (
                  <div
                    key={f.uid}
                    onContextMenu={(e) => e.preventDefault()}
                    onTouchStart={() => { clearTimeout(lp.current); lp.current = setTimeout(async () => { if (await confirmDialog({ title: 'Hapus teman?', message: 'Dia akan dihapus dari daftar temanmu.', okText: 'Hapus', danger: true })) act('rm' + f.uid, () => removeFriend(dbRef.current, me.uid, f.uid), 'Teman dihapus'); }, 800); }}
                    onTouchEnd={() => clearTimeout(lp.current)}
                    onTouchMove={() => clearTimeout(lp.current)}
                  >
                    <Person
                      uid={f.uid}
                      big
                      right={
                        <button onClick={() => router.push(`/chat/dm?uid=${f.uid}`)} aria-label="Chat" style={{ flex: '0 0 auto', width: 62, height: 62, borderRadius: '50%', border: 0, background: '#1E88E5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <svg width={30} height={30} viewBox="0 0 24 24"><path fill="#fff" d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z" /><path d="M7 8h10M7 12h7" stroke="#1E88E5" strokeWidth={2} strokeLinecap="round" /></svg>
                        </button>
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          )
        ) : reqCount === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 220 }}>
            <span style={{ width: 84, height: 84, borderRadius: '50%', background: '#26272B', border: `2px solid ${LINE}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><PeopleIcon /></span>
            <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -0.5, marginTop: 18 }}>Nggak ada permintaan</div>
          </div>
        ) : (
          <>
            {incoming.length > 0 && (
              <div style={{ marginBottom: 22 }}>
                <Heading>Masuk · {incoming.length}</Heading>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {incoming.map((r) => (
                    <Person key={r.uid} uid={r.uid} sub={ago(r.t)}>
                      <button disabled={!!busy} onClick={() => act('ok' + r.uid, () => acceptRequest(dbRef.current, me.uid, r.uid), 'Kalian sekarang berteman')} style={btn(true)}>Terima</button>
                      <button disabled={!!busy} onClick={() => act('no' + r.uid, () => declineRequest(dbRef.current, me.uid, r.uid))} style={btn(false)}>Tolak</button>
                    </Person>
                  ))}
                </div>
              </div>
            )}
            {sent.length > 0 && (
              <div>
                <Heading>Terkirim · {sent.length}</Heading>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {sent.map((r) => (
                    <Person key={r.uid} uid={r.uid} sub={ago(r.t)}>
                      <button disabled={!!busy} onClick={() => act('cx' + r.uid, () => cancelRequest(dbRef.current, me.uid, r.uid))} style={btn(false)}>Batalkan</button>
                    </Person>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {search && me && <SearchSheet me={me.uid} db={dbRef.current} onClose={() => setSearch(false)} say={say} />}
      {toast && <div style={{ position: 'fixed', left: '50%', bottom: 90, transform: 'translateX(-50%)', background: '#2A2931', color: '#fff', padding: '8px 16px', borderRadius: 99, fontSize: 13, fontWeight: 800, zIndex: 340, maxWidth: '86%', textAlign: 'center' }}>{toast}</div>}
    </div>
  );
}

// ─── Cari teman: ketik nama atau ID (#1234) ──────────────────────────────────
function SearchSheet({ me, db, onClose, say }: { me: string; db: any; onClose: () => void; say: (m: string) => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ uid: string; p: any; rel: Rel }[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');

  const run = useCallback(async () => {
    const text = q.trim();
    if (!text || !db) return;
    setLoading(true);
    try {
      const found: Record<string, any> = {};
      const collect = (snap: any) => snap.forEach((c: any) => { if (c.key !== me) found[String(c.key)] = c.val() || {}; });
      const idNum = text.replace(/^#/, '');
      if (/^\d+$/.test(idNum)) {
        collect(await db.ref('users').orderByChild('shortId').equalTo(Number(idNum)).limitToFirst(5).get());
      } else {
        const variants = Array.from(new Set([text, text.charAt(0).toUpperCase() + text.slice(1), text.toLowerCase()]));
        await Promise.all(variants.map(async (v) => collect(await db.ref('users').orderByChild('displayName').startAt(v).endAt(v + '\uf8ff').limitToFirst(10).get())));
      }
      const list = await Promise.all(Object.entries(found).slice(0, 12).map(async ([uid, p]) => ({ uid, p, rel: await getRel(db, me, uid).catch(() => 'none' as Rel) })));
      setRes(list);
    } catch (e: any) { say('Pencarian gagal: ' + (e?.message || '')); setRes([]); }
    finally { setLoading(false); }
  }, [q, db, me, say]);

  const add = async (uid: string) => {
    setBusy(uid);
    try {
      await sendRequest(db, me, uid);
      setRes((r) => r && r.map((x) => (x.uid === uid ? { ...x, rel: 'sent' } : x)));
      say('Permintaan terkirim');
    } catch (e: any) { say(e?.message || 'Gagal mengirim permintaan'); }
    finally { setBusy(''); }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 330, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.6)' }} />
      <div style={{ position: 'relative', background: '#25242B', borderRadius: '24px 24px 0 0', padding: '12px 16px calc(20px + env(safe-area-inset-bottom, 0px))', width: 'min(100%, 448px)', margin: '0 auto', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: 'rgba(255,255,255,.2)', margin: '0 auto 12px' }} />
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: -0.4, marginBottom: 10 }}>Cari teman</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') run(); }}
            placeholder="Nama atau ID, contoh #1234" autoFocus
            style={{ flex: 1, minWidth: 0, height: 44, borderRadius: 99, border: 0, outline: 'none', background: '#1B1A20', color: '#fff', padding: '0 16px', fontSize: 15, fontWeight: 600 }}
          />
          <button onClick={run} disabled={loading || !q.trim()} style={{ height: 44, padding: '0 20px', borderRadius: 99, border: 0, background: BLUE, color: '#fff', fontSize: 15, fontWeight: 800, opacity: loading || !q.trim() ? 0.6 : 1 }}>Cari</button>
        </div>
        <div style={{ overflowY: 'auto', marginTop: 12 }}>
          {loading && <div style={{ textAlign: 'center', color: MUTED, fontWeight: 700, padding: 24 }}>Mencari…</div>}
          {!loading && res && res.length === 0 && <div style={{ textAlign: 'center', color: MUTED, fontWeight: 700, padding: 24 }}>Tidak ada akun yang cocok.</div>}
          {!loading && res && res.map(({ uid, p, rel }) => (
            <div key={uid} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0' }}>
              <button onClick={() => router.push(`/user?uid=${uid}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, background: 'none', border: 0, padding: 0, color: '#fff', textAlign: 'left' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.photoURL || 'https://placehold.co/42/2A2931/fff?text=?'} alt="" referrerPolicy="no-referrer" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', background: '#2A2931', flex: '0 0 42px' }} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15, fontWeight: 800, letterSpacing: -0.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.displayName || 'User'}</span>
                  <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: MUTED }}>{formatShortId(p.shortId, uid)} · Lvl. {Number(p.level) || 1}</span>
                </span>
              </button>
              {rel === 'none' && <button disabled={busy === uid} onClick={() => add(uid)} style={{ height: 36, padding: '0 16px', borderRadius: 99, border: 0, background: BLUE, color: '#fff', fontSize: 14, fontWeight: 800, opacity: busy === uid ? 0.6 : 1 }}>Tambah</button>}
              {rel === 'sent' && <span style={{ color: MUTED, fontSize: 13, fontWeight: 700 }}>Terkirim</span>}
              {rel === 'received' && <span style={{ color: '#7DD3FC', fontSize: 13, fontWeight: 700 }}>Minta berteman</span>}
              {rel === 'friends' && <span style={{ color: '#4ADE80', fontSize: 13, fontWeight: 700 }}>Teman</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
