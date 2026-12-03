import { NextResponse } from 'next/server';

// Endpoint ini tidak relevan untuk scraper Komikcast/Kiryuu — return kosong saja.
export const dynamic = 'force-dynamic';

export async function GET() {
    return NextResponse.json({ success: true, data: {} });
}
