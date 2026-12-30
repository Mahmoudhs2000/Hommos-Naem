import { Music, Smartphone, Sparkles, Volume2 } from 'lucide-react';
import { ARABIC_TEXT, type GraphicsQuality } from '@/src/config/gameConfig';
import { audioManager } from '@/src/services/audio';
import { platform } from '@/src/services/platform';
import { useGameStore } from '@/src/store/gameStore';
import { ChunkyButton } from './ChunkyButton';
import { ModalSheet } from './ModalSheet';

interface ToggleRowProps {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onToggle: () => void;
}

function ToggleRow({ icon, label, checked, onToggle }: ToggleRowProps) {
  const handlePress = () => {
    audioManager.unlock();
    audioManager.playSfx('toggle');
    platform.haptic('light');
    onToggle();
  };

  return (
    <div className="flex min-h-[54px] items-center justify-between gap-3 border-b-[2px] border-[#1F2A44]/10 py-2 last:border-b-0">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] bg-[#E9B44C]/45 text-[#1F2A44]">
          {icon}
        </span>
        <span className="font-body text-base font-extrabold text-[#1F2A44]">
          {label}
        </span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={handlePress}
        className={[
          'flex min-h-[48px] min-w-[92px] cursor-pointer items-center justify-center rounded-xl border-[3px] border-[#1F2A44] px-3 font-body text-sm font-extrabold transition-all active:translate-y-[3px]',
          checked
            ? 'bg-[#2F7D4A] text-[#FFF1D0] chunky-btn-shadow-parsley'
            : 'bg-[#E8D2A1] text-[#1F2A44] chunky-btn-shadow-cream',
        ].join(' ')}
      >
        {checked ? ARABIC_TEXT.settings.on : ARABIC_TEXT.settings.off}
      </button>
    </div>
  );
}

export function SettingsSheet() {
  const activeModal = useGameStore((s) => s.activeModal);
  const settings = useGameStore((s) => s.settings);
  const closeModal = useGameStore((s) => s.closeModal);
  const updateSettings = useGameStore((s) => s.updateSettings);

  const setQuality = (graphicsQuality: GraphicsQuality) => {
    audioManager.unlock();
    audioManager.playSfx('toggle');
    platform.haptic('light');
    updateSettings({ graphicsQuality });
  };

  return (
    <ModalSheet
      open={activeModal === 'settings'}
      title={ARABIC_TEXT.settings.title}
      onClose={closeModal}
    >
      <div className="flex flex-col">
        <ToggleRow
          icon={<Volume2 className="h-5 w-5" strokeWidth={2.5} />}
          label={ARABIC_TEXT.settings.sound}
          checked={settings.soundEnabled}
          onToggle={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
        />
        <ToggleRow
          icon={<Music className="h-5 w-5" strokeWidth={2.5} />}
          label={ARABIC_TEXT.settings.music}
          checked={settings.musicEnabled}
          onToggle={() => updateSettings({ musicEnabled: !settings.musicEnabled })}
        />
        <ToggleRow
          icon={<Smartphone className="h-5 w-5" strokeWidth={2.5} />}
          label={ARABIC_TEXT.settings.vibration}
          checked={settings.vibrationEnabled}
          onToggle={() => updateSettings({ vibrationEnabled: !settings.vibrationEnabled })}
        />

        {/* Graphics quality selector */}
        <div className="flex min-h-[58px] items-center justify-between gap-3 pt-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] bg-[#E9B44C]/45 text-[#1F2A44]">
              <Sparkles className="h-5 w-5" strokeWidth={2.5} />
            </span>
            <span className="font-body text-base font-extrabold text-[#1F2A44]">
              {ARABIC_TEXT.settings.graphics}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {(['low', 'high'] as GraphicsQuality[]).map((level) => {
              const selected = settings.graphicsQuality === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() => setQuality(level)}
                  className={[
                    'min-h-[48px] cursor-pointer rounded-xl border-[3px] border-[#1F2A44] px-3.5 font-body text-sm font-extrabold transition-all active:translate-y-[3px]',
                    selected
                      ? 'bg-[#D9482B] text-[#FFF1D0] chunky-btn-shadow-paprika'
                      : 'bg-[#E8D2A1] text-[#1F2A44] chunky-btn-shadow-cream',
                  ].join(' ')}
                >
                  {level === 'low'
                    ? ARABIC_TEXT.settings.graphicsLow
                    : ARABIC_TEXT.settings.graphicsHigh}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex justify-center">
          <ChunkyButton variant="parsley" size="md" onClick={closeModal} className="w-full max-w-[200px]">
            {ARABIC_TEXT.settings.close}
          </ChunkyButton>
        </div>
      </div>
    </ModalSheet>
  );
}
