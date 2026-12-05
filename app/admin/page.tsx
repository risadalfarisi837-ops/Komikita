'use client';

import { useCallback, useEffect, useState } from 'react';

// ───────── util ─────────
async function api<T = any>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' }, cache: 'no-store', credentials: 'same-origin' });
  if (r.status === 401) { window.location.replace('/admin/login'); throw new Error('Sesi habis, login lagi'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error || 'Permintaan gagal');
  return j as T;
}
const post = (url: string, body: unknown) => api(url, { method: 'POST', body: JSON.stringify(body) });
const nf = (n: number) => Number(n || 0).toLocaleString('id-ID');
const rp = (n: number) => 'Rp ' + nf(n);
const ago = (t: number) => {
  if (!t) return '-';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  return Math.floor(s / 86400) + ' hari lalu';
};
const dt = (t: number) => (t ? new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-');
const ROLES = ['Member', 'Komikita Premium', 'Wibu Premium', 'Streamer', 'Teman', 'Admin', 'Developer'];

type U = { uid: string; name: string; photo: string; role: string; level: number; gems: number; crystal: number; premiumUntil: number; shortId: number | string | null; joinedAt: number; menit: number; rods: number };
type A = { email: string; disabled: boolean; created: number; lastSignIn: number; providers: string[] } | null;

// ───────── potongan UI kecil ─────────
const card = 'rounded-2xl bg-gradient-to-b from-white/[0.08] to-white/[0.03] ring-1 ring-white/10 shadow-lg shadow-black/30';
const inp = 'rounded-xl bg-black/30 px-3 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-white/30 focus:ring-2 focus:ring-sky-400';
const btn = 'rounded-xl px-3 py-2 text-xs font-extrabold transition active:scale-95 disabled:opacity-50';

function Stat({ n, t, tone }: { n: string | number; t: string; tone?: string }) {
  return (
    <div className={card + ' relative overflow-hidden p-3.5'}>
      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-sky-400/70 to-transparent" />
      <div className={'text-2xl font-extrabold tracking-tight ' + (tone || '')}>{n}</div>
      <div className="mt-0.5 text-[11px] font-semibold leading-snug text-white/50">{t}</div>
    </div>
  );
}
function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 px-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white/40">{children}</div>;
}
function Avatar({ src, size = 36 }: { src: string; size?: number }) {
  return src ? <img src={src} alt="" style={{ width: size, height: size }} className="shrink-0 rounded-full object-cover" /> : <div style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white/10" />;
}
function Bars({ labels, values, fmt, color }: { labels: string[]; values: number[]; fmt: (n: number) => string; color: string }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-28 items-end gap-1.5">
      {values.map((v, i) => (
        <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
          <div className="text-[9px] text-white/60">{v ? fmt(v) : ''}</div>
          <div className={'w-full rounded-t-md ' + color} style={{ height: Math.max(3, (v / max) * 72) }} />
          <div className="text-[9px] text-white/40">{labels[i].slice(5)}</div>
        </div>
      ))}
    </div>
  );
}
function StatusPill({ s }: { s: string }) {
  const c = s === 'paid' ? 'bg-green-500/20 text-green-300' : s === 'pending' ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-300';
  return <span className={'rounded-full px-2 py-0.5 text-[10px] font-bold ' + c}>{s === 'paid' ? 'Lunas' : s === 'pending' ? 'Menunggu' : s === 'failed' ? 'Gagal' : s}</span>;
}

// ───────── Ringkasan ─────────
function Overview({ onOpenUser }: { onOpenUser: (uid: string) => void }) {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  const load = useCallback(async () => { try { setD(await api('/api/admin/stats')); setErr(''); } catch (e: any) { setErr(e.message); } }, []);
  useEffect(() => { load(); const iv = setInterval(load, 30000); return () => clearInterval(iv); }, [load]);
  if (err && !d) return <div className="text-sm text-red-300">{err}</div>;
  if (!d) return <div className="text-sm text-white/50">Memuat…</div>;
  const t = d.totals, r = d.revenue;
  const now = Date.now();
  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle>Pengguna</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={nf(t.akun)} t="Total akun" />
          <Stat n={nf(t.online)} t="Online sekarang" tone="text-green-300" />
          <Stat n={nf(t.aktif24)} t="Aktif 24 jam" />
          <Stat n={nf(t.baru7)} t={`Akun baru 7 hari (${nf(t.baru24)} hari ini)`} />
        </div>
      </div>
      <div>
        <SectionTitle>Pendapatan</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={rp(r.today)} t="Hari ini" tone="text-amber-300" />
          <Stat n={rp(r.d7)} t="7 hari" />
          <Stat n={rp(r.d30)} t="30 hari" />
          <Stat n={rp(r.all)} t="Total (2000 pesanan terakhir)" />
        </div>
      </div>
      <div>
        <SectionTitle>Pesanan dan lainnya</SectionTitle>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat n={nf(t.pending)} t="Pesanan menunggu" tone={t.pending ? 'text-amber-300' : ''} />
          <Stat n={nf(r.paid)} t="Pesanan lunas" tone="text-green-300" />
          <Stat n={nf(t.clan)} t="Clan" />
          <Stat n={nf(t.diblokir)} t="Akun diblokir" tone={t.diblokir ? 'text-red-300' : ''} />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={card + ' p-3'}><div className="mb-2 text-sm font-bold">Akun baru per hari</div><Bars labels={d.series.labels} values={d.series.signups} fmt={nf} color="bg-sky-400" /></div>
        <div className={card + ' p-3'}><div className="mb-2 text-sm font-bold">Pendapatan per hari</div><Bars labels={d.series.labels} values={d.series.revenue} fmt={(n) => (n >= 1000 ? Math.round(n / 1000) + 'rb' : String(n))} color="bg-amber-400" /></div>
      </div>
      <div className={card + ' p-3'}>
        <div className="mb-2 text-sm font-bold">Pendapatan per jenis</div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-white/10 px-2 py-1">Top up: {rp(r.kinds.topup || 0)}</span>
          <span className="rounded-lg bg-white/10 px-2 py-1">Promo: {rp(r.kinds.promo || 0)}</span>
          <span className="rounded-lg bg-white/10 px-2 py-1">Premium: {rp(r.kinds.premium || 0)}</span>
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm font-bold">Aktivitas pengguna (ketuk untuk kelola)</div>
        <div className="flex flex-col gap-2">
          {d.presence.length === 0 && <div className="text-sm text-white/50">Belum ada data.</div>}
          {d.presence.map((p: any) => {
            const live = p.online && now - p.lastSeen < 180000;
            return (
              <button key={p.uid} onClick={() => onOpenUser(p.uid)} className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5 text-left ring-1 ring-white/5 transition hover:bg-white/10 active:scale-[0.99]">
                <Avatar src={p.photo} />
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{p.name}</div><div className="text-[11px] text-white/50">{live ? 'Online' : ago(p.lastSeen)}</div></div>
                <span className={'h-2.5 w-2.5 rounded-full ' + (live ? 'bg-green-400' : 'bg-white/20')} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ───────── Detail pengguna (jendela) ─────────
function Adjust({ label, uid, field, onDone }: { label: string; uid: string; field: 'gems' | 'crystal'; onDone: (r: any, m: string) => void }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async (sign: 1 | -1) => {
    const n = Math.trunc(Number(v));
    if (!n || n < 0) { alert('Isi jumlah angka positif.'); return; }
    if (!confirm(`${sign > 0 ? 'Tambah' : 'Kurangi'} ${nf(n)} ${label}?`)) return;
    setBusy(true);
    try { onDone(await post('/api/admin/users', { uid, action: field, delta: sign * n }), `${label} diperbarui`); setV(''); } catch (e: any) { alert(e.message); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2">
      <input className={inp + ' w-28'} inputMode="numeric" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} placeholder={label} />
      <button disabled={busy} onClick={() => go(1)} className={btn + ' bg-green-500/80'}>Tambah</button>
      <button disabled={busy} onClick={() => go(-1)} className={btn + ' bg-red-500/70'}>Kurangi</button>
    </div>
  );
}

function UserModal({ uid, onClose, onChanged }: { uid: string; onClose: () => void; onChanged: () => void }) {
  const [u, setU] = useState<U | null>(null);
  const [a, setA] = useState<A>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [role, setRole] = useState('Member');
  const [days, setDays] = useState('30');
  const [mj, setMj] = useState('');
  const [mi, setMi] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    api('/api/admin/users?uid=' + encodeURIComponent(uid)).then((r: any) => { if (alive) { setU(r.user); setA(r.auth); setRole(r.user.role); } }).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [uid]);

  const apply = (r: any, m: string) => { if (r?.user) { setU(r.user); setA(r.auth); setRole(r.user.role); } setMsg(m); onChanged(); };
  const run = async (body: Record<string, unknown>, okMsg: string, ask?: string) => {
    if (ask && !confirm(ask)) return;
    setBusy(true); setMsg('');
    try { apply(await post('/api/admin/users', { uid, ...body }), okMsg); } catch (e: any) { alert(e.message); } finally { setBusy(false); }
  };

  const Row = ({ k, v }: { k: string; v: string }) => <div className="rounded-lg bg-white/5 px-2 py-1.5"><div className="text-[10px] text-white/45">{k}</div><div className="truncate text-xs font-bold">{v}</div></div>;
  const prem = u && u.premiumUntil > Date.now() ? dt(u.premiumUntil) : '-';

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 sm:items-center" onClick={onClose}>
      <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-[#14161c] p-4 text-white ring-1 ring-white/10 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-extrabold">Kelola pengguna</div>
          <button onClick={onClose} className="rounded-lg bg-white/10 px-3 py-1 text-xs font-bold">Tutup</button>
        </div>
        {err && <div className="text-sm text-red-300">{err}</div>}
        {!u && !err && <div className="text-sm text-white/50">Memuat…</div>}
        {u && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Avatar src={u.photo} size={52} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-extrabold">{u.name || 'Tanpa nama'} {a?.disabled && <span className="ml-1 rounded-full bg-red-500/25 px-2 py-0.5 text-[10px] text-red-300">DIBLOKIR</span>}</div>
                <div className="truncate text-[11px] text-white/50">{u.shortId != null ? '#' + String(u.shortId).padStart(4, '0') + ' · ' : ''}{u.uid}</div>
                {a?.email && <div className="truncate text-[11px] text-white/50">{a.email}</div>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Row k="Role" v={u.role} /><Row k="Level" v={nf(u.level)} /><Row k="Gems" v={nf(u.gems)} />
              <Row k="Crystal" v={nf(u.crystal)} /><Row k="Premium sampai" v={prem} /><Row k="Joran dimiliki" v={nf(u.rods)} />
              <Row k="Daftar" v={dt(a?.created || u.joinedAt)} /><Row k="Login terakhir" v={dt(a?.lastSignIn || 0)} /><Row k="Menit menonton" v={nf(u.menit)} />
            </div>
            {msg && <div className="rounded-xl bg-green-500/15 px-3 py-2 text-xs text-green-300">{msg}</div>}

            <div>
              <div className="mb-1 text-xs font-bold text-white/70">Role</div>
              <div className="flex gap-2">
                <select className={inp + ' flex-1'} value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r} value={r} className="bg-[#14161c]">{r}</option>)}</select>
                <button disabled={busy || role === u.role} onClick={() => run({ action: 'role', role }, 'Role diperbarui', `Ubah role jadi ${role}?`)} className={btn + ' bg-sky-500'}>Simpan</button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="text-xs font-bold text-white/70">Saldo</div>
              <Adjust label="Gems" uid={uid} field="gems" onDone={apply} />
              <Adjust label="Crystal" uid={uid} field="crystal" onDone={apply} />
            </div>

            <div>
              <div className="mb-1 text-xs font-bold text-white/70">Premium</div>
              <div className="flex flex-wrap items-center gap-2">
                <input className={inp + ' w-20'} inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} />
                <span className="text-xs text-white/50">hari</span>
                <button disabled={busy} onClick={() => run({ action: 'premium', days: Number(days) }, 'Premium diberikan', `Beri/perpanjang Premium ${days} hari?`)} className={btn + ' bg-amber-500 text-black'}>Beri / perpanjang</button>
                <button disabled={busy} onClick={() => run({ action: 'premiumOff' }, 'Premium dicabut', 'Cabut Premium akun ini?')} className={btn + ' bg-white/10'}>Cabut</button>
              </div>
            </div>

            <div>
              <div className="mb-1 text-xs font-bold text-white/70">Kirim pesan ke Notifikasi pengguna</div>
              <input className={inp + ' mb-2 w-full'} value={mj} onChange={(e) => setMj(e.target.value)} maxLength={80} placeholder="Judul (opsional)" />
              <textarea className={inp + ' mb-2 w-full'} rows={3} value={mi} onChange={(e) => setMi(e.target.value)} maxLength={500} placeholder="Isi pesan" />
              <button disabled={busy || !mi.trim()} onClick={async () => { await run({ action: 'message', judul: mj, isi: mi }, 'Pesan terkirim'); setMi(''); setMj(''); }} className={btn + ' bg-sky-500'}>Kirim pesan</button>
            </div>

            <div className="border-t border-white/10 pt-3">
              {a?.disabled
                ? <button disabled={busy} onClick={() => run({ action: 'enable' }, 'Blokir dibuka', 'Buka blokir akun ini?')} className={btn + ' bg-green-500/80'}>Buka blokir akun</button>
                : <button disabled={busy} onClick={() => run({ action: 'disable' }, 'Akun diblokir', 'Blokir akun ini? Dia tidak bisa login lagi sampai kamu buka blokirnya.')} className={btn + ' bg-red-500/80'}>Blokir akun</button>}
              <div className="mt-1 text-[10px] text-white/40">Akun yang sedang terbuka bisa tetap jalan sampai sesinya habis (maks. sekitar 1 jam).</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ───────── Pengguna ─────────
function Users({ open }: { open: (uid: string) => void }) {
  const [q, setQ] = useState('');
  const [list, setList] = useState<U[] | null>(null);
  const [err, setErr] = useState('');
  const search = useCallback(async (term: string) => {
    setList(null); setErr('');
    try { setList((await api('/api/admin/users?q=' + encodeURIComponent(term))).users); } catch (e: any) { setErr(e.message); setList([]); }
  }, []);
  useEffect(() => { search(''); }, [search]);
  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); search(q.trim()); }} className="mb-3 flex gap-2">
        <input className={inp + ' min-w-0 flex-1'} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, #ID, email, atau UID" />
        <button type="submit" className={btn + ' bg-sky-500'}>Cari</button>
      </form>
      {err && <div className="mb-2 text-sm text-red-300">{err}</div>}
      {!list && <div className="text-sm text-white/50">Memuat…</div>}
      {list && list.length === 0 && !err && <div className="text-sm text-white/50">Tidak ada hasil.</div>}
      <div className="flex flex-col gap-2">
        {list?.map((u) => (
          <button key={u.uid} onClick={() => open(u.uid)} className="flex items-center gap-3 rounded-xl bg-white/5 p-2.5 text-left ring-1 ring-white/5 transition hover:bg-white/10 active:scale-[0.99]">
            <Avatar src={u.photo} size={40} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">{u.name || 'Tanpa nama'}</div>
              <div className="truncate text-[11px] text-white/50">{u.role} · {nf(u.gems)} Gems · {nf(u.crystal)} Crystal</div>
            </div>
            {u.premiumUntil > Date.now() && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">Premium</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

// ───────── Transaksi ─────────
function Orders({ open }: { open: (uid: string) => void }) {
  const [rows, setRows] = useState<any[] | null>(null);
  const [can, setCan] = useState(false);
  const [f, setF] = useState('all');
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState('');
  const load = useCallback(async () => { try { const r = await api('/api/admin/orders'); setRows(r.rows); setCan(r.canRecheck); setErr(''); } catch (e: any) { setErr(e.message); setRows([]); } }, []);
  useEffect(() => { load(); }, [load]);
  const recheck = async (id: string) => {
    setBusyId(id);
    try { const r: any = await post('/api/admin/orders', { id }); alert(r.status === 'paid' ? 'Sudah lunas, saldo dimasukkan.' : r.status === 'failed' ? 'Pembayaran gagal/kedaluwarsa.' : 'Midtrans belum mencatat pembayaran.' + (r.note ? ' (' + r.note + ')' : '')); await load(); } catch (e: any) { alert(e.message); } finally { setBusyId(''); }
  };
  const shown = (rows || []).filter((o) => (f === 'all' || o.status === f) && (!q.trim() || (o.name + ' ' + o.id + ' ' + o.label).toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <select className={inp} value={f} onChange={(e) => setF(e.target.value)}>
          <option value="all" className="bg-[#14161c]">Semua</option><option value="paid" className="bg-[#14161c]">Lunas</option><option value="pending" className="bg-[#14161c]">Menunggu</option><option value="failed" className="bg-[#14161c]">Gagal</option>
        </select>
        <input className={inp + ' min-w-0 flex-1'} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama / order / paket" />
        <button onClick={load} className={btn + ' bg-white/10'}>Muat ulang</button>
      </div>
      {err && <div className="mb-2 text-sm text-red-300">{err}</div>}
      {!rows && <div className="text-sm text-white/50">Memuat…</div>}
      {rows && shown.length === 0 && !err && <div className="text-sm text-white/50">Tidak ada pesanan.</div>}
      <div className="flex flex-col gap-2">
        {shown.map((o) => (
          <div key={o.id} className="rounded-xl bg-white/5 p-3">
            <div className="flex items-center justify-between gap-2">
              <button onClick={() => o.uid && open(o.uid)} className="min-w-0 truncate text-left text-sm font-bold">{o.name || 'Tanpa nama'}</button>
              <StatusPill s={o.status} />
            </div>
            <div className="mt-0.5 text-xs text-white/70">{o.label} · {rp(o.rupiah)}</div>
            <div className="mt-0.5 text-[10px] text-white/40">{dt(o.createdAt)}{o.paidAt ? ' · lunas ' + dt(o.paidAt) : ''} · {o.id}</div>
            {o.status === 'pending' && can && <button disabled={busyId === o.id} onClick={() => recheck(o.id)} className={btn + ' mt-2 bg-sky-500'}>{busyId === o.id ? 'Mengecek…' : 'Cek ulang ke Midtrans'}</button>}
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────── Pengumuman ─────────
function Announcements() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [judul, setJudul] = useState('');
  const [isi, setIsi] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(async () => { try { setRows((await api('/api/admin/announcements')).rows); setErr(''); } catch (e: any) { setErr(e.message); setRows([]); } }, []);
  useEffect(() => { load(); }, [load]);
  const send = async () => {
    if (!isi.trim()) { alert('Isi pengumuman belum diisi.'); return; }
    if (!confirm('Kirim pengumuman ini ke semua pengguna (termasuk notifikasi push)?')) return;
    setBusy(true);
    try { const r: any = await post('/api/admin/announcements', { judul, isi }); alert(r.push?.error ? 'Pengumuman tersimpan, tapi push gagal dikirim.' : `Terkirim. Push masuk ke ${r.push?.sent ?? 0} perangkat.`); setJudul(''); setIsi(''); await load(); } catch (e: any) { alert(e.message); } finally { setBusy(false); }
  };
  const del = async (id: string) => {
    if (!confirm('Hapus pengumuman ini?')) return;
    try { await api('/api/admin/announcements?id=' + encodeURIComponent(id), { method: 'DELETE' }); await load(); } catch (e: any) { alert(e.message); }
  };
  return (
    <div>
      <div className={card + ' mb-4 p-3'}>
        <div className="mb-2 text-sm font-bold">Pengumuman baru</div>
        <input className={inp + ' mb-2 w-full'} value={judul} onChange={(e) => setJudul(e.target.value)} maxLength={100} placeholder="Judul (opsional)" />
        <textarea className={inp + ' mb-2 w-full'} rows={4} value={isi} onChange={(e) => setIsi(e.target.value)} maxLength={1000} placeholder="Isi pengumuman" />
        <button disabled={busy} onClick={send} className={btn + ' bg-sky-500'}>{busy ? 'Mengirim…' : 'Kirim pengumuman'}</button>
        <div className="mt-1 text-[10px] text-white/40">Tampil di Profil semua pengguna dan dikirim sebagai push ke yang menyalakan "Berita dan info". Gambar bisa ditambah lewat Profil.</div>
      </div>
      {err && <div className="mb-2 text-sm text-red-300">{err}</div>}
      {!rows && <div className="text-sm text-white/50">Memuat…</div>}
      <div className="flex flex-col gap-2">
        {rows?.map((p) => (
          <div key={p.id} className="rounded-xl bg-white/5 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="truncate text-sm font-bold">{p.judul || '(tanpa judul)'}</div><div className="text-[10px] text-white/40">{dt(p.waktu)}{p.hasImage ? ' · ada gambar' : ''}</div></div>
              <button onClick={() => del(p.id)} className={btn + ' bg-red-500/70'}>Hapus</button>
            </div>
            <div className="mt-1 whitespace-pre-wrap break-words text-xs text-white/70">{p.isi}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────── Clan ─────────
function Clans() {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/api/admin/clans').then(setD).catch((e) => { setErr(e.message); setD({ total: 0, rows: [] }); }); }, []);
  if (!d) return <div className="text-sm text-white/50">Memuat…</div>;
  const mode = (j: string) => (j === 'invite' ? 'Persetujuan' : j === 'closed' ? 'Undangan' : 'Terbuka');
  return (
    <div>
      {err && <div className="mb-2 text-sm text-red-300">{err}</div>}
      <div className="mb-2 text-xs text-white/50">{nf(d.total)} clan (menampilkan 100 teratas menurut XP)</div>
      <div className="flex flex-col gap-2">
        {d.rows.map((c: any, i: number) => (
          <div key={c.id} className="rounded-xl bg-white/5 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 truncate text-sm font-bold">{i + 1}. {c.name} {c.tag && <span className="text-white/50">[{c.tag}]</span>}</div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px]">{mode(c.join)}</span>
            </div>
            <div className="mt-0.5 text-xs text-white/70">{nf(c.members)} anggota · {nf(c.xp)} XP · kas {nf(c.treasury)}</div>
            <div className="text-[10px] text-white/40">Ketua: {c.ownerName || c.owner.slice(0, 8) || '-'} · dibuat {dt(c.createdAt)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────── Log ─────────
function Logs() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api('/api/admin/logs').then((r) => setRows(r.rows)).catch((e) => { setErr(e.message); setRows([]); }); }, []);
  if (!rows) return <div className="text-sm text-white/50">Memuat…</div>;
  return (
    <div className="flex flex-col gap-2">
      {err && <div className="text-sm text-red-300">{err}</div>}
      {rows.length === 0 && !err && <div className="text-sm text-white/50">Belum ada aktivitas tercatat.</div>}
      {rows.map((r) => (
        <div key={r.id} className="rounded-xl bg-white/5 p-2 text-xs">
          <div className="flex justify-between gap-2"><span className="font-bold">{r.a}</span><span className="text-white/40">{dt(r.t)}</span></div>
          <div className="break-words text-white/70">{r.d}</div>
          <div className="text-[10px] text-white/40">oleh {r.u}</div>
        </div>
      ))}
    </div>
  );
}

// ───────── Halaman utama ─────────
const TABS = [
  { k: 'ringkasan', t: 'Ringkasan', i: '📊' },
  { k: 'pengguna', t: 'Pengguna', i: '👥' },
  { k: 'transaksi', t: 'Transaksi', i: '💳' },
  { k: 'pengumuman', t: 'Pengumuman', i: '📣' },
  { k: 'clan', t: 'Clan', i: '🛡️' },
  { k: 'log', t: 'Log', i: '📜' },
] as const;
type Tab = (typeof TABS)[number]['k'];

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>('ringkasan');
  const [who, setWho] = useState('');
  const [uid, setUid] = useState('');
  const [bump, setBump] = useState(0);

  useEffect(() => { api('/api/admin/stats').then((r: any) => setWho(r.user)).catch(() => {}); }, []);

  const logout = async () => {
    try { await post('/api/admin/logout', {}); } catch { /* tetap keluar */ }
    window.location.replace('/admin/login');
  };

  return (
    <div className="min-h-[100dvh] bg-[radial-gradient(900px_420px_at_50%_-80px,rgba(14,165,233,0.20),transparent)]">
    <div className="mx-auto max-w-3xl px-4 pb-20 text-white">
      <div className="sticky top-0 z-20 -mx-4 mb-4 border-b border-white/5 bg-[#0d0f17]/85 px-4 pb-3 pt-3 backdrop-blur">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500 text-sm font-black">K</div>
            <div>
              <h1 className="bg-gradient-to-r from-sky-300 to-indigo-300 bg-clip-text text-base font-extrabold leading-tight text-transparent">Dashboard Admin</h1>
              {who && <div className="text-[11px] text-white/50">Masuk sebagai {who}</div>}
            </div>
          </div>
          <button onClick={logout} className={btn + ' bg-white/10 hover:bg-white/15'}>Keluar</button>
        </div>
        <div className="flex gap-1.5 overflow-x-auto">
          {TABS.map((x) => (
            <button key={x.k} onClick={() => setTab(x.k)} className={'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition active:scale-95 ' + (tab === x.k ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30' : 'bg-white/10 text-white/70 hover:bg-white/15')}>{x.i} {x.t}</button>
          ))}
        </div>
      </div>
      {tab === 'ringkasan' && <Overview onOpenUser={setUid} />}
      {tab === 'pengguna' && <Users key={bump} open={setUid} />}
      {tab === 'transaksi' && <Orders open={setUid} />}
      {tab === 'pengumuman' && <Announcements />}
      {tab === 'clan' && <Clans />}
      {tab === 'log' && <Logs />}
      {uid && <UserModal uid={uid} onClose={() => setUid('')} onChanged={() => setBump((n) => n + 1)} />}
    </div>
    </div>
  );
}
