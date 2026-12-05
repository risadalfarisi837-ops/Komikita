'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';

const BG = '#1B1A20', CARD = '#26252C', MUTED = '#A9A7B8', RED = '#E5252A', BLUE = '#2F6BFF', GOLD = '#F5C242';

type Item = { title: string; link: string; thumb: string; chapter?: string; time?: string; type?: string; score?: string; status?: string };
type Tab = 'semua' | 'manhwa' | 'manga' | 'manhua';
const TABS: { k: Tab; label: string; path: string }[] = [
  { k: 'semua', label: 'Semua', path: '/daftar-manga/?orderby=update' },
  { k: 'manhwa', label: 'Manhwa', path: '/type/manhwa/?orderby=update' },
  { k: 'manga', label: 'Manga', path: '/type/manga/?orderby=update' },
  { k: 'manhua', label: 'Manhua', path: '/type/manhua/?orderby=update' },
];
const TYPE_COLOR: Record<string, string> = { manhwa: '#2FA36B', manga: BLUE, manhua: '#B5651D' };
const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, agt: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };

// Teks waktu ("5 menit lalu", "Today", "8 Okt 2026") -> umur dalam menit (Infinity kalau tidak terbaca)
function ageMin(t?: string): number {
  const s = (t || '').trim();
  if (!s) return Infinity;
  if (/^(today|hari ini)$/i.test(s)) return 12 * 60;
  if (/^(yesterday|kemarin)$/i.test(s)) return 36 * 60;
  const rel = s.match(/^(\d+)\s+([A-Za-z]+)/);
  if (rel) {
    const n = Number(rel[1]), u = rel[2].toLowerCase();
    const m = /^(menit|minute)/.test(u) ? 1 : /^(jam|hour)/.test(u) ? 60 : /^(hari|day)/.test(u) ? 1440 : /^(minggu|week)/.test(u) ? 10080 : /^(bulan|month)/.test(u) ? 43200 : /^(tahun|year)/.test(u) ? 525600 : 0;
    if (m) return n * m;
  }
  const abs = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(20\d{2})$/);
  if (abs) {
    const mon = MONTHS[abs[2].slice(0, 3).toLowerCase()];
    if (mon !== undefined) return Math.max(0, (Date.now() - new Date(Number(abs[3]), mon, Number(abs[1]), 12).getTime()) / 60000);
  }
  return Infinity;
}
const BUCKETS = [
  { k: 'baru', label: 'Baru saja', max: 60 },
  { k: 'hari', label: 'Hari ini', max: 1440 },
  { k: 'kemarin', label: 'Kemarin', max: 2880 },
  { k: 'minggu', label: 'Minggu ini', max: 10080 },
  { k: 'lama', label: 'Lebih lama', max: Infinity },
];
const bucketOf = (m: number) => BUCKETS.find((b) => m < b.max) || BUCKETS[BUCKETS.length - 1];
const shortTime = (t?: string) => (t || '').replace(/\s*(menit|minutes?)\s+(lalu|ago)/i, ' mnt lalu').replace(/\s*(jam|hours?)\s+(lalu|ago)/i, ' jam lalu').replace(/^today$/i, 'Hari ini').replace(/^yesterday$/i, 'Kemarin');
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

export default function UpdatePage() {
  const [tab, setTab] = useState<Tab>('semua');
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const load = useCallback(async (t: Tab, p: number, append: boolean) => {
    const id = ++reqId.current;
    setLoading(true); setError('');
    try {
      const path = TABS.find((x) => x.k === t)!.path + (p > 1 ? '&page=' + p : '');
      const r = await fetch('/api/manga/browse?path=' + encodeURIComponent(path), { cache: 'no-store' });
      const j = await r.json();
      if (id !== reqId.current) return;
      if (!j.success) throw new Error(j.message || 'Gagal memuat update');
      const got: Item[] = j.data?.items || [];
      setItems((prev) => {
        const base = append ? prev : [];
        const seen = new Set(base.map((x) => x.link));
        return [...base, ...got.filter((x) => !seen.has(x.link))];
      });
      setHasMore(!!j.data?.hasMore);
      setPage(p);
    } catch (e: any) {
      if (id === reqId.current) setError(e?.message || 'Gagal memuat update');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => { setItems([]); load(tab, 1, false); }, [tab, load]);

  const rows = useMemo(() => items.map((m) => ({ m, age: ageMin(m.time) })), [items]);
  const groups = useMemo(() => {
    const out: { k: string; label: string; rows: typeof rows }[] = [];
    BUCKETS.forEach((b) => {
      const r = rows.filter((x) => bucketOf(x.age).k === b.k).sort((a, c) => a.age - c.age);
      if (r.length) out.push({ k: b.k, label: b.label, rows: r });
    });
    return out;
  }, [rows]);
  const todayCount = rows.filter((x) => x.age < 1440).length;
  const now = new Date();
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  return (
    <div style={{ background: BG, color: '#fff', minHeight: '100vh', padding: '18px 18px 130px' }}>
      <style>{`a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}`}</style>

      <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: -1 }}>Update Terbaru</h1>
      <div style={{ marginTop: 6, fontSize: 14.5, fontWeight: 600, color: MUTED }}>
        {HARI[now.getDay()]}, {now.getDate()} {BLN[now.getMonth()]}
        {!loading || items.length > 0 ? <> <span style={{ color: GOLD }}>•</span> <b style={{ color: GOLD }}>{todayCount} komik update hari ini</b></> : null}
      </div>

      {/* filter tipe */}
      <div style={{ display: 'flex', gap: 10, marginTop: 18, overflowX: 'auto', paddingBottom: 4 }}>
        {TABS.map((t) => {
          const on = tab === t.k;
          return (
            <button key={t.k} onClick={() => setTab(t.k)} style={{ flex: '0 0 auto', border: 0, borderRadius: 18, padding: '12px 22px', fontSize: 14.5, fontWeight: 800, background: on ? '#fff' : CARD, color: on ? '#111' : MUTED, transition: 'background .2s' }}>
              {t.label}
            </button>
          );
        })}
      </div>

      {error && items.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: 90, color: MUTED, fontWeight: 700, lineHeight: 1.6 }}>
          {error}<br />
          <button onClick={() => load(tab, 1, false)} style={{ marginTop: 14, border: 0, borderRadius: 99, padding: '10px 22px', background: BLUE, color: '#fff', fontWeight: 800, fontSize: 14 }}>Coba lagi</button>
        </div>
      )}

      {loading && items.length === 0 && !error && (
        <div style={{ marginTop: 26, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[0, 1, 2, 3].map((i) => <div key={i} style={{ height: 118, borderRadius: 22, background: CARD, opacity: 0.6 }} />)}
        </div>
      )}

      {groups.map((g) => (
        <div key={g.k}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '28px 0 14px' }}>
            <span style={{ fontSize: 19, fontWeight: 800, letterSpacing: -0.4 }}>{g.label}</span>
            <span style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.1)' }} />
            <span style={{ fontSize: 13.5, fontWeight: 600, color: MUTED }}>{g.rows.length} komik</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {g.rows.map(({ m }) => {
              const tp = (m.type || 'Manga').toLowerCase();
              const hasScore = m.score && m.score !== 'N/A';
              return (
                <Link key={m.link} href={'/manga?url=' + encodeURIComponent(m.link)} style={{ display: 'flex', gap: 14, background: CARD, borderRadius: 22, padding: 12, border: '1px solid rgba(255,255,255,.06)' }}>
                  <div style={{ position: 'relative', flex: '0 0 78px', width: 78, height: 108, borderRadius: 14, overflow: 'hidden', background: '#2E2D37' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img decoding="async" loading="lazy" src={m.thumb} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '2px 0' }}>
                    <div style={{ fontSize: 16.5, fontWeight: 800, letterSpacing: -0.4, lineHeight: 1.25, ...clamp2 }}>{m.title}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                      {m.chapter && <span style={{ background: '#3A3944', borderRadius: 99, padding: '6px 13px', fontSize: 13, fontWeight: 800 }}>{m.chapter.replace(/^Chapter/i, 'Ch')}</span>}
                      {m.time && <span style={{ background: '#131318', borderRadius: 99, padding: '6px 13px', fontSize: 13, fontWeight: 700, color: MUTED }}>{shortTime(m.time)}</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, fontSize: 13, fontWeight: 700 }}>
                      <span style={{ color: TYPE_COLOR[tp] || BLUE, textTransform: 'capitalize' }}>{tp}</span>
                      {hasScore && <span style={{ color: GOLD }}>★ {m.score}</span>}
                      {m.status && <span style={{ color: MUTED }}>{m.status}</span>}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      ))}

      {!loading && !error && items.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: 120, color: MUTED, fontWeight: 700 }}>Belum ada update.</div>
      )}

      {hasMore && items.length > 0 && (
        <button onClick={() => load(tab, page + 1, true)} disabled={loading} style={{ display: 'block', margin: '28px auto 0', border: 0, borderRadius: 99, padding: '13px 30px', background: CARD, color: '#fff', fontWeight: 800, fontSize: 14.5, opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Memuat…' : 'Muat lebih banyak'}
        </button>
      )}
    </div>
  );
}
