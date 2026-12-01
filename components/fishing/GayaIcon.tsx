'use client';

// Ikon piksel gaya (Gacha Gaya, Lemari). Satu bentuk per jenis pakaian, diwarnai dari warna utama + aksen.
import { useEffect, useRef } from 'react';
import type { GayaShape } from '@/lib/gayaGacha';

type Role = 'm' | 'd' | 'a' | 'l';
type Rc = [number, number, number, number, Role];

const SHAPES: Record<GayaShape, Rc[]> = {
  kemeja: [[4, 4, 8, 9, 'm'], [2, 4, 2, 4, 'm'], [12, 4, 2, 4, 'm'], [2, 7, 2, 1, 'd'], [12, 7, 2, 1, 'd'], [6, 4, 4, 1, 'd'], [4, 11, 8, 2, 'd'], [7, 5, 2, 5, 'a']],
  jas: [[4, 3, 8, 10, 'm'], [2, 4, 2, 6, 'm'], [12, 4, 2, 6, 'm'], [6, 3, 2, 6, 'a'], [8, 3, 2, 6, 'a'], [7, 9, 2, 4, 'd'], [4, 11, 8, 2, 'd']],
  jubah: [[3, 3, 10, 11, 'm'], [2, 6, 1, 7, 'd'], [13, 6, 1, 7, 'd'], [6, 3, 4, 2, 'a'], [6, 6, 4, 8, 'd'], [3, 12, 10, 2, 'd']],
  kostum: [[5, 2, 6, 3, 'm'], [4, 5, 8, 6, 'm'], [3, 11, 10, 3, 'd'], [6, 5, 4, 2, 'a'], [2, 6, 2, 3, 'm'], [12, 6, 2, 3, 'm']],
  ponco: [[2, 4, 12, 3, 'm'], [3, 7, 10, 3, 'm'], [5, 10, 6, 3, 'd'], [6, 3, 4, 1, 'a'], [3, 9, 10, 1, 'a']],
  overall: [[4, 6, 8, 7, 'm'], [5, 2, 2, 5, 'm'], [9, 2, 2, 5, 'm'], [6, 8, 4, 2, 'd'], [4, 12, 8, 1, 'd'], [5, 6, 1, 1, 'a'], [10, 6, 1, 1, 'a']],
  rompi: [[4, 3, 3, 10, 'm'], [9, 3, 3, 10, 'm'], [7, 3, 2, 10, 'd'], [4, 12, 8, 1, 'a'], [3, 4, 1, 3, 'l'], [12, 4, 1, 3, 'l']],
  syal: [[2, 4, 12, 3, 'm'], [9, 7, 3, 7, 'm'], [3, 5, 10, 1, 'a'], [9, 12, 3, 1, 'a'], [3, 7, 3, 2, 'd']],
  ransel: [[4, 3, 8, 10, 'm'], [5, 5, 6, 3, 'd'], [6, 10, 4, 2, 'a'], [3, 6, 1, 5, 'd'], [12, 6, 1, 5, 'd'], [6, 2, 4, 1, 'a']],
  celana: [[4, 2, 8, 2, 'd'], [4, 4, 8, 4, 'm'], [4, 8, 3, 6, 'm'], [9, 8, 3, 6, 'm'], [7, 4, 2, 4, 'd'], [4, 12, 3, 2, 'a'], [9, 12, 3, 2, 'a']],
};

function mix(hex: string, to: number, t: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.round(((n >> s) & 255) + (to - ((n >> s) & 255)) * t);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}

export default function GayaIcon({ shape, color, accent, size, dim }: { shape: GayaShape; color: string; accent: string; size: number; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 16, 16);
    ctx.imageSmoothingEnabled = false;
    const pal: Record<Role, string> = { m: color, d: mix(color, 0, 0.28), a: accent, l: mix(color, 255, 0.3) };
    const rects = SHAPES[shape];
    ctx.fillStyle = 'rgba(40,28,24,.9)';
    rects.forEach(([x, y, w, h]) => ctx.fillRect(x - 1, y - 1, w + 2, h + 2));
    rects.forEach(([x, y, w, h, r]) => { ctx.fillStyle = pal[r]; ctx.fillRect(x, y, w, h); });
  }, [shape, color, accent]);
  return <canvas ref={ref} width={16} height={16} style={{ width: size, height: size, imageRendering: 'pixelated', display: 'block', flex: 'none', opacity: dim ? 0.45 : 1 }} />;
}
