// Pengganti lib/db.ts musikmu untuk Komikita: MODE TAMU (tanpa Supabase).
// Like & riwayat disimpan di localStorage perangkat. Nama method sama persis dengan aslinya,
// jadi Player.tsx tidak perlu diubah. Nanti bisa diganti ke Firebase tanpa menyentuh Player.
import type { Track } from './store';

const LIKED = 'musik-liked';
const HIST = 'musik-history';
const read = <T,>(k: string): T[] => {
  try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; }
};
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const db = {
  async isLiked(videoId: string) { return read<Track>(LIKED).some(t => t.videoId === videoId); },
  async addLikedSong(track: Track) {
    const l = read<Track>(LIKED).filter(t => t.videoId !== track.videoId);
    write(LIKED, [track, ...l]);
  },
  async removeLikedSong(videoId: string) { write(LIKED, read<Track>(LIKED).filter(t => t.videoId !== videoId)); },
  async getLikedSongs() { return read<Track>(LIKED); },
  async addToHistory(track: Track) {
    const h = read<Track>(HIST).filter(t => t.videoId !== track.videoId);
    write(HIST, [track, ...h].slice(0, 100));
  },
  async getHistory() { return read<Track>(HIST); },
};
