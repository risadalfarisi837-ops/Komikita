import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { UID_RE, guard, json, logAction } from '@/lib/adminApi';
import { syncSultan } from '@/lib/sultan';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ROLES = ['Member', 'Komikita Premium', 'Wibu Premium', 'Streamer', 'Teman', 'Maou', 'Malaikat', 'Admin', 'Developer'];
const PREMIUM_ROLES = ['Komikita Premium', 'Wibu Premium', 'Sultan'];
// Role biasa yang boleh "menumpang" di bawah gelar Sultan (lihat lib/sultan.ts). Role khusus tidak bisa berbarengan dengan Sultan.
const BASE_ROLES = ['Member', 'Komikita Premium', 'Wibu Premium'];
const DAY = 86400_000;

const pick = (uid: string, v: any) => ({
  uid,
  name: String(v?.displayName || ''),
  photo: String(v?.photoURL || ''),
  role: String(v?.role || 'Member'),
  level: Number(v?.level) || 0,
  gems: Number(v?.gems) || 0,
  crystal: Number(v?.koin) || 0,
  premiumUntil: Number(v?.premiumUntil) || 0,
  shortId: v?.shortId ?? null,
  joinedAt: Number(v?.joinedAt) || 0,
  menit: Number(v?.menitMenonton) || 0,
  rods: Array.isArray(v?.fishing?.rods) ? v.fishing.rods.length : 0,
});

async function authInfo(uid: string) {
  try {
    const r = await adminAuth().getUser(uid);
    return { email: r.email || '', disabled: r.disabled, created: Date.parse(r.metadata.creationTime) || 0, lastSignIn: Date.parse(r.metadata.lastSignInTime || '') || 0, providers: r.providerData.map((p) => p.providerId) };
  } catch { return null; }
}

async function detail(uid: string) {
  const [snap, auth] = await Promise.all([adminDb().ref('users/' + uid).get(), authInfo(uid)]);
  if (!snap.exists() && !auth) return null;
  return { user: pick(uid, snap.val()), auth };
}

export async function GET(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const db = adminDb();
    const sp = new URL(req.url).searchParams;
    const one = sp.get('uid');
    if (one) {
      if (!UID_RE.test(one)) return json({ error: 'UID tidak valid' }, 400);
      const d = await detail(one);
      return d ? json(d) : json({ error: 'Pengguna tidak ditemukan' }, 404);
    }

    const q = (sp.get('q') || '').trim().slice(0, 60);
    const found: Record<string, any> = {};
    if (!q) {
      // pengguna terbaru: urut dari tanggal daftar di Firebase Auth
      const all: { uid: string; t: number }[] = [];
      let token: string | undefined;
      for (let page = 0; page < 40; page++) {
        const r = await adminAuth().listUsers(1000, token);
        for (const u of r.users) all.push({ uid: u.uid, t: Date.parse(u.metadata.creationTime) || 0 });
        token = r.pageToken;
        if (!token) break;
      }
      all.sort((a, b) => b.t - a.t);
      await Promise.all(all.slice(0, 30).map(async (x) => { found[x.uid] = (await db.ref('users/' + x.uid).get()).val() || {}; }));
    } else if (q.includes('@')) {
      const u = await adminAuth().getUserByEmail(q).catch(() => null);
      if (u) found[u.uid] = (await db.ref('users/' + u.uid).get()).val() || {};
    } else if (/^#?\d{1,8}$/.test(q)) {
      const s = await db.ref('users').orderByChild('shortId').equalTo(Number(q.replace('#', ''))).limitToFirst(5).get();
      s.forEach((c) => { found[String(c.key)] = c.val(); });
    } else {
      if (UID_RE.test(q) && q.length >= 20) {
        const s = await db.ref('users/' + q).get();
        if (s.exists()) found[q] = s.val();
      }
      const variants = Array.from(new Set([q, q.charAt(0).toUpperCase() + q.slice(1), q.toLowerCase()]));
      await Promise.all(variants.map(async (p) => {
        const s = await db.ref('users').orderByChild('displayName').startAt(p).endAt(p + '\uf8ff').limitToFirst(25).get();
        s.forEach((c) => { found[String(c.key)] = c.val(); });
      }));
    }
    const users = Object.entries(found).map(([uid, v]) => pick(uid, v));
    return json({ users });
  } catch (e: any) {
    return json({ error: e?.message || 'Gagal memuat pengguna' }, 500);
  }
}

// Aksi per pengguna: role | gems | crystal | premium | premiumOff | message | disable | enable
export async function POST(req: Request) {
  const g = await guard(req);
  if (g instanceof Response) return g;
  try {
    const b = await req.json().catch(() => ({} as any));
    const uid = String(b?.uid || '');
    const action = String(b?.action || '');
    if (!UID_RE.test(uid)) return json({ error: 'UID tidak valid' }, 400);
    const db = adminDb();
    const cur = await detail(uid);
    if (!cur) return json({ error: 'Pengguna tidak ditemukan' }, 404);
    const who = `${cur.user.name || uid} (${uid.slice(0, 6)})`;

    if (action === 'role') {
      const role = String(b?.role || '');
      if (!ROLES.includes(role)) return json({ error: 'Role tidak dikenal' }, 400);
      if (cur.user.role === 'Sultan' && BASE_ROLES.includes(role)) {
        // Pemegang gelar Sultan (Top 1 Premium): JANGAN timpa 'Sultan'. Role yang dipilih admin dicatat sebagai role
        // dasarnya, dipakai saat dia turun tahta. Kalau ditimpa, gelar hilang sampai sinkron berikutnya.
        await db.ref('sultanState/prevRole').set(role);
      } else {
        await db.ref(`users/${uid}/role`).set(role);
      }
      await logAction(g.user, 'role', `${who}: ${cur.user.role} -> ${role}`);
    } else if (action === 'gems' || action === 'crystal') {
      const delta = Math.trunc(Number(b?.delta));
      if (!Number.isFinite(delta) || delta === 0 || Math.abs(delta) > 1e9) return json({ error: 'Jumlah tidak valid' }, 400);
      const field = action === 'gems' ? 'gems' : 'koin';
      const r = await db.ref(`users/${uid}/${field}`).transaction((c: any) => Math.max(0, (typeof c === 'number' ? c : Number(c) || 0) + delta));
      await logAction(g.user, action, `${who}: ${delta > 0 ? '+' : ''}${delta} -> saldo ${r.snapshot.val()}`);
    } else if (action === 'premium') {
      const days = Math.trunc(Number(b?.days));
      if (!Number.isFinite(days) || days < 1 || days > 3650) return json({ error: 'Jumlah hari 1 sampai 3650' }, 400);
      const now = Date.now();
      const u = (await db.ref('users/' + uid).get()).val() || {};
      const from = [...PREMIUM_ROLES, 'Admin', 'Developer'].includes(u.role) && Number(u.premiumUntil) > now ? Number(u.premiumUntil) : now;
      const until = from + days * DAY;
      const upd: Record<string, any> = { [`users/${uid}/premiumUntil`]: until, [`users/${uid}/premiumPlan`]: 'admin' };
      if (u.role !== 'Developer' && u.role !== 'Admin' && u.role !== 'Sultan') upd[`users/${uid}/role`] = 'Komikita Premium';
      await db.ref().update(upd);
      await db.ref(`users/${uid}/inbox`).push().set({ jenis: 'premium_ok', judul: 'Premium aktif!', waktu: now, isi: `Premium aktif ${days} hari dari Admin, berlaku sampai ${new Date(until).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}.` });
      await logAction(g.user, 'premium', `${who}: +${days} hari`);
    } else if (action === 'premiumOff') {
      const u = (await db.ref('users/' + uid).get()).val() || {};
      const upd: Record<string, any> = { [`users/${uid}/premiumUntil`]: null, [`users/${uid}/premiumPlan`]: null };
      if (PREMIUM_ROLES.includes(u.role)) upd[`users/${uid}/role`] = 'Member';
      await db.ref().update(upd);
      await logAction(g.user, 'premium', `${who}: dicabut`);
    } else if (action === 'message') {
      const judul = String(b?.judul || '').trim().slice(0, 80) || 'Pesan dari Admin';
      const isi = String(b?.isi || '').trim().slice(0, 500);
      if (!isi) return json({ error: 'Isi pesan kosong' }, 400);
      await db.ref(`users/${uid}/inbox`).push().set({ jenis: 'admin', judul, isi, waktu: Date.now() });
      await logAction(g.user, 'pesan', `${who}: "${judul}"`);
    } else if (action === 'disable' || action === 'enable') {
      const off = action === 'disable';
      await adminAuth().updateUser(uid, { disabled: off });
      if (off) await adminAuth().revokeRefreshTokens(uid);
      await logAction(g.user, off ? 'blokir' : 'buka-blokir', who);
    } else {
      return json({ error: 'Aksi tidak dikenal' }, 400);
    }

    // pasang/cabut gelar Sultan langsung (tidak perlu menunggu sinkron 5 menit)
    if (action === 'role' || action === 'premium' || action === 'premiumOff') { try { await syncSultan(db, true); } catch {} }

    return json({ ok: true, ...(await detail(uid)) });
  } catch (e: any) {
    return json({ error: e?.message || 'Aksi gagal' }, 500);
  }
}
