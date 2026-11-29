type BrandMarkProps = { compact?: boolean };

export default function BrandMark({ compact = false }: BrandMarkProps) {
  const gradientId = compact ? "clavisGoldCompact" : "clavisGold";
  return (
    <div className={"brand-lockup" + (compact ? " brand-lockup-compact" : "")} aria-label="CLAVIS Legal Tech">
      <div className="brand-emblem" aria-hidden="true">
        <svg viewBox="0 0 64 64" role="img">
          <defs>
            <linearGradient id={gradientId} x1="12%" y1="0%" x2="88%" y2="100%">
              <stop offset="0%" stopColor="#FFF0C5" />
              <stop offset="38%" stopColor="#E9B94F" />
              <stop offset="100%" stopColor="#B87912" />
            </linearGradient>
          </defs>
          <path fill={`url(#${gradientId})`} d="M49.6 8.8 42.2 17c-3.4-2.6-7.3-3.9-11.8-3.9-10.4 0-18.7 8.3-18.7 18.7s8.3 18.7 18.7 18.7c5.2 0 9.7-2 13.1-5.8l7.5 7.6c-5.4 5.8-12.5 8.8-20.7 8.8C14.1 61.1 2.5 49.4 2.5 31.8S14.1 2.5 30.3 2.5c7.4 0 14.1 2.2 19.3 6.3Z"/>
          <path fill={`url(#${gradientId})`} d="M31.5 22.2h27v7.2h-27z"/>
          <path fill={`url(#${gradientId})`} d="M34.1 28.1h6.3v25.2h-6.3zM44.3 28.1h6.3v25.2h-6.3zM54.5 28.1h4v25.2h-4z"/>
          <path fill="#080B0F" d="M47.8 37.5 63 45.4 48 54.2z"/>
        </svg>
      </div>
      <div className="brand-wordmark">
        <strong>CLAVIS</strong>
        <span>LEGAL TECH</span>
      </div>
    </div>
  );
}
