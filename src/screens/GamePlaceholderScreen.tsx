import { motion } from 'framer-motion';
import { ArrowRight, Truck } from 'lucide-react';
import { ARABIC_TEXT } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from '@/src/components/ui/ChunkyButton';

/**
 * Placeholder gameplay screen shown after tapping "يلا نوصّل".
 */
export function GamePlaceholderScreen() {
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  return (
    <motion.div
      key="game-placeholder"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="fixed inset-0 z-20 flex flex-col items-center justify-center bg-[#1F2A44]/84 safe-area-panel"
    >
      {/* Top-right RTL back button */}
      <div className="fixed right-0 top-0 safe-area-panel">
        <ChunkyButton
          variant="cream"
          size="md"
          soundKey="back"
          icon={<ArrowRight className="h-5 w-5" strokeWidth={2.8} />}
          onClick={returnToMenu}
        >
          {ARABIC_TEXT.gamePlaceholder.backButton}
        </ChunkyButton>
      </div>

      <motion.div
        initial={{ scale: 0.9, y: 18, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 24 }}
        className="flex w-full max-w-[420px] flex-col items-center rounded-[28px] border-[4px] border-[#1F2A44] bg-[#FFF1D0] px-7 py-6 text-center text-[#1F2A44]"
        style={{
          boxShadow: '0 10px 0 #131B2E, 0 18px 34px rgba(0, 0, 0, 0.45)',
        }}
      >
        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-[#1F2A44] bg-[#E9B44C] text-[#1F2A44]">
          <Truck className="h-9 w-9" strokeWidth={2.4} />
        </div>

        <h2 className="font-display text-3xl text-[#D9482B]">
          {ARABIC_TEXT.gamePlaceholder.title}
        </h2>

        <p className="mt-2 font-body text-base font-bold leading-relaxed text-[#1F2A44]">
          {ARABIC_TEXT.gamePlaceholder.body}
        </p>

        <div className="mt-5 w-full max-w-[220px]">
          <ChunkyButton
            variant="paprika"
            size="md"
            soundKey="back"
            onClick={returnToMenu}
            className="w-full"
          >
            {ARABIC_TEXT.gamePlaceholder.backButton}
          </ChunkyButton>
        </div>
      </motion.div>
    </motion.div>
  );
}
