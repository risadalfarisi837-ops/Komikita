import { NextResponse } from 'next/server';
import { getDetail } from '@/lib/komikIndo';
import { cached } from '@/lib/mangaCache';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
        return NextResponse.json({ success: false, message: 'URL is required' }, { status: 400 });
    }

    try {
        // Kunci cache hanya dari UUID yang valid; tanpa UUID langsung ke sumber seperti biasa.
        const id = (url.match(UUID_RE) || [''])[0].toLowerCase();
        const data = id ? await cached('detail_' + id, 30 * 60 * 1000, () => getDetail(url)) : await getDetail(url);
        return NextResponse.json({ success: true, data }, {
            headers: {
                'Cache-Control': 's-maxage=3600, stale-while-revalidate',
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message, officialUrl: error.officialUrl }, { status: error.officialUrl ? 200 : 500 });
    }
}
