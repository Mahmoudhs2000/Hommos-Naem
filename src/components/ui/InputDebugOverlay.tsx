import { useEffect, useRef } from 'react';
import { DEBUG_CONFIG } from '@/src/config/gameConfig';
import { playerInput } from '@/src/store/playerInput';

/**
 * Lightweight live input & pointer-capture debug overlay.
 * Controlled via `DEBUG_CONFIG.showInputOverlay` in `src/config/gameConfig.ts`.
 * Updates DOM nodes directly via `requestAnimationFrame` (zero React re-renders).
 */
export function InputDebugOverlay() {
  const throttleRef = useRef<HTMLSpanElement>(null);
  const brakeRef = useRef<HTMLSpanElement>(null);
  const steerLRef = useRef<HTMLSpanElement>(null);
  const steerRRef = useRef<HTMLSpanElement>(null);
  const joyRef = useRef<HTMLSpanElement>(null);
  const keysRef = useRef<HTMLSpanElement>(null);
  const ptrJoyRef = useRef<HTMLSpanElement>(null);
  const ptrGasRef = useRef<HTMLSpanElement>(null);
  const ptrBrakeRef = useRef<HTMLSpanElement>(null);
  const ptrLeftRef = useRef<HTMLSpanElement>(null);
  const ptrRightRef = useRef<HTMLSpanElement>(null);
  const turboRef = useRef<HTMLSpanElement>(null);
  const ptrTurboRef = useRef<HTMLSpanElement>(null);
  const lastEventRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!DEBUG_CONFIG.showInputOverlay) {
      return;
    }

    let rafId = 0;
    const fmtPtr = (id: number | null) => (id === null ? '-' : `#${id}`);

    const tick = () => {
      if (throttleRef.current) {
        throttleRef.current.textContent = playerInput.touchThrottle.toFixed(0);
      }
      if (brakeRef.current) {
        brakeRef.current.textContent = playerInput.touchBrake.toFixed(0);
      }
      if (steerLRef.current) {
        steerLRef.current.textContent = playerInput.touchSteerLeft.toFixed(0);
      }
      if (steerRRef.current) {
        steerRRef.current.textContent = playerInput.touchSteerRight.toFixed(0);
      }
      if (joyRef.current) {
        joyRef.current.textContent = `${playerInput.joystickX.toFixed(2)}, ${playerInput.joystickY.toFixed(2)}`;
      }
      if (keysRef.current) {
        const active: string[] = [];
        if (playerInput.keyUp) active.push('U');
        if (playerInput.keyDown) active.push('D');
        if (playerInput.keyLeft) active.push('L');
        if (playerInput.keyRight) active.push('R');
        if (playerInput.keyTurbo) active.push('TURBO');
        keysRef.current.textContent = active.length > 0 ? active.join('+') : 'none';
      }
      if (ptrJoyRef.current) {
        ptrJoyRef.current.textContent = fmtPtr(playerInput.joystickPointerId);
      }
      if (ptrGasRef.current) {
        ptrGasRef.current.textContent = fmtPtr(playerInput.buttonPointers.touchThrottle);
      }
      if (ptrBrakeRef.current) {
        ptrBrakeRef.current.textContent = fmtPtr(playerInput.buttonPointers.touchBrake);
      }
      if (ptrLeftRef.current) {
        ptrLeftRef.current.textContent = fmtPtr(playerInput.buttonPointers.touchSteerLeft);
      }
      if (ptrRightRef.current) {
        ptrRightRef.current.textContent = fmtPtr(playerInput.buttonPointers.touchSteerRight);
      }
      if (turboRef.current) {
        const pct = Math.round(playerInput.turboCharge * 100);
        turboRef.current.textContent = `${playerInput.turboActive ? 'ON' : 'off'} ${pct}%`;
      }
      if (ptrTurboRef.current) {
        ptrTurboRef.current.textContent = fmtPtr(playerInput.buttonPointers.touchTurbo);
      }
      if (lastEventRef.current) {
        lastEventRef.current.textContent = playerInput.lastEvent;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  if (!DEBUG_CONFIG.showInputOverlay) {
    return null;
  }

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed left-2 top-20 z-50 rounded-lg border border-white/20 bg-[rgba(19,27,46,0.88)] px-2.5 py-2 font-mono text-[10px] leading-tight text-[#FFF1D0]"
    >
      <div className="mb-1 font-bold text-[#E9B44C]">INPUT DEBUG</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <span>
          gas: <span ref={throttleRef}>0</span> (<span ref={ptrGasRef}>-</span>)
        </span>
        <span>
          brake: <span ref={brakeRef}>0</span> (<span ref={ptrBrakeRef}>-</span>)
        </span>
        <span>
          left: <span ref={steerLRef}>0</span> (<span ref={ptrLeftRef}>-</span>)
        </span>
        <span>
          right: <span ref={steerRRef}>0</span> (<span ref={ptrRightRef}>-</span>)
        </span>
        <span className="col-span-2">
          turbo: <span ref={turboRef}>off 100%</span> (<span ref={ptrTurboRef}>-</span>)
        </span>
        <span className="col-span-2">
          joy: <span ref={joyRef}>0.00, 0.00</span> (<span ref={ptrJoyRef}>-</span>)
        </span>
        <span className="col-span-2">
          keys: <span ref={keysRef}>none</span>
        </span>
        <span className="col-span-2 max-w-[210px] truncate text-[#FFF1D0]/80">
          evt: <span ref={lastEventRef}>idle</span>
        </span>
      </div>
    </div>
  );
}
