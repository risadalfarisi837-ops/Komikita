'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, textAlign: 'center', color: '#CCCAD1' }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>Ada yang error</div>
      <div style={{ fontSize: 14.5, color: '#9EA0A3', maxWidth: 280 }}>Halaman ini gagal dimuat. Coba lagi, atau kembali ke Beranda.</div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
        <button onClick={() => reset()} style={{ padding: '11px 26px', borderRadius: 999, border: 0, background: 'linear-gradient(180deg,#3FA2FF,#1E7BEA)', color: '#fff', fontWeight: 800, fontFamily: 'inherit', fontSize: 15, cursor: 'pointer' }}>Coba lagi</button>
        <Link href="/" style={{ padding: '11px 26px', borderRadius: 999, background: '#202124', color: '#CCCAD1', fontWeight: 700, textDecoration: 'none' }}>Beranda</Link>
      </div>
    </div>
  );
}
