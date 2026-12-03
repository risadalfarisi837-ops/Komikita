'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { LEGAL_UPDATED } from '@/lib/site';

// Kerangka halaman teks (Privasi, Syarat, Refund, Kontak). Dibuat layar penuh seperti halaman Pengaturan:
// warna sama persis (hitam gelap #151619), menutupi menu bawah, header panah + judul di tengah.
const BG = '#151619';
const CARD = '#202124';
const LINE = '#2E2F32';
const TXT = '#CCCAD1';
const HEAD = '#E6E5EA';
const MUTED = '#9EA0A3';
const FONT = "'Montserrat', sans-serif";

export interface LegalSection { h: string; p: ReactNode[] }

export default function LegalPage({ title, intro, sections }: { title: string; intro?: string; sections: LegalSection[] }) {
  const router = useRouter();
  const back = () => { if (typeof window !== 'undefined' && window.history.length > 1) router.back(); else router.push('/settings'); };
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 60, background: BG, color: '#fff', overflowY: 'auto', WebkitOverflowScrolling: 'touch', fontFamily: FONT }}>
      <div style={{ maxWidth: 448, margin: '0 auto' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 2, background: BG, paddingTop: 'env(safe-area-inset-top, 0px)' }}>
          <div style={{ position: 'relative', height: 52, borderBottom: `1px solid ${LINE}` }}>
            <button onClick={back} aria-label="Kembali" style={{ position: 'absolute', left: 0, top: 0, width: 52, height: 52, background: 'none', border: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }}>
              <ArrowLeft size={22} strokeWidth={2} />
            </button>
            <h1 style={{ margin: 0, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17.5, fontWeight: 800 }}>{title}</h1>
          </div>
        </div>

        <div style={{ padding: '16px 16px calc(36px + env(safe-area-inset-bottom, 0px))', lineHeight: 1.6 }}>
          <div style={{ fontSize: 12, color: MUTED, marginBottom: 10 }}>Terakhir diperbarui: {LEGAL_UPDATED}</div>
          {intro && <p style={{ margin: '0 0 14px', fontSize: 14, color: TXT }}>{intro}</p>}
          {sections.map((s) => (
            <section key={s.h} style={{ marginBottom: 12, background: CARD, borderRadius: 18, padding: '14px 16px' }}>
              <h2 style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: HEAD }}>{s.h}</h2>
              {s.p.map((t, i) => <p key={i} style={{ margin: '6px 0 0', fontSize: 13.5, color: TXT }}>{t}</p>)}
            </section>
          ))}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', fontSize: 12.5, marginTop: 14 }}>
            <Link href="/privasi" style={{ color: '#3B9BFF' }}>Privasi</Link>
            <Link href="/syarat" style={{ color: '#3B9BFF' }}>Syarat & Ketentuan</Link>
            <Link href="/refund" style={{ color: '#3B9BFF' }}>Refund</Link>
            <Link href="/kontak" style={{ color: '#3B9BFF' }}>Kontak</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
