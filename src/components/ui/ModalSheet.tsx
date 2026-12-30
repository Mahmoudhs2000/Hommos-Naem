import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { audioManager } from '@/src/services/audio';
import { platform } from '@/src/services/platform';

interface ModalSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * Playful warm game modal sheet without backdrop-filter over WebGL
 * so mid-range Android & software WebGL stay silky smooth.
 */
export function ModalSheet({ open, title, onClose, children }: ModalSheetProps) {
  const handleClose = () => {
    audioManager.unlock();
    audioManager.playSfx('back');
    platform.haptic('light');
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#131B2E]/72 safe-area-inset"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[88vh] w-full max-w-[440px] flex-col overflow-hidden rounded-[26px] border-[4px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44]"
            style={{
              boxShadow: '0 10px 0 #1F2A44, 0 18px 34px rgba(19, 27, 46, 0.55)',
            }}
          >
            {/* Header ribbon */}
            <div className="flex items-center justify-between border-b-[3px] border-[#1F2A44]/15 bg-[#E9B44C] px-5 py-3">
              <h2 className="font-display text-2xl leading-none text-[#1F2A44]">
                {title}
              </h2>
              <button
                type="button"
                onClick={handleClose}
                aria-label="إغلاق"
                className="flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center rounded-xl border-[3px] border-[#1F2A44] bg-[#D9482B] text-[#FFF1D0] transition-transform active:translate-y-[3px] chunky-btn-shadow-paprika"
              >
                <X className="h-6 w-6" strokeWidth={3} />
              </button>
            </div>

            {/* Scrollable inner content area if landscape screen is very short */}
            <div className="overflow-y-auto px-5 py-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
