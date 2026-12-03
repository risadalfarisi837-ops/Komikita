import { NextResponse } from 'next/server';
import { getChapter, chapterDebug } from '@/lib/komikIndo';

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
        return NextResponse.json({ success: false, message: 'URL is required' }, { status: 400 });
    }

    try {
        if (searchParams.get('debug') === '1') {
            return NextResponse.json(await chapterDebug(url), { headers: { 'Cache-Control': 'no-store' } });
        }
        const data = await getChapter(url, { lite: searchParams.get('lite') === '1' });
        // Alamat gambar MangaDex@Home bersifat sementara, jadi jangan di-cache lama
        return NextResponse.json({ success: true, data }, {
            headers: {
                'Cache-Control': 's-maxage=300, stale-while-revalidate',
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
