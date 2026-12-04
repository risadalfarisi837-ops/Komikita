// Unduhan chapter untuk dibaca offline. Gambar disimpan sebagai Blob di IndexedDB (bukan localStorage, kuotanya terlalu kecil).
// Hanya dipakai di sisi klien.

const DB_NAME = 'komikita-dl';
const STORE = 'chapters';

export interface DlMeta {
  mangaLink: string;
  mangaTitle: string;
  mangaThumb: string;
  title: string;
  chapterNumber: string;
  prev: string | null; // chapter sebelumnya (lebih lama)
  next: string | null; // chapter berikutnya (lebih baru)
}
export interface DlRecord extends DlMeta {
  link: string; // link chapter (kunci)
  pages: Blob[];
  size: number;
  savedAt: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const abortErr = () => Object.assign(new Error('Dihentikan'), { name: 'AbortError' });

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Penyimpanan tidak didukung di perangkat ini')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const st = req.result.createObjectStore(STORE, { keyPath: 'link' });
      st.createIndex('mangaLink', 'mangaLink', { unique: false });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan'));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (st: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    let value: T;
    req.onsuccess = () => { value = req.result; };
    tx.oncomplete = () => { db.close(); resolve(value); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  }));
}

export const getDl = (link: string): Promise<DlRecord | null> =>
  run<DlRecord | undefined>('readonly', (st) => st.get(link)).then((r) => r || null);

export const deleteDl = (link: string): Promise<void> =>
  run('readwrite', (st) => st.delete(link)).then(() => undefined);

/** Link semua chapter yang sudah terunduh untuk satu manga. */
export function listDlLinks(mangaLink: string): Promise<Set<string>> {
  return run<IDBValidKey[]>('readonly', (st) => st.index('mangaLink').getAllKeys(IDBKeyRange.only(mangaLink)))
    .then((keys) => new Set(keys.map(String)));
}

/** Semua unduhan (tanpa isi gambar), untuk daftar "Unduhan". */
export function listDlAll(): Promise<Omit<DlRecord, 'pages'>[]> {
  return run<DlRecord[]>('readonly', (st) => st.getAll()).then((all) =>
    all.map(({ pages, ...rest }) => { void pages; return rest; }));
}

function putDl(rec: DlRecord): Promise<void> {
  return run('readwrite', (st) => st.put(rec)).then(() => undefined).catch((e: any) => {
    if (e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message)))) throw new Error('Penyimpanan penuh');
    throw e;
  });
}

/** Best effort: true kalau sedang pakai data seluler (dipakai untuk setelan "Unduh hanya lewat Wi-Fi"). */
export function isCellular(): boolean {
  const c = typeof navigator !== 'undefined' ? (navigator as any).connection : null;
  return !!c && c.type === 'cellular';
}

async function fetchJson(url: string, signal?: AbortSignal) {
  let last = 'Gagal memuat chapter';
  for (let i = 0; i < 4; i++) {
    if (signal?.aborted) throw abortErr();
    try {
      const res = await fetch(url, { signal });
      const j = await res.json();
      if (j?.success) return j.data;
      last = j?.message || last;
    } catch (e: any) {
      if (e?.name === 'AbortError') throw e;
      last = e?.message || last;
    }
    await sleep(2500 * (i + 1)); // kena batas permintaan MangaDex -> tunggu lalu coba lagi
  }
  throw new Error(last);
}

async function fetchBlob(src: string, signal?: AbortSignal): Promise<Blob> {
  const tries = [src, `/api/img?url=${encodeURIComponent(src)}`];
  for (let round = 0; round < 2; round++) {
    for (const u of tries) {
      if (signal?.aborted) throw abortErr();
      try {
        const res = await fetch(u, { signal, referrerPolicy: 'no-referrer' });
        if (!res.ok) continue;
        const b = await res.blob();
        if (b.size > 0 && (b.type.startsWith('image/') || b.type === '')) return b;
      } catch (e: any) {
        if (e?.name === 'AbortError') throw e;
      }
    }
    await sleep(1200);
  }
  throw new Error('Gagal mengunduh gambar');
}

/** Unduh satu chapter penuh. onProgress menerima 0..1. */
export async function downloadChapter(link: string, meta: DlMeta, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<void> {
  const data = await fetchJson(`/api/manga/chapter?url=${encodeURIComponent(link)}&lite=1`, signal);
  const images: string[] = data.images || [];
  if (!images.length) throw new Error('Chapter tidak punya gambar');
  const pages: Blob[] = new Array(images.length);
  let next = 0, done = 0;
  onProgress?.(0);
  const worker = async () => {
    while (next < images.length) {
      const i = next++;
      pages[i] = await fetchBlob(images[i], signal);
      done++;
      onProgress?.(done / images.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, images.length) }, worker));
  const size = pages.reduce((a, b) => a + b.size, 0);
  await putDl({ ...meta, link, pages, size, savedAt: Date.now() });
}
