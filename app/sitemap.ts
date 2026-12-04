import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Halaman statis saja. Halaman komik dibuka lewat parameter (mis. /manga?id=...), jadi tidak didaftarkan satu per satu.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [['', 1], ['/schedule', 0.8], ['/search', 0.6], ['/ranking', 0.6], ['/premium', 0.5], ['/privasi', 0.3], ['/syarat', 0.3], ['/refund', 0.3], ['/kontak', 0.3]];
  return pages.map(([p, priority]) => ({ url: SITE_URL + p, lastModified: now, priority }));
}
