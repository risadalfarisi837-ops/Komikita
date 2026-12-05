import { adminDb } from '@/lib/firebase-admin';
import { addTo, authUid, getNum, isDevRole, json } from '@/lib/wallet';
import { DAILY_GEMS, wibDay } from '@/lib/dailyGift';
import { SPECIES } from '@/lib/fishing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Dompet: state | daily | book | give. Gems hanya bertambah lewat sini (dan lewat pembayaran).
export async function POST(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const uid = await authUid(req);
    if (!uid) return json({ error: 'Sesi login tidak valid' }, 401);
    const body = await req.json().catch(() => ({} as any));
    const op = String(body?.op || '');
    const db = adminDb();
    const dailyRef = db.ref(`walletState/${uid}/daily`);
    const bookRef = db.ref(`walletState/${uid}/bookClaimed/kolam`);
    const gemsPath = `users/${uid}/gems`;

    if (op === 'state') {
      const d = (await dailyRef.get()).val();
      const legacy = (await db.ref(`users/${uid}/fishing/bookClaimed/kolam`).get()).val();
      const b = (await bookRef.get()).val();
      return json({
        daily: { day: typeof d?.day === 'string' ? d.day : '', streak: typeof d?.streak === 'number' ? d.streak : 0 },
        bookClaimed: !!(legacy || b),
      });
    }

    if (op === 'daily') {
      const today = wibDay();
      const yest = wibDay(Date.now() - 86400000);
      const prev = (await dailyRef.get()).val();
      const res = await dailyRef.transaction((c: any) => {
        const d = c && typeof c === 'object' ? c : {};
        if (d.day === today) return undefined;
        const st = d.day === yest && typeof d.streak === 'number' && d.streak > 0 ? Math.min(9998, Math.floor(d.streak)) + 1 : 1;
        return { day: today, streak: st };
      });
      if (!res.committed) {
        const cur = res.snapshot.val();
        return json({ status: 'sudah', daily: { day: cur?.day || today, streak: Number(cur?.streak) || 0 }, gems: await getNum(gemsPath) });
      }
      const nv = res.snapshot.val();
      const st = typeof nv?.streak === 'number' ? nv.streak : 1;
      const reward = DAILY_GEMS[(st - 1) % 7];
      try {
        const gems = await addTo(gemsPath, reward);
        return json({ status: 'ok', daily: { day: today, streak: st }, reward, gems });
      } catch (e) {
        await dailyRef.set(prev ?? null).catch(() => {});
        throw e;
      }
    }

    if (op === 'book') {
      // hadiah melengkapi daerah Kolam (sekali per akun): 15 Crystal + 40 Gems (sama dengan BOOK_REWARD di FishBook)
      const caught = (await db.ref(`users/${uid}/fishing/caught`).get()).val() || {};
      const list = SPECIES.filter((s) => s.zone === 'kolam');
      if (!list.length || !list.every((s) => Number(caught[s.id]) > 0)) return json({ status: 'belum' });
      const legacy = (await db.ref(`users/${uid}/fishing/bookClaimed/kolam`).get()).val();
      if (legacy) { await bookRef.set(true); return json({ status: 'sudah' }); }
      const flag = await bookRef.transaction((c: any) => (c ? undefined : true));
      if (!flag.committed) return json({ status: 'sudah' });
      try {
        await db.ref(`users/${uid}/fishing/bookClaimed/kolam`).set(true);
        const crystal = await addTo(`users/${uid}/koin`, 15);
        const gems = await addTo(gemsPath, 40);
        return json({ status: 'ok', crystal, gems });
      } catch (e) {
        await bookRef.set(null).catch(() => {});
        throw e;
      }
    }

    if (op === 'give') {
      // Dev Tools: Developer/Admin, Teman, dan Maou boleh menambah Gems ke akun sendiri
      const role = (await db.ref(`users/${uid}/role`).get()).val();
      if (!isDevRole(role) && role !== 'Teman' && role !== 'Maou') return json({ error: 'Tidak diizinkan' }, 403);
      const n = Math.min(1e9, Math.floor(Number(body?.n)));
      if (!Number.isFinite(n) || n <= 0) return json({ error: 'Jumlah tidak valid' }, 400);
      const gems = await addTo(gemsPath, n);
      return json({ status: 'ok', gems });
    }

    return json({ error: 'Operasi tidak dikenal' }, 400);
  } catch {
    return json({ error: 'Terjadi kesalahan, coba lagi' }, 500);
  }
}
