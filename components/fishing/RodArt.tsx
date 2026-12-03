'use client';

// Ikon joran dari gambar pixel yang sama dengan joran di tangan karakter (lengkap dengan efeknya).
import { useEffect, useRef } from 'react';
import { ROD_PREVIEW, drawRodPreviewHD } from './art';

const HD = 4; // ikon digambar 4x lebih rapat supaya tajam di layar beresolusi tinggi

export default function RodArt({ id, size, animate = false }: { id: string; size: number; animate?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let raf = 0;
    let last = 0;
    let alive = true;
    const draw = (now = 0) => {
      if (!alive) return;
      if (!animate || now - last > 33) { // animasi ~30 fps cukup & hemat baterai
        last = now;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, ROD_PREVIEW * HD, ROD_PREVIEW * HD);
        ctx.imageSmoothingEnabled = true;
        drawRodPreviewHD(ctx, id, HD);
      }
      if (animate) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [id, animate]);
  return <canvas ref={ref} data-rod={id} width={ROD_PREVIEW * HD} height={ROD_PREVIEW * HD} style={{ width: size, height: size, display: 'block' }} />;
}
