'use client';

interface Props {
  width: number;
  height: number;
  className?: string;
  style?: React.CSSProperties;
}

export default function GeorgianFlag({ width, height, className, style }: Props) {
  return (
    <svg
      viewBox="0 0 30 20"
      width="30"
      height="20"
      className={`georgian-flag-wave ${className ?? ''}`}
      style={{ width, height, ...style }}
      aria-label="საქართველოს დროშა"
      role="img"
    >
      <defs>
        <linearGradient id="flag-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0.08" />
          <stop offset="0.48" stopColor="white" stopOpacity="0.42" />
          <stop offset="1" stopColor="white" stopOpacity="0.08" />
        </linearGradient>
        <filter id="flag-shadow" x="-20%" y="-30%" width="140%" height="160%">
          <feDropShadow dx="0" dy="0.5" stdDeviation="0.35" floodColor="#000" floodOpacity="0.5" />
        </filter>
      </defs>
      <g filter="url(#flag-shadow)">
        <rect width="30" height="20" fill="white" />
        <rect x="12.6" width="4.8" height="20" fill="#c8102e" />
        <rect y="7.6" width="30" height="4.8" fill="#c8102e" />
        <rect x="3" y="2" width="1.5" height="4" fill="#c8102e" />
        <rect x="1.5" y="3.5" width="4.5" height="1.5" fill="#c8102e" />
        <rect x="19.5" y="2" width="1.5" height="4" fill="#c8102e" />
        <rect x="18" y="3.5" width="4.5" height="1.5" fill="#c8102e" />
        <rect x="3" y="14" width="1.5" height="4" fill="#c8102e" />
        <rect x="1.5" y="15.5" width="4.5" height="1.5" fill="#c8102e" />
        <rect x="19.5" y="14" width="1.5" height="4" fill="#c8102e" />
        <rect x="18" y="15.5" width="4.5" height="1.5" fill="#c8102e" />
        <rect width="30" height="20" fill="url(#flag-sheen)" opacity="0.65" />
      </g>
    </svg>
  );
}
