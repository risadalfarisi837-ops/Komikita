import { adminDb } from '@/lib/firebase-admin';
import { authUid, json } from '@/lib/wallet';
import { econ } from '@/lib/econ';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Semua transaksi Crystal dan item mancing: sell | buyRod | buyBait | upgradeRod | gacha | gaya | starter | freeBait |
// devGive | mission | checkin | giftClaim | clanDonate | clanClaim. Logikanya di lib/econ.ts.
export async function POST(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const uid = await authUid(req);
    if (!uid) return json({ error: 'Sesi login tidak valid' }, 401);
    const body = await req.json().catch(() => ({} as any));
    const r = await econ(adminDb(), uid, body);
    return json(r.b, r.s);
  } catch {
    return json({ error: 'Terjadi kesalahan, coba lagi' }, 500);
  }
}
