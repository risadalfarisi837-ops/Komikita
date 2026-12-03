# Komikita

Web baca komik (manga, manhwa, manhua) dengan level, misi, chat, dan game mancing.
Dibuat dengan Next.js dan Firebase, dijalankan di Vercel.

## Menjalankan

```
npm install
npm run dev
```

## Environment Variables (opsional)

- `NEXT_PUBLIC_SITE_URL`: alamat utama web (untuk sitemap dan robots)
- `NEXT_PUBLIC_CONTACT_EMAIL`: email kontak di halaman Kontak (kalau kosong, pakai email bawaan di `lib/site.ts`)
