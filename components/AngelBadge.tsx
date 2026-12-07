// Lencana khusus Malaikat: sayap putih berpinggiran biru langit, orb bercahaya di tengah, dan halo emas di atas.
// Animasi ada di globals.css (.ang-badge, .ang-halo) dan otomatis mati kalau perangkat minta gerakan dikurangi.
export default function AngelBadge({ size = 18 }: { size?: number }) {
  const g = 'ang' + size;
  return (
    <svg className="ang-badge" width={size} height={size} viewBox="0 0 24 24" aria-label="Malaikat" role="img" style={{ flex: '0 0 auto', display: 'inline-block', verticalAlign: 'middle' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#bae6fd" />
        </linearGradient>
        <radialGradient id={g + 'o'} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#fef08a" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
      </defs>
      <path d="M10 11.2C7.2 7.6 3.4 7.6 1.2 9.2c.4 3.4 2.2 5.6 5 6.6-.6 1.1-.1 2.3 1.4 2.7l2.6-1.8z" fill={'url(#' + g + ')'} stroke="#38bdf8" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M14 11.2c2.8-3.6 6.6-3.6 8.8-2-.4 3.4-2.2 5.6-5 6.6.6 1.1.1 2.3-1.4 2.7l-2.6-1.8z" fill={'url(#' + g + ')'} stroke="#38bdf8" strokeWidth="0.7" strokeLinejoin="round" />
      <circle cx="12" cy="13.4" r="3.6" fill={'url(#' + g + 'o)'} stroke="#fde68a" strokeWidth="0.7" />
      <ellipse className="ang-halo" cx="12" cy="5.4" rx="4.4" ry="1.5" fill="none" stroke="#fde047" strokeWidth="1.2" />
    </svg>
  );
}
