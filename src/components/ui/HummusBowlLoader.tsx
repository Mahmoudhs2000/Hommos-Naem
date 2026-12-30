interface HummusBowlLoaderProps {
  /** Progress from 0 to 100 */
  progress: number;
}

/**
 * Illustrated ceramic hummus bowl that fills up smoothly as loading advances.
 */
export function HummusBowlLoader({ progress }: HummusBowlLoaderProps) {
  const clamped = Math.max(0, Math.min(100, progress));
  // Fill rectangle rises from y=118 (empty) to y=42 (full)
  const fillTop = 118 - (clamped / 100) * 76;
  const showGarnish = clamped >= 65;

  return (
    <div className="relative flex flex-col items-center">
      <svg
        width="176"
        height="136"
        viewBox="0 0 176 136"
        fill="none"
        role="img"
        aria-label="صحن حمص يمتلئ"
        className="drop-shadow-[0_10px_0_rgba(19,27,46,0.45)]"
      >
        <defs>
          <clipPath id="bowl-fill-clip">
            <path d="M24 54 C24 102, 52 118, 88 118 C124 118, 152 102, 152 54 Z" />
          </clipPath>
        </defs>

        {/* Steam wisps rising gently when nearly full */}
        <g
          opacity={clamped >= 40 ? Math.min(0.85, (clamped - 40) / 50) : 0}
          className="transition-opacity duration-300"
        >
          <path
            d="M64 36 C60 27, 68 20, 64 11"
            stroke="#FFF1D0"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M88 30 C84 20, 92 14, 88 5"
            stroke="#FFF1D0"
            strokeWidth="4.5"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M112 36 C108 27, 116 20, 112 11"
            stroke="#FFF1D0"
            strokeWidth="4"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>

        {/* Bowl interior cavity */}
        <path
          d="M22 52 C22 103, 51 120, 88 120 C125 120, 154 103, 154 52 Z"
          fill="#2B3654"
        />

        {/* Animated creamy hummus rising inside the bowl */}
        <g clipPath="url(#bowl-fill-clip)">
          <rect
            x="16"
            y={fillTop}
            width="144"
            height="92"
            fill="#F4D38B"
            style={{ transition: 'y 180ms ease-out' }}
          />
          <ellipse
            cx="88"
            cy={fillTop}
            rx="68"
            ry="11"
            fill="#FFF1D0"
            style={{ transition: 'cy 180ms ease-out' }}
          />
          {/* Subtle darker wave swirl */}
          <path
            d={`M22 ${fillTop + 14} Q55 ${fillTop + 6} 88 ${fillTop + 14} T154 ${fillTop + 14} L154 128 L22 128 Z`}
            fill="#E9B44C"
            opacity="0.48"
            style={{ transition: 'd 180ms ease-out' }}
          />
        </g>

        {/* Garnish appears as the hummus reaches the brim */}
        <g
          opacity={showGarnish ? 1 : 0}
          style={{ transition: 'opacity 260ms ease-out' }}
        >
          {/* Creamy top mound */}
          <ellipse cx="88" cy="52" rx="64" ry="15" fill="#F4D38B" stroke="#1F2A44" strokeWidth="4" />
          {/* Olive oil ring */}
          <ellipse cx="88" cy="50" rx="28" ry="8" fill="#B5A124" />
          {/* Whole chickpeas */}
          <circle cx="77" cy="49" r="6" fill="#E9B44C" stroke="#1F2A44" strokeWidth="2.5" />
          <circle cx="96" cy="50" r="6" fill="#E9B44C" stroke="#1F2A44" strokeWidth="2.5" />
          <circle cx="87" cy="42" r="5.5" fill="#E9B44C" stroke="#1F2A44" strokeWidth="2.5" />
          {/* Fresh parsley leaves */}
          <path
            d="M112 45 C120 33, 134 40, 121 51 Z"
            fill="#2F7D4A"
            stroke="#1F2A44"
            strokeWidth="2.5"
          />
          <path
            d="M107 43 C110 30, 124 31, 115 47 Z"
            fill="#3B965A"
            stroke="#1F2A44"
            strokeWidth="2.5"
          />
          {/* Paprika sprinkle */}
          <circle cx="52" cy="52" r="2.8" fill="#D9482B" />
          <circle cx="59" cy="46" r="2.4" fill="#D9482B" />
          <circle cx="48" cy="47" r="2" fill="#D9482B" />
          <circle cx="128" cy="56" r="2.6" fill="#D9482B" />
        </g>

        {/* Bowl outer ceramic outline + foot */}
        <path
          d="M18 52 C18 104, 50 122, 88 122 C126 122, 158 104, 158 52"
          stroke="#1F2A44"
          strokeWidth="6"
          strokeLinecap="round"
        />
        {/* Decorative terracotta lower rim band */}
        <path
          d="M27 78 C46 92, 130 92, 149 78 C142 104, 118 120, 88 120 C58 120, 34 104, 27 78 Z"
          fill="#D9482B"
          stroke="#1F2A44"
          strokeWidth="4"
        />
        <path
          d="M40 94 Q88 106 136 94"
          stroke="#FFF1D0"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Bowl top rim */}
        <path
          d="M16 52 C16 40, 48 34, 88 34 C128 34, 160 40, 160 52"
          stroke="#FFF1D0"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M16 52 C16 40, 48 34, 88 34 C128 34, 160 40, 160 52"
          stroke="#1F2A44"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Ceramic pedestal foot */}
        <path
          d="M62 121 L58 131 L118 131 L114 121 Z"
          fill="#A53018"
          stroke="#1F2A44"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>

      {/* Percentage bar below bowl */}
      <div className="mt-4 w-56 overflow-hidden rounded-full border-[3px] border-[#1F2A44] bg-[#131B2E] p-1">
        <div
          className="h-3.5 rounded-full bg-gradient-to-l from-[#E9B44C] via-[#F2C96B] to-[#FFF1D0]"
          style={{
            width: `${Math.max(6, clamped)}%`,
            transition: 'width 180ms ease-out',
          }}
        />
      </div>
      <span className="mt-2 font-body text-sm font-extrabold tabular-nums text-[#FFF1D0]">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
