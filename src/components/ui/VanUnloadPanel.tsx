import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from './ChunkyButton';
import { PlateIcon } from './PlateIcon';

/**
 * 10-slot panel showing the plates currently inside the van.
 * Player selects plates up to the remaining free hand capacity, then confirms.
 * Closing via Cancel makes zero inventory changes and resumes movement.
 */
export function VanUnloadPanel() {
  const open = useGameStore((s) => s.unloadPanelOpen);
  const vanPlates = useGameStore((s) => s.vanPlates);
  const handsPlates = useGameStore((s) => s.handsPlates);
  const setUnloadPanelOpen = useGameStore((s) => s.setUnloadPanelOpen);
  const unloadPlatesFromVan = useGameStore((s) => s.unloadPlatesFromVan);

  const { maxHandsPlates, maxVanPlates } = getDifficultyConfig().inventory;
  const freeHandSpace = Math.max(0, maxHandsPlates - handsPlates.length);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (open) {
      setSelectedIds([]);
    }
  }, [open]);

  const toggleSlot = (plateId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(plateId)) {
        return prev.filter((id) => id !== plateId);
      }
      if (prev.length >= freeHandSpace) {
        return prev;
      }
      return [...prev, plateId];
    });
  };

  const handleConfirm = () => {
    if (selectedIds.length > 0) {
      unloadPlatesFromVan(selectedIds);
    }
    setUnloadPanelOpen(false);
  };

  const handleCancel = () => {
    setSelectedIds([]);
    setUnloadPanelOpen(false);
  };

  const slots = Array.from({ length: maxVanPlates }, (_, idx) => vanPlates[idx] ?? null);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="van-unload-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          dir="rtl"
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#131B2E]/74 safe-area-inset"
          onClick={handleCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden rounded-[26px] border-[4px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44]"
            style={{
              boxShadow: '0 10px 0 #1F2A44, 0 18px 34px rgba(19, 27, 46, 0.55)',
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b-[3px] border-[#1F2A44]/15 bg-[#E9B44C] px-5 py-3">
              <div className="flex flex-col">
                <h2 className="font-display text-2xl leading-none text-[#1F2A44]">
                  {STREET_TEXT.unloadPanelTitle}
                </h2>
                <span className="mt-1 font-body text-xs font-extrabold text-[#1F2A44]/85">
                  {freeHandSpace > 0
                    ? `${STREET_TEXT.unloadPanelHint} (${selectedIds.length}/${freeHandSpace})`
                    : STREET_TEXT.handsFullHint}
                </span>
              </div>

              <button
                type="button"
                aria-label={STREET_TEXT.cancel}
                onClick={handleCancel}
                className="flex min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center rounded-xl border-[3px] border-[#1F2A44] bg-[#D9482B] text-[#FFF1D0] active:translate-y-[3px] chunky-btn-shadow-paprika"
              >
                <X className="h-6 w-6" strokeWidth={3} />
              </button>
            </div>

            {/* 10 slots grid */}
            <div className="overflow-y-auto p-4">
              {vanPlates.length === 0 ? (
                <p className="py-6 text-center font-body text-base font-extrabold text-[#1F2A44]/75">
                  {STREET_TEXT.unloadEmpty}
                </p>
              ) : (
                <div className="grid grid-cols-5 gap-2.5">
                  {slots.map((plate, idx) => {
                    if (!plate) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="flex aspect-square items-center justify-center rounded-2xl border-[2.5px] border-dashed border-[#1F2A44]/25 bg-[#E8D2A1]/35 font-body text-xs font-bold text-[#1F2A44]/40"
                        >
                          {idx + 1}
                        </div>
                      );
                    }

                    const isSelected = selectedIds.includes(plate.id);
                    const disabled = !isSelected && selectedIds.length >= freeHandSpace;

                    return (
                      <button
                        key={plate.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleSlot(plate.id)}
                        className={[
                          'relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-[3px] p-1 transition-transform active:translate-y-[2px]',
                          isSelected
                            ? 'border-[#1F2A44] bg-[#2F7D4A] text-[#FFF1D0] shadow-[0_4px_0_#1B4E2D]'
                            : disabled
                              ? 'cursor-not-allowed border-[#1F2A44]/25 bg-[#E8D2A1]/50 opacity-55'
                              : 'border-[#1F2A44] bg-[#FFF7E2] text-[#1F2A44] shadow-[0_4px_0_#C8B07E]',
                        ].join(' ')}
                      >
                        <PlateIcon size={34} />
                        <span className="mt-0.5 font-body text-[10px] font-extrabold leading-none">
                          {STREET_TEXT.classicPlate}
                        </span>
                        {isSelected && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-[2px] border-[#1F2A44] bg-[#E9B44C] text-[#1F2A44]">
                            <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Actions */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <ChunkyButton
                  variant="cream"
                  size="md"
                  soundKey="back"
                  onClick={handleCancel}
                  className="w-full"
                >
                  {STREET_TEXT.cancel}
                </ChunkyButton>

                <ChunkyButton
                  variant="parsley"
                  size="md"
                  disabled={selectedIds.length === 0}
                  onClick={handleConfirm}
                  className="w-full"
                >
                  {STREET_TEXT.confirm}
                </ChunkyButton>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
