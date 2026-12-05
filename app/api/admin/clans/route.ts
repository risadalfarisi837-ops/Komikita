import { adminDb } from '@/lib/firebase-admin';
import { guard, json } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const db = adminDb();
    const v = ((await db.ref('clans').get()).val() || {}) as Record<string, any>;
    const rows = Object.entries(v).map(([id, c]) => ({
      id,
      name: String(c?.name || '-'),
      tag: String(c?.tag || ''),
      owner: String(c?.owner || ''),
      members: Number(c?.members) || 0,
      xp: Number(c?.xp) || 0,
      treasury: Number(c?.treasury) || 0,
      join: String(c?.join || 'open'),
      createdAt: Number(c?.createdAt) || 0,
    })).sort((a, b) => b.xp - a.xp).slice(0, 100);
    const owners = Array.from(new Set(rows.map((r) => r.owner).filter(Boolean)));
    const names: Record<string, string> = {};
    await Promise.all(owners.map(async (u) => {
      try { names[u] = String((await db.ref(`users/${u}/displayName`).get()).val() || ''); } catch { /* abaikan */ }
    }));
    return json({ total: Object.keys(v).length, rows: rows.map((r) => ({ ...r, ownerName: names[r.owner] || '' })) });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat clan' }, 500);
  }
}
