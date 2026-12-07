'use client';

// Pil role seragam di semua tempat (gaya sama dengan pil di Pengumuman / StaffHeader):
// Developer = gradasi cyan-ungu-magenta, Admin = merah; bingkai emas + kilau bergerak.
// Streamer ikut bentuk yang sama dengan gradasi ungu-pink, Teman dengan gradasi hijau-teal, Maou hitam-merah darah (seram), Sultan emas pekat.
export type RolePillRole = 'Developer' | 'Admin' | 'Streamer' | 'Teman' | 'Maou' | 'Malaikat' | 'Sultan';

const BG: Record<RolePillRole, string> = {
  Developer: 'linear-gradient(90deg,#0e7490,#6d28d9,#a21caf)',
  Admin: 'linear-gradient(90deg,#B91C1C,#7f1d1d)',
  Streamer: 'linear-gradient(90deg,#a855f7,#d946ef,#ec4899)',
  Teman: 'linear-gradient(90deg,#059669,#14b8a6,#65a30d)',
  Maou: 'linear-gradient(90deg,#0a0a0f,#7f1d1d,#dc2626,#3b0764)',
  Malaikat: 'linear-gradient(90deg,#0284c7,#3b82f6,#d4a72c)',
  Sultan: 'linear-gradient(90deg,#92400e,#d97706,#f5c84b,#b45309)',
};
const BORDER: Partial<Record<RolePillRole, string>> = { Maou: '#ef4444', Malaikat: '#fef08a', Sultan: '#fde68a' };
const RING: Partial<Record<RolePillRole, string>> = { Developer: '', Maou: ' mao-ring', Malaikat: ' ang-ring', Sultan: ' sul-ring' };

export default function RolePill({ role, height = 28, fontSize = 16, delay = 3 }: { role: RolePillRole; height?: number; fontSize?: number; delay?: number }) {
  const bw = height <= 22 ? 1.5 : 1.8;
  return (
    <span
      className={'tier-shine adm-d' + delay + (RING[role] ?? ' adm-ring')}
      style={{
        display: 'inline-flex', alignItems: 'center', flex: '0 0 auto', height, padding: `0 ${Math.round(height / 2.2)}px`, borderRadius: 99,
        border: `${bw}px solid ${BORDER[role] || '#F5C84B'}`, background: BG[role], color: '#fff', fontSize, fontWeight: 800, letterSpacing: -0.2, whiteSpace: 'nowrap', boxSizing: 'border-box',
      }}
    >
      {role}
    </span>
  );
}
