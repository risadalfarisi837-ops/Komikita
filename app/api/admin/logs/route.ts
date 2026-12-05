import { adminDb } from '@/lib/firebase-admin';
import { guard, json } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const v = ((await adminDb().ref('adminLog').orderByKey().limitToLast(150).get()).val() || {}) as Record<string, any>;
    const rows = Object.entries(v).map(([id, x]) => ({ id, t: Number(x.t) || 0, u: String(x.u || ''), a: String(x.a || ''), d: String(x.d || '') })).sort((a, b) => b.t - a.t);
    return json({ rows });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat log' }, 500);
  }
}
