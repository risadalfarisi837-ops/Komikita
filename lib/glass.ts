import type { CSSProperties } from 'react';

// ── Liquid glass yang ringan ─────────────────────────────────────────────────
// Kunci anti-lag: kartu & chip yang jumlahnya banyak TIDAK pakai backdrop-filter (itu yang berat).
// Kesan "kaca" dibuat dari gradasi putih transparan + garis cahaya tipis di tepi atas (specular)
// di atas latar ambient statis (.lg-ambient di globals.css). Backdrop blur hanya dipakai di
// elemen fixed yang jumlahnya sedikit (navbar, tombol melayang, popup) lewat LG_BLUR.

export const LG: CSSProperties = {
  background: 'linear-gradient(145deg, rgba(255,255,255,.13) 0%, rgba(255,255,255,.045) 52%, rgba(255,255,255,.085) 100%)',
  border: '1px solid rgba(255,255,255,.15)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,.3), inset 0 -1px 0 rgba(255,255,255,.05), 0 4px 14px rgba(0,0,0,.22)',
};

// Kaca yang sedang aktif / terpilih (lebih terang)
export const LG_ON: CSSProperties = {
  background: 'linear-gradient(145deg, rgba(255,255,255,.96) 0%, rgba(255,255,255,.78) 100%)',
  border: '1px solid rgba(255,255,255,.9)',
  boxShadow: 'inset 0 1px 0 #fff, 0 4px 14px rgba(0,0,0,.25)',
};

// Kaca berwarna (tombol aktif berwarna): panggil dengan RGB, mis. lgTint('47,107,255')
export const lgTint = (rgb: string): CSSProperties => ({
  background: `linear-gradient(145deg, rgba(${rgb},.92) 0%, rgba(${rgb},.62) 100%)`,
  border: '1px solid rgba(255,255,255,.38)',
  boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), 0 4px 16px rgba(${rgb},.3)`,
});

// Kaca dengan blur sungguhan: HANYA untuk elemen fixed/sedikit (navbar, popup, tombol melayang).
export const LG_BLUR: CSSProperties = {
  background: 'linear-gradient(145deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,.06) 55%, rgba(255,255,255,.11) 100%)',
  border: '1px solid rgba(255,255,255,.2)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,.4), inset 0 -1px 0 rgba(255,255,255,.06), 0 8px 24px rgba(0,0,0,.4)',
  backdropFilter: 'blur(14px) saturate(170%)',
  WebkitBackdropFilter: 'blur(14px) saturate(170%)',
};

// Popup/sheet: kaca lebih pekat supaya teks tetap terbaca
export const LG_SHEET: CSSProperties = {
  ...LG_BLUR,
  background: 'linear-gradient(160deg, rgba(58,56,72,.78) 0%, rgba(30,29,38,.88) 100%)',
};

// Kolom input di atas kaca
export const LG_FIELD: CSSProperties = {
  background: 'rgba(255,255,255,.06)',
  border: '1px solid rgba(255,255,255,.14)',
  boxShadow: 'inset 0 1px 2px rgba(0,0,0,.25)',
};
