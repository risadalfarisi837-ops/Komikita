import { adminDb } from '@/lib/firebase-admin';
import { settleOrder } from '@/lib/topupSettle';
import { midtransKey, midtransStatus } from '@/lib/midtrans';
import { PROMO_PACKS } from '@/lib/promoPacks';
import { getPremiumPlan } from '@/lib/premiumPlans';
import { guard, json, logAction } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const labelOf = (o: any): string => {
  if (o?.kind === 'promo') return (PROMO_PACKS as any)[o.pack]?.nama || 'Paket promo';
  if (o?.kind === 'premium') return 'Premium ' + (getPremiumPlan(String(o.plan))?.nama || '');
  const n = (Number(o?.amount) || 0) + (Number(o?.bonus) || 0);
  return `${n.toLocaleString('id-ID')} ${o?.currency === 'crystal' ? 'Crystal' : 'Gems'}`;
};

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const db = adminDb();
    const v = ((await db.ref('topups').orderByKey().limitToLast(300).get()).val() || {}) as Record<string, any>;
    const entries = Object.entries(v).sort((a, b) => (Number(b[1]?.createdAt) || 0) - (Number(a[1]?.createdAt) || 0));
    const uids = Array.from(new Set(entries.map(([, o]) => String(o?.uid || '')).filter(Boolean))).slice(0, 120);
    const names: Record<string, string> = {};
    await Promise.all(uids.map(async (u) => {
      try { names[u] = String((await db.ref(`users/${u}/displayName`).get()).val() || ''); } catch { /* abaikan */ }
    }));
    return json({
      canRecheck: !!midtransKey(),
      rows: entries.map(([id, o]) => ({
        id, uid: String(o?.uid || ''), name: names[String(o?.uid || '')] || '', kind: String(o?.kind || 'topup'), label: labelOf(o),
        rupiah: Number(o?.rupiah) || 0, status: String(o?.status || ''), createdAt: Number(o?.createdAt) || 0, paidAt: Number(o?.paidAt) || 0,
        method: String(o?.method || o?.via || ''),
      })),
    });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat transaksi' }, 500);
  }
}

// Cek ulang pesanan yang masih pending ke Midtrans. Saldo hanya masuk kalau Midtrans bilang lunas dengan nominal yang sama.
export async function POST(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const b = await req.json().catch(() => ({} as any));
    const id = String(b?.id || '');
    if (!/^TU-[a-z0-9-]+$/i.test(id)) return json({ error: 'Order tidak valid' }, 400);
    if (!midtransKey()) return json({ error: 'MIDTRANS_SERVER_KEY belum diisi' }, 503);
    const db = adminDb();
    const o = (await db.ref('topups/' + id).get()).val();
    if (!o) return json({ error: 'Order tidak ditemukan' }, 404);
    if (o.status === 'paid' || o.status === 'failed') return json({ status: o.status });
    const r = await settleOrder(db, id, await midtransStatus(id));
    await logAction(g.user, 'transaksi', `cek ulang ${id} -> ${r.status}`);
    return json({ status: r.status, note: r.error || '' });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal mengecek' }, 500);
  }
}
