// Fitur teman + DM (Firebase Realtime Database).
//   friends/<uid>/<uidTeman>        = { t }                       daftar teman (dua arah)
//   friendReq/<tujuan>/<pengirim>   = { t }                       permintaan MASUK
//   friendSent/<pengirim>/<tujuan>  = { t }                       permintaan TERKIRIM
//   dm/<uidA_uidB>/<id>             = { uid, teks, waktu }        isi obrolan (uid diurutkan)
//   dmList/<uid>/<uidLawan>         = { t, teks, from, unread }   daftar obrolan di tab Teman

export const MAX_FRIENDS = 100;
export const DM_MAX = 255;
export const dmChatId = (a: string, b: string) => [a, b].sort().join('_');

export type Rel = 'none' | 'sent' | 'received' | 'friends';

export async function getRel(db: any, me: string, other: string): Promise<Rel> {
  const [f, r, s] = await Promise.all([
    db.ref(`friends/${me}/${other}`).get(),
    db.ref(`friendReq/${me}/${other}`).get(),
    db.ref(`friendSent/${me}/${other}`).get(),
  ]);
  if (f.exists()) return 'friends';
  if (r.exists()) return 'received';
  if (s.exists()) return 'sent';
  return 'none';
}

export async function countFriends(db: any, uid: string): Promise<number> {
  const s = await db.ref(`friends/${uid}`).get();
  return s.numChildren();
}

async function assertNotFull(db: any, me: string) {
  if ((await countFriends(db, me)) >= MAX_FRIENDS) throw new Error(`Daftar temanmu sudah penuh (${MAX_FRIENDS}).`);
}

export async function sendRequest(db: any, me: string, other: string) {
  if (me === other) throw new Error('Tidak bisa menambah diri sendiri.');
  await assertNotFull(db, me);
  const t = Date.now();
  await db.ref().update({ [`friendReq/${other}/${me}`]: { t }, [`friendSent/${me}/${other}`]: { t } });
}

export async function cancelRequest(db: any, me: string, other: string) {
  await db.ref().update({ [`friendReq/${other}/${me}`]: null, [`friendSent/${me}/${other}`]: null });
}

export async function declineRequest(db: any, me: string, from: string) {
  await db.ref().update({ [`friendReq/${me}/${from}`]: null, [`friendSent/${from}/${me}`]: null });
}

export async function acceptRequest(db: any, me: string, from: string) {
  await assertNotFull(db, me);
  const t = Date.now();
  await db.ref().update({
    [`friends/${me}/${from}`]: { t },
    [`friends/${from}/${me}`]: { t },
    [`friendReq/${me}/${from}`]: null,
    [`friendSent/${from}/${me}`]: null,
  });
}

export async function removeFriend(db: any, me: string, other: string) {
  await db.ref().update({ [`friends/${me}/${other}`]: null, [`friends/${other}/${me}`]: null });
}

export async function sendDM(db: any, me: string, other: string, teks: string) {
  const t = Date.now();
  const id = dmChatId(me, other);
  const key = db.ref(`dm/${id}`).push().key;
  const last = teks.slice(0, 60);
  await db.ref().update({
    [`dm/${id}/${key}`]: { uid: me, teks: teks.slice(0, DM_MAX), waktu: t },
    [`dmList/${me}/${other}`]: { t, teks: last, from: me, unread: false },
    [`dmList/${other}/${me}`]: { t, teks: last, from: me, unread: true },
  });
}

export async function markDMRead(db: any, me: string, other: string) {
  try { await db.ref(`dmList/${me}/${other}/unread`).set(false); } catch { /* abaikan */ }
}
