import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ARABIC_TEXT } from '@/src/config/gameConfig';
import { platform } from '@/src/services/platform';

/**
 * Full-screen portrait orientation guard asking the player to rotate their phone.
 */
export function RotateOverlay() {
  const [isPortrait, setIsPortrait] = useState(() => platform.isPortrait());

  useEffect(() => {
    const updateOrientation = () => {
      setIsPortrait(platform.isPortrait());
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);

  if (!isPortrait) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1F2A44] p-8 text-center safe-area-inset"
      role="alert"
    >
      <motion.div
        animate={{ rotate: [0, -90, -90, 0] }}
        transition={{
          duration: 2.6,
          repeat: Infinity,
          times: [0, 0.35, 0.72, 1],
          ease: 'easeInOut',
        }}
        className="mb-7 flex h-24 w-14 items-center justify-center rounded-2xl border-[4px] border-[#E9B44C] bg-[#131B2E]"
        style={{ boxShadow: '0 8px 0 rgba(0,0,0,0.35)' }}
      >
        <div className="h-1.5 w-6 rounded-full bg-[#FFF1D0]/70" />
      </motion.div>

      <h2
        className="font-display text-4xl text-[#E9B44C]"
        style={{ textShadow: '0 4px 0 #131B2E' }}
      >
        {ARABIC_TEXT.rotateTitle}
      </h2>
      <p className="mt-3 max-w-[260px] font-body text-base font-bold text-[#FFF1D0]/90">
        {ARABIC_TEXT.rotateHint}
      </p>
    </div>
  );
}
