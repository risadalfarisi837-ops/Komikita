import Link from 'next/link';

export default function NotFound() {
  return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24, textAlign: 'center', color: '#CCCAD1' }}>
      <div style={{ fontSize: 64, fontWeight: 900, color: '#3B9BFF', lineHeight: 1 }}>404</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: '#fff' }}>Halaman tidak ditemukan</div>
      <div style={{ fontSize: 14.5, color: '#9EA0A3', maxWidth: 280 }}>Alamatnya mungkin salah atau halamannya sudah dipindah.</div>
      <Link href="/" style={{ marginTop: 10, padding: '11px 26px', borderRadius: 999, background: 'linear-gradient(180deg,#3FA2FF,#1E7BEA)', color: '#fff', fontWeight: 800, textDecoration: 'none' }}>Ke Beranda</Link>
    </div>
  );
}
