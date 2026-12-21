import React from 'react';

/* Theme: Bangkok Fusion — Thai SVG motifs (static, zero external images, zero new animations) */

/**
 * Thai Lotus Bud (Bua) emblem replacing legacy red seal / lantern icon.
 */
export const LotusBudIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect x="2" y="2" width="28" height="28" rx="7" fill="#0B1220" stroke="#D4A437" strokeWidth="1.2" strokeOpacity="0.55" />
    {/* Center lotus bud petal */}
    <path
      d="M16 6.2C18.8 10.6 20 14.5 19.6 18.8C19.3 21.1 17.8 22.8 16 23.4C14.2 22.8 12.7 21.1 12.4 18.8C12 14.5 13.2 10.6 16 6.2Z"
      fill="#D4A437"
    />
    {/* Left inner petal */}
    <path
      d="M12.7 21.8C10.3 20.6 9.1 17.8 9.2 14.2C9.3 13 9.7 11.9 10.1 11C11.4 12.6 12.2 15.2 12.5 18.5C12.6 19.7 12.6 20.8 12.7 21.8Z"
      fill="#D4A437"
      fillOpacity="0.72"
    />
    {/* Right inner petal */}
    <path
      d="M19.3 21.8C21.7 20.6 22.9 17.8 22.8 14.2C22.7 13 22.3 11.9 21.9 11C20.6 12.6 19.8 15.2 19.5 18.5C19.4 19.7 19.4 20.8 19.3 21.8Z"
      fill="#D4A437"
      fillOpacity="0.72"
    />
    {/* Left outer sepal */}
    <path
      d="M6.8 18.2C8.9 18.6 10.8 20.2 12.3 22.6C10.1 22.6 8.1 21.1 6.8 18.2Z"
      fill="#2BA68A"
    />
    {/* Right outer sepal */}
    <path
      d="M25.2 18.2C23.1 18.6 21.2 20.2 19.7 22.6C21.9 22.6 23.9 21.1 25.2 18.2Z"
      fill="#2BA68A"
    />
    {/* Subtle water / base line */}
    <path
      d="M10.5 25.2H21.5"
      stroke="#2BA68A"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Wat Arun (prang) + MahaNakhon silhouette with soft static glow for the header right edge.
 */
export const BangkokSkylineSvg: React.FC<{ className?: string }> = ({ className = 'h-10 w-auto' }) => (
  <svg
    viewBox="0 0 180 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="bkk-skyline-glow" cx="55%" cy="55%" r="55%">
        <stop offset="0%" stopColor="#D4A437" stopOpacity="0.26" />
        <stop offset="55%" stopColor="#2BA68A" stopOpacity="0.1" />
        <stop offset="100%" stopColor="#0B1220" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bkk-gold-fade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#D4A437" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#D4A437" stopOpacity="0.28" />
      </linearGradient>
      <linearGradient id="bkk-teal-fade" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#2BA68A" stopOpacity="0.82" />
        <stop offset="100%" stopColor="#2BA68A" stopOpacity="0.2" />
      </linearGradient>
    </defs>

    {/* Soft static atmospheric glow */}
    <ellipse cx="98" cy="30" rx="76" ry="20" fill="url(#bkk-skyline-glow)" />

    {/* Wat Arun minor left prang */}
    <path
      d="M28 46V35L30 33V27L32 25L33 20L34 25L36 27V33L38 35V46H28Z"
      fill="url(#bkk-gold-fade)"
      fillOpacity="0.58"
    />

    {/* Wat Arun central prang */}
    <path
      d="M44 46V38L47 36V30L49.5 28V22L52 20V14.5L54 12.5L55 5.5L56 12.5L58 14.5V20L60.5 22V28L63 30V36L66 38V46H44Z"
      fill="url(#bkk-gold-fade)"
    />
    {/* Prang horizontal tiered accents */}
    <path
      d="M47 36H63M49.5 28H60.5M52 20H58"
      stroke="#0B1220"
      strokeWidth="0.9"
      strokeOpacity="0.65"
    />

    {/* Wat Arun minor right prang */}
    <path
      d="M72 46V35L74 33V27L76 25L77 20L78 25L80 27V33L82 35V46H72Z"
      fill="url(#bkk-gold-fade)"
      fillOpacity="0.58"
    />

    {/* Subtle Thai temple pediment (cho fa) connector silhouette */}
    <path
      d="M88 46V39L96 34L104 39V46H88Z"
      fill="url(#bkk-gold-fade)"
      fillOpacity="0.34"
    />

    {/* MahaNakhon tower (pixelated ribbon facade silhouette) */}
    <path
      d="M114 46V38H117V34H114V26H118V22H114V13H119V8H132V11H130V15H133V19H128V23H132V27H127V31H133V35H129V39H133V46H114Z"
      fill="url(#bkk-teal-fade)"
    />
    {/* Pixelated glass sky-ribbon cutouts */}
    <rect x="122" y="13" width="3" height="2.4" fill="#D4A437" fillOpacity="0.85" />
    <rect x="125" y="18" width="2.8" height="2.6" fill="#0B1220" fillOpacity="0.7" />
    <rect x="120" y="25" width="3" height="2.5" fill="#D4A437" fillOpacity="0.7" />
    <rect x="124" y="31" width="3" height="2.4" fill="#0B1220" fillOpacity="0.7" />
    <rect x="121" y="37" width="3.2" height="2.2" fill="#D4A437" fillOpacity="0.65" />

    {/* Adjacent riverside low tower */}
    <path
      d="M140 46V32H150V36H155V46H140Z"
      fill="url(#bkk-teal-fade)"
      fillOpacity="0.4"
    />

    {/* Thin Chao Phraya waterline */}
    <path
      d="M8 46.5H172"
      stroke="#D4A437"
      strokeWidth="0.9"
      strokeOpacity="0.45"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Minimal static Thai orchid blossom accent.
 */
export const ThaiOrchidAccent: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3C13.8 6 14 8.5 12 11C10 8.5 10.2 6 12 3Z" fill="#D4A437" fillOpacity="0.75" />
    <path d="M21 10C18 11.8 15.5 12 13 10C15.5 8 18 8.2 21 10Z" fill="#D4A437" fillOpacity="0.6" />
    <path d="M3 10C6 11.8 8.5 12 11 10C8.5 8 6 8.2 3 10Z" fill="#D4A437" fillOpacity="0.6" />
    <path d="M17.5 19C14.8 17.5 13 15.6 12.5 13C15 13.5 17 15.8 17.5 19Z" fill="#2BA68A" fillOpacity="0.75" />
    <path d="M6.5 19C9.2 17.5 11 15.6 11.5 13C9 13.5 7 15.8 6.5 19Z" fill="#2BA68A" fillOpacity="0.75" />
    <circle cx="12" cy="11.5" r="1.8" fill="#D4A437" />
  </svg>
);

const KanokCorner: React.FC<{ position: 'tl' | 'tr' | 'bl' | 'br' }> = ({ position }) => {
  const posClass =
    position === 'tl'
      ? 'top-1 left-1'
      : position === 'tr'
        ? 'top-1 right-1 scale-x-[-1]'
        : position === 'bl'
          ? 'bottom-1 left-1 scale-y-[-1]'
          : 'bottom-1 right-1 scale-[-1]';

  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`bangkok-frame-corner ${posClass}`}
      aria-hidden="true"
    >
      {/* Delicate lai Thai / kanok corner flame scroll */}
      <path
        d="M2 16V8.5C2 4.9 4.9 2 8.5 2H16"
        stroke="#D4A437"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <path
        d="M4.8 12.2C4.8 8.2 7.2 5.4 11.4 4.8C9.8 6.1 8.5 7.2 7.9 8.7C9.1 7.9 10.2 7.6 11.8 7.5"
        stroke="#D4A437"
        strokeWidth="0.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="4.8" cy="4.8" r="0.9" fill="#D4A437" />
    </svg>
  );
};

/**
 * Bangkok Fusion card container with subtle thin Thai kanok corner ornaments.
 */
export const ThaiKanokCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  showCorners?: boolean;
}> = ({ children, className = '', showCorners = true }) => (
  <div className={`bangkok-frame ${className}`}>
    {showCorners && (
      <>
        <KanokCorner position="tl" />
        <KanokCorner position="tr" />
        <KanokCorner position="bl" />
        <KanokCorner position="br" />
      </>
    )}
    {children}
  </div>
);
