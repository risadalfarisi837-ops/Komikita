'use client';

// Ikon piksel gaya (Gacha Gaya, Lemari): baju utuh (atasan + celana + sepatu), mengikuti tampilan referensi.
// Grid 28x28, tiap bentuk = daftar kotak [x, y, w, h, peran]. Tubuh/kepala tidak digambar, hanya pakaiannya.
import { useEffect, useRef } from 'react';
import type { GayaShape } from '@/lib/gayaGacha';

type Role = 'm' | 'd' | 'a' | 'l' | 'p' | 'b';
type Rc = [number, number, number, number, Role];
interface Def { r: Rc[]; legY: number | null }

const GRID = 28;
const BOOT = '#6a4a30';

const SHAPES: Record<GayaShape, Def> = {
  kemeja: {
    legY: 15,
    r: [
      [9, 4, 10, 11, 'm'], [5, 4, 4, 8, 'm'], [19, 4, 4, 8, 'm'], [5, 11, 4, 1, 'a'], [19, 11, 4, 1, 'a'],
      [11, 3, 6, 2, 'a'], [13, 5, 2, 3, 'a'], [9, 13, 10, 1, 'd'], [9, 4, 1, 9, 'd'], [18, 4, 1, 9, 'd'],
    ],
  },
  jas: {
    legY: 16,
    r: [
      [8, 3, 12, 13, 'm'], [4, 3, 4, 10, 'm'], [20, 3, 4, 10, 'm'], [4, 12, 4, 1, 'a'], [20, 12, 4, 1, 'a'],
      [4, 2, 4, 2, 'a'], [20, 2, 4, 2, 'a'], [11, 3, 2, 8, 'a'], [15, 3, 2, 8, 'a'], [13, 5, 2, 11, 'd'], [8, 14, 12, 2, 'd'],
    ],
  },
  jubah: {
    legY: 16,
    r: [
      [4, 3, 20, 13, 'm'], [3, 6, 22, 9, 'm'], [10, 5, 8, 9, 'a'], [11, 3, 6, 3, 'd'], [4, 8, 1, 7, 'd'], [23, 8, 1, 7, 'd'],
      [3, 14, 22, 2, 'd'], [13, 5, 2, 9, 'l'],
    ],
  },
  kostum: {
    legY: null,
    r: [
      [9, 3, 10, 11, 'm'], [4, 4, 5, 7, 'm'], [19, 4, 5, 7, 'm'], [2, 9, 7, 4, 'm'], [19, 9, 7, 4, 'm'],
      [9, 10, 10, 2, 'a'], [8, 14, 12, 5, 'm'], [6, 19, 16, 6, 'm'], [13, 14, 2, 11, 'd'], [6, 24, 16, 1, 'd'], [11, 3, 6, 2, 'a'],
    ],
  },
  ponco: {
    legY: 15,
    r: [
      [2, 4, 24, 4, 'm'], [4, 8, 20, 3, 'm'], [7, 11, 14, 3, 'm'], [5, 10, 18, 1, 'a'], [11, 3, 6, 2, 'd'], [7, 13, 14, 1, 'a'], [13, 4, 2, 10, 'd'],
    ],
  },
  overall: {
    legY: 15,
    r: [
      [9, 6, 10, 9, 'm'], [10, 2, 2, 5, 'm'], [16, 2, 2, 5, 'm'], [5, 3, 5, 8, 'm'], [18, 3, 5, 8, 'm'],
      [10, 6, 1, 2, 'a'], [17, 6, 1, 2, 'a'], [12, 9, 4, 3, 'd'], [5, 10, 5, 1, 'a'], [18, 10, 5, 1, 'a'], [9, 14, 10, 1, 'd'],
    ],
  },
  rompi: {
    legY: 15,
    r: [
      [6, 4, 3, 7, 'l'], [19, 4, 3, 7, 'l'], [9, 4, 4, 11, 'm'], [15, 4, 4, 11, 'm'], [13, 4, 2, 11, 'l'],
      [11, 3, 6, 2, 'a'], [9, 14, 10, 1, 'd'], [8, 5, 1, 3, 'd'], [19, 5, 1, 3, 'd'],
    ],
  },
  syal: {
    legY: 15,
    r: [
      [9, 4, 10, 11, 'm'], [5, 4, 4, 8, 'm'], [19, 4, 4, 8, 'm'], [9, 13, 10, 1, 'd'],
      [8, 3, 12, 3, 'a'], [17, 5, 4, 9, 'a'], [2, 2, 7, 2, 'a'], [3, 4, 4, 1, 'a'],
    ],
  },
  ransel: {
    legY: 15,
    r: [
      [9, 4, 10, 11, 'm'], [5, 4, 4, 8, 'm'], [19, 4, 4, 8, 'm'], [4, 2, 5, 3, 'a'], [19, 2, 5, 3, 'a'],
      [10, 4, 2, 9, 'd'], [16, 4, 2, 9, 'd'], [9, 13, 10, 2, 'a'], [11, 3, 6, 1, 'd'],
    ],
  },
  celana: {
    legY: 13,
    r: [
      [9, 4, 10, 9, 'a'], [5, 4, 4, 7, 'a'], [19, 4, 4, 7, 'a'], [11, 3, 6, 2, 'l'], [9, 4, 1, 8, 'd'], [18, 4, 1, 8, 'd'],
    ],
  },
};

function mix(hex: string, to: number, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (to - ((n >> s) & 255)) * t);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}

function legsOf(y: number): Rc[] {
  const h = 24 - y;
  return [
    [10, y, 8, 3, 'p'],
    [10, y + 3, 3, h - 3, 'p'], [15, y + 3, 3, h - 3, 'p'],
    [13, y + 3, 2, 1, 'p'],
    [9, 24, 5, 3, 'b'], [14, 24, 5, 3, 'b'],
  ];
}

export default function GayaIcon({ shape, color, accent, size, dim, pants }: { shape: GayaShape; color: string; accent: string; size: number; dim?: boolean; pants?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, GRID, GRID);
    ctx.imageSmoothingEnabled = false;
    const def = SHAPES[shape];
    const pc = !pants ? '#6b717e' : pants === 'same' ? mix(color, 0, 0.18) : pants;
    const pal: Record<Role, string> = { m: color, d: mix(color, 0, 0.28), a: accent, l: mix(color, 255, 0.3), p: pc, b: BOOT };
    const rects: Rc[] = def.legY === null
      ? [...def.r, [8, 25, 5, 2, 'b'], [15, 25, 5, 2, 'b']]
      : [...legsOf(def.legY), ...def.r];
    ctx.fillStyle = mix(color, 0, 0.55);
    rects.forEach(([x, y, w, h]) => ctx.fillRect(x - 1, y - 1, w + 2, h + 2));
    rects.forEach(([x, y, w, h, r]) => { ctx.fillStyle = pal[r]; ctx.fillRect(x, y, w, h); });
  }, [shape, color, accent, pants]);
  return <canvas ref={ref} width={GRID} height={GRID} style={{ width: size, height: size, imageRendering: 'pixelated', display: 'block', flex: 'none', opacity: dim ? 0.45 : 1 }} />;
}
