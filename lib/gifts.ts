import { currentSeason, fmt } from './season';
import { pushSeasonScore } from './leaderboard';

export type GiftType = 'koin' | 'level' | 'exp' | 'poin' | 'border' | 'wallpaper' | 'effect';

export interface Gift {
  id: string; type: GiftType; amount?: number; itemKey?: string; itemName: string;
  from: string; message?: string; timestamp: number; claimed?: boolean;
}

export const GIFT_TYPE_LABEL: Record<GiftType, string> = {
  koin: 'Crystal', level: 'Level', exp: 'EXP', poin: 'XP musim',
  border: 'Border profil', wallpaper: 'Wallpaper komentar', effect: 'Efek profil',
};

export function giftTitle(type: GiftType, n: number): string {
  if (type === 'koin') return `+${fmt(n)} Crystal`;
  if (type === 'level') return `+${fmt(n)} Level`;
  if (type === 'exp') return `+${fmt(n)} EXP`;
  return `+${fmt(n)} XP musim`;
}

// Kirim hadiah ke satu atau banyak user. Hadiah masuk ke Notifikasi > Hadiah dan belum diterapkan sampai diklaim.
export async function sendGifts(
  db: any, uids: string[],
  g: { type: GiftType; amount?: number; itemKey?: string; itemName: string; from: string; message?: string },
): Promise<void> {
  const upd: Record<string, any> = {};
  const now = Date.now();
  uids.forEach((u) => {
    const id = db.ref(`users/${u}/gifts`).push().key as string;
    const rec: Record<string, any> = { type: g.type, itemName: g.itemName, from: g.from || 'Developer', timestamp: now, claimed: false };
    if (g.amount !== undefined) rec.amount = g.amount;
    if (g.itemKey) rec.itemKey = g.itemKey;
    if (g.message) rec.message = g.message;
    upd[`users/${u}/gifts/${id}`] = rec;
  });
  await db.ref().update(upd);
}

// Pantau saldo Crystal (koin) dan Gems akun secara langsung, jadi tampilan ikut naik begitu hadiah masuk tanpa refresh.
// Return fungsi untuk berhenti memantau.
export function watchBalance(db: any, uid: string, cb: (b: { koin?: number; gems?: number }) => void): () => void {
  const kRef = db.ref(`users/${uid}/koin`);
  const gRef = db.ref(`users/${uid}/gems`);
  const onK = (s: any) => { const v = s.val(); cb({ koin: typeof v === 'number' ? v : 0 }); };
  const onG = (s: any) => { const v = s.val(); cb({ gems: typeof v === 'number' ? v : 0 }); };
  kRef.on('value', onK);
  gRef.on('value', onG);
  return () => { kRef.off('value', onK); gRef.off('value', onG); };
}

// Cegah klaim ganda untuk hadiah yang sama (watcher otomatis dan halaman Notifikasi bisa jalan bersamaan)
const claimingNow = new Set<string>();

// Klaim hadiah: terapkan ke akun sendiri lalu tandai sudah diklaim. Return false kalau sudah pernah diklaim.
export async function claimGift(db: any, uid: string, g: Gift): Promise<boolean> {
  const lockKey = `${uid}/${g.id}`;
  if (claimingNow.has(lockKey)) return false;
  claimingNow.add(lockKey);
  try {
    return await claimGiftInner(db, uid, g);
  } finally {
    claimingNow.delete(lockKey);
  }
}

async function claimGiftInner(db: any, uid: string, g: Gift): Promise<boolean> {
  const gref = db.ref(`users/${uid}/gifts/${g.id}`);
  const fresh = (await gref.get()).val();
  if (!fresh || fresh.claimed) return false;

  // Crystal: tandai diklaim secara atomik dulu, lalu tambah saldo dengan transaksi (aman dari klaim ganda dan dari tabrakan dengan game)
  if (g.type === 'koin') {
    const amount = Number(g.amount) || 0;
    const lock = await gref.child('claimed').transaction((c: any) => (c ? undefined : true));
    if (!lock.committed) return false;
    try {
      await db.ref(`users/${uid}/koin`).transaction((c: any) => (Number(c) || 0) + amount);
      await gref.child('claimedAt').set(Date.now());
    } catch (e) {
      try { await gref.child('claimed').set(false); } catch {}
      throw e;
    }
    return true;
  }

  const cur = (await db.ref(`users/${uid}`).get()).val() || {};
  const amt = Number(g.amount) || 0;
  const upd: Record<string, any> = {};
  if (g.type === 'level') {
    const nl = (Number(cur.level) || 1) + amt;
    upd[`users/${uid}/level`] = nl;
    upd[`users/${uid}/exp`] = (nl - 1) * 200;
  } else if (g.type === 'exp') {
    const lvl = Number(cur.level) || 1;
    const e = (Number.isFinite(Number(cur.exp)) ? Number(cur.exp) : (lvl - 1) * 200) + amt;
    upd[`users/${uid}/exp`] = e;
    upd[`users/${uid}/level`] = Math.floor(e / 200) + 1;
  } else if (g.type === 'border' && g.itemKey) upd[`users/${uid}/ownedBorders/${g.itemKey}`] = true;
  else if (g.type === 'effect' && g.itemKey) upd[`users/${uid}/ownedEffects/${g.itemKey}`] = true;
  else if (g.type === 'wallpaper' && g.itemKey) upd[`users/${uid}/ownedWallpapers/${g.itemKey}`] = (Number(cur.ownedWallpapers?.[g.itemKey]) || 0) + 1;
  upd[`users/${uid}/gifts/${g.id}/claimed`] = true;
  upd[`users/${uid}/gifts/${g.id}/claimedAt`] = Date.now();
  await db.ref().update(upd);

  if (g.type === 'poin') {
    try {
      await db.ref(`leaderboard/s${currentSeason().id}/${uid}`).transaction((c: any) => {
        const base = c || { name: cur.displayName || 'User', photo: cur.photoURL || '', points: 0, chapters: 0, streak: 0, night: 0 };
        return { ...base, name: base.name || cur.displayName || 'User', photo: base.photo ?? (cur.photoURL || ''), bonus: (Number(base.bonus) || 0) + amt, points: (Number(base.points) || 0) + amt, t: Date.now() };
      });
      await pushSeasonScore();
    } catch (e) {
      await gref.update({ claimed: false }); // gagal menambah poin: buka lagi supaya bisa diklaim ulang
      throw e;
    }
  }
  return true;
}
