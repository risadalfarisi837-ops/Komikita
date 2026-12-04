import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { getPremiumPlan } from '@/lib/premiumPlans';

// Papan Premium 30D / 7D = jumlah hari Premium yang DIBELI dalam rentang itu
// (Midtrans: topups kind premium status paid; Saweria: premiumOrders status approved).
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams.get('p');
  const since = Date.now() - (p === '7d' ? 7 : 30) * 86400000;
  const sum: Record<string, number> = {};
  const add = (uid: unknown, planId: unknown) => {
    const plan = getPremiumPlan(String(planId));
    if (!uid || !plan) return;
    sum[String(uid)] = (sum[String(uid)] || 0) + plan.hari;
  };
  try {
    const db = adminDb();
    const [t, o] = await Promise.all([
      db.ref('topups').orderByKey().limitToLast(2000).get(),
      db.ref('premiumOrders').orderByKey().limitToLast(2000).get(),
    ]);
    t.forEach((c) => {
      const v = c.val() || {};
      if (v.kind === 'premium' && v.status === 'paid' && Number(v.paidAt) >= since) add(v.uid, v.plan);
    });
    o.forEach((c) => {
      const v = c.val() || {};
      if (v.status === 'approved' && Number(v.approvedAt) >= since) add(v.uid, v.plan);
    });
  } catch (e: any) {
    return NextResponse.json({ rows: [], error: e?.message || 'gagal' });
  }
  const rows = Object.entries(sum)
    .map(([uid, value]) => ({ uid, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 100);
  return NextResponse.json({ rows }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
}
