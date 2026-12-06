'use client';
import { useRouter } from 'next/navigation';

import { useState, useEffect, useCallback, useRef, useMemo, memo } from 'react';
import Link from 'next/link';
// Deteksi negara dari title/link

import { SlidersHorizontal, X } from 'lucide-react';
import { LG, LG_ON, LG_SHEET } from '@/lib/glass';
import { readBrowseCache, writeBrowseCache, browseUrl, uuidOf, BROWSE_FRESH_MS } from '@/lib/browseCache';

interface MangaItem {
  title: string;
  link: string;
  thumb: string;
  type?: string;
  score?: string;
  chapter?: string;
  time?: string;
  pending?: boolean; // chapter terbaru belum diketahui, dilengkapi lewat /api/manga/latest
}

const GENRES = [
  'Action', 'Adaptation', 'Adult', 'Adventure', 'Comedy', 'Cooking',
  'Crime', 'Demon', 'Demons', 'Drama', 'Ecchi', 'Fantasy', 'Fight',
  'Game', 'Gender Bender', 'Harem', 'Historical', 'Horror', 'Isekai',
  'Josei', 'Love', 'Magic', 'Martial Arts', 'Mature', 'Mecha',
  'Medical', 'Murim', 'Mystery', 'Philosophical', 'Psychological',
  'Regression', 'Revenge', 'Romance', 'School Life', 'Sci-fi',
  'Seinen', 'Shoujo', 'Shounen', 'Slice of Life', 'Smut', 'Sports',
  'Supernatural', 'Thriller', 'Tragedy', 'Violence', 'Wuxia',
];


const GENRE_PATHS: Record<string, string> = {
  'Action': '/genres/action/',
  'Adaptation': '/genres/adaptation/',
  'Adult': '/genres/adult/',
  'Adventure': '/genres/adventure/',
  'Comedy': '/genres/comedy/',
  'Cooking': '/genres/cooking/',
  'Crime': '/genres/crime/',
  'Demon': '/genres/demon/',
  'Demons': '/genres/demons/',
  'Drama': '/genres/drama/',
  'Ecchi': '/genres/ecchi/',
  'Fantasy': '/genres/fantasy/',
  'Fight': '/genres/fight/',
  'Game': '/genres/game/',
  'Gender Bender': '/genres/gender-bender/',
  'Harem': '/genres/harem/',
  'Historical': '/genres/historical/',
  'Horror': '/genres/horror/',
  'Isekai': '/genres/isekai/',
  'Josei': '/genres/josei/',
  'Love': '/genres/love/',
  'Magic': '/genres/magic/',
  'Martial Arts': '/genres/martial-arts/',
  'Mature': '/genres/mature/',
  'Mecha': '/genres/mecha/',
  'Medical': '/genres/medical/',
  'Murim': '/genres/murim/',
  'Mystery': '/genres/mystery/',
  'Philosophical': '/genres/philosophical/',
  'Psychological': '/genres/psychological/',
  'Regression': '/genres/regression/',
  'Revenge': '/genres/revenge/',
  'Romance': '/genres/romance/',
  'School Life': '/genres/school-life/',
  'Sci-fi': '/genres/sci-fi/',
  'Seinen': '/genres/seinen/',
  'Shoujo': '/genres/shoujo/',
  'Shounen': '/genres/shounen/',
  'Slice of Life': '/genres/slice-of-life/',
  'Smut': '/genres/smut/',
  'Sports': '/genres/sports/',
  'Supernatural': '/genres/supernatural/',
  'Thriller': '/genres/thriller/',
  'Tragedy': '/genres/tragedy/',
  'Violence': '/genres/violence/',
  'Wuxia': '/genres/wuxia/',
};

const FORMAT_PATHS: Record<string, string> = {
  'Manga': '/type/manga/',
  'Manhwa': '/type/manhwa/',
  'Manhua': '/type/manhua/',
};

const CORAL = '#FF6B6B';
const MUTED = '#A9A7B8';
const SORT_LABEL = { update: 'Pembaruan terbaru', popular: 'Terpopuler' } as const;

function knownType(m: MangaItem): string {
  const t = (m.type || '').toLowerCase();
  if (t.includes('manhwa')) return 'Manhwa';
  if (t.includes('manhua')) return 'Manhua';
  if (t.includes('manga')) return 'Manga';
  return '';
}
function chNum(ch?: string) { const n = String(ch || '').match(/(\d+(?:[.,]\d+)?)/); return n ? `Ch. ${n[1]}` : ''; }
const uniqByLink = (arr: MangaItem[]) => { const seen = new Set<string>(); return arr.filter(m => (seen.has(m.link) ? false : (seen.add(m.link), true))); };
const isFresh = (t?: string) => /detik|menit|jam|baru/i.test(t || '');
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };


// Kartu komik. Dibungkus memo supaya tidak digambar ulang tiap ada state lain berubah (ketik di kolom cari, buka filter, dll).
// content-visibility: kartu yang di luar layar tidak ikut dihitung layout/paint-nya, jadi tetap ringan walau daftarnya sudah panjang.
const Card = memo(function Card({ item, label, eager }: { item: MangaItem; label: string; eager: boolean }) {
  const ch = chNum(item.chapter);
  return (
    <Link href={`/manga?url=${encodeURIComponent(item.link)}`} style={{ minWidth: 0, contentVisibility: 'auto', containIntrinsicSize: 'auto 270px' }}>
      <div className="lg-rim" style={{ position: 'relative', paddingTop: '150%', borderRadius: 22, overflow: 'hidden', background: 'rgba(255,255,255,.06)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={item.thumb} alt={item.title} loading={eager ? 'eager' : 'lazy'} decoding="async" referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 4 }}>
          <span style={{ background: 'rgba(20,19,24,.5)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.2), inset 0 1px 0 rgba(255,255,255,.35)', fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 7, zIndex: 1 }}>{label}</span>
          {isFresh(item.time) && <span style={{ background: 'linear-gradient(145deg, rgba(255,107,107,.96), rgba(255,107,107,.72))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.5)', color: '#fff', fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 7, zIndex: 1 }}>BARU</span>}
        </div>
      </div>
      <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.2, letterSpacing: -0.5, marginTop: 8, ...clamp2 }}>{item.title}</div>
      {ch && <div style={{ fontSize: 13, fontWeight: 800, color: MUTED, marginTop: 2 }}>{ch}</div>}
    </Link>
  );
});

// Daftar kartu: hanya digambar ulang kalau isi daftarnya yang berubah
const Grid = memo(function Grid({ items, appliedFormat, loadingMore }: { items: MangaItem[]; appliedFormat: string | null; loadingMore: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '18px 10px' }}>
      {items.map((item, i) => (
        <Card key={item.link} item={item} label={knownType(item) || appliedFormat || 'Komik'} eager={i < 9} />
      ))}
      {loadingMore && Array.from({ length: ((3 - (items.length % 3)) % 3) + 3 }).map((_, i) => (
        <div key={'sk' + i} className="animate-pulse" aria-hidden>
          <div style={{ paddingTop: '150%', borderRadius: 22, background: 'rgba(255,255,255,.07)' }} />
          <div style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,.07)', marginTop: 10, width: '85%' }} />
        </div>
      ))}
    </div>
  );
});

// Chip genre: 46 tombol, jangan digambar ulang tiap ketikan di kolom cari
const GenreChips = memo(function GenreChips({ applied, onPick }: { applied: string | null; onPick: (g: string) => void }) {
  return (
    <>
      {GENRES.map(g => {
        const on = applied === g;
        return (
          <button key={g} onClick={() => onPick(g)} style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 18px', borderRadius: 99, fontSize: 15, fontWeight: 800, letterSpacing: -0.4, ...(on ? LG_ON : LG), color: on ? '#1B1A20' : '#fff' }}>
            {on && <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#1B1A20" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"><polyline points="4 12 10 18 20 6" /></svg>}
            {g}
          </button>
        );
      })}
    </>
  );
});

export default function BrowsePage() {
  const router = useRouter();
  const [items, setItems] = useState<MangaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [showSheet, setShowSheet] = useState(false);
  const [] = useState(true);
  const [] = useState(false);
  const [] = useState(false);

  const [pendingGenre, setPendingGenre] = useState<string | null>(null);
  const [pendingFormat, setPendingFormat] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);

  const [appliedGenre, setAppliedGenre] = useState<string | null>(null);
  const [appliedFormat, setAppliedFormat] = useState<string | null>(null);
  const [appliedStatus, setAppliedStatus] = useState<string | null>(null);

  const [sort, setSort] = useState<'update' | 'popular'>('update');
  const [pendingSort, setPendingSort] = useState<'update' | 'popular'>('update');
  const pageRef = useRef(1);
  const busyRef = useRef(false);
  const [hasMore, setHasMore] = useState(true);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const currentKeyRef = useRef('');

  // Genre + Format + Status digabung di server (mis. /genres/romance/manhwa/?status=ongoing&orderby=update),
  // jadi hasilnya lengkap — bukan disaring di HP dari satu halaman genre saja.
  const buildPath = useCallback((genre: string | null, format: string | null, status: string | null) => {
    const gp = genre ? (GENRE_PATHS[genre] || '') : '';
    const fp = format ? (FORMAT_PATHS[format] || '') : '';
    const qs: string[] = [];
    if (status) qs.push(`status=${status.toLowerCase()}`);
    qs.push(`orderby=${sort}`);
    const path = gp && fp ? gp + fp.replace('/type/', '') : (gp || fp || '/daftar-manga/');
    return `${path}?${qs.join('&')}`;
  }, [sort]);

  // Lengkapi chapter terbaru komik yang masih pending (per 6 komik). Kartu sudah tampil duluan, jadi tidak menahan layar.
  const fillPending = useCallback(async (list: MangaItem[], key: string, onDone?: (full: MangaItem[]) => void) => {
    const ids = list.filter(m => m.pending).map(m => uuidOf(m.link)).filter(Boolean);
    let cur = list;
    for (let i = 0; i < ids.length; i += 6) {
      if (currentKeyRef.current !== key) return;
      try {
        const res = await fetch(`/api/manga/latest?ids=${ids.slice(i, i + 6).join(',')}`);
        const json = await res.json();
        if (!json.success || currentKeyRef.current !== key) continue;
        const info = json.data as Record<string, { ok: boolean; chapter: string; time: string }>;
        const merge = (arr: MangaItem[]) => arr.flatMap(m => {
          const r = m.pending ? info[uuidOf(m.link)] : undefined;
          if (!r) return [m];
          if (!r.ok) return [{ ...m, pending: false }]; // tetap tampil (jangan hilang) supaya grid tidak loncat
          return [{ ...m, pending: false, chapter: r.chapter ? `Chapter ${r.chapter}` : '', time: r.time }];
        });
        cur = merge(cur);
        setItems(prev => merge(prev));
      } catch { /* lewati: chapter dibiarkan kosong */ }
    }
    if (currentKeyRef.current === key) onDone?.(cur);
  }, []);

  const fetchPage = useCallback(async (
    genre: string | null, format: string | null, status: string | null,
    q: string, pg: number, append: boolean
  ) => {
    const key = `${genre}||${format}||${status}||${q}||${sort}`;
    const basePath = buildPath(genre, format, status);
    const sep = basePath.includes('?') ? '&' : '?';
    const pagePath = pg === 1 ? basePath : `${basePath}${sep}page=${pg}`;

    // Halaman 1 daftar biasa: tampilkan cache di HP dulu (instan), lalu segarkan di belakang layar
    let cached = false;
    if (!q && pg === 1) {
      const c = readBrowseCache(pagePath);
      if (c) {
        cached = true;
        setItems(uniqByLink(c.items)); setHasMore(c.hasMore); setLoading(false);
        if (Date.now() - c.ts < BROWSE_FRESH_MS) {
          fillPending(c.items, key, full => writeBrowseCache(pagePath, full, c.hasMore));
          return;
        }
      }
    }
    if (!cached) { if (pg === 1) setLoading(true); else setLoadingMore(true); }

    try {
      if (q) {
        const res = await fetch(`/api/manga/search?q=${encodeURIComponent(q)}&fast=1`);
        const json = await res.json();
        const data: MangaItem[] = json.success ? (json.data || []) : [];
        if (currentKeyRef.current !== key) return;
        setItems(data);
        setHasMore(false);
        fillPending(data, key);
      } else {
        const res = await fetch(browseUrl(pagePath));
        const json = await res.json();
        if (currentKeyRef.current !== key) return;
        if (!json.success && cached) return; // gagal segarkan: pakai cache yang sudah tampil
        const data: MangaItem[] = json.success ? (json.data?.items || []) : [];
        const more = json.success ? !!(json.data?.hasMore ?? data.length >= 18) : false;
        if (append) setItems(prev => uniqByLink([...prev, ...data]));
        else setItems(uniqByLink(data));
        setHasMore(more);
        if (pg === 1) {
          writeBrowseCache(pagePath, data, more);
          fillPending(data, key, full => writeBrowseCache(pagePath, full, more));
        } else {
          fillPending(data, key);
        }
      }
    } catch {
      if (currentKeyRef.current !== key || cached) return;
      if (!append) setItems([]);
      setHasMore(false);
    } finally {
      if (currentKeyRef.current === key) { setLoading(false); setLoadingMore(false); }
    }
  }, [buildPath, sort, fillPending]);

  // Reset & load page 1 when filters change
  useEffect(() => {
    const key = `${appliedGenre}||${appliedFormat}||${appliedStatus}||${searchQuery}||${sort}`;
    currentKeyRef.current = key;
    pageRef.current = 1;
    busyRef.current = false;
    setHasMore(true);
    setItems([]);
    fetchPage(appliedGenre, appliedFormat, appliedStatus, searchQuery, 1, false);
  }, [appliedGenre, appliedFormat, appliedStatus, searchQuery, fetchPage]);

  // Infinite scroll
  useEffect(() => {
    observerRef.current?.disconnect();
    observerRef.current = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading && !busyRef.current) {
          busyRef.current = true;
          pageRef.current += 1;
          fetchPage(appliedGenre, appliedFormat, appliedStatus, searchQuery, pageRef.current, true)
            .finally(() => { busyRef.current = false; });
        }
      },
      { rootMargin: '300px' }
    );
    if (sentinelRef.current) observerRef.current.observe(sentinelRef.current);
    return () => observerRef.current?.disconnect();
  }, [hasMore, loadingMore, loading, appliedGenre, appliedFormat, appliedStatus, searchQuery, fetchPage]);

  const openSheet = () => {
    setPendingGenre(appliedGenre);
    setPendingFormat(appliedFormat);
    setPendingStatus(appliedStatus);
    setPendingSort(sort);
    setShowSheet(true);
  };

  const applyFilter = () => {
    setAppliedGenre(pendingGenre);
    setAppliedFormat(pendingFormat);
    setAppliedStatus(pendingStatus);
    setSort(pendingSort);
    setSearch('');
    setSearchQuery('');
    setShowSheet(false);
  };

  const resetFilter = () => {
    setPendingGenre(null);
    setPendingFormat(null);
    setPendingStatus(null);
    setPendingSort('update');
  };

  const tabs = ['Semua', 'Manhwa', 'Manhua', 'Manga'];
  const activeTab = appliedFormat || 'Semua';
  const resetSearch = () => { setSearch(''); setSearchQuery(''); };
  const pickTab = (t: string) => { setAppliedFormat(t === 'Semua' ? null : t); setAppliedStatus(null); resetSearch(); };
  const pickGenre = useCallback((g: string) => { setAppliedGenre(cur => (cur === g ? null : g)); setAppliedStatus(null); setSearch(''); setSearchQuery(''); }, []);
  // Pencarian teks tidak bisa digabung dengan tipe di server, jadi tipe disaring di sini (genre sudah digabung di server).
  // Item yang tipenya tidak diketahui tetap ditampilkan.
  const shown = useMemo(() => (appliedFormat && searchQuery
    ? items.filter(m => !knownType(m) || knownType(m) === appliedFormat)
    : items), [items, appliedFormat, searchQuery]);

  return (
    <div className="min-h-screen text-white max-w-md mx-auto pb-24">
      {/* Pencarian + lonceng */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 14px 12px' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, ...LG, borderRadius: 99, padding: '14px 18px' }}>
          <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={MUTED} strokeWidth={2} strokeLinecap="round"><circle cx={11} cy={11} r={7.5} /><line x1={21} y1={21} x2={16.5} y2={16.5} /></svg>
          <input
            type="text"
            placeholder="Cari manga, manhwa, manhua..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') setSearchQuery(search); }}
            style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#fff', fontSize: 15, fontWeight: 800, letterSpacing: -0.5 }}
          />
          {search && (
            <button onClick={() => { setSearch(''); setSearchQuery(''); }} aria-label="Hapus"><X className="w-4 h-4 text-gray-500" /></button>
          )}
        </div>
        <button onClick={() => { router.push('/notifikasi'); }} aria-label="Notifikasi" style={{ position: 'relative', background: 'none', border: 0, padding: 8 }}>
          <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 01-3.4 0" /></svg>
          <span style={{ position: 'absolute', top: 6, right: 7, width: 9, height: 9, borderRadius: '50%', background: CORAL }} />
        </button>
      </div>

      {/* Tab tipe */}
      <div style={{ display: 'flex', margin: '0 14px', padding: 5, borderRadius: 99, ...LG }}>
        {tabs.map(t => (
          <button key={t} onClick={() => pickTab(t)} style={{ flex: 1, padding: '10px 0', borderRadius: 99, fontSize: 15, fontWeight: 800, letterSpacing: -0.5, border: activeTab === t ? '1px solid rgba(255,255,255,.28)' : '1px solid transparent', background: activeTab === t ? 'linear-gradient(145deg, rgba(255,255,255,.3), rgba(255,255,255,.1))' : 'transparent', boxShadow: activeTab === t ? 'inset 0 1px 0 rgba(255,255,255,.5), 0 2px 8px rgba(0,0,0,.25)' : 'none', color: activeTab === t ? '#fff' : MUTED }}>{t}</button>
        ))}
      </div>

      {/* Filter + chip genre */}
      <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '16px 14px 4px' }}>
        <button onClick={openSheet} style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 18px', borderRadius: 99, fontSize: 15, fontWeight: 800, letterSpacing: -0.4, color: '#fff', ...LG }}>
          <SlidersHorizontal className="w-4 h-4" />Filter
        </button>
        <GenreChips applied={appliedGenre} onPick={pickGenre} />
      </div>

      {/* Label tipe + urutan */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 14px 18px' }}>
        <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: -0.5 }}>{appliedFormat || 'Semua tipe'}</span>
        <button onClick={() => setSort(v => (v === 'update' ? 'popular' : 'update'))} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 0, color: CORAL, fontSize: 15, fontWeight: 800, letterSpacing: -0.5 }}>
          <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={CORAL} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 20V5M4 9l4-4 4 4" /><path d="M16 4v15M12 15l4 4 4-4" /></svg>
          {SORT_LABEL[sort]}
        </button>
      </div>

      {/* Grid */}
      <div style={{ padding: '0 14px' }}>
        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '18px 10px' }} aria-busy="true" aria-label="Memuat komik...">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div style={{ paddingTop: '150%', borderRadius: 22, background: 'rgba(255,255,255,.07)' }} />
                <div style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,.07)', marginTop: 10, width: '85%' }} />
                <div style={{ height: 10, borderRadius: 6, background: 'rgba(255,255,255,.07)', marginTop: 6, width: '45%' }} />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-2 text-center">
            <p className="text-white font-bold">Tidak ada hasil</p>
            <p className="text-gray-500 text-sm">Coba kata kunci, genre, atau tipe lain</p>
          </div>
        ) : (
          <>
            <Grid items={shown} appliedFormat={appliedFormat} loadingMore={loadingMore} />
            {/* Infinite scroll sentinel */}
            <div ref={sentinelRef} className="h-10 flex items-center justify-center mt-4">
            </div>
          </>
        )}
      </div>

      {/* Bottom Sheet Filter */}
      {showSheet && (
        <div className="fixed inset-0 z-[60] flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowSheet(false)} />
          <div className="relative rounded-t-3xl max-h-[92vh] flex flex-col" style={LG_SHEET}>
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-12 h-1.5 rounded-full bg-white/20" />
            </div>
            <div className="flex items-center justify-between px-5 pt-3 pb-2 shrink-0">
              <h2 className="text-3xl font-extrabold text-white tracking-tight">Filter</h2>
              <button onClick={resetFilter} className="text-lg font-extrabold" style={{ color: CORAL }}>Reset</button>
            </div>

            <div className="overflow-y-auto flex-1 px-5 pb-4">
              <h3 className="text-xl font-extrabold text-white mt-4 mb-3">Urutkan</h3>
              <div className="flex rounded-full p-1" style={LG}>
                {([['update', 'Terkini'], ['popular', 'Populer']] as const).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setPendingSort(v)}
                    className={'flex-1 py-3 rounded-full text-lg font-extrabold ' + (pendingSort === v ? 'bg-white/20 text-white' : 'text-[#A9A7B8]')}
                  >{label}</button>
                ))}
              </div>

              <h3 className="text-xl font-extrabold text-white mt-7 mb-3">Status</h3>
              <div className="flex flex-wrap gap-3">
                {([['Ongoing', 'Berlanjut'], ['Completed', 'Tamat']] as const).map(([v, label]) => (
                  <button
                    key={v}
                    onClick={() => setPendingStatus(pendingStatus === v ? null : v)}
                    className={'px-5 py-2.5 rounded-full border text-lg font-extrabold ' + (pendingStatus === v ? 'bg-white/90 text-[#1B1A20] border-white' : 'text-white border-white/15 bg-white/[.06]')}
                  >{label}</button>
                ))}
              </div>

              <h3 className="text-xl font-extrabold text-white mt-7 mb-3">Format</h3>
              <div className="flex flex-wrap gap-3">
                {['Manhwa', 'Manhua', 'Manga'].map(f => (
                  <button
                    key={f}
                    onClick={() => setPendingFormat(pendingFormat === f ? null : f)}
                    className={'px-5 py-2.5 rounded-full border text-lg font-extrabold ' + (pendingFormat === f ? 'bg-white/90 text-[#1B1A20] border-white' : 'text-white border-white/15 bg-white/[.06]')}
                  >{f}</button>
                ))}
              </div>

              <h3 className="text-xl font-extrabold text-white mt-7 mb-3">Genre</h3>
              <div className="flex flex-wrap gap-3">
                {GENRES.map(g => (
                  <button
                    key={g}
                    onClick={() => setPendingGenre(pendingGenre === g ? null : g)}
                    className={'px-5 py-2.5 rounded-full border text-lg font-extrabold ' + (pendingGenre === g ? 'bg-white/90 text-[#1B1A20] border-white' : 'text-white border-white/15 bg-white/[.06]')}
                  >{g}</button>
                ))}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-white/5 flex gap-3 shrink-0">
              <button onClick={() => setShowSheet(false)} className="flex-1 py-4 rounded-full border border-white/15 text-white text-xl font-extrabold">Batal</button>
              <button onClick={applyFilter} className="flex-[2] py-4 rounded-full text-white text-xl font-extrabold" style={{ background: CORAL }}>Tampilkan hasil</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}