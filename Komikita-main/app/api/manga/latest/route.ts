import { NextResponse } from 'next/server';
import { latestInfo } from '@/lib/komikIndo';
import { cached } from '@/lib/mangaCache';

// Melengkapi chapter terbaru untuk komik yang di daftar Jelajah masih berstatus pending.
// Frontend memanggil per 6 id supaya tiap request singkat (aman dari batas waktu serverless).
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const ids = (searchParams.get('ids') || '').split(',').map((s) => s.trim()).filter((s) => UUID.test(s)).slice(0, 8);
    if (!ids.length) return NextResponse.json({ success: false, message: 'ids wajib diisi' }, { status: 400 });
    try {
        const data: Record<string, any> = {};
        await Promise.all(ids.map(async (id) => {
            data[id] = await cached('latest_' + id, 10 * 60 * 1000, async () => (await latestInfo([id]))[id]);
        }));
        return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=3600' } });
    } catch (e: any) {
        return NextResponse.json({ success: false, message: e?.message || 'Gagal' }, { status: 500 });
    }
}
