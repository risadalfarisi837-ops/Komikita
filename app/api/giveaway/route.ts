import { adminDb } from '@/lib/firebase-admin';
import { authUid, isDevRole, json, lockUser } from '@/lib/wallet';
import { currentSeason } from '@/lib/season';
import { DAY_MS, GV_CHANNELS, GV_MAX_JUMLAH, GV_MAX_PESAN, GV_DURASI, gvSummary } from '@/lib/giveaway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PREMIUM_ROLES = ['Komikita Premium', 'Wibu Premium', 'Admin', 'Developer'];

// Giveaway Premium: create | claim. Hari Premium hanya berubah lewat sini (aturan Firebase menutup tulis dari HP).
export async function POST(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const uid = await authUid(req);
    if (!uid) return json({ error: 'Sesi login tidak valid' }, 401);
    const body = await req.json().catch(() => ({} as any));
    const op = String(body?.op || '');
    const db = adminDb();
    const now = Date.now();

    if (op === 'create') {
      const hari = Math.floor(Number(body?.hari));
      const jumlah = Math.floor(Number(body?.jumlah));
      const teks = String(body?.pesan || '').trim().slice(0, GV_MAX_PESAN);
      const ch = String(body?.ch || 'ch1');
      if (!(GV_DURASI as readonly number[]).includes(hari)) return json({ error: 'Durasi tidak valid' }, 400);
      if (!(jumlah >= 1 && jumlah <= GV_MAX_JUMLAH)) return json({ error: 'Jumlah hadiah tidak valid' }, 400);
      if (!teks) return json({ error: 'Isi pesan dulu' }, 400);
      if (!(GV_CHANNELS as readonly string[]).includes(ch)) return json({ error: 'Channel tidak valid' }, 400);

      const release = await lockUser(uid, 8000);
      if (!release) return json({ error: 'Tunggu sebentar, permintaan sebelumnya masih diproses' }, 429);
      try {
        const u = (await db.ref(`users/${uid}`).get()).val() || {};
        const dev = isDevRole(u.role);
        const aktif = PREMIUM_ROLES.includes(u.role) && Number(u.premiumUntil) > now;
        if (!dev && !aktif) return json({ error: 'Giveaway hanya untuk pengguna Premium aktif' }, 403);

        const { total, cost, xp } = gvSummary(hari, jumlah);
        const costMs = cost * DAY_MS;
        let newUntil = Number(u.premiumUntil) || 0;
        if (!dev) {
          // potong sisa Premium pembuat secara atomik; batal kalau sisanya kurang
          const r = await db.ref(`users/${uid}/premiumUntil`).transaction((c: any) => {
            if (c === null) return c; // panggilan pertama bisa null: biarkan, nanti diulang dengan data asli
            const cur = Number(c) || 0;
            return cur - costMs > Date.now() ? cur - costMs : undefined;
          });
          if (!r.committed || r.snapshot.val() === null) return json({ error: `Sisa Premium tidak cukup (butuh ${cost} hari)` }, 400);
          newUntil = Number(r.snapshot.val()) || 0;
        }

        try {
          const gRef = db.ref('giveaways').push();
          const id = gRef.key as string;
          await gRef.set({ uid, hari, jumlah, sisa: jumlah, teks, waktu: now, ch });
          await db.ref(`chatGlobal/${ch}`).push({ uid, teks, waktu: now, giveaway: id });
          // Top Giveaway: total hari Premium yang dibagikan
          await db.ref(`giveawayTop/all/${uid}`).transaction((c: any) => (Number(c) || 0) + total);
          // Bonus XP musim untuk pembuat
          await db.ref(`leaderboard/s${currentSeason().id}/${uid}`).transaction((c: any) => {
            const base = c || { name: u.displayName || 'User', photo: u.photoURL || '', points: 0, chapters: 0, streak: 0, night: 0 };
            return { ...base, bonus: (Number(base.bonus) || 0) + xp, points: (Number(base.points) || 0) + xp, t: Date.now() };
          });
          return json({ status: 'ok', id, premiumUntil: newUntil, cost, xp });
        } catch (e) {
          if (!dev) await db.ref(`users/${uid}/premiumUntil`).transaction((c: any) => (Number(c) || 0) + costMs).catch(() => {});
          throw e;
        }
      } finally { await release(); }
    }

    if (op === 'claim') {
      const id = String(body?.id || '').replace(/[.#$/\[\]]/g, '');
      if (!id) return json({ error: 'Giveaway tidak ditemukan' }, 400);
      const gRef = db.ref(`giveaways/${id}`);
      let reason = '';
      const r = await gRef.transaction((g: any) => {
        // Firebase bisa memanggil fungsi ini pertama kali dengan null (data belum termuat). Jangan dibatalkan:
        // kembalikan null apa adanya, nanti dipanggil ulang dengan data asli.
        if (g === null) return g;
        if (g.uid === uid) { reason = 'sendiri'; return undefined; }
        if (g.claims && g.claims[uid]) { reason = 'sudah'; return undefined; }
        if (!(Number(g.sisa) > 0)) { reason = 'habis'; return undefined; }
        return { ...g, sisa: Number(g.sisa) - 1, claims: { ...(g.claims || {}), [uid]: Date.now() } };
      });
      if (r.committed && r.snapshot.val() === null) { reason = 'hilang'; }
      else if (r.committed) { reason = ''; }
      if (!r.committed || reason === 'hilang') {
        const pesan: Record<string, string> = { hilang: 'Giveaway tidak ditemukan', sendiri: 'Tidak bisa mengklaim giveaway sendiri', sudah: 'Kamu sudah mengklaim giveaway ini', habis: 'Hadiah sudah habis' };
        return json({ status: reason || 'gagal', error: pesan[reason] || 'Gagal mengklaim' }, 200);
      }
      const hari = Number(r.snapshot.val()?.hari) || 0;
      try {
        const u = (await db.ref(`users/${uid}`).get()).val() || {};
        const res = await db.ref(`users/${uid}/premiumUntil`).transaction((c: any) => {
          const cur = Number(c) || 0;
          const from = PREMIUM_ROLES.includes(u.role) && cur > Date.now() ? cur : Date.now();
          return from + hari * DAY_MS;
        });
        if (u.role !== 'Developer' && u.role !== 'Admin') await db.ref(`users/${uid}/role`).set('Komikita Premium');
        return json({ status: 'ok', hari, premiumUntil: Number(res.snapshot.val()) || 0 });
      } catch (e) {
        // gagal memberi Premium: kembalikan jatah supaya bisa diklaim ulang
        await gRef.transaction((g: any) => {
          if (!g) return g;
          const claims = { ...(g.claims || {}) }; delete claims[uid];
          return { ...g, sisa: Number(g.sisa) + 1, claims };
        }).catch(() => {});
        throw e;
      }
    }

    return json({ error: 'Operasi tidak dikenal' }, 400);
  } catch (e: any) {
    return json({ error: e?.message || 'Terjadi kesalahan, coba lagi' }, 500);
  }
}
