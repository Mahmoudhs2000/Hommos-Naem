import { useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { audioManager } from '@/src/services/audio';
import { platform } from '@/src/services/platform';
import { useGameStore } from '@/src/store/gameStore';
import { resetPlayerInput } from '@/src/store/playerInput';
import { MainMenuCanvas } from '@/src/components/three/MainMenuCanvas';
import { HowToPlaySheet } from '@/src/components/ui/HowToPlaySheet';
import { PerfDebugOverlay } from '@/src/components/ui/PerfDebugOverlay';
import { RotateOverlay } from '@/src/components/ui/RotateOverlay';
import { SettingsSheet } from '@/src/components/ui/SettingsSheet';
import { ArenaScreen } from '@/src/screens/ArenaScreen';
import { LoadingScreen } from '@/src/screens/LoadingScreen';
import { MainMenuScreen } from '@/src/screens/MainMenuScreen';

export default function App() {
  const screen = useGameStore((s) => s.screen);
  const setAppHidden = useGameStore((s) => s.setAppHidden);

  useEffect(() => {
    platform.init();
    void platform.lockLandscape();

    const preventDefault = (event: Event) => {
      event.preventDefault();
    };
    document.addEventListener('contextmenu', preventDefault);
    document.addEventListener('selectstart', preventDefault);
    document.addEventListener('dragstart', preventDefault);

    const unsubVisibility = platform.onVisibilityChange((hidden) => {
      setAppHidden(hidden);
      if (hidden) {
        resetPlayerInput('background');
      }
    });

    const unsubBack = platform.onBackButton(() => {
      const state = useGameStore.getState();
      if (state.activeModal !== 'none') {
        state.closeModal();
        return true;
      }
      if (state.screen === 'game') {
        if (state.pendingPaymentOrderId !== null) {
          // Payment modal requires explicit confirmation
          return true;
        }
        if (state.ordersPanelOpen) {
          state.setOrdersPanelOpen(false);
        } else if (state.mapOpen) {
          state.setMapOpen(false);
        } else if (state.unloadPanelOpen) {
          state.setUnloadPanelOpen(false);
        } else if (state.worldPaused) {
          state.returnToMenu();
        } else {
          state.setWorldPaused(true);
        }
        return true;
      }
      return false;
    });

    return () => {
      document.removeEventListener('contextmenu', preventDefault);
      document.removeEventListener('selectstart', preventDefault);
      document.removeEventListener('dragstart', preventDefault);
      unsubVisibility();
      unsubBack();
      platform.destroy();
      audioManager.dispose();
    };
  }, [setAppHidden]);

  useEffect(() => {
    resetPlayerInput(`screen:${screen}`);
    if (screen === 'menu') {
      audioManager.playMusic('menuMusic');
    }
  }, [screen]);

  return (
    <div
      dir="rtl"
      className="relative h-full w-full overflow-hidden bg-[#1F2A44] select-none"
    >
      {/* Keep the live golden-hour menu street mounted for loading & menu,
          and unmount it during gameplay so only one WebGL context runs on mobile. */}
      {screen !== 'game' && <MainMenuCanvas />}

      <AnimatePresence mode="wait">
        {screen === 'loading' && <LoadingScreen key="loading" />}
        {screen === 'menu' && <MainMenuScreen key="menu" />}
        {screen === 'game' && <ArenaScreen key="game" />}
      </AnimatePresence>

      {/* Modals managed via Zustand */}
      <SettingsSheet />
      <HowToPlaySheet />

      {/* Landscape-first orientation prompt on portrait phones */}
      <RotateOverlay />

      {/* Toggleable performance metrics overlay */}
      <PerfDebugOverlay />
    </div>
  );
}
