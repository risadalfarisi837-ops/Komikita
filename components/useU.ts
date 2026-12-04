'use client';

import { useEffect, useState } from 'react';

// Beranda diperkecil PageScale (zoom 0.85). Angka di u(n) = piksel pada screenshot lebar 1080,
// dikonversi ke lebar layar lalu dikompensasi zoom, jadi proporsinya sama persis di HP mana pun.
import { UI_SCALE as UI_ZOOM } from './PageScale';

export function useU() {
  const [w, setW] = useState(411);
  useEffect(() => {
    const f = () => setW(Math.min(window.innerWidth, 448));
    f();
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);
  return (n: number) => ((w / 1080) * n) / UI_ZOOM;
}
