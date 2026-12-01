'use client';

import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { clanTagOf } from '@/lib/clan';
import type { ClanTagInfo } from '@/lib/clan';
import { ClanRibbon } from '@/components/clan/ClanBadge';

// Title clan kecil di samping/bawah nama (chat, komentar, profil). Bentuknya ikut level clan:
// polos -> sayap -> mahkota -> halo. Tidak tampil kalau user belum punya clan.
export default function ClanTag({ uid, height = 22, style, animate = true }: { uid?: string; height?: number; style?: CSSProperties; animate?: boolean }) {
  const [info, setInfo] = useState<ClanTagInfo | null>(null);
  useEffect(() => {
    let stop = false;
    setInfo(null);
    if (uid) clanTagOf(uid).then((i) => { if (!stop) setInfo(i); });
    return () => { stop = true; };
  }, [uid]);
  if (!info) return null;
  return (
    <span style={{ display: 'inline-flex', flex: '0 0 auto', alignItems: 'center', verticalAlign: 'middle', marginLeft: -(32 * height) / 70, ...style }}>
      <ClanRibbon emblem={info.emblem} color={info.color} tag={info.tag} level={info.level} height={height} animate={animate} />
    </span>
  );
}
