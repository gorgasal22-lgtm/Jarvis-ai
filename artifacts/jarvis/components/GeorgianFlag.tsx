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
      className={className}
      style={{ width, height, ...style }}
      aria-label="საქართველოს დროშა"
    >
      <rect width="30" height="20" fill="white"/>
      <rect x="12.6" width="4.8" height="20" fill="#c8102e"/>
      <rect y="7.6" width="30" height="4.8" fill="#c8102e"/>
      <rect x="3" y="2" width="1.5" height="4" fill="#c8102e"/>
      <rect x="1.5" y="3.5" width="4.5" height="1.5" fill="#c8102e"/>
      <rect x="19.5" y="2" width="1.5" height="4" fill="#c8102e"/>
      <rect x="18" y="3.5" width="4.5" height="1.5" fill="#c8102e"/>
      <rect x="3" y="14" width="1.5" height="4" fill="#c8102e"/>
      <rect x="1.5" y="15.5" width="4.5" height="1.5" fill="#c8102e"/>
      <rect x="19.5" y="14" width="1.5" height="4" fill="#c8102e"/>
      <rect x="18" y="15.5" width="4.5" height="1.5" fill="#c8102e"/>
    </svg>
  );
}
