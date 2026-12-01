'use client';

// Animasi buka Gacha Baju Limited dan Gacha Rod Legenda (Gems). Tampilannya dipegang GachaChestOpen
// (sama untuk semua gacha Mancing). Mendukung buka 1x dan 5x.
import { useMemo } from 'react';
import { LIMITED_POOL } from '@/lib/limitedGacha';
import type { LimitedDrop, LimitedItem, LimitedRarity } from '@/lib/limitedGacha';
import { RODS_BY_ID } from '@/lib/fishing';
import RodArt from './RodArt';
import { Sprite } from './ShopSprites';
import type { SpriteKey } from './ShopSprites';
import GachaChestOpen, { CHEST_PURPLE } from './GachaChestOpen';
import type { ChestColors, ChestItem } from './GachaChestOpen';

const ORDER: LimitedRarity[] = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'];
const COLOR: Record<LimitedRarity, string> = { Common: '#cbd5e1', Rare: '#7dd3fc', Epic: '#c4b5fd', Legendary: '#fcd34d', Mythic: '#ff6fb8' };

const noteOf = (d: LimitedDrop) => (d.outfit || d.rod || d.unique ? (d.duplicate ? `Dobel +${d.refund} Gems` : undefined) : d.crystal ? `+${d.crystal} Crystal` : `×${d.qty}`);

// Ikon hadiah: rod digambar dengan gambar rod (sama seperti yang dipegang), selain itu sprite toko.
function icon(k: string, size: number) {
  if (RODS_BY_ID[k]) return <RodArt id={k} size={size * 1.15} animate />;
  return <Sprite k={k as SpriteKey} size={size} />;
}

export default function LimitedSpin({ items, pool = LIMITED_POOL, chest, px, font, onClose, onAgain }: {
  items: LimitedDrop[]; pool?: LimitedItem[]; chest?: { body: string; lid: string }; px: (n: number) => number; font: string; onClose: () => void; onAgain?: () => void;
}) {
  const list = useMemo<ChestItem[]>(() => items.map((d, i) => {
    const rarity: LimitedRarity = d.rarity ?? pool.find((p) => p.key === d.key)?.rarity ?? 'Common';
    const rank = ORDER.indexOf(rarity);
    return {
      key: d.key + i,
      name: d.name,
      label: rarity,
      color: COLOR[rarity],
      rank,
      zoom: rank >= ORDER.indexOf('Epic'),
      rainbow: rarity === 'Legendary' || rarity === 'Mythic',
      isNew: (d.outfit || d.rod || d.unique) && !d.duplicate ? true : false,
      note: noteOf(d),
      icon: (size: number) => icon(d.key, size),
    };
  }), [items, pool]);
  const colors: ChestColors = chest ? { ...CHEST_PURPLE, body: chest.body, lid: chest.lid } : CHEST_PURPLE;
  return <GachaChestOpen items={list} chest={colors} px={px} font={font} onClose={onClose} onAgain={onAgain} />;
}
