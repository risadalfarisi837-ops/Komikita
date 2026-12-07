'use client';

import type { CSSProperties, ReactNode } from 'react';

// Nama berefek: Premium = emas berkilau, Developer = biru petir (putih es, cyan, indigo) yang mengalir dan berdenyut, Admin = merah menyala yang berkilau, Streamer = ungu-magenta yang mengalir dan berdenyut, Teman = hijau-mint ke teal yang mengalir, Maou = merah darah-ungu gelap berdenyut, Sultan = emas pekat berkilau, Malaikat = putih-emas lembut ke biru langit dengan cahaya suci berdenyut.
// Pengguna biasa tampil seperti teks normal.
function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('pn-css')) return;
  const s = document.createElement('style');
  s.id = 'pn-css';
  s.textContent =
    '@keyframes pnShine{0%{background-position:0% 50%}100%{background-position:200% 50%}}' +
    '@keyframes pnAurora{0%{background-position:0% 50%}100%{background-position:300% 50%}}' +
    '@keyframes pnRedShine{0%{background-position:0% 50%}100%{background-position:200% 50%}}' +
    '@keyframes pnStreamShine{0%{background-position:0% 50%}100%{background-position:250% 50%}}' +
    '@keyframes pnTemanShine{0%{background-position:0% 50%}100%{background-position:250% 50%}}' +
    '@keyframes pnMaouShine{0%{background-position:0% 50%}100%{background-position:250% 50%}}' +
    '@keyframes pnMaouGlow{0%,100%{filter:drop-shadow(0 0 2px rgba(220,38,38,.55))}50%{filter:drop-shadow(0 0 6px rgba(255,30,30,.95))}}' +
    '@keyframes pnAngelShine{0%{background-position:0% 50%}100%{background-position:240% 50%}}' +
    '@keyframes pnAngelGlow{0%,100%{filter:drop-shadow(0 0 2px rgba(253,224,71,.6))}50%{filter:drop-shadow(0 0 6px rgba(125,211,252,.95))}}' +
    '@keyframes pnSultanShine{0%{background-position:0% 50%}100%{background-position:220% 50%}}' +
    '@media (prefers-reduced-motion:reduce){.pn-fx{animation:none!important}}';
  document.head.appendChild(s);
}

export default function PremiumName({ premium, dev, admin, streamer, teman, maou, malaikat, sultan, children, style, className }: { premium?: boolean; dev?: boolean; admin?: boolean; streamer?: boolean; teman?: boolean; maou?: boolean; malaikat?: boolean; sultan?: boolean; children?: ReactNode; style?: CSSProperties; className?: string }) {
  if (!premium && !dev && !admin && !streamer && !teman && !maou && !malaikat && !sultan) return <span className={className} style={style}>{children}</span>;
  ensureCss();
  const base: CSSProperties = {
    ...style,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    color: 'transparent',
  };
  const fx: CSSProperties = malaikat
    ? {
        ...base,
        // Malaikat: putih suci, kuning emas lembut, biru langit yang mengalir, dengan cahaya berdenyut
        backgroundImage: 'linear-gradient(90deg,#ffffff,#fef08a,#7dd3fc,#ffffff,#fde68a,#bae6fd,#ffffff)',
        backgroundSize: '240% 100%',
        animation: 'pnAngelShine 3s linear infinite, pnAngelGlow 2.2s ease-in-out infinite',
      }
    : maou
    ? {
        ...base,
        // Maou: hitam-merah darah-ungu gelap yang mengalir, dengan cahaya merah berdenyut
        backgroundImage: 'linear-gradient(90deg,#ff1a1a,#8b0000,#ff4d4d,#5b0a8a,#b00020,#ff1a1a)',
        backgroundSize: '250% 100%',
        animation: 'pnMaouShine 2.6s linear infinite, pnMaouGlow 1.8s ease-in-out infinite',
      }
    : sultan
    ? {
        ...base,
        // Sultan: emas pekat ke putih-emas, kilau lebih cepat dari Premium biasa
        backgroundImage: 'linear-gradient(90deg,#b45309,#fde047,#fffbeb,#f59e0b,#92400e,#fde047,#b45309)',
        backgroundSize: '260% 100%',
        animation: 'pnSultanShine 2.2s linear infinite',
      }
    : admin
    ? {
        ...base,
        backgroundImage: 'linear-gradient(90deg,#e5383b,#ff8a8a,#ffe1e1,#ff6b6b,#b91c1c,#e5383b)',
        backgroundSize: '250% 100%',
        animation: 'pnRedShine 3s linear infinite',
      }
    : streamer
    ? {
        ...base,
        backgroundImage: 'linear-gradient(90deg,#c4b5fd,#e879f9,#fbcfe8,#a5b4fc,#d8b4fe,#c4b5fd)',
        backgroundSize: '250% 100%',
        animation: 'pnStreamShine 2.8s linear infinite',
      }
    : teman
    ? {
        ...base,
        backgroundImage: 'linear-gradient(90deg,#ccfbf1,#6ee7b7,#2dd4bf,#bef264,#34d399,#ccfbf1)',
        backgroundSize: '250% 100%',
        animation: 'pnTemanShine 3s linear infinite',
      }
    : dev
    ? {
        ...base,
        backgroundImage: 'linear-gradient(90deg,#e0f2fe,#7dd3fc,#818cf8,#4f46e5,#a5b4fc,#e0f2fe,#7dd3fc)',
        backgroundSize: '300% 100%',
        animation: 'pnAurora 5s linear infinite',
      }
    : {
        ...base,
        backgroundImage: 'linear-gradient(90deg,#f5c84b,#fff3b0,#ff9a3c,#ffe58a,#f5c84b)',
        backgroundSize: '200% 100%',
        animation: 'pnShine 3.2s linear infinite',
      };
  return <span className={'pn-fx ' + (className || '')} style={fx}>{children}</span>;
}
