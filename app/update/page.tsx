'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { LG, LG_ON, lgTint } from '@/lib/glass';

// Ukuran UI disamakan dengan layar Jadwal Tayang (screenshot 1080px ≈ 393dp, 1dp = 2.75px).
const CHIP = 'rgba(255,255,255,.1)', MUTED = '#A9A7B8', GOLD = '#F5C242';

type Item = { title: string; link: string; thumb: string; chapter?: string; time?: string; type?: string; score?: string; status?: string };
type Tab = 'semua' | 'manhwa' | 'manga' | 'manhua';
const TABS: { k: Tab; label: string; path: string }[] = [
  { k: 'semua', label: 'Semua', path: '/daftar-manga/?orderby=update' },
  { k: 'manhwa', label: 'Manhwa', path: '/type/manhwa/?orderby=update' },
  { k: 'manga', label: 'Manga', path: '/type/manga/?orderby=update' },
  { k: 'manhua', label: 'Manhua', path: '/type/manhua/?orderby=update' },
];
const TYPE_COLOR: Record<string, string> = { manhwa: '#3DBE84', manga: '#5B8CFF', manhua: '#E08A3C' };
const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, mei: 4, may: 4, jun: 5, jul: 6, agu: 7, agt: 7, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, des: 11, dec: 11 };
const DAY_SHORT = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];
const DAY_LONG = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const MON_LONG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const MON_S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MAX_AUTO_PAGES = 5;

// Teks waktu ("5 menit lalu", "Today", "8 Okt 2026") -> umur dalam menit (Infinity kalau tidak terbaca)
function ageMin(t?: string): number {
  const s = (t || '').trim();
  if (!s) return Infinity;
  if (/^(today|hari ini)$/i.test(s)) return 6 * 60;
  if (/^(yesterday|kemarin)$/i.test(s)) return 30 * 60;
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
// Label singkat di kolom kiri timeline
function leftLabel(t?: string): string {
  const s = (t || '').trim();
  if (/^(today|hari ini)$/i.test(s)) return 'Hari ini';
  if (/^(yesterday|kemarin)$/i.test(s)) return 'Kemarin';
  const rel = s.match(/^(\d+)\s+([A-Za-z]+)/);
  if (rel && !/^\d{1,2}\s+[A-Za-z]{3,}\s+20\d{2}$/.test(s)) {
    const u = rel[2].toLowerCase();
    const unit = /^(menit|minute)/.test(u) ? 'mnt' : /^(jam|hour)/.test(u) ? 'jam' : /^(hari|day)/.test(u) ? 'hari' : /^(minggu|week)/.test(u) ? 'mgg' : 'bln';
    return rel[1] + ' ' + unit;
  }
  const abs = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})/);
  if (abs) return abs[1] + ' ' + abs[2].slice(0, 3);
  return '—';
}
const shortTime = (t?: string) => (t || '').replace(/\s*(menit|minutes?)\s+(lalu|ago)/i, ' mnt lalu').replace(/^today$/i, 'Hari ini').replace(/^yesterday$/i, 'Kemarin');
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

const mondayOf = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };

export default function UpdatePage() {
  const [tab, setTab] = useState<Tab>('semua');
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now] = useState(() => new Date());
  const todayIdx = (now.getDay() + 6) % 7;
  const [sel, setSel] = useState(todayIdx);
  const reqId = useRef(0);

  const week = useMemo(() => {
    const mon = mondayOf(now);
    return Array.from({ length: 7 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
  }, [now]);
  const weekStartMs = week[0].getTime();

  const fetchPage = useCallback(async (t: Tab, p: number) => {
    const path = TABS.find((x) => x.k === t)!.path + (p > 1 ? '&page=' + p : '');
    const r = await fetch('/api/manga/browse?path=' + encodeURIComponent(path), { cache: 'no-store' });
    const j = await r.json();
    if (!j.success) throw new Error(j.message || 'Gagal memuat update');
    return { got: (j.data?.items || []) as Item[], more: !!j.data?.hasMore };
  }, []);

  const merge = (prev: Item[], got: Item[]) => {
    const seen = new Set(prev.map((x) => x.link));
    return [...prev, ...got.filter((x) => !seen.has(x.link))];
  };

  // Muat halaman berurutan sampai satu minggu penuh (Senin–Minggu) terisi, maksimal MAX_AUTO_PAGES halaman.
  const loadWeek = useCallback(async (t: Tab) => {
    const id = ++reqId.current;
    setLoading(true); setError(''); setItems([]); setHasMore(false); setPage(1);
    try {
      let acc: Item[] = [];
      let more = false;
      const weekMin = (Date.now() - weekStartMs) / 60000;
      for (let p = 1; p <= MAX_AUTO_PAGES; p++) {
        const { got, more: m } = await fetchPage(t, p);
        if (id !== reqId.current) return;
        acc = merge(acc, got);
        more = m;
        setItems(acc); setPage(p); setHasMore(m);
        if (!m || got.length === 0) break;
        if (got.some((x) => ageMin(x.time) > weekMin)) break; // sudah melewati awal minggu
      }
      void more;
    } catch (e: any) {
      if (id === reqId.current) setError(e?.message || 'Gagal memuat update');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [fetchPage, weekStartMs]);

  const loadMore = useCallback(async () => {
    const id = reqId.current;
    setLoading(true);
    try {
      const { got, more } = await fetchPage(tab, page + 1);
      if (id !== reqId.current) return;
      setItems((prev) => merge(prev, got));
      setHasMore(more); setPage(page + 1);
    } catch (e: any) { setError(e?.message || 'Gagal memuat update'); }
    finally { setLoading(false); }
  }, [fetchPage, tab, page]);

  useEffect(() => { loadWeek(tab); }, [tab, loadWeek]);

  // Kelompokkan per hari (Sen–Min minggu ini) dari umur update
  const byDay = useMemo(() => {
    const days: { m: Item; age: number }[][] = Array.from({ length: 7 }, () => []);
    items.forEach((m) => {
      const age = ageMin(m.time);
      if (!Number.isFinite(age)) return;
      const ts = Date.now() - age * 60000;
      if (ts < weekStartMs) return;
      const idx = (new Date(ts).getDay() + 6) % 7;
      days[idx].push({ m, age });
    });
    days.forEach((d) => d.sort((a, b) => a.age - b.age));
    return days;
  }, [items, weekStartMs]);

  // Kelompok berurutan dengan label waktu yang sama (satu titik timeline)
  const groups = useMemo(() => {
    const out: { label: string; rows: { m: Item; age: number }[] }[] = [];
    byDay[sel].forEach((r) => {
      const label = leftLabel(r.m.time);
      const g = out[out.length - 1];
      if (g && g.label === label) g.rows.push(r); else out.push({ label, rows: [r] });
    });
    return out;
  }, [byDay, sel]);

  const selDate = week[sel];
  const isToday = sel === todayIdx;
  const todayCount = byDay[todayIdx].length;
  const selCount = byDay[sel].length;

  return (
    <div style={{ color: '#fff', minHeight: '100vh', padding: '14px 12px 130px' }}>
      <style>{`a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer} ::-webkit-scrollbar{display:none}`}</style>

      {/* header */}
      <div style={{ padding: '0 3px' }}>
        <h1 style={{ margin: 0, fontSize: 27, lineHeight: '32px', fontWeight: 800, letterSpacing: -0.6 }}>Update Terbaru</h1>
        <div style={{ marginTop: 6, fontSize: 14, lineHeight: '18px', fontWeight: 600, color: MUTED }}>
          {DAY_LONG[todayIdx]}, {now.getDate()} {MON_LONG[now.getMonth()]}
          {(!loading || items.length > 0) && <> <span style={{ color: GOLD }}>•</span> <b style={{ color: GOLD, fontWeight: 700 }}>{todayCount} komik hari ini</b></>}
        </div>
      </div>

      {/* strip hari (Sen–Min) */}
      <div style={{ display: 'flex', gap: 6, marginTop: 14 }}>
        {week.map((d, i) => {
          const on = sel === i;
          const future = i > todayIdx;
          const has = byDay[i].length > 0;
          return (
            <button key={i} onClick={() => setSel(i)} disabled={future} style={{ flex: 1, minWidth: 0, height: 71, borderRadius: 16, padding: 0, ...(on ? LG_ON : LG), color: on ? '#111' : '#fff', opacity: future ? 0.45 : 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 7, transition: 'background .2s' }}>
              <span style={{ fontSize: 10.5, lineHeight: '13px', fontWeight: 700, letterSpacing: 0.6, color: on ? '#555' : MUTED }}>{DAY_SHORT[i]}</span>
              <span style={{ fontSize: 18, lineHeight: '22px', fontWeight: 800 }}>{d.getDate()}</span>
              <span style={{ width: 5, height: 5, borderRadius: '50%', background: on ? GOLD : has ? GOLD : 'rgba(255,255,255,.25)', opacity: on || has ? 1 : 0.9 }} />
            </button>
          );
        })}
      </div>

      {/* filter tipe */}
      <div style={{ display: 'flex', gap: 8, marginTop: 14, overflowX: 'auto' }}>
        {TABS.map((t) => {
          const on = tab === t.k;
          return (
            <button key={t.k} onClick={() => setTab(t.k)} style={{ flex: '0 0 auto', borderRadius: 99, height: 28, padding: '0 14px', fontSize: 12.5, fontWeight: 700, ...(on ? lgTint('245,194,66') : LG), color: on ? '#1B1A20' : MUTED }}>
              {t.label}
            </button>
          );
        })}
      </div>

      {/* header hari terpilih */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 20, padding: '0 3px' }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 800 }}>{DAY_LONG[sel]}</span>
        <span style={{ fontSize: 15, fontWeight: 600, color: MUTED }}>{selDate.getDate()} {MON_S[selDate.getMonth()]}</span>
        {isToday && <span style={{ height: 26, display: 'inline-flex', alignItems: 'center', padding: '0 9px', borderRadius: 99, border: '1.5px solid ' + GOLD, color: GOLD, fontSize: 12.5, fontWeight: 700 }}>Hari ini</span>}
        <span style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.12)' }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: MUTED }}>{selCount} komik</span>
      </div>

      {error && items.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: 90, color: MUTED, fontWeight: 700, lineHeight: 1.6 }}>
          {error}<br />
          <button onClick={() => loadWeek(tab)} style={{ marginTop: 14, border: 0, borderRadius: 99, padding: '10px 22px', background: GOLD, color: '#1B1A20', fontWeight: 800, fontSize: 14 }}>Coba lagi</button>
        </div>
      )}

      {loading && items.length === 0 && !error && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ height: 109, borderRadius: 20, ...LG, opacity: 0.6, marginLeft: 60 }} />)}
        </div>
      )}

      {/* timeline */}
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {groups.map((g, gi) => (
          <div key={gi + g.label} style={{ display: 'flex', gap: 8 }}>
            <div style={{ position: 'relative', flex: '0 0 52px', width: 52 }}>
              <div style={{ position: 'absolute', top: 12, left: 0, right: 0, textAlign: 'center', fontSize: 13, lineHeight: '18px', fontWeight: 800, color: GOLD, whiteSpace: 'nowrap' }}>{g.label}</div>
              <span style={{ position: 'absolute', top: 38, left: '50%', width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: GOLD }} />
              {g.rows.length > 1 && <span style={{ position: 'absolute', top: 46, bottom: 88, left: '50%', width: 2, marginLeft: -1, borderRadius: 1, background: 'rgba(245,194,66,.55)' }} />}
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {g.rows.map(({ m }) => {
                const tp = (m.type || 'Manga').toLowerCase();
                const hasScore = m.score && m.score !== 'N/A';
                return (
                  <Link key={m.link} href={'/manga?url=' + encodeURIComponent(m.link)} className="lg-press" style={{ display: 'flex', alignItems: 'center', gap: 12, ...LG, borderRadius: 20, padding: 9, contentVisibility: 'auto', containIntrinsicSize: 'auto 109px' }}>
                    <div style={{ flex: '0 0 65px', width: 65, height: 88, borderRadius: 10, overflow: 'hidden', background: 'rgba(255,255,255,.08)', boxShadow: '0 0 0 1px rgba(255,255,255,.16)' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img decoding="async" loading="lazy" src={m.thumb} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 15, lineHeight: '19px', fontWeight: 800, letterSpacing: -0.2, ...clamp2 }}>{m.title}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                        {m.chapter && <span style={{ height: 18.5, display: 'inline-flex', alignItems: 'center', background: CHIP, borderRadius: 99, padding: '0 8.5px', fontSize: 12, fontWeight: 700 }}>{m.chapter.replace(/^Chapter/i, 'Eps')}</span>}
                        {m.time && <span style={{ height: 18.5, display: 'inline-flex', alignItems: 'center', background: CHIP, borderRadius: 99, padding: '0 8.5px', fontSize: 12, fontWeight: 700, color: MUTED }}>{shortTime(m.time)}</span>}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 13, fontSize: 12, lineHeight: '14px', fontWeight: 500, color: MUTED, whiteSpace: 'nowrap', overflow: 'hidden' }}>
                        <span style={{ color: TYPE_COLOR[tp] || MUTED, textTransform: 'capitalize', fontWeight: 700 }}>{tp}</span>
                        {m.status && <><span>·</span><span>{m.status}</span></>}
                        {hasScore && <><span>·</span><span style={{ color: GOLD, fontSize: 13, fontWeight: 800 }}>★ {m.score}</span></>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {!loading && !error && selCount === 0 && (
        <div style={{ textAlign: 'center', marginTop: 70, color: MUTED, fontWeight: 700, fontSize: 14 }}>Belum ada update di hari ini.</div>
      )}

      {hasMore && items.length > 0 && (
        <button onClick={loadMore} disabled={loading} style={{ display: 'block', margin: '24px auto 0', borderRadius: 99, padding: '11px 26px', ...LG, color: '#fff', fontWeight: 800, fontSize: 13.5, opacity: loading ? 0.6 : 1 }}>
          {loading ? 'Memuat…' : 'Muat lebih banyak'}
        </button>
      )}
    </div>
  );
}
