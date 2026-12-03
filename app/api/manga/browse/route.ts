import { NextResponse, after } from 'next/server';
import { browse } from '@/lib/komikIndo';

// Frontend masih mengirim "path" gaya lama (/genres/action/, /type/manhwa/, /daftar-manga/?status=ongoing&orderby=popular,
// dengan halaman lewat &page=N atau /page/N/). Di sini path itu diterjemahkan ke filter API MangaDex.
function parsePath(path: string) {
    const pageMatch = path.match(/[?&]page=(\d+)/) || path.match(/\/page\/(\d+)/);
    const page = pageMatch ? parseInt(pageMatch[1]) : 1;

    const [pathname, query = ''] = path.split('?');
    const qs = new URLSearchParams(query);

    const genre = (pathname.match(/\/genres?\/([^/]+)/) || [])[1];
    const type = (pathname.match(/\/(?:type\/)?(manga|manhwa|manhua)\/?(?:page\/\d+\/?)?$/i) || [])[1]?.toLowerCase();
    const status = qs.get('status') || undefined;
    const order = qs.get('orderby') === 'update' ? 'update' : 'popular';

    return { page, genre, type, status, order } as const;
}

// Cache di memori server + dedup request yang sama. Data segar 5 menit; setelah itu data lama tetap
// langsung dikirim (cepat) sambil diperbarui di belakang layar, sampai batas 6 jam.
type Filter = ReturnType<typeof parsePath>;
const memo = new Map<string, { t: number; data: any }>();
const inflight = new Map<string, Promise<any>>();
const FRESH_MS = 5 * 60_000;
const STALE_MS = 6 * 3600_000;

function load(key: string, filter: Filter, fast: boolean) {
    let p = inflight.get(key);
    if (!p) {
        p = browse(filter, { fast })
            .then((data) => {
                memo.set(key, { t: Date.now(), data });
                if (memo.size > 120) memo.delete(memo.keys().next().value as string);
                return data;
            })
            .finally(() => { inflight.delete(key); });
        inflight.set(key, p);
    }
    return p;
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const path = searchParams.get('path') || '/daftar-manga/?orderby=popular';
    // fast=1: komik yang chapter terbarunya belum diketahui dikirim dulu dengan tanda pending (dilengkapi lewat /api/manga/latest)
    const fast = searchParams.get('fast') === '1';
    const filter = parsePath(path);
    const key = `${fast ? 'f' : 's'}|${path}`;
    const headers = { 'Cache-Control': 's-maxage=300, stale-while-revalidate=86400' };

    try {
        const hit = memo.get(key);
        if (hit && Date.now() - hit.t < STALE_MS) {
            if (Date.now() - hit.t > FRESH_MS) after(() => { load(key, filter, fast).catch(() => {}); });
            return NextResponse.json({ success: true, data: hit.data }, { headers });
        }
        const result = await load(key, filter, fast);
        return NextResponse.json({ success: true, data: result }, { headers });
    } catch (error: any) {
        console.error('[browse] Error:', error.message);
        return NextResponse.json(
            { success: false, message: error.message, data: { items: [], hasMore: false, total: 0, page: filter.page } },
            { status: 500 }
        );
    }
}
