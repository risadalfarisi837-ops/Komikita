// Info situs untuk halaman hukum, sitemap, dan robots.
// Isi lewat Environment Variables di Vercel (opsional):
//   NEXT_PUBLIC_SITE_URL      -> alamat utama web, mis. https://komikita.biz.id
//   NEXT_PUBLIC_CONTACT_EMAIL -> email kontak yang tampil di halaman Kontak
export const SITE_NAME = 'Komikita';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://komikita-seven.vercel.app').replace(/\/+$/, '');
export const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim();
export const LEGAL_UPDATED = '3 Desember 2026';
