'use client';

import { useEffect } from 'react';

// Pause animasi dekorasi selama scroll (lihat html[data-scrolling] di globals.css).
// Listener di fase capture supaya scroll di container manapun (daftar chat, dsb.) ikut tertangkap.
export default function ScrollPause() {
  useEffect(() => {
    const root = document.documentElement;
    let t: ReturnType<typeof setTimeout> | undefined;
    let on = false;
    const onScroll = () => {
      if (!on) { on = true; root.setAttribute('data-scrolling', '1'); }
      if (t) clearTimeout(t);
      t = setTimeout(() => { on = false; root.removeAttribute('data-scrolling'); }, 150);
    };
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true } as EventListenerOptions);
      if (t) clearTimeout(t);
      root.removeAttribute('data-scrolling');
    };
  }, []);
  return null;
}
