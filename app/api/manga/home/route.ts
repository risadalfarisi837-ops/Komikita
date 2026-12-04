import { NextResponse } from 'next/server';
import { homeCategories } from '@/lib/komikIndo';
import { cached } from '@/lib/mangaCache';

// Jangan di-cache/prerender oleh Next (dulu `revalidate` bikin hasil kosong saat build ikut membeku).
// Cache sudah ditangani sendiri oleh cached() (Firebase, 30 menit).
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TTL = 30 * 60 * 1000;

// Hasil kosong dianggap gagal: jangan pernah disimpan sebagai cache.
async function loadHome() {
    const d = await homeCategories();
    if (!Array.isArray(d) || d.length === 0) throw new Error('Daftar komik kosong dari sumber');
    return d;
}

export async function GET() {
    try {
        let data: any[] = [];
        try { data = await cached('home4', TTL, loadHome); } catch {}
        // Cache lama yang sudah terlanjur berisi [] -> paksa ambil ulang (ttl 0)
        if (!Array.isArray(data) || data.length === 0) data = await cached('home4', 0, loadHome);
        return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error: any) {
        return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
}
