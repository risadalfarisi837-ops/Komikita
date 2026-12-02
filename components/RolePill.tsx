'use client';

// Pil role seragam di semua tempat (gaya sama dengan pil di Pengumuman / StaffHeader):
// Developer = gradasi cyan-ungu-magenta, Admin = merah; bingkai emas + kilau bergerak.
// Streamer ikut bentuk yang sama dengan gradasi ungu-pink, Teman dengan gradasi hijau-teal.
export type RolePillRole = 'Developer' | 'Admin' | 'Streamer' | 'Teman';

const BG: Record<RolePillRole, string> = {
  Developer: 'linear-gradient(90deg,#0e7490,#6d28d9,#a21caf)',
  Admin: 'linear-gradient(90deg,#B91C1C,#7f1d1d)',
  Streamer: 'linear-gradient(90deg,#a855f7,#d946ef,#ec4899)',
  Teman: 'linear-gradient(90deg,#059669,#14b8a6,#65a30d)',
};

export default function RolePill({ role, height = 28, fontSize = 16, delay = 3 }: { role: RolePillRole; height?: number; fontSize?: number; delay?: number }) {
  const bw = height <= 22 ? 1.5 : 1.8;
  return (
    <span
      className={'tier-shine adm-d' + delay + (role === 'Developer' ? '' : ' adm-ring')}
      style={{
        display: 'inline-flex', alignItems: 'center', flex: '0 0 auto', height, padding: `0 ${Math.round(height / 2.2)}px`, borderRadius: 99,
        border: `${bw}px solid #F5C84B`, background: BG[role], color: '#fff', fontSize, fontWeight: 800, letterSpacing: -0.2, whiteSpace: 'nowrap', boxSizing: 'border-box',
      }}
    >
      {role}
    </span>
  );
}
