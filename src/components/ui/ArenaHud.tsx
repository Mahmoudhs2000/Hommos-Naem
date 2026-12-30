import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Car,
  Home,
  LogOut,
  PackageOpen,
  PackagePlus,
  Pause,
  Play,
  RotateCcw,
  Undo2,
  UtensilsCrossed,
} from 'lucide-react';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { playerInput, resetPlayerInput } from '@/src/store/playerInput';
import { ChunkyButton } from './ChunkyButton';
import { DrivingControls } from './DrivingControls';
import { InputDebugOverlay } from './InputDebugOverlay';
import { PlateIcon } from './PlateIcon';
import { VanUnloadPanel } from './VanUnloadPanel';
import { VirtualJoystick } from './VirtualJoystick';

/**
 * Syrian street HUD layer.
 * - Top-left corner: plate counters ("بالإيد 0/2" and "بالفان 0/10") with icons
 * - Top-right corner: Pause button
 * - Controls layer uses `dir="ltr"` so left/right are never mirrored by RTL
 * - Contextual shop/van action buttons sit cleanly away from joystick & driving controls
 */
export function ArenaHud() {
  const playerMode = useGameStore((s) => s.playerMode);
  const canEnterVan = useGameStore((s) => s.canEnterVan);
  const canExitVan = useGameStore((s) => s.canExitVan);
  const vanStuck = useGameStore((s) => s.vanStuck);
  const nearShopCounter = useGameStore((s) => s.nearShopCounter);
  const nearVanBackDoor = useGameStore((s) => s.nearVanBackDoor);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const unloadPanelOpen = useGameStore((s) => s.unloadPanelOpen);
  const handsPlates = useGameStore((s) => s.handsPlates);
  const vanPlates = useGameStore((s) => s.vanPlates);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const toastTick = useGameStore((s) => s.toastTick);

  const setWorldPaused = useGameStore((s) => s.setWorldPaused);
  const setUnloadPanelOpen = useGameStore((s) => s.setUnloadPanelOpen);
  const resetWorld = useGameStore((s) => s.resetWorld);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const triggerVehicleToggle = useGameStore((s) => s.triggerVehicleToggle);
  const triggerResetVan = useGameStore((s) => s.triggerResetVan);
  const takePlateFromShop = useGameStore((s) => s.takePlateFromShop);
  const returnPlateToShop = useGameStore((s) => s.returnPlateToShop);
  const loadPlateToVan = useGameStore((s) => s.loadPlateToVan);
  const clearToast = useGameStore((s) => s.clearToast);

  const { maxHandsPlates, maxVanPlates } = getDifficultyConfig().inventory;
  const handsFull = handsPlates.length >= maxHandsPlates;
  const handsEmpty = handsPlates.length === 0;

  // Auto-dismiss short toast notifications
  useEffect(() => {
    if (!toastMessage) {
      return;
    }
    const timer = window.setTimeout(() => {
      clearToast();
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [toastMessage, toastTick, clearToast]);

  // Reset transient inputs when mode changes, pause opens, or unload panel opens
  useEffect(() => {
    const reason = worldPaused
      ? 'pause'
      : unloadPanelOpen
        ? 'unloadPanel'
        : `mode:${playerMode}`;
    resetPlayerInput(reason);
  }, [playerMode, worldPaused, unloadPanelOpen]);

  // Keyboard testing support + safety release on blur/visibilitychange
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat && (event.code === 'KeyE' || event.code === 'Escape')) {
        return;
      }
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          playerInput.keyUp = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          playerInput.keyDown = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          playerInput.keyLeft = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          playerInput.keyRight = true;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          playerInput.keyTurbo = true;
          break;
        case 'KeyE':
          useGameStore.getState().triggerVehicleToggle();
          break;
        case 'Escape': {
          const s = useGameStore.getState();
          if (s.unloadPanelOpen) {
            s.setUnloadPanelOpen(false);
          } else {
            s.setWorldPaused(!s.worldPaused);
          }
          break;
        }
        default:
          break;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          playerInput.keyUp = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          playerInput.keyDown = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          playerInput.keyLeft = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          playerInput.keyRight = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          playerInput.keyTurbo = false;
          break;
        default:
          break;
      }
    };

    const handleBlur = () => resetPlayerInput('blur');
    const handleVisibility = () => {
      if (document.hidden) {
        resetPlayerInput('visibility:hidden');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      resetPlayerInput('hudUnmount');
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const showControls = !worldPaused && !unloadPanelOpen;

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Top corner: Hands & Van plate counters */}
      <div
        dir="rtl"
        className="pointer-events-none fixed left-0 top-0 flex flex-col items-start gap-2 safe-area-panel"
      >
        <div
          className="flex items-center gap-3 rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] px-3.5 py-2 text-[#1F2A44]"
          style={{ boxShadow: '0 4px 0 #1F2A44' }}
        >
          <div className="flex items-center gap-1.5">
            <PlateIcon size={24} />
            <span className="font-body text-sm font-extrabold tabular-nums">
              {STREET_TEXT.handsHud} {handsPlates.length}/{maxHandsPlates}
            </span>
          </div>

          <span className="h-5 w-[2px] rounded-full bg-[#1F2A44]/20" aria-hidden="true" />

          <div className="flex items-center gap-1.5">
            <Car className="h-4 w-4 text-[#D9482B]" strokeWidth={2.8} />
            <span className="font-body text-sm font-extrabold tabular-nums">
              {STREET_TEXT.vanHud} {vanPlates.length}/{maxVanPlates}
            </span>
          </div>
        </div>

        {/* Small "انزل" and stuck "رجّع الفان" buttons directly below counters while driving */}
        {showControls && playerMode === 'driving' && (
          <div className="flex flex-col items-start gap-2">
            <AnimatePresence>
              {canExitVan && (
                <motion.div
                  key="exit-van-btn"
                  initial={{ opacity: 0, scale: 0.85, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="pointer-events-auto"
                >
                  <ChunkyButton
                    variant="gold"
                    size="sm"
                    soundKey="back"
                    icon={<LogOut className="h-5 w-5" strokeWidth={2.6} />}
                    onClick={triggerVehicleToggle}
                  >
                    {STREET_TEXT.exitVan}
                  </ChunkyButton>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {vanStuck && (
                <motion.div
                  key="reset-van-btn"
                  initial={{ opacity: 0, scale: 0.85, y: -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="pointer-events-auto"
                >
                  <ChunkyButton
                    variant="paprika"
                    size="sm"
                    soundKey="click"
                    hapticStyle="medium"
                    icon={<RotateCcw className="h-5 w-5" strokeWidth={2.6} />}
                    onClick={triggerResetVan}
                  >
                    {STREET_TEXT.resetVan}
                  </ChunkyButton>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Top-right Pause button (Arabic RTL top-start) */}
      <div className="pointer-events-auto fixed right-0 top-0 safe-area-panel">
        <ChunkyButton
          variant="cream"
          size="sm"
          aria-label={STREET_TEXT.pauseLabel}
          icon={<Pause className="h-5 w-5" strokeWidth={3} />}
          onClick={() => setWorldPaused(true)}
        >
          {STREET_TEXT.pauseTitle}
        </ChunkyButton>
      </div>

      {/* Short centered toast notification */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={`toast-${toastTick}`}
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center px-4"
          >
            <div
              className="rounded-2xl border-[3px] border-[#1F2A44] bg-[#D9482B] px-5 py-2.5 font-display text-xl text-[#FFF1D0]"
              style={{ boxShadow: '0 5px 0 #1F2A44' }}
            >
              {toastMessage}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ON-FOOT CONTROLS (dir="ltr" so joystick stays strictly bottom-left, actions bottom-right) */}
      {showControls && playerMode === 'onFoot' && (
        <div
          dir="ltr"
          className="pointer-events-none fixed inset-x-0 bottom-0 flex items-end justify-between safe-area-panel"
        >
          <VirtualJoystick />

          {/* Bottom-right contextual action stack (zero overlap with joystick) */}
          <div className="pointer-events-auto flex flex-col items-end gap-2.5">
            {/* Shop counter buttons */}
            <AnimatePresence>
              {nearShopCounter && (
                <motion.div
                  key="shop-actions"
                  initial={{ opacity: 0, y: 12, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.92 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-2.5"
                >
                  {!handsEmpty && (
                    <ChunkyButton
                      variant="cream"
                      size="md"
                      soundKey="back"
                      icon={<Undo2 className="h-5 w-5" strokeWidth={2.6} />}
                      onClick={() => returnPlateToShop()}
                    >
                      {STREET_TEXT.returnPlate}
                    </ChunkyButton>
                  )}

                  <ChunkyButton
                    variant="parsley"
                    size="md"
                    disabled={handsFull}
                    icon={<UtensilsCrossed className="h-5 w-5" strokeWidth={2.6} />}
                    onClick={() => takePlateFromShop()}
                  >
                    {STREET_TEXT.takePlate}
                  </ChunkyButton>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Van back door buttons */}
            <AnimatePresence>
              {nearVanBackDoor && (
                <motion.div
                  key="van-back-actions"
                  initial={{ opacity: 0, y: 12, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.92 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-2.5"
                >
                  <ChunkyButton
                    variant="cream"
                    size="md"
                    icon={<PackageOpen className="h-5 w-5" strokeWidth={2.6} />}
                    onClick={() => setUnloadPanelOpen(true)}
                  >
                    {STREET_TEXT.unloadVan}
                  </ChunkyButton>

                  {!handsEmpty && (
                    <ChunkyButton
                      variant="gold"
                      size="md"
                      icon={<PackagePlus className="h-5 w-5" strokeWidth={2.6} />}
                      onClick={() => loadPlateToVan()}
                    >
                      {STREET_TEXT.loadVan}
                    </ChunkyButton>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Driver door enter button */}
            <AnimatePresence>
              {canEnterVan && (
                <motion.div
                  key="enter-van-btn"
                  initial={{ opacity: 0, scale: 0.88, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.88, y: 10 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                >
                  <ChunkyButton
                    variant="gold"
                    size="lg"
                    soundKey="start"
                    hapticStyle="medium"
                    icon={<Car className="h-7 w-7" strokeWidth={2.6} />}
                    onClick={triggerVehicleToggle}
                  >
                    {STREET_TEXT.enterVan}
                  </ChunkyButton>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* DRIVING CONTROLS (pedals bottom-left, steering bottom-right) */}
      {showControls && playerMode === 'driving' && <DrivingControls />}

      {/* Optional live input debug overlay (toggle in src/config/gameConfig.ts) */}
      <InputDebugOverlay />

      {/* 10-slot Van Unload Panel */}
      <VanUnloadPanel />

      {/* Pause modal returning to main menu & resetting plates + world */}
      <AnimatePresence>
        {worldPaused && (
          <motion.div
            key="world-pause-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            dir="rtl"
            className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#131B2E]/74 safe-area-inset"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 14 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="flex w-full max-w-[340px] flex-col items-stretch gap-3 rounded-[26px] border-[4px] border-[#1F2A44] bg-[#FFF1D0] p-5 text-center"
              style={{
                boxShadow: '0 10px 0 #1F2A44, 0 18px 34px rgba(19, 27, 46, 0.55)',
              }}
            >
              <h2 className="font-display mb-1 text-3xl text-[#1F2A44]">
                {STREET_TEXT.pauseTitle}
              </h2>

              <ChunkyButton
                variant="parsley"
                size="md"
                icon={<Play className="h-5 w-5 fill-current" />}
                onClick={() => setWorldPaused(false)}
                className="w-full"
              >
                {STREET_TEXT.resume}
              </ChunkyButton>

              <ChunkyButton
                variant="gold"
                size="md"
                icon={<RotateCcw className="h-5 w-5" strokeWidth={2.6} />}
                onClick={resetWorld}
                className="w-full"
              >
                {STREET_TEXT.reset}
              </ChunkyButton>

              <ChunkyButton
                variant="paprika"
                size="md"
                soundKey="back"
                icon={<Home className="h-5 w-5" strokeWidth={2.6} />}
                onClick={returnToMenu}
                className="w-full"
              >
                {STREET_TEXT.backToMenu}
              </ChunkyButton>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
