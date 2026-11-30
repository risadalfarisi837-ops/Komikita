'use client';
import type { CSSProperties } from 'react';
import { WALLPAPER_CATALOG } from '@/lib/wallpapers';

/** Video wallpaper Mythic (loop, tanpa suara). Wallpaper tanpa video = tidak render apa-apa. Taruh sebagai anak pertama di wadah `relative`. */
export default function WallpaperVideo({ wpKey, style }: { wpKey?: string; style?: CSSProperties }) {
  const w = wpKey ? WALLPAPER_CATALOG[wpKey] : undefined;
  if (!w || !w.video) return null;
  return (
    <video
      key={w.video}
      src={w.video}
      poster={w.url}
      autoPlay
      loop
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      draggable={false}
      className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      style={{ objectPosition: w.pos || 'center', ...style }}
    />
  );
}
