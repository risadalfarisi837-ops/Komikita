import { NextResponse } from 'next/server';
import { listDebug } from '@/lib/komikIndo';

// Diagnosa scraper: /api/manga/debug?path=/komik-terbaru/ menampilkan hasil parse + HTML kartu pertama.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: Request) {
    const path = new URL(request.url).searchParams.get('path') || '/komik-terbaru/';
    try {
        return NextResponse.json({ success: true, data: await listDebug(path) });
    } catch (e: any) {
        return NextResponse.json({ success: false, message: e?.message || 'gagal' }, { status: 500 });
    }
}
