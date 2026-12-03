// Cache daftar Jelajah di HP (localStorage) supaya halaman langsung terisi tanpa nunggu server,
// plus prefetch dari Beranda supaya data Jelajah sudah siap sebelum tab-nya dibuka.
export type BrowseItem = {
  title: string; link: string; thumb: string; type?: string; score?: string; chapter?: string; time?: string; pending?: boolean;
};
type Entry = { items: BrowseItem[]; hasMore: boolean; ts: number };

const PFX = 'komikita-browse-v3:';
export const BROWSE_FRESH_MS = 3 * 60_000;
const BROWSE_MAX_MS = 6 * 3600_000;
export const DEFAULT_BROWSE_PATH = '/daftar-manga/?orderby=update';
export const browseUrl = (path: string) => `/api/manga/browse?path=${encodeURIComponent(path)}&fast=1`;
export const uuidOf = (link: string) => (link.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i) || [''])[0].toLowerCase();

export function readBrowseCache(path: string): Entry | null {
  try {
    const raw = localStorage.getItem(PFX + path);
    if (!raw) return null;
    const e = JSON.parse(raw) as Entry;
    if (!Array.isArray(e.items) || !e.items.length || Date.now() - e.ts > BROWSE_MAX_MS) return null;
    return e;
  } catch { return null; }
}

export function writeBrowseCache(path: string, items: BrowseItem[], hasMore: boolean) {
  if (!items.length) return;
  try { localStorage.setItem(PFX + path, JSON.stringify({ items, hasMore, ts: Date.now() })); } catch { /* penuh/diblokir: abaikan */ }
}

// Dipanggil dari Beranda setelah beranda selesai dimuat (supaya tidak berebut dengan request beranda).
export async function prefetchBrowse(path: string = DEFAULT_BROWSE_PATH) {
  try {
    const n = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (n.connection?.saveData) return;
    const c = readBrowseCache(path);
    if (c && Date.now() - c.ts < BROWSE_FRESH_MS) return;
    const res = await fetch(browseUrl(path));
    const json = await res.json();
    if (json.success && Array.isArray(json.data?.items)) writeBrowseCache(path, json.data.items, !!json.data.hasMore);
  } catch { /* prefetch opsional */ }
}

// Hapus otomatis cache daftar versi lama (mis. data MangaDex) dari HP
if (typeof window !== 'undefined') {
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith('komikita-browse-') && !k.startsWith(PFX))
      .forEach(k => localStorage.removeItem(k));
  } catch { /* abaikan */ }
}
