'use client';

import { useState } from 'react';

export default function AdminLogin() {
  const [username, setUsername] = useState('RISYADH');
  const [password, setPassword] = useState('RISADALFARISI');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) { setErr('Isi nama dan password dulu.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ username, password }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j?.error || 'Gagal masuk.'); setPassword(''); return; }
      window.location.replace('/admin');
    } catch { setErr('Koneksi bermasalah, coba lagi.'); }
    finally { setBusy(false); }
  };

  const input = 'w-full rounded-xl bg-white/10 px-3 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 placeholder:text-white/30 focus:ring-2 focus:ring-sky-400';

  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4 text-white">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
        <div className="mb-1 text-xl font-extrabold">Admin Komikita</div>
        <div className="mb-5 text-xs text-white/50">Khusus pengelola. Masuk dengan nama dan password admin.</div>
        <label className="mb-1 block text-xs font-bold text-white/70">Nama</label>
        <input className={input + ' mb-3'} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Nama admin" />
        <label className="mb-1 block text-xs font-bold text-white/70">Password</label>
        <div className="relative mb-3">
          <input className={input + ' pr-16'} type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="Password" />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-bold text-white/60">{show ? 'Sembunyi' : 'Lihat'}</button>
        </div>
        {err && <div className="mb-3 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">{err}</div>}
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-extrabold text-white disabled:opacity-60">{busy ? 'Memeriksa…' : 'Masuk'}</button>
      </form>
    </div>
  );
}
