// Lencana khusus Maou (Raja Iblis): perisai hitam-merah darah dengan tanduk, mata menyala, dan taring.
// Animasi ada di globals.css (.mao-badge, .mao-eye) dan otomatis mati kalau perangkat minta gerakan dikurangi.
export default function MaouBadge({ size = 18 }: { size?: number }) {
  const g = 'mog' + size;
  return (
    <svg className="mao-badge" width={size} height={size} viewBox="0 0 24 24" aria-label="Maou" role="img" style={{ flex: '0 0 auto', display: 'inline-block', verticalAlign: 'middle' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7f1d1d" />
          <stop offset="0.55" stopColor="#3b0a0a" />
          <stop offset="1" stopColor="#0a0a0f" />
        </linearGradient>
      </defs>
      <path d="M4.2 1.2c-1.5 2.8-.9 5.6 1.9 7.2-.4-2.2 0-4.2 1.5-5.8z" fill="#ef4444" stroke="#fecaca" strokeWidth="0.4" strokeLinejoin="round" />
      <path d="M19.8 1.2c1.5 2.8.9 5.6-1.9 7.2.4-2.2 0-4.2-1.5-5.8z" fill="#ef4444" stroke="#fecaca" strokeWidth="0.4" strokeLinejoin="round" />
      <path d="M12 3.2l7 2.6v6.2c0 4.6-3 7.9-7 9.6-4-1.7-7-5-7-9.6V5.8z" fill={'url(#' + g + ')'} stroke="#ef4444" strokeWidth="0.9" strokeLinejoin="round" />
      <path className="mao-eye" fill="#ff2a2a" d="M7.2 10.2l3.5 1.5-3.5 1.1z" />
      <path className="mao-eye" fill="#ff2a2a" d="M16.8 10.2l-3.5 1.5 3.5 1.1z" />
      <path fill="#f5f5f5" d="M8.4 15.6l1.4 2.6 1.1-1.9 1.1 2.3 1.1-2.3 1.1 1.9 1.4-2.6z" />
    </svg>
  );
}
