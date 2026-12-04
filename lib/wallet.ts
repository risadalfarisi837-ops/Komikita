// Dompet Gems di sisi server. Semua penambahan dan pengurangan Gems (klaim, gacha, hadiah) lewat sini,
// jadi pemain tidak bisa mengarang saldo dari HP. Hanya dipakai route /api/*.
import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** uid dari token login (Authorization: Bearer ...). Kosong kalau tidak valid. */
export async function authUid(req: Request): Promise<string> {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return '';
  try { return (await adminAuth().verifyIdToken(token)).uid; } catch { return ''; }
}

/** Tambah saldo (transaksi). Mengembalikan saldo baru. */
export async function addTo(path: string, n: number): Promise<number | null> {
  const r = await adminDb().ref(path).transaction((c: any) => (typeof c === 'number' ? c : Number(c) || 0) + n);
  const v = r.snapshot.val();
  return typeof v === 'number' ? v : null;
}

/** Kurangi Gems kalau cukup. null = saldo kurang. */
export async function spendGems(uid: string, cost: number): Promise<number | null> {
  const r = await adminDb().ref(`users/${uid}/gems`).transaction((c: any) => (typeof c !== 'number' ? c : c >= cost ? c - cost : undefined));
  const v = r.snapshot.val();
  return r.committed && typeof v === 'number' ? v : null;
}

export const getNum = async (path: string): Promise<number> => {
  const v = (await adminDb().ref(path).get()).val();
  return typeof v === 'number' ? v : 0;
};

/** Kunci per akun supaya dua permintaan gacha tidak jalan bersamaan. Mengembalikan fungsi pelepas, atau null kalau sedang dipakai. */
export async function lockUser(uid: string, ms = 15000): Promise<null | (() => Promise<void>)> {
  const ref = adminDb().ref(`gachaLock/${uid}`);
  const r = await ref.transaction((c: any) => (typeof c === 'number' && Date.now() - c < ms ? undefined : Date.now()));
  if (!r.committed) return null;
  return async () => { try { await ref.set(null); } catch { /* kunci kedaluwarsa sendiri */ } };
}

export const isDevRole = (role: unknown) => role === 'Developer' || role === 'Admin';
