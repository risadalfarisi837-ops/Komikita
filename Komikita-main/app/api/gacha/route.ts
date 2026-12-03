import { randomBytes } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import { addTo, authUid, getNum, isDevRole, json, lockUser, spendGems } from '@/lib/wallet';
import { sanitizeRods } from '@/lib/fishing';
import { DUP_REFUND, LIMITED_PRICE, rollLimited, sanitizeLimited } from '@/lib/limitedGacha';
import type { LimitedDrop, LimitedRarity } from '@/lib/limitedGacha';
import { ROD_BANNER_PRICE, ROD_DUP_REFUND, rollRodBanner, sanitizeRodBanner } from '@/lib/rodGacha';
import { NATAL_DUP_REFUND, NATAL_PRICE, isNatalUnique, rollNatal, sanitizeNatal } from '@/lib/natalGacha';
import type { NatalDrop } from '@/lib/natalGacha';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const RARITIES: LimitedRarity[] = ['Mythic', 'Legendary', 'Epic', 'Rare', 'Common'];
const rnd = () => randomBytes(4).readUInt32BE(0) / 4294967296; // acak dari server, tidak bisa diatur pemain

// Gacha berbayar Gems (Baju Limited, Rod Legenda, Natal). Undian, potong Gems, refund item dobel, dan simpan hasil semuanya di server.
export async function POST(req: Request) {
  let release: null | (() => Promise<void>) = null;
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT) return json({ error: 'Server belum dikonfigurasi' }, 503);
    const uid = await authUid(req);
    if (!uid) return json({ error: 'Sesi login tidak valid' }, 401);
    const body = await req.json().catch(() => ({} as any));
    const kind = String(body?.kind || '');
    const n = Number(body?.n);
    const okN = kind === 'natal' ? n === 1 || n === 10 : (kind === 'limited' || kind === 'rod') && (n === 1 || n === 5);
    if (!okN) return json({ error: 'Permintaan tidak valid' }, 400);

    release = await lockUser(uid);
    if (!release) return json({ status: 'gagal', error: 'Masih memproses, coba lagi sebentar' }, 429);

    const db = adminDb();
    const role = (await db.ref(`users/${uid}/role`).get()).val();
    const dev = isDevRole(role);
    const free = !!body?.free && dev;
    const min: LimitedRarity | '' = dev && RARITIES.includes(body?.min) ? body.min : '';
    const fishing = (await db.ref(`users/${uid}/fishing`).get()).val() || {};

    let limited = sanitizeLimited(fishing.limited);
    let rods = sanitizeRods(fishing.rods);
    let rodBanner = sanitizeRodBanner(fishing.rodBanner);
    let natal = sanitizeNatal(fishing.natal);
    let refund = 0;
    let crystalGain = 0;
    let cost = 0;
    let writes: Record<string, unknown> = {};
    const drops: (LimitedDrop | NatalDrop)[] = [];

    if (kind === 'limited') {
      cost = n === 5 ? LIMITED_PRICE.five : LIMITED_PRICE.one;
      const owned = [...limited.owned];
      const items = { ...limited.items };
      let pity = limited.pity;
      for (let i = 0; i < n; i++) {
        const r = rollLimited(pity, rnd, min);
        pity = r.pity;
        const d: LimitedDrop = { ...r.item };
        if (d.outfit) {
          if (owned.includes(d.key)) { d.duplicate = true; d.refund = d.rarity === 'Mythic' ? DUP_REFUND.mythic : DUP_REFUND.legendary; refund += d.refund; }
          else owned.push(d.key);
        } else if (d.crystal) crystalGain += d.crystal;
        else items[d.key] = (items[d.key] || 0) + d.qty;
        drops.push(d);
      }
      limited = { owned, pity, items };
      writes = { limited };
    } else if (kind === 'rod') {
      cost = n === 5 ? ROD_BANNER_PRICE.five : ROD_BANNER_PRICE.one;
      const owned = [...rods];
      const items = { ...limited.items };
      let pity = rodBanner;
      for (let i = 0; i < n; i++) {
        const r = rollRodBanner(pity, rnd, min);
        pity = r.pity;
        const d: LimitedDrop = { ...r.item };
        if (d.rod) {
          if (owned.includes(d.key)) { d.duplicate = true; d.refund = ROD_DUP_REFUND; refund += ROD_DUP_REFUND; }
          else owned.push(d.key);
        } else if (d.crystal) crystalGain += d.crystal;
        else items[d.key] = (items[d.key] || 0) + d.qty;
        drops.push(d);
      }
      rods = owned;
      rodBanner = pity;
      limited = { ...limited, items };
      writes = { rods, rodBanner: { pity }, 'limited/items': items };
    } else {
      cost = n === 10 ? NATAL_PRICE.ten : NATAL_PRICE.one;
      const rodsOwned = [...rods];
      const outfits = [...limited.owned];
      const items = { ...limited.items };
      const natalOwned = [...natal.owned];
      let pity = natal.pity;
      for (let i = 0; i < n; i++) {
        const r = rollNatal(pity, rnd, min);
        pity = r.pity;
        const d: NatalDrop = { ...r.item, unique: isNatalUnique(r.item) } as NatalDrop;
        if (d.rod) { if (rodsOwned.includes(d.key)) d.duplicate = true; else rodsOwned.push(d.key); }
        else if (d.outfit) { if (outfits.includes(d.key)) d.duplicate = true; else outfits.push(d.key); }
        else if (d.unique) { if (natalOwned.includes(d.key)) d.duplicate = true; else natalOwned.push(d.key); }
        else if (d.crystal) crystalGain += d.crystal;
        else items[d.key] = (items[d.key] || 0) + d.qty;
        if (d.duplicate) { d.refund = NATAL_DUP_REFUND[d.rarity as 'Mythic' | 'Epic' | 'Rare'] ?? 50; refund += d.refund; }
        drops.push(d);
      }
      rods = rodsOwned;
      natal = { owned: natalOwned, pity };
      limited = { ...limited, owned: outfits, items };
      writes = { rods, natal, 'limited/owned': outfits, 'limited/items': items };
    }

    const gemsPath = `users/${uid}/gems`;
    let spent = false;
    if (!free) {
      const left = await spendGems(uid, cost);
      if (left === null) return json({ status: 'kurang' });
      spent = true;
    }
    try {
      await db.ref(`users/${uid}/fishing`).update(writes);
    } catch {
      if (spent) await addTo(gemsPath, cost).catch(() => {});
      return json({ status: 'gagal' });
    }
    if (refund > 0) await addTo(gemsPath, refund).catch(() => {});
    let crystal: number | undefined;
    if (crystalGain > 0) { const c = await addTo(`users/${uid}/koin`, crystalGain).catch(() => null); if (typeof c === 'number') crystal = c; }

    return json({ status: 'ok', drops, gems: await getNum(gemsPath), crystal, limited, rods, rodBanner, natal });
  } catch {
    return json({ status: 'gagal', error: 'Terjadi kesalahan, coba lagi' }, 500);
  } finally {
    if (release) await release();
  }
}
