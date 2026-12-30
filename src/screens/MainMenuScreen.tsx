import { motion } from 'framer-motion';
import { HelpCircle, Play, Settings } from 'lucide-react';
import { ARABIC_TEXT } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from '@/src/components/ui/ChunkyButton';
import { HummusLogo } from '@/src/components/ui/HummusLogo';

/**
 * Main menu HUD overlaid over the live golden-hour 3D street.
 * Anchored cleanly on the right edge (Arabic RTL start side) so the van & man
 * positioned on the left-center remain completely unobstructed.
 */
export function MainMenuScreen() {
  const startGame = useGameStore((s) => s.startGame);
  const openModal = useGameStore((s) => s.openModal);

  return (
    <motion.div
      key="main-menu"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28 }}
      className="pointer-events-none fixed inset-0 z-10 flex items-center justify-start safe-area-panel"
    >
      {/* Subtle right-side warm vignette scrim only behind the title/buttons for effortless legibility */}
      <div
        className="pointer-events-none fixed inset-y-0 right-0 w-[48vw] max-w-[460px]"
        style={{
          background:
            'linear-gradient(to left, rgba(31, 42, 68, 0.34) 0%, rgba(31, 42, 68, 0) 100%)',
        }}
      />

      {/* Right-aligned RTL control stack (since dir="rtl", justify-start sits on the RIGHT!) */}
      <div className="pointer-events-auto relative z-10 flex w-full max-w-[330px] flex-col items-center gap-5 sm:max-w-[360px]">
        <HummusLogo />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12, type: 'spring', stiffness: 280, damping: 22 }}
          className="flex w-full max-w-[290px] flex-col items-stretch gap-3"
        >
          <ChunkyButton
            variant="parsley"
            size="lg"
            soundKey="start"
            hapticStyle="medium"
            icon={<Play className="h-7 w-7 fill-current" />}
            onClick={startGame}
            className="w-full"
          >
            {ARABIC_TEXT.playButton}
          </ChunkyButton>

          <div className="grid grid-cols-2 gap-3">
            <ChunkyButton
              variant="cream"
              size="sm"
              icon={<Settings className="h-5 w-5" strokeWidth={2.6} />}
              onClick={() => openModal('settings')}
              className="w-full"
            >
              {ARABIC_TEXT.settingsButton}
            </ChunkyButton>

            <ChunkyButton
              variant="cream"
              size="sm"
              icon={<HelpCircle className="h-5 w-5" strokeWidth={2.6} />}
              onClick={() => openModal('howto')}
              className="w-full"
            >
              {ARABIC_TEXT.howToPlayButton}
            </ChunkyButton>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
