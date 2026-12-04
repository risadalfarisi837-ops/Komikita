// Info situs untuk halaman hukum, sitemap, dan robots.
// Isi lewat Environment Variables di Vercel (opsional):
//   NEXT_PUBLIC_SITE_URL      -> alamat utama web, mis. https://komikita.biz.id
//   NEXT_PUBLIC_CONTACT_EMAIL -> email kontak (kalau kosong dipakai email bawaan di bawah)
export const SITE_NAME = 'Komikita';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://komikita-seven.vercel.app').replace(/\/+$/, '');
export const OWNER_NAME = 'Risyadh';
export const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim() || 'komikitacommunity@gmail.com';
export const CONTACT_PHONE = '081315059849'; // tampil apa adanya
export const CONTACT_WA = 'https://wa.me/6281315059849';
export const LEGAL_UPDATED = '3 Desember 2026';
