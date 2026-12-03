// Lencana khusus Developer: rosetta biru-indigo gelap dengan petir putih, berdenyut, berkilau, dan petirnya berkedip.
// Animasi ada di globals.css (.dev-badge, .dev-badge-shine, .dev-bolt) dan otomatis mati kalau perangkat minta gerakan dikurangi.
export default function DevBadge({ size = 18 }: { size?: number }) {
  const g = 'dvg' + size;
  const c = 'dvc' + size;
  const shape = 'M12 1.2l2.5 1.9 3.1-.2 1.1 2.9 2.6 1.8-.9 3 .9 3-2.6 1.8-1.1 2.9-3.1-.2L12 22.8l-2.5-1.9-3.1.2-1.1-2.9-2.6-1.8.9-3-.9-3 2.6-1.8 1.1-2.9 3.1.2z';
  return (
    <svg className="dev-badge" width={size} height={size} viewBox="0 0 24 24" aria-label="Developer" role="img" style={{ flex: '0 0 auto', display: 'inline-block', verticalAlign: 'middle' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a5f3fc" />
          <stop offset="0.45" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#1e1b6b" />
        </linearGradient>
        <clipPath id={c}><path d={shape} /></clipPath>
      </defs>
      <path d={shape} fill={'url(#' + g + ')'} stroke="#7dd3fc" strokeWidth="0.7" strokeLinejoin="round" />
      <g clipPath={'url(#' + c + ')'}>
        <g className="dev-badge-shine"><rect x="-8" y="-2" width="5" height="28" fill="#fff" opacity="0.5" transform="skewX(-20)" /></g>
      </g>
      <path className="dev-bolt" fill="#fff" d="M13 5.6L7.6 13h3.5l-1 5.4L16.4 11h-3.6z" />
    </svg>
  );
}
