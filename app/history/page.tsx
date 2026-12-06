'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useHistory, useFavorites, FavoriteItem } from '@/lib/store';
import { listDlAll } from '@/lib/downloads';
import { Clock, Bookmark, Download } from 'lucide-react';
import { LG, lgTint } from '@/lib/glass';



type Tab = 'favorite' | 'history' | 'download';

// ─── Tab (segmented pill) ─────────────────────────────────────────────────────

// ─── Search Bar ───────────────────────────────────────────────────────────────

// ─── Info chapter terbaru tiap favorit (di-cache di localStorage) ─────────────
type Meta = { latestNum: number | null; latestLabel: string; latestAt: number; fetchedAt: number };
const META_KEY = 'komiku-fav-meta';
const META_TTL = 6 * 3600 * 1000;
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const uuidOf = (l: string) => (l || '').match(UUID_RE)?.[0].toLowerCase() || l;
const numOf = (v: string) => { const m = String(v || '').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : null; };


const ratingFromDesc = (d?: string) => { const m = (d || '').match(/Score:\s*([\d.]+)/i); const n = m ? parseFloat(m[1]) : 0; return n > 0 ? n.toFixed(1) : null; };
type FavView = { item: FavoriteItem; added: number; latestLabel: string; latestAt: number; unread: number; reading: boolean; lastReadAt: number; pct: number; rating: string | null };
type Sort = 'added' | 'recent' | 'title' | 'new';
const SORT_ORDER: Sort[] = ['added', 'recent', 'title', 'new'];


// ─── History Card ─────────────────────────────────────────────────────────────

// ─── Favorite Card (grid / list) ──────────────────────────────────────────────

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState({ tab }: { tab: Tab }) {
  const cfg = {
    favorite: { icon: <Bookmark className="w-8 h-8 text-gray-600" />, title: 'Belum ada favorit', desc: 'Tandai manga favoritmu agar muncul di sini' },
    history:  { icon: <Clock className="w-8 h-8 text-gray-600" />,  title: 'Belum ada riwayat', desc: 'Mulai baca manga dan riwayatnya akan muncul di sini' },
    download: { icon: <Download className="w-8 h-8 text-gray-600" />, title: 'Belum ada unduhan', desc: 'Download manga untuk dibaca secara offline' },
  }[tab];
  return (
    <div className="flex flex-col items-center justify-center py-20 px-8 text-center">
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4" style={LG}>
        {cfg.icon}
      </div>
      <p className="text-white font-bold">{cfg.title}</p>
      <p className="text-gray-500 text-sm mt-1">{cfg.desc}</p>
      <Link href="/" className="mt-6 px-6 py-3 text-white font-bold text-sm rounded-full lg-press" style={LG}>Jelajahi Manga</Link>
    </div>
  );
}

const SORT_SHORT: Record<Sort, string> = { added: 'Baru Ditambah', recent: 'Terakhir Dibaca', title: 'Judul A–Z', new: 'Chapter Baru' };
const SECTION: Record<'all' | 'reading' | 'unread', string> = { all: 'SEMUA KOMIK', reading: 'SEDANG DIBACA', unread: 'BELUM DIBACA' };
const clamp2: React.CSSProperties = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' };

// ─── Kartu poster Koleksi (badge New + rating + chapter terbaru + garis progres) ──
function PosterFav({ v }: { v: FavView }) {
  const href = `/manga?url=${encodeURIComponent(v.item.link)}`;
  return (
    <Link href={href} style={{ minWidth: 0, display: 'block' }}>
      <div className="lg-rim" style={{ position: 'relative', paddingTop: '138%', borderRadius: 20, overflow: 'hidden', background: 'rgba(255,255,255,.06)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img decoding="async" loading="lazy" src={v.item.thumb} alt={v.item.title} referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', background: 'linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,0))' }} />
        {v.unread > 0 && (
          <span style={{ position: 'absolute', top: 0, left: 0, background: 'linear-gradient(145deg, rgba(33,150,243,.95), rgba(33,150,243,.7))', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.45)', color: '#fff', fontSize: 14, fontWeight: 800, padding: '7px 14px', borderRadius: '20px 0 14px 0', zIndex: 1 }}>New</span>
        )}
        {v.rating && (
          <span style={{ position: 'absolute', top: 0, right: 0, display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(20,19,24,.55)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3)', color: '#fff', fontSize: 13, fontWeight: 800, padding: '6px 9px', borderRadius: '0 20px 0 14px', zIndex: 1 }}>
            <span style={{ color: '#FBBF24' }}>★</span>{v.rating.replace('.', ',')}
          </span>
        )}
        {v.latestLabel && (
          <span style={{ position: 'absolute', left: 9, bottom: 9, fontSize: 17, fontWeight: 800, letterSpacing: -0.5, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,.6)' }}>{v.latestLabel}</span>
        )}
        {v.reading && v.pct > 0 && (
          <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, background: 'rgba(255,255,255,.18)' }}>
            <div style={{ width: v.pct + '%', height: '100%', background: '#E5252A' }} />
          </div>
        )}
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, letterSpacing: -0.3, lineHeight: 1.25, marginTop: 9, overflowWrap: 'break-word', ...clamp2 }}>{v.item.title}</div>
    </Link>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function HistoryPage() {
  const { history } = useHistory();
  const { favorites } = useFavorites();

  const [] = useState<Tab>('favorite');
  const [search] = useState('');
  const [] = useState(false);
  const [filter, setFilter] = useState<'all' | 'reading' | 'unread'>('all');
  const [sort, setSort] = useState<Sort>('added');
  const [] = useState<'grid' | 'list'>('grid');
  const [meta, setMeta] = useState<Record<string, Meta>>({});
  const [mounted, setMounted] = useState(false);
  const [dlCount, setDlCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    listDlAll().then(a => setDlCount(a.length)).catch(() => {});
    try { setMeta(JSON.parse(localStorage.getItem(META_KEY) || '{}')); } catch { /* abaikan */ }
  }, []);

  // Ambil chapter terbaru tiap favorit (3 request paralel, di-cache 6 jam)
  const favKey = favorites.map(f => f.link).join('|');
  useEffect(() => {
    if (!mounted || favorites.length === 0) return;
    let cancelled = false;
    const stale = favorites.filter(f => !meta[f.link] || Date.now() - meta[f.link].fetchedAt > META_TTL);
    if (stale.length === 0) return;
    const queue = [...stale];
    const next: Record<string, Meta> = {};
    const worker = async () => {
      while (queue.length && !cancelled) {
        const f = queue.shift()!;
        let m: Meta = { latestNum: null, latestLabel: '', latestAt: 0, fetchedAt: Date.now() };
        try {
          const res = await fetch(`/api/manga/detail?url=${encodeURIComponent(f.link)}`);
          const json = await res.json();
          const c = json?.success ? json.data?.chapters?.[0] : null;
          if (c) {
            const n = numOf(c.num);
            m = { latestNum: n, latestLabel: n != null ? `Ch. ${c.num}` : (c.title || ''), latestAt: c.at ? Date.parse(c.at) : 0, fetchedAt: Date.now() };
          }
        } catch { /* simpan kosong, coba lagi setelah TTL */ }
        next[f.link] = m;
      }
    };
    Promise.all([worker(), worker(), worker()]).then(() => {
      if (cancelled) return;
      setMeta(prev => {
        const merged = { ...prev, ...next };
        try { localStorage.setItem(META_KEY, JSON.stringify(merged)); } catch { /* abaikan */ }
        return merged;
      });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, favKey]);

  const favViews: FavView[] = useMemo(() => favorites.map((item, i) => {
    const id = uuidOf(item.link);
    const reads = history.filter(h => (h.mangaLink && uuidOf(h.mangaLink) === id) || h.mangaTitle === item.title);
    const readNum = reads.reduce<number | null>((mx, h) => {
      const n = numOf(h.chapterNumber);
      return n == null ? mx : mx == null ? n : Math.max(mx, n);
    }, null);
    const m = meta[item.link];
    const unread = m?.latestNum != null && readNum != null ? Math.max(0, Math.floor(m.latestNum) - Math.floor(readNum)) : 0;
    return {
      item, added: i,
      latestLabel: m?.latestLabel || '', latestAt: m?.latestAt || 0,
      unread, reading: reads.length > 0,
      lastReadAt: reads.reduce((mx, h) => Math.max(mx, h.readAt), 0),
      pct: reads[0] && reads[0].totalPages > 0 ? Math.min(100, Math.round((reads[0].pageRead / reads[0].totalPages) * 100)) : 0,
      rating: ratingFromDesc(item.desc),
    };
  }), [favorites, history, meta]);

  if (!mounted) return <div className="min-h-screen" />;


  const q = search.toLowerCase();



  const readingCount = favViews.filter(v => v.reading).length;
  const newCount = favViews.filter(v => v.unread > 0).length;

  const shownFavs = favViews
    .filter(v => v.item.title.toLowerCase().includes(q))
    .filter(v => filter === 'all' ? true : filter === 'reading' ? v.reading : !v.reading)
    .sort((a, b) => {
      if (sort === 'added') return b.added - a.added;
      if (sort === 'recent') return b.lastReadAt - a.lastReadAt || b.added - a.added;
      if (sort === 'title') return a.item.title.localeCompare(b.item.title);
      return b.unread - a.unread || b.added - a.added;
    });

  const cycleSort = () => setSort(SORT_ORDER[(SORT_ORDER.indexOf(sort) + 1) % SORT_ORDER.length]);

  const chips: { key: 'all' | 'reading' | 'unread'; label: string; n: number }[] = [
    { key: 'all', label: 'Semua', n: favViews.length },
    { key: 'reading', label: 'Sedang dibaca', n: readingCount },
    { key: 'unread', label: 'Belum dibaca', n: favViews.length - readingCount },
  ];

  const totalNew = favViews.reduce((s, v) => s + v.unread, 0);

  return (
    <div style={{ color: '#fff', minHeight: '100vh', padding: '20px 18px 140px' }}>
      <style>{`a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}`}</style>

      {/* judul + urutkan */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: -1 }}>Koleksi</h1>
          <div style={{ marginTop: 3, fontSize: 13, fontWeight: 500, color: '#A9A7B8' }}>{favViews.length} komik · {totalNew} chapter baru</div>
        </div>
        {favorites.length > 0 && (
          <button onClick={cycleSort} aria-label="Urutkan" style={{ flex: '0 0 auto', display: 'flex', alignItems: 'center', gap: 7, background: 'none', border: 0, color: '#B9B7C4', fontSize: 13, fontWeight: 500, padding: '8px 0 0' }}>
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#B9B7C4" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4" /></svg>
            <span>Urutkan: <b style={{ color: '#fff', fontWeight: 800 }}>{SORT_SHORT[sort]}</b></span>
          </button>
        )}
      </div>

      <Link href="/unduhan" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 14, height: 36, padding: '0 16px', borderRadius: 99, ...LG, fontSize: 14, fontWeight: 700 }}>
        <Download style={{ width: 16, height: 16 }} /> Unduhan{dlCount > 0 && <span style={{ color: '#A9A7B8', fontWeight: 600 }}>· {dlCount} chapter</span>}
      </Link>

      {favorites.length === 0 ? (
        <EmptyState tab="favorite" />
      ) : (
        <>
          {/* filter */}
          <div className="no-scrollbar" style={{ display: 'flex', gap: 9, overflowX: 'auto', marginTop: 16 }}>
            {chips.map(c => {
              const on = filter === c.key;
              return (
                <button key={c.key} onClick={() => setFilter(c.key)} style={{ flex: '0 0 auto', borderRadius: 99, height: 36, padding: '0 19px', fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', ...(on ? lgTint('47,107,255') : LG), color: on ? '#fff' : '#C3C1CE' }}>
                  {c.label} {c.n}
                </button>
              );
            })}
          </div>

          {/* judul bagian */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '26px 0 16px' }}>
            <span style={{ width: 4, height: 18, borderRadius: 2, background: '#E5252A' }} />
            <span style={{ fontSize: 16, fontWeight: 800, letterSpacing: 1.6 }}>{SECTION[filter]}</span>
          </div>

          {shownFavs.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#A9A7B8', fontSize: 14, padding: '60px 0' }}>Tidak ada hasil</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '20px 9px' }}>
              {shownFavs.map(v => <PosterFav key={v.item.link} v={v} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
