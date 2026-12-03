// Lencana khusus Teman: rosetta hijau-mint ke teal dengan hati putih, berdenyut lembut dan hatinya berdetak.
// Animasi ada di globals.css (.tmn-badge, .tmn-heart) dan otomatis mati kalau perangkat minta gerakan dikurangi.
export default function TemanBadge({ size = 18 }: { size?: number }) {
  const g = 'tmg' + size;
  const shape = 'M12 1.2l2.5 1.9 3.1-.2 1.1 2.9 2.6 1.8-.9 3 .9 3-2.6 1.8-1.1 2.9-3.1-.2L12 22.8l-2.5-1.9-3.1.2-1.1-2.9-2.6-1.8.9-3-.9-3 2.6-1.8 1.1-2.9 3.1.2z';
  return (
    <svg className="tmn-badge" width={size} height={size} viewBox="0 0 24 24" aria-label="Teman" role="img" style={{ flex: '0 0 auto', display: 'inline-block', verticalAlign: 'middle' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a7f3d0" />
          <stop offset="0.5" stopColor="#10b981" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <path d={shape} fill={'url(#' + g + ')'} stroke="#99f6e4" strokeWidth="0.7" strokeLinejoin="round" />
      <path className="tmn-heart" fill="#fff" d="M12 17.2s-4.9-3-4.9-6.7a2.8 2.8 0 014.9-1.8 2.8 2.8 0 014.9 1.8c0 3.7-4.9 6.7-4.9 6.7z" />
    </svg>
  );
}
