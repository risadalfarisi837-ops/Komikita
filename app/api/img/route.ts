import { NextResponse } from 'next/server';

// Proxy gambar cadangan. Dipakai chapter/page.tsx kalau gambar gagal dimuat langsung.
// Host yang diizinkan: MangaDex (lama) + CDN/situs Komikindo, Komikcast & Kiryuu (pakai Referer situs asal supaya lolos anti-hotlink).
export const dynamic = 'force-dynamic';

const MAX_BYTES = 15 * 1024 * 1024;

function isAllowedHost(host: string, pathname = '') {
    const h = host.toLowerCase();
    if (h === 'localhost' || /^[\d.]+$/.test(h) || h.includes(':') || h.endsWith('.local') || h.endsWith('.internal')) return false;
    return h === 'mangadex.org' || h.endsWith('.mangadex.org') || h.endsWith('.mangadex.network')
        || h === 'komiku.org' || h.endsWith('.komiku.org')
        || h === 'berkasdrive.com' || h.endsWith('.berkasdrive.com')
        || /(^|\.)komikindo\./.test(h) || /(^|\.)komikcast\./.test(h) || /(^|\.)kiryuu\./.test(h)
        // Komikindo menyajikan halaman chapter dari domain CDN acak yang sering berganti, selalu di path /media/<id>/…
        || /^\/media\/\d+\//.test(pathname);
}

// Referer yang cocok dengan sumber gambar (CDN komikcast menolak request tanpa/dengan Referer asing)
function refererFor(host: string) {
    const h = host.toLowerCase();
    if (h.includes('kiryuu')) return 'https://kiryuu.net/';
    if (h.includes('mangadex')) return '';
    if (h.includes('komikcast')) return 'https://komikcast.dev/';
    return (process.env.KOMIKINDO_URL || 'https://s1.komikindo.ceo').replace(/\/+$/, '') + '/';
}

export async function GET(request: Request) {
    const raw = new URL(request.url).searchParams.get('url');
    if (!raw) return NextResponse.json({ success: false, message: 'URL is required' }, { status: 400 });

    let target: URL;
    try { target = new URL(raw); } catch { return NextResponse.json({ success: false, message: 'URL tidak valid' }, { status: 400 }); }
    if (target.protocol !== 'https:' || !isAllowedHost(target.hostname, target.pathname)) {
        return NextResponse.json({ success: false, message: 'URL tidak diizinkan' }, { status: 400 });
    }

    try {
        const res = await fetch(target.toString(), {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36',
                Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
                ...(refererFor(target.hostname) ? { Referer: refererFor(target.hostname) } : {}),
            },
            redirect: 'follow',
            signal: AbortSignal.timeout(15000),
        });
        const type = res.headers.get('content-type') || '';
        if (!res.ok || !type.startsWith('image/')) {
            return NextResponse.json({ success: false, message: `Sumber membalas ${res.status} (${type || 'tanpa tipe'})` }, { status: 502 });
        }
        const buf = await res.arrayBuffer();
        if (buf.byteLength > MAX_BYTES) {
            return NextResponse.json({ success: false, message: 'Gambar terlalu besar' }, { status: 502 });
        }
        return new NextResponse(buf, {
            headers: {
                'Content-Type': type,
                'Cache-Control': 'public, max-age=86400, s-maxage=604800, immutable',
            },
        });
    } catch (e: any) {
        return NextResponse.json({ success: false, message: e?.message || 'Gagal mengambil gambar' }, { status: 502 });
    }
}
