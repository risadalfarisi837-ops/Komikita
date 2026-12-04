'use client';

import { useEffect, useState } from 'react';
import { getFirebase } from '@/lib/firebase-client';

type P = { uid: string; name: string; photo: string; online: boolean; lastSeen: number };

const DB_URL = 'https://komikita-11c46-default-rtdb.asia-southeast1.firebasedatabase.app';
const ago = (t: number) => {
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  return Math.floor(s / 86400) + ' hari lalu';
};

export default function AdminPage() {
  const [state, setState] = useState<'load' | 'deny' | 'ok'>('load');
  const [total, setTotal] = useState<number | null>(null);
  const [list, setList] = useState<P[]>([]);
  const [, tick] = useState(0);

  useEffect(() => {
    let alive = true;
    let off: (() => void) | null = null;
    let unAuth: (() => void) | null = null;
    const iv = setInterval(() => tick((n) => n + 1), 30000);
    (async () => {
      const { auth, db } = await getFirebase();
      unAuth = auth.onAuthStateChanged(async (u: any) => {
        if (!alive) return;
        if (!u) { setState('deny'); return; }
        const role = (await db.ref('users/' + u.uid + '/role').get()).val();
        if (role !== 'Developer') { setState('deny'); return; }
        setState('ok');
        try { // hitung total akun tanpa mengunduh semua data user
          const tok = await u.getIdToken();
          const r = await fetch(`${DB_URL}/users.json?shallow=true&auth=${tok}`);
          const j = await r.json();
          if (alive && j) setTotal(Object.keys(j).length);
        } catch {}
        const ref = db.ref('presence');
        const cb = (s: any) => {
          const v = s.val() || {};
          setList(Object.keys(v).map((k) => ({ uid: k, name: v[k].name || 'Tanpa nama', photo: v[k].photo || '', online: !!v[k].online, lastSeen: Number(v[k].lastSeen) || 0 })).sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeen - a.lastSeen));
        };
        ref.on('value', cb);
        off = () => ref.off('value', cb);
      });
    })();
    return () => { alive = false; clearInterval(iv); if (off) off(); if (unAuth) unAuth(); };
  }, []);

  if (state === 'load') return <div className="p-6 text-white/60">Memuat…</div>;
  if (state === 'deny') return <div className="p-6 text-white/60">Halaman ini khusus Developer.</div>;

  const now = Date.now();
  const live = (p: P) => p.online && now - p.lastSeen < 3 * 60 * 1000;
  const online = list.filter(live);
  const day = list.filter((p) => now - p.lastSeen < 86400000);

  const Card = ({ n, t }: { n: number | string; t: string }) => (
    <div className="flex-1 rounded-2xl bg-white/10 p-3 text-center"><div className="text-2xl font-extrabold">{n}</div><div className="text-[11px] text-white/60">{t}</div></div>
  );

  return (
    <div className="p-4 text-white">
      <h1 className="mb-3 text-lg font-extrabold">Dashboard Developer</h1>
      <div className="mb-4 flex gap-2">
        <Card n={total ?? '…'} t="Total akun terdaftar" />
        <Card n={online.length} t="Online sekarang" />
        <Card n={day.length} t="Aktif 24 jam" />
      </div>
      <div className="mb-2 text-sm font-bold">Daftar pengguna</div>
      <div className="flex flex-col gap-2">
        {list.length === 0 && <div className="text-sm text-white/50">Belum ada data. Data muncul setelah user membuka web dalam keadaan login.</div>}
        {list.map((p) => (
          <div key={p.uid} className="flex items-center gap-3 rounded-xl bg-white/5 p-2">
            {p.photo ? <img src={p.photo} alt="" className="h-9 w-9 rounded-full object-cover" /> : <div className="h-9 w-9 rounded-full bg-white/10" />}
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{p.name}</div><div className="text-[11px] text-white/50">{live(p) ? 'Online' : p.lastSeen ? ago(p.lastSeen) : '-'}</div></div>
            <span className={'h-2.5 w-2.5 rounded-full ' + (live(p) ? 'bg-green-400' : 'bg-white/20')} />
          </div>
        ))}
      </div>
    </div>
  );
}
