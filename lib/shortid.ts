// Menetapkan ID urut (1, 2, 3, ...) untuk akun yang login, sekali per akun, lewat
// counter bersama di meta/userIdCounter. Dipanggil saat akun login; aman dipanggil
// berkali-kali (kalau sudah punya shortId, langsung dikembalikan tanpa menulis lagi).
// ID yang sudah dipasang manual ke akun lain (Panel Developer > ID) dilewati supaya tidak kembar.
export async function ensureShortId(db: any, uid: string): Promise<number | null> {
  try {
    const ref = db.ref(`users/${uid}/shortId`);
    const existing = (await ref.get()).val();
    if (existing) return Number(existing);
    const counterRef = db.ref('meta/userIdCounter');
    for (let i = 0; i < 25; i++) {
      const tx = await counterRef.transaction((cur: number) => (Number(cur) || 0) + 1);
      if (!tx.committed) return null;
      const n = Number(tx.snapshot.val());
      const dup = await db.ref('users').orderByChild('shortId').equalTo(n).limitToFirst(1).get();
      if (dup.exists()) continue;
      await ref.set(n);
      return n;
    }
    return null;
  } catch {
    return null;
  }
}
