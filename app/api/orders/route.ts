import { adminDb } from '@/lib/firebase-admin';
import { addTo, authUid, json } from '@/lib/wallet';
import { getPremiumPlan } from '@/lib/premiumPlans';
import { getTopupPack } from '@/lib/payment';
import { currentSeason } from '@/lib/season';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DAY = 86400000;
const node = (kind: string) => (kind === 'premium' ? 'premiumOrders' : 'topupOrders');

// op: create | mine (user) · list | approve | reject (Developer)
export async function POST(req: Request) {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const uid = await authUid(req);
    if (!uid) return json({ error: 'Sesi login tidak valid' }, 401);
    const body = await req.json().catch(() => ({} as any));
    const op = String(body?.op || '');
    const db = adminDb();

    if (op === 'create') {
      const kind = body.kind === 'premium' ? 'premium' : 'topup';
      const item = String(body.item || '');
      let harga = 0; let label = '';
      if (kind === 'premium') { const p = getPremiumPlan(item); if (!p) return json({ error: 'Paket tidak ada' }, 400); harga = p.harga; label = `Premium ${p.nama}`; }
      else { const p = getTopupPack(item); if (!p) return json({ error: 'Paket tidak ada' }, 400); harga = p.harga; label = `${p.jumlah} ${p.kind === 'gems' ? 'Gems' : 'Crystal'}`; }
      const mine = (await db.ref(`userOrders/${uid}`).get()).val() || {};
      const pending = Object.values(mine).filter((v: any) => v?.status === 'pending').length;
      if (pending >= 3) return json({ error: 'Masih ada 3 pesanan menunggu. Tunggu dikonfirmasi dulu.' }, 429);
      const u = (await db.ref(`users/${uid}`).get()).val() || {};
      const ref = db.ref(node(kind)).push();
      const oid = ref.key as string;
      const order = {
        uid, name: String(u.displayName || ''), shortId: u.shortId ?? null, kind, item, label, harga,
        note: String(body.note || '').slice(0, 200), status: 'pending', createdAt: Date.now(),
      };
      await ref.set(order);
      await db.ref(`userOrders/${uid}/${oid}`).set({ kind, label, harga, status: 'pending', createdAt: order.createdAt });
      return json({ status: 'ok', oid });
    }

    if (op === 'mine') {
      const mine = (await db.ref(`userOrders/${uid}`).get()).val() || {};
      const list = Object.entries(mine).map(([oid, v]: any) => ({ oid, ...v })).sort((a: any, b: any) => b.createdAt - a.createdAt).slice(0, 20);
      return json({ orders: list });
    }

    // --- Developer saja ---
    const role = (await db.ref(`users/${uid}/role`).get()).val();
    if (role !== 'Developer') return json({ error: 'Khusus Developer' }, 403);

    if (op === 'list') {
      const out: any[] = [];
      for (const kind of ['premium', 'topup']) {
        const s = (await db.ref(node(kind)).orderByChild('status').equalTo('pending').get()).val() || {};
        for (const [oid, v] of Object.entries<any>(s)) out.push({ oid, ...v });
      }
      out.sort((a, b) => b.createdAt - a.createdAt);
      return json({ orders: out });
    }

    if (op === 'approve' || op === 'reject') {
      const kind = body.kind === 'premium' ? 'premium' : 'topup';
      const oid = String(body.oid || '');
      if (!oid) return json({ error: 'oid kosong' }, 400);
      const ref = db.ref(`${node(kind)}/${oid}`);
      const target = op === 'approve' ? 'approved' : 'rejected';
      const cur0 = (await ref.get()).val();
      if (!cur0 || cur0.status !== 'pending') return json({ error: 'Pesanan tidak ditemukan / sudah diproses' }, 409);
      // transaksi pada status saja; nilai awal bisa null (belum ada di cache), jadi null dikembalikan agar server mengulang dengan nilai asli
      const tx = await ref.child('status').transaction((c: any) => (c === null ? c : c === 'pending' ? target : undefined));
      if (!tx.committed || tx.snapshot.val() !== target) return json({ error: 'Pesanan sudah diproses' }, 409);
      await ref.update({ doneAt: Date.now(), doneBy: uid });
      const o = { ...cur0, status: target };
      if (op === 'approve') {
        try {
          if (kind === 'premium') {
            const plan = getPremiumPlan(o.item);
            if (!plan) throw new Error('Paket tidak dikenal');
            const cur = (await db.ref(`users/${o.uid}`).get()).val() || {};
            const aktif = Number(cur.premiumUntil) > Date.now();
            const until = (aktif ? Number(cur.premiumUntil) : Date.now()) + plan.hari * DAY;
            const patch: any = { premiumUntil: until };
            if (!cur.role || cur.role === 'Member' || cur.role === 'Wibu Premium') patch.role = 'Komikita Premium';
            await db.ref(`users/${o.uid}`).update(patch);
            if (plan.crystal) await addTo(`users/${o.uid}/koin`, plan.crystal);
            const me = db.ref(`leaderboard/s${currentSeason().id}/${o.uid}`);
            if ((await me.child('points').get()).exists()) await me.update({ prem: until });
          } else {
            const p = getTopupPack(o.item);
            if (!p) throw new Error('Paket tidak dikenal');
            await addTo(p.kind === 'gems' ? `users/${o.uid}/gems` : `users/${o.uid}/koin`, p.jumlah);
          }
        } catch (e: any) {
          await ref.update({ status: 'pending', doneAt: null, doneBy: null }); // kembalikan supaya bisa dicoba lagi
          return json({ error: 'Gagal memasukkan item: ' + (e?.message || 'error') }, 500);
        }
      }
      await db.ref(`userOrders/${o.uid}/${oid}/status`).set(target);
      return json({ status: 'ok' });
    }
    return json({ error: 'op tidak dikenal' }, 400);
  } catch (e: any) {
    return json({ error: e?.message || 'Terjadi kesalahan' }, 500);
  }
}
