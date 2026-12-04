'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Search as SearchIcon, X, Loader2, Heart, History } from 'lucide-react';
import type { Track } from '@/lib/music/store';
import { TrackItem } from '@/components/music/TrackItem';
import { db } from '@/lib/music/db';

const MOODS = ['Anime OST', 'Lagu Indonesia', 'Lofi', 'Semangat', 'Galau', 'J-Pop', 'K-Pop', 'Santai'];
type Tab = 'cari' | 'suka' | 'riwayat';

export default function MusikPage() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('cari');
  const [res, setRes] = useState<Track[]>([]);
  const [saved, setSaved] = useState<Track[]>([]);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);

  const search = async (query: string) => {
    if (!query.trim()) return;
    const my = ++seq.current;
    setTab('cari'); setLoading(true);
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(query)}&type=song`);
      const d = await r.json();
      if (my === seq.current) setRes(Array.isArray(d) ? d : []);
    } catch { if (my === seq.current) setRes([]); }
    if (my === seq.current) setLoading(false);
  };

  useEffect(() => { search('lagu indonesia terbaru'); }, []);
  useEffect(() => {
    if (tab === 'suka') db.getLikedSongs().then(setSaved);
    if (tab === 'riwayat') db.getHistory().then(setSaved);
  }, [tab]);

  const list = tab === 'cari' ? res : saved;
  const tabs: { id: Tab; label: string }[] = [{ id: 'cari', label: 'Cari' }, { id: 'suka', label: 'Disukai' }, { id: 'riwayat', label: 'Riwayat' }];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white pb-36">
      {/* Menu bawah Komikita disembunyikan di halaman musik (cadangan, selain aturan di BottomNav) */}
      <style>{`nav { display: none !important; }`}</style>
      <div className="sticky top-0 z-30 bg-gradient-to-b from-[#0A0A0A] via-[#0A0A0A]/95 to-transparent backdrop-blur-xl px-4 pt-4 pb-2">
        <div className="flex items-center gap-3 mb-3">
          <button onClick={() => router.back()} className="w-10 h-10 -ml-2 flex items-center justify-center rounded-full hover:bg-white/10"><ArrowLeft className="w-6 h-6" /></button>
          <h1 className="text-xl font-bold">Musik</h1>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); search(q); }} className="relative">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari lagu atau artis…" enterKeyHint="search"
            className="w-full bg-[#2A2A2A] text-white rounded-full py-2.5 pl-11 pr-10 focus:outline-none focus:ring-1 focus:ring-white/30 border border-white/5" />
          {q && <button type="button" onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50"><X className="w-5 h-5" /></button>}
        </form>
        <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">
          {tabs.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`whitespace-nowrap px-4 py-[7px] rounded-full text-[13px] font-semibold flex items-center gap-1.5 ${tab === t.id ? 'bg-white text-black' : 'bg-white/10 text-white'}`}>
              {t.id === 'suka' && <Heart className="w-3.5 h-3.5" />}{t.id === 'riwayat' && <History className="w-3.5 h-3.5" />}{t.label}
            </button>
          ))}
        </div>
        {tab === 'cari' && (
          <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
            {MOODS.map(m => <button key={m} onClick={() => { setQ(m); search(m); }} className="whitespace-nowrap px-3 py-1.5 rounded-lg text-xs bg-[#1C1C1E] border border-white/5 text-white/80">{m}</button>)}
          </div>
        )}
      </div>

      <div className="px-2 mt-2">
        {loading && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-white/50" /></div>}
        {!loading && list.length === 0 && (
          <p className="text-center text-white/40 text-sm py-16">{tab === 'cari' ? 'Lagu tidak ditemukan.' : tab === 'suka' ? 'Belum ada lagu yang disukai.' : 'Belum ada riwayat putar.'}</p>
        )}
        {!loading && list.map(t => <TrackItem key={t.videoId} track={t} queue={list} />)}
      </div>
    </div>
  );
}
