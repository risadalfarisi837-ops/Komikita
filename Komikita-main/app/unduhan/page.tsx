'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Download, Trash2, ChevronDown } from 'lucide-react';
import { deleteDl, listDlAll } from '@/lib/downloads';
import { confirmDialog } from '@/components/Dialog';

type Row = Awaited<ReturnType<typeof listDlAll>>[number];

const MUTE = 'rgba(255,255,255,.45)';

function fmtSize(b: number) {
  if (b >= 1024 ** 3) return (b / 1024 ** 3).toFixed(2).replace('.', ',') + ' GB';
  if (b >= 1024 ** 2) return Math.round(b / 1024 ** 2) + ' MB';
  return Math.max(1, Math.round(b / 1024)) + ' KB';
}
const numOf = (s: string) => { const n = parseFloat(s); return Number.isFinite(n) ? n : -1; };

export default function UnduhanPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);

  const load = () => listDlAll().then(setRows).catch(() => setRows([]));
  useEffect(() => {
    load();
    navigator.storage?.estimate?.().then((e) => setUsage({ used: e.usage || 0, quota: e.quota || 0 })).catch(() => {});
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, { link: string; title: string; thumb: string; size: number; items: Row[] }>();
    for (const r of rows || []) {
      const g = map.get(r.mangaLink) || { link: r.mangaLink, title: r.mangaTitle, thumb: r.mangaThumb, size: 0, items: [] };
      g.items.push(r); g.size += r.size;
      map.set(r.mangaLink, g);
    }
    const arr = Array.from(map.values());
    arr.forEach((g) => g.items.sort((a, b) => numOf(b.chapterNumber) - numOf(a.chapterNumber)));
    return arr.sort((a, b) => Math.max(...b.items.map((i) => i.savedAt)) - Math.max(...a.items.map((i) => i.savedAt)));
  }, [rows]);

  const total = (rows || []).reduce((a, r) => a + r.size, 0);

  const chHref = (r: Row) => `/chapter?url=${encodeURIComponent(r.link)}&thumb=${encodeURIComponent(r.mangaThumb || '')}&mangaTitle=${encodeURIComponent(r.mangaTitle || '')}`;

  const delOne = async (r: Row) => {
    if (!await confirmDialog({ title: 'Hapus unduhan?', message: `Ch. ${r.chapterNumber || r.title} akan dihapus dari perangkat. Kamu bisa mengunduhnya lagi nanti.`, okText: 'Hapus', danger: true })) return;
    await deleteDl(r.link).catch(() => {});
    load();
  };
  const delManga = async (g: { title: string; items: Row[] }) => {
    if (!await confirmDialog({ title: 'Hapus semua unduhan?', message: `${g.items.length} chapter "${g.title}" akan dihapus dari perangkat.`, okText: 'Hapus semua', danger: true })) return;
    await Promise.all(g.items.map((r) => deleteDl(r.link).catch(() => {})));
    load();
  };

  return (
    <div style={{ background: '#1B1A20', color: '#fff', minHeight: '100vh', padding: '18px 18px 140px' }}>
      <style>{`a{text-decoration:none;color:inherit} button{font-family:inherit;cursor:pointer}`}</style>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button onClick={() => router.back()} aria-label="Kembali" style={{ width: 40, height: 40, marginLeft: -8, borderRadius: 99, border: 0, background: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><ArrowLeft style={{ width: 22, height: 22 }} /></button>
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.8 }}>Unduhan</h1>
          <div style={{ marginTop: 2, fontSize: 13, fontWeight: 500, color: MUTE }}>{rows ? `${rows.length} chapter · ${fmtSize(total)}` : 'Memuat…'}</div>
        </div>
      </div>

      {/* info penyimpanan */}
      <div style={{ marginTop: 18, borderRadius: 18, background: '#26252C', padding: '14px 16px', fontSize: 13, lineHeight: 1.5, color: 'rgba(255,255,255,.62)' }}>
        Chapter yang diunduh disimpan <b style={{ color: '#fff' }}>di dalam aplikasi/browser ini</b> (bukan di folder Download), jadi tidak terlihat di File Manager. Kalau data aplikasi atau browser dihapus, unduhan ikut hilang.
        {usage && usage.quota > 0 && <div style={{ marginTop: 8, color: MUTE }}>Memori aplikasi terpakai {fmtSize(usage.used)} dari ±{fmtSize(usage.quota)} yang tersedia.</div>}
      </div>

      {rows && groups.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 px-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#1A1A1F] flex items-center justify-center mb-4 border border-white/5"><Download className="w-8 h-8 text-gray-600" /></div>
          <p className="text-white font-bold">Belum ada unduhan</p>
          <p className="text-gray-500 text-sm mt-1">Buka halaman manga, lalu tap ikon unduh untuk membaca tanpa internet.</p>
          <Link href="/" className="mt-6 px-6 py-3 bg-[#2A2931] text-white font-bold text-sm rounded-full">Jelajahi Manga</Link>
        </div>
      )}

      <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {groups.map((g) => {
          const isOpen = !!open[g.link];
          return (
            <div key={g.link} style={{ borderRadius: 20, background: '#26252C', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12 }}>
                <Link href={`/manga?url=${encodeURIComponent(g.link)}`} style={{ flex: '0 0 auto' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g.thumb} alt="" referrerPolicy="no-referrer" style={{ width: 56, height: 76, borderRadius: 12, objectFit: 'cover', background: '#34333C', display: 'block' }} />
                </Link>
                <button onClick={() => setOpen((o) => ({ ...o, [g.link]: !o[g.link] }))} style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none', border: 0, color: '#fff', padding: 0 }}>
                  <p style={{ margin: 0, fontSize: 15.5, fontWeight: 800, letterSpacing: -0.3, lineHeight: 1.25, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{g.title}</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12.5, color: MUTE, fontWeight: 500 }}>{g.items.length} chapter · {fmtSize(g.size)}</p>
                </button>
                <button onClick={() => setOpen((o) => ({ ...o, [g.link]: !o[g.link] }))} aria-label="Buka daftar chapter" style={{ width: 36, height: 36, borderRadius: 99, border: 0, background: 'none', color: MUTE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ChevronDown style={{ width: 20, height: 20, transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                </button>
              </div>
              {isOpen && (
                <div style={{ borderTop: '1px solid rgba(255,255,255,.06)', padding: '6px 12px 12px' }}>
                  {g.items.map((r) => (
                    <div key={r.link} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0' }}>
                      <Link href={chHref(r)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ width: 26, height: 26, borderRadius: 99, background: 'rgba(46,204,113,.15)', color: '#2ecc71', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}><Check style={{ width: 15, height: 15 }} /></span>
                        <span style={{ minWidth: 0 }}>
                          <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700 }}>{r.chapterNumber ? `Ch. ${r.chapterNumber}` : r.title}</span>
                          <span style={{ display: 'block', fontSize: 12, color: MUTE }}>{r.size ? fmtSize(r.size) : ''}</span>
                        </span>
                      </Link>
                      <button onClick={() => delOne(r)} aria-label="Hapus unduhan" style={{ width: 36, height: 36, borderRadius: 99, border: 0, background: 'none', color: MUTE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 style={{ width: 17, height: 17 }} /></button>
                    </div>
                  ))}
                  <button onClick={() => delManga(g)} style={{ marginTop: 8, width: '100%', height: 40, borderRadius: 99, border: 0, background: 'rgba(229,72,77,.14)', color: '#ff6b70', fontSize: 13.5, fontWeight: 800 }}>Hapus semua chapter manga ini</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
