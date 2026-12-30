import { motion } from 'framer-motion';
import { ARABIC_TEXT } from '@/src/config/gameConfig';

/**
 * Hand-painted Levantine shop sign treatment for "حمص ناعم".
 */
export function HummusLogo() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -18, rotate: -3, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, rotate: -2, scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className="relative inline-flex flex-col items-center"
    >
      {/* Top little painted bowl emblem sitting proudly on the sign */}
      <div className="relative z-10 -mb-4 flex items-center justify-center">
        <svg
          width="88"
          height="46"
          viewBox="0 0 88 46"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_4px_0_#1F2A44]"
        >
          {/* Hummus mound */}
          <ellipse cx="44" cy="22" rx="30" ry="12" fill="#F4D38B" stroke="#1F2A44" strokeWidth="3.5" />
          {/* Olive oil swirl */}
          <ellipse cx="44" cy="20" rx="14" ry="5.5" fill="#B5A124" />
          {/* Chickpeas */}
          <circle cx="38" cy="19.5" r="3.4" fill="#E9B44C" stroke="#1F2A44" strokeWidth="1.8" />
          <circle cx="48" cy="20" r="3.4" fill="#E9B44C" stroke="#1F2A44" strokeWidth="1.8" />
          <circle cx="43.5" cy="16" r="3" fill="#E9B44C" stroke="#1F2A44" strokeWidth="1.8" />
          {/* Parsley sprig */}
          <path d="M54 14 C60 8, 66 13, 59 18 Z" fill="#2F7D4A" stroke="#1F2A44" strokeWidth="1.8" />
          <path d="M52 13 C53 6, 61 6, 56 15 Z" fill="#3B965A" stroke="#1F2A44" strokeWidth="1.8" />
          {/* Paprika dots */}
          <circle cx="29" cy="21" r="1.8" fill="#D9482B" />
          <circle cx="32" cy="17" r="1.4" fill="#D9482B" />
          <circle cx="60" cy="22" r="1.6" fill="#D9482B" />
          {/* Terracotta bowl body */}
          <path
            d="M11 22 C13 38, 26 42, 44 42 C62 42, 75 38, 77 22 Z"
            fill="#D9482B"
            stroke="#1F2A44"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Painted cream band on bowl */}
          <path
            d="M16 29 Q44 35 72 29"
            stroke="#FFF1D0"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Main wooden/enamel shop signboard */}
      <div
        className="relative rounded-[22px] border-[4px] border-[#1F2A44] bg-[#D9482B] p-[6px]"
        style={{
          boxShadow: '0 8px 0 #1F2A44, 0 14px 26px rgba(19, 27, 46, 0.45)',
        }}
      >
        {/* Cream painted inner plaque */}
        <div className="shop-sign-surface relative overflow-hidden rounded-[15px] border-[3px] border-[#E9B44C] px-7 pb-3 pt-4">
          {/* Thin awning-style top decorative strip */}
          <div className="awning-trim absolute inset-x-0 top-0 h-[7px] opacity-90" />

          {/* Corner brass rivets */}
          <span className="absolute right-2.5 top-3 h-2 w-2 rounded-full bg-[#1F2A44]/75" />
          <span className="absolute left-2.5 top-3 h-2 w-2 rounded-full bg-[#1F2A44]/75" />
          <span className="absolute bottom-2 right-2.5 h-2 w-2 rounded-full bg-[#1F2A44]/75" />
          <span className="absolute bottom-2 left-2.5 h-2 w-2 rounded-full bg-[#1F2A44]/75" />

          {/* Hand-painted title */}
          <h1
            className="font-display relative z-10 whitespace-nowrap text-center text-[clamp(2.5rem,7.2vw,4.35rem)] leading-[0.98] text-[#E9B44C]"
            style={{
              WebkitTextStroke: '2px #1F2A44',
              textShadow: '0 4px 0 #1F2A44, 3px 5px 0 #D9482B',
            }}
          >
            {ARABIC_TEXT.gameTitle}
          </h1>

          {/* Painted tagline banner directly below */}
          <div className="mt-1 flex items-center justify-center gap-2">
            <span className="h-[2.5px] w-5 rounded-full bg-[#2F7D4A]" />
            <span className="font-body whitespace-nowrap text-xs font-extrabold text-[#1F2A44] sm:text-sm">
              {ARABIC_TEXT.gameSubtitle}
            </span>
            <span className="h-[2.5px] w-5 rounded-full bg-[#2F7D4A]" />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
