// Lencana khusus Streamer: rosetta ungu-magenta dengan tombol play dan titik LIVE yang berkedip.
// Animasi ada di globals.css (.stm-badge, .stm-dot) dan otomatis mati kalau perangkat minta gerakan dikurangi.
export default function StreamerBadge({ size = 18 }: { size?: number }) {
  const g = 'stg' + size;
  const shape = 'M12 1.2l2.5 1.9 3.1-.2 1.1 2.9 2.6 1.8-.9 3 .9 3-2.6 1.8-1.1 2.9-3.1-.2L12 22.8l-2.5-1.9-3.1.2-1.1-2.9-2.6-1.8.9-3-.9-3 2.6-1.8 1.1-2.9 3.1.2z';
  return (
    <svg className="stm-badge" width={size} height={size} viewBox="0 0 24 24" aria-label="Streamer" role="img" style={{ flex: '0 0 auto', display: 'inline-block', verticalAlign: 'middle', overflow: 'visible' }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c084fc" />
          <stop offset="0.5" stopColor="#9333ea" />
          <stop offset="1" stopColor="#db2777" />
        </linearGradient>
      </defs>
      <path d={shape} fill={'url(#' + g + ')'} />
      <path d="M9.6 7.8v8.4l7-4.2z" fill="#fff" />
      <circle className="stm-dot" cx="19.6" cy="4.4" r="3" fill="#ff3b5c" stroke="#fff" strokeWidth="1.2" />
    </svg>
  );
}
