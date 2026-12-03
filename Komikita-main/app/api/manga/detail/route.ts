import { NextResponse } from 'next/server';
import { getDetail } from '@/lib/komikIndo';
import { cached } from '@/lib/mangaCache';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
        return NextResponse.json({ success: false, message: 'URL is required' }, { status: 400 });
    }

    try {
        // Gunakan URL sebagai cache key
        const cacheKey = 'detail_' + Buffer.from(url).toString('base64').slice(0, 32);
        const data = await cached(cacheKey, 30 * 60 * 1000, () => getDetail(url));
        return NextResponse.json({ success: true, data }, {
            headers: { 'Cache-Control': 's-maxage=3600, stale-while-revalidate' },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
