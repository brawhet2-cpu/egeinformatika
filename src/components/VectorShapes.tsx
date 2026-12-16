import React from 'react';

export type VectorPatternVariant =
  | 'ribbons'
  | 'hexagons'
  | 'circles'
  | 'waves'
  | 'diamonds'
  | 'rings'
  | 'triangles';

/**
 * Full-page ambient vector artwork strictly using the photo's sculptural
 * sea-glass & deep petrol-slate palette.
 */
export function VectorBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none [contain:strict] transform-gpu"
    >
      {/* Top-right flowing sculptural ribbon fan */}
      <svg
        viewBox="0 0 800 600"
        fill="none"
        className="absolute -top-24 -right-28 w-[640px] sm:w-[820px] h-auto opacity-40"
      >
        <defs>
          <linearGradient id="ribGrad1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#DCEEEF" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#5B8088" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1D282C" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ribGrad2" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#BDD9DC" stopOpacity="0.28" />
            <stop offset="60%" stopColor="#46646C" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#161F22" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M120 40 C 310 -30, 560 40, 740 210 C 610 290, 440 270, 260 360 C 180 260, 90 160, 120 40 Z"
          fill="url(#ribGrad1)"
        />
        <path
          d="M190 95 C 370 25, 610 105, 765 275 C 630 355, 465 330, 290 420 C 215 320, 155 215, 190 95 Z"
          stroke="#BDD9DC"
          strokeOpacity="0.32"
          strokeWidth="2"
          fill="url(#ribGrad2)"
        />
        <path
          d="M250 155 C 420 95, 650 170, 780 340"
          stroke="#DCEEEF"
          strokeOpacity="0.3"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M295 215 C 460 160, 670 230, 790 400"
          stroke="#9AC0C6"
          strokeOpacity="0.24"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="590" cy="115" r="24" stroke="#BDD9DC" strokeOpacity="0.35" strokeWidth="2" />
        <polygon
          points="660,185 678,215 642,215"
          fill="#9AC0C6"
          fillOpacity="0.24"
        />
      </svg>

      {/* Bottom-left geometric constellation & layered wave */}
      <svg
        viewBox="0 0 700 500"
        fill="none"
        className="absolute -bottom-24 -left-24 w-[520px] sm:w-[700px] h-auto opacity-35"
      >
        <defs>
          <linearGradient id="ribGrad3" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#46646C" stopOpacity="0.48" />
            <stop offset="65%" stopColor="#789FA7" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#161F22" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M-20 480 C 110 310, 290 250, 470 330 C 570 375, 620 440, 660 510 L -20 510 Z"
          fill="url(#ribGrad3)"
        />
        <path
          d="M10 430 C 150 280, 320 230, 510 315"
          stroke="#BDD9DC"
          strokeOpacity="0.32"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M40 475 C 180 340, 340 295, 535 375"
          stroke="#9AC0C6"
          strokeOpacity="0.26"
          strokeWidth="1.75"
          strokeDasharray="6 8"
          strokeLinecap="round"
        />
        <polygon
          points="120,180 155,160 190,180 190,220 155,240 120,220"
          stroke="#9AC0C6"
          strokeOpacity="0.34"
          strokeWidth="2"
          fill="#5B8088"
          fillOpacity="0.14"
        />
        <rect
          x="245"
          y="215"
          width="28"
          height="28"
          rx="6"
          transform="rotate(24 259 229)"
          fill="#BDD9DC"
          fillOpacity="0.2"
        />
      </svg>
    </div>
  );
}

/**
 * Crisp decorative SVG vector pattern for module banners, act dividers, and hero cards.
 * Uses strictly sea-glass & mist tones from the reference image.
 */
export function BannerVectorArt({
  variant = 'ribbons',
  className = '',
}: {
  variant?: VectorPatternVariant;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 360 160"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      {variant === 'ribbons' && (
        <>
          <path
            d="M140 -20 C 210 10, 270 70, 380 40"
            stroke="#DCEEEF"
            strokeOpacity="0.24"
            strokeWidth="24"
            strokeLinecap="round"
          />
          <path
            d="M170 25 C 245 55, 295 110, 380 85"
            stroke="#BDD9DC"
            strokeOpacity="0.2"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M210 75 C 270 100, 315 145, 385 130"
            stroke="#EEF7F7"
            strokeOpacity="0.28"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <circle cx="290" cy="36" r="14" stroke="#DCEEEF" strokeOpacity="0.32" strokeWidth="2" />
        </>
      )}

      {variant === 'hexagons' && (
        <>
          <polygon
            points="250,20 285,0 320,20 320,60 285,80 250,60"
            fill="#DCEEEF"
            fillOpacity="0.12"
            stroke="#DCEEEF"
            strokeOpacity="0.3"
            strokeWidth="2"
          />
          <polygon
            points="290,72 325,52 360,72 360,112 325,132 290,112"
            fill="#BDD9DC"
            fillOpacity="0.18"
            stroke="#DCEEEF"
            strokeOpacity="0.25"
            strokeWidth="2"
          />
          <polygon
            points="210,85 240,68 270,85 270,120 240,137 210,120"
            stroke="#BDD9DC"
            strokeOpacity="0.26"
            strokeWidth="2"
          />
          <circle cx="195" cy="40" r="7" fill="#DCEEEF" fillOpacity="0.3" />
        </>
      )}

      {variant === 'circles' && (
        <>
          <circle cx="305" cy="80" r="68" stroke="#DCEEEF" strokeOpacity="0.22" strokeWidth="2" />
          <circle cx="305" cy="80" r="46" fill="#DCEEEF" fillOpacity="0.1" stroke="#DCEEEF" strokeOpacity="0.3" strokeWidth="2" />
          <circle cx="305" cy="80" r="22" fill="#BDD9DC" fillOpacity="0.24" />
          <circle cx="215" cy="34" r="16" fill="#DCEEEF" fillOpacity="0.15" />
          <circle cx="225" cy="126" r="9" fill="#DCEEEF" fillOpacity="0.28" />
        </>
      )}

      {variant === 'waves' && (
        <>
          <path
            d="M110 155 Q 170 70, 240 105 T 370 50"
            stroke="#DCEEEF"
            strokeOpacity="0.28"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M135 165 Q 195 95, 265 125 T 380 85"
            stroke="#BDD9DC"
            strokeOpacity="0.2"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M165 170 Q 225 120, 295 145 T 385 118"
            stroke="#9AC0C6"
            strokeOpacity="0.3"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <rect
            x="275"
            y="22"
            width="24"
            height="24"
            rx="6"
            transform="rotate(20 287 34)"
            fill="#DCEEEF"
            fillOpacity="0.2"
          />
        </>
      )}

      {variant === 'diamonds' && (
        <>
          <rect
            x="265"
            y="24"
            width="58"
            height="58"
            rx="12"
            transform="rotate(45 294 53)"
            fill="#DCEEEF"
            fillOpacity="0.12"
            stroke="#DCEEEF"
            strokeOpacity="0.3"
            strokeWidth="2"
          />
          <rect
            x="212"
            y="72"
            width="40"
            height="40"
            rx="9"
            transform="rotate(45 232 92)"
            fill="#BDD9DC"
            fillOpacity="0.22"
          />
          <rect
            x="318"
            y="84"
            width="34"
            height="34"
            rx="8"
            transform="rotate(45 335 101)"
            stroke="#DCEEEF"
            strokeOpacity="0.26"
            strokeWidth="2"
          />
        </>
      )}

      {variant === 'rings' && (
        <>
          <path
            d="M220 150 A 90 90 0 0 1 350 25"
            stroke="#DCEEEF"
            strokeOpacity="0.26"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M250 155 A 62 62 0 0 1 355 55"
            stroke="#BDD9DC"
            strokeOpacity="0.3"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <circle cx="242" cy="46" r="12" stroke="#DCEEEF" strokeOpacity="0.32" strokeWidth="2.5" />
          <circle cx="204" cy="96" r="6" fill="#DCEEEF" fillOpacity="0.3" />
        </>
      )}

      {variant === 'triangles' && (
        <>
          <polygon
            points="270,18 335,126 205,126"
            fill="#DCEEEF"
            fillOpacity="0.12"
            stroke="#DCEEEF"
            strokeOpacity="0.3"
            strokeWidth="2"
          />
          <polygon
            points="318,45 362,120 274,120"
            fill="#BDD9DC"
            fillOpacity="0.2"
          />
          <polygon
            points="210,32 238,80 182,80"
            stroke="#DCEEEF"
            strokeOpacity="0.26"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}
