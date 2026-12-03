import Link from 'next/link';
import type { ReactNode } from 'react';
import { LEGAL_UPDATED } from '@/lib/site';

// Kerangka halaman teks (Kebijakan Privasi, Syarat, Refund, Kontak): gelap, rapi, bisa dibaca di HP.
export interface LegalSection { h: string; p: ReactNode[] }

export default function LegalPage({ title, intro, sections }: { title: string; intro?: string; sections: LegalSection[] }) {
  return (
    <div style={{ minHeight: '100vh', background: '#151619', color: '#CCCAD1', padding: '18px 20px 40px', fontFamily: 'inherit', lineHeight: 1.6 }}>
      <Link href="/settings" style={{ color: '#8F9093', fontSize: 14, textDecoration: 'none' }}>← Kembali</Link>
      <h1 style={{ margin: '14px 0 4px', fontSize: 24, fontWeight: 800, color: '#fff' }}>{title}</h1>
      <div style={{ fontSize: 12.5, color: '#9EA0A3', marginBottom: 14 }}>Terakhir diperbarui: {LEGAL_UPDATED}</div>
      {intro && <p style={{ margin: '0 0 16px', fontSize: 15 }}>{intro}</p>}
      {sections.map((s) => (
        <section key={s.h} style={{ marginBottom: 18, background: '#202124', borderRadius: 16, padding: '14px 16px' }}>
          <h2 style={{ margin: '0 0 6px', fontSize: 16.5, fontWeight: 700, color: '#E6E5EA' }}>{s.h}</h2>
          {s.p.map((t, i) => <p key={i} style={{ margin: '6px 0 0', fontSize: 14.5 }}>{t}</p>)}
        </section>
      ))}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13, marginTop: 8 }}>
        <Link href="/privasi" style={{ color: '#3B9BFF' }}>Privasi</Link>
        <Link href="/syarat" style={{ color: '#3B9BFF' }}>Syarat & Ketentuan</Link>
        <Link href="/refund" style={{ color: '#3B9BFF' }}>Refund</Link>
        <Link href="/kontak" style={{ color: '#3B9BFF' }}>Kontak</Link>
      </div>
    </div>
  );
}
