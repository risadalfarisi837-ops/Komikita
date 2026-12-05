import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { syncSultan } from '@/lib/sultan';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Sinkronkan gelar Sultan (Top 1 papan Premium). Aman dipanggil publik: hasilnya selalu dihitung dari data server
// dan dibatasi 1x tiap 5 menit (lihat lib/sultan.ts). Dipanggil otomatis saat papan Premium dibuka + cron harian.
export async function GET() {
  try {
    const r = await syncSultan(adminDb());
    return NextResponse.json({ success: true, ...r }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e: any) {
    return NextResponse.json({ success: false, message: e?.message || 'gagal' }, { status: 500 });
  }
}
