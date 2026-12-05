import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { guard, json, wibDay } from '@/lib/adminApi';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 86400_000;

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const db = adminDb();
    const now = Date.now();
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) days.push(wibDay(now - i * DAY));
    const signups: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]));
    const revenue: Record<string, number> = Object.fromEntries(days.map((d) => [d, 0]));

    // akun terdaftar (dari Firebase Auth)
    let total = 0, new24 = 0, new7 = 0, blocked = 0;
    let token: string | undefined;
    for (let page = 0; page < 40; page++) {
      const r = await adminAuth().listUsers(1000, token);
      for (const u of r.users) {
        total++;
        if (u.disabled) blocked++;
        const t = Date.parse(u.metadata.creationTime);
        if (now - t < DAY) new24++;
        if (now - t < 7 * DAY) new7++;
        const k = wibDay(t);
        if (k in signups) signups[k]++;
      }
      token = r.pageToken;
      if (!token) break;
    }

    // online
    const pres = ((await db.ref('presence').get()).val() || {}) as Record<string, any>;
    const list = Object.keys(pres).map((uid) => ({
      uid,
      name: String(pres[uid]?.name || 'Tanpa nama'),
      photo: String(pres[uid]?.photo || ''),
      online: !!pres[uid]?.online,
      lastSeen: Number(pres[uid]?.lastSeen) || 0,
    }));
    const live = (p: { online: boolean; lastSeen: number }) => p.online && now - p.lastSeen < 3 * 60_000;
    const online = list.filter(live).length;
    const active24 = list.filter((p) => now - p.lastSeen < DAY).length;
    list.sort((a, b) => Number(live(b)) - Number(live(a)) || b.lastSeen - a.lastSeen);

    // pendapatan (2000 pesanan terakhir)
    const tops = ((await db.ref('topups').orderByKey().limitToLast(2000).get()).val() || {}) as Record<string, any>;
    let today = 0, d7 = 0, d30 = 0, all = 0, paid = 0, pending = 0, failed = 0;
    const kinds: Record<string, number> = { topup: 0, promo: 0, premium: 0 };
    const today0 = wibDay(now);
    for (const o of Object.values(tops)) {
      if (o?.status === 'pending' && now - Number(o.createdAt) < 30 * 60_000) pending++;
      if (o?.status === 'failed') failed++;
      if (o?.status !== 'paid') continue;
      const rp = Number(o.rupiah) || 0;
      const at = Number(o.paidAt) || Number(o.createdAt) || 0;
      paid++; all += rp;
      kinds[o.kind || 'topup'] = (kinds[o.kind || 'topup'] || 0) + rp;
      if (wibDay(at) === today0) today += rp;
      if (now - at < 7 * DAY) d7 += rp;
      if (now - at < 30 * DAY) d30 += rp;
      const k = wibDay(at);
      if (k in revenue) revenue[k] += rp;
    }

    let clans = 0;
    try { clans = (await db.ref('clans').get()).numChildren(); } catch { /* abaikan */ }

    return json({
      user: g.user,
      totals: { akun: total, online, aktif24: active24, baru24: new24, baru7: new7, diblokir: blocked, clan: clans, pending },
      revenue: { today, d7, d30, all, paid, failed, kinds },
      series: { labels: days, signups: days.map((d) => signups[d]), revenue: days.map((d) => revenue[d]) },
      presence: list.slice(0, 100),
    });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat statistik' }, 500);
  }
}
