import { MapPin, Truck, UtensilsCrossed } from 'lucide-react';
import { ARABIC_TEXT } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from './ChunkyButton';
import { ModalSheet } from './ModalSheet';

export function HowToPlaySheet() {
  const activeModal = useGameStore((s) => s.activeModal);
  const closeModal = useGameStore((s) => s.closeModal);

  return (
    <ModalSheet
      open={activeModal === 'howto'}
      title={ARABIC_TEXT.howToPlay.title}
      onClose={closeModal}
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border-[2.5px] border-[#1F2A44]/20 bg-[#E9B44C]/28 px-2 py-3">
            <Truck className="h-7 w-7 text-[#D9482B]" strokeWidth={2.4} />
            <span className="font-body text-xs font-extrabold text-[#1F2A44]">
              سوق الفان
            </span>
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border-[2.5px] border-[#1F2A44]/20 bg-[#2F7D4A]/18 px-2 py-3">
            <MapPin className="h-7 w-7 text-[#2F7D4A]" strokeWidth={2.4} />
            <span className="font-body text-xs font-extrabold text-[#1F2A44]">
              لفّ بالحارة
            </span>
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-2xl border-[2.5px] border-[#1F2A44]/20 bg-[#D9482B]/15 px-2 py-3">
            <UtensilsCrossed className="h-7 w-7 text-[#1F2A44]" strokeWidth={2.4} />
            <span className="font-body text-xs font-extrabold text-[#1F2A44]">
              وصّلها طازجة
            </span>
          </div>
        </div>

        <p className="text-center font-body text-[15px] font-bold leading-relaxed text-[#1F2A44]">
          {ARABIC_TEXT.howToPlay.body}
        </p>

        <div className="mt-1 flex justify-center">
          <ChunkyButton variant="gold" size="md" onClick={closeModal} className="w-full max-w-[200px]">
            {ARABIC_TEXT.howToPlay.close}
          </ChunkyButton>
        </div>
      </div>
    </ModalSheet>
  );
}
