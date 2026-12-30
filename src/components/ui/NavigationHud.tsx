import { useEffect, useRef } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { navRuntime } from '@/src/store/navRuntime';

function shortestAngleDiff(fromDeg: number, toDeg: number): number {
  let diff = ((toDeg - fromDeg + 180) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

/**
 * Compact top-center turn-by-turn banner.
 * Arrow rotation and remaining meters update directly on DOM refs inside rAF
 * so guidance triggers ZERO React re-renders during driving.
 */
export function NavigationHud() {
  const navDestination = useGameStore((s) => s.navDestination);
  const navRoute = useGameStore((s) => s.navRoute);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const mapOpen = useGameStore((s) => s.mapOpen);
  const ordersPanelOpen = useGameStore((s) => s.ordersPanelOpen);
  const pendingPaymentOrderId = useGameStore((s) => s.pendingPaymentOrderId);
  const activeModal = useGameStore((s) => s.activeModal);
  const unloadPanelOpen = useGameStore((s) => s.unloadPanelOpen);
  const clearDestination = useGameStore((s) => s.clearDestination);

  const arrowWrapRef = useRef<HTMLDivElement>(null);
  const metersRef = useRef<HTMLSpanElement>(null);
  const smoothedAngleRef = useRef(0);
  const lastMetersTextRef = useRef('');

  const visible = Boolean(
    navDestination &&
      navRoute &&
      !worldPaused &&
      !mapOpen &&
      !ordersPanelOpen &&
      pendingPaymentOrderId === null &&
      activeModal === 'none' &&
      !unloadPanelOpen,
  );

  useEffect(() => {
    if (!visible) return;

    smoothedAngleRef.current = navRuntime.nextTurnAngleDeg;
    lastMetersTextRef.current = '';

    let rafId = 0;
    const tick = () => {
      const targetAngle = navRuntime.nextTurnAngleDeg;
      smoothedAngleRef.current += shortestAngleDiff(smoothedAngleRef.current, targetAngle) * 0.22;

      if (arrowWrapRef.current) {
        arrowWrapRef.current.style.transform = `rotate(${smoothedAngleRef.current.toFixed(1)}deg)`;
      }

      if (metersRef.current) {
        const text = `${Math.max(0, Math.round(navRuntime.remainingMeters))} ${STREET_TEXT.metersShort}`;
        if (text !== lastMetersTextRef.current) {
          lastMetersTextRef.current = text;
          metersRef.current.textContent = text;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [visible]);

  if (!visible || !navDestination) {
    return null;
  }

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed inset-x-0 top-0 z-20 flex justify-center safe-area-panel"
    >
      <div
        className="pointer-events-auto flex max-w-[260px] items-center gap-2 rounded-2xl border-[3px] border-[#1F2A44] bg-[#FFF1D0] py-1.5 pl-1.5 pr-2 text-[#1F2A44] sm:max-w-[300px]"
        style={{ boxShadow: '0 4px 0 #1F2A44' }}
      >
        {/* Next-turn direction arrow */}
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1F2A44] bg-[#2F7D4A] text-[#FFF1D0]"
          aria-hidden="true"
        >
          <div ref={arrowWrapRef} className="flex items-center justify-center">
            <ArrowUp className="h-5 w-5" strokeWidth={3.2} />
          </div>
        </div>

        {/* Place name & live road distance */}
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="truncate font-display text-base text-[#1F2A44]">
            {navDestination.label}
          </span>
          <span
            ref={metersRef}
            className="font-body text-xs font-extrabold tabular-nums text-[#2F7D4A]"
          >
            {Math.max(0, Math.round(navRuntime.remainingMeters))} {STREET_TEXT.metersShort}
          </span>
        </div>

        {/* Stop guidance button */}
        <button
          type="button"
          onClick={() => clearDestination()}
          aria-label={STREET_TEXT.cancelNav}
          className="flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl border-[2.5px] border-[#1F2A44] bg-[#D9482B] px-2.5 font-body text-xs font-extrabold text-[#FFF1D0] active:translate-y-[1px]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={3} />
          <span>{STREET_TEXT.cancelNav}</span>
        </button>
      </div>
    </div>
  );
}
