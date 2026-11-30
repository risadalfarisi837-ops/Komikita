'use client';

// Animasi buka Gacha joran (Crystal). Tampilannya dipegang GachaChestOpen (sama untuk semua gacha Mancing).
// Mendukung buka 1x dan 5x.
import { useMemo } from 'react';
import { GACHA_DUPLICATE_REFUND, RARITY, formatNum } from '@/lib/fishing';
import type { Rarity, Rod } from '@/lib/fishing';
import RodArt from './RodArt';
import GachaChestOpen, { CHEST_PURPLE } from './GachaChestOpen';
import type { ChestItem } from './GachaChestOpen';

export interface GachaItem { rod: Rod; duplicate: boolean }

const ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

export default function GachaSpin({ items, px, font, onClose, onAgain }: {
  items: GachaItem[]; px: (n: number) => number; font: string; onClose: () => void; onAgain?: () => void;
}) {
  const list = useMemo<ChestItem[]>(() => items.map((g, i) => {
    const rank = ORDER.indexOf(g.rod.rarity);
    return {
      key: g.rod.id + i,
      name: g.rod.name.replace('Joran ', ''),
      label: RARITY[g.rod.rarity].label,
      color: RARITY[g.rod.rarity].color,
      rank,
      zoom: rank >= ORDER.indexOf('epic'),
      rainbow: g.rod.rarity === 'legendary' || g.rod.rarity === 'mythic',
      isNew: !g.duplicate,
      note: g.duplicate ? `Dobel +${formatNum(GACHA_DUPLICATE_REFUND)} Crystal` : undefined,
      icon: (size: number) => <RodArt id={g.rod.id} size={size * 1.15} animate />,
    };
  }), [items]);
  return <GachaChestOpen items={list} chest={CHEST_PURPLE} px={px} font={font} onClose={onClose} onAgain={onAgain} />;
}
