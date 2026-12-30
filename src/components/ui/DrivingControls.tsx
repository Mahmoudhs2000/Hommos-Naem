import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { useHoldControl } from '@/src/hooks/useHoldControl';
import { playerInput, type HoldInputKey } from '@/src/store/playerInput';

interface HoldButtonProps {
  inputKey: HoldInputKey;
  ariaLabel: string;
  hitAreaClassName: string;
  faceClassName: string;
  children: React.ReactNode;
}

const TURBO_RING_RADIUS = 33;
const TURBO_RING_CIRCUMFERENCE = 2 * Math.PI * TURBO_RING_RADIUS;

/**
 * Stationary hit-area button backed by `useHoldControl`.
 * The outer `<button>` never translates or scales on press so the touch hit area
 * cannot shift under the player's finger; only the inner visual face animates.
 */
const HoldButton = React.memo(function HoldButton({
  inputKey,
  ariaLabel,
  hitAreaClassName,
  faceClassName,
  children,
}: HoldButtonProps) {
  const bindings = useHoldControl({ inputKey, hapticStyle: 'light' });

  return (
    <button
      ref={bindings.ref}
      type="button"
      data-pressed="false"
      aria-label={ariaLabel}
      onPointerDown={bindings.onPointerDown}
      onPointerUp={bindings.onPointerUp}
      onPointerCancel={bindings.onPointerCancel}
      onLostPointerCapture={bindings.onLostPointerCapture}
      onContextMenu={bindings.onContextMenu}
      draggable={false}
      className={`group touch-control-surface relative flex cursor-pointer items-stretch justify-stretch border-0 bg-transparent p-0 focus:outline-none ${hitAreaClassName}`}
    >
      <div
        className={`pointer-events-none flex h-full w-full flex-col items-center justify-center rounded-2xl border-[3.5px] border-[#1F2A44] transition-transform duration-75 ${faceClassName}`}
      >
        {children}
      </div>
    </button>
  );
});

/**
 * Turbo boost hold button with zero-re-render SVG recharge progress ring.
 * Uses the exact same shared `useHoldControl` hook as gas, brake, and steering.
 */
const TurboButton = React.memo(function TurboButton() {
  const bindings = useHoldControl({ inputKey: 'touchTurbo', hapticStyle: 'medium' });
  const ringRef = useRef<SVGCircleElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const charge = playerInput.turboCharge;
      const active = playerInput.turboActive;
      if (ringRef.current) {
        const offset = TURBO_RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, charge)));
        ringRef.current.style.strokeDashoffset = String(offset);
        ringRef.current.style.stroke = active ? '#FFF1D0' : charge >= 0.99 ? '#FFE199' : '#E9B44C';
      }
      if (faceRef.current) {
        faceRef.current.dataset.boosting = active ? 'true' : 'false';
        faceRef.current.dataset.empty = charge < 0.05 ? 'true' : 'false';
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <button
      ref={bindings.ref}
      type="button"
      data-pressed="false"
      aria-label="تيربو"
      onPointerDown={bindings.onPointerDown}
      onPointerUp={bindings.onPointerUp}
      onPointerCancel={bindings.onPointerCancel}
      onLostPointerCapture={bindings.onLostPointerCapture}
      onContextMenu={bindings.onContextMenu}
      draggable={false}
      className="group touch-control-surface relative flex h-[74px] w-[74px] cursor-pointer items-center justify-center border-0 bg-transparent p-0 focus:outline-none"
    >
      {/* Recharge / duration circular progress ring */}
      <svg
        viewBox="0 0 74 74"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="37"
          cy="37"
          r={TURBO_RING_RADIUS}
          fill="none"
          stroke="rgba(31, 42, 68, 0.58)"
          strokeWidth="6"
        />
        <circle
          ref={ringRef}
          cx="37"
          cy="37"
          r={TURBO_RING_RADIUS}
          fill="none"
          stroke="#FFE199"
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeDasharray={TURBO_RING_CIRCUMFERENCE}
          strokeDashoffset="0"
        />
      </svg>

      {/* Stationary-hit-area inner visual face */}
      <div
        ref={faceRef}
        data-boosting="false"
        data-empty="false"
        className="pointer-events-none flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full border-[3.5px] border-[#1F2A44] bg-[#E86F1E] text-[#FFF1D0] shadow-[0_4px_0_#9A3D09] transition-transform duration-75 group-data-[pressed=true]:translate-y-[3px] group-data-[pressed=true]:bg-[#FF9D2E] data-[boosting=true]:bg-[#FF9D2E] data-[empty=true]:opacity-70"
      >
        <Flame className="pointer-events-none h-7 w-7 fill-[#FFE199]/65" strokeWidth={2.7} />
      </div>
    </button>
  );
});

/**
 * Driving HUD controls strictly laid out with `dir="ltr"` so
 * left/right pedals and steering arrows are never mirrored in Arabic RTL.
 * - Bottom left: brake ("فرامل") + gas ("بنزين")
 * - Bottom right: Turbo button above Left / Right steering arrows
 */
export const DrivingControls = React.memo(function DrivingControls() {
  return (
    <div
      dir="ltr"
      className="pointer-events-none touch-control-surface fixed inset-x-0 bottom-0 z-20 flex items-end justify-between safe-area-panel"
    >
      {/* Bottom left: Brake & Gas pedals */}
      <div className="pointer-events-auto touch-control-surface flex items-end gap-3.5">
        <HoldButton
          inputKey="touchBrake"
          ariaLabel={STREET_TEXT.brake}
          hitAreaClassName="h-[82px] min-w-[74px]"
          faceClassName="bg-[#D9482B] px-3 text-[#FFF1D0] chunky-btn-shadow-paprika group-data-[pressed=true]:translate-y-[4px] group-data-[pressed=true]:brightness-90 group-data-[pressed=true]:shadow-[0_1px_0_#8F2510,0_3px_6px_rgba(19,27,46,0.28)]"
        >
          <span className="pointer-events-none mb-1.5 flex flex-col gap-1" aria-hidden="true">
            <span className="pointer-events-none block h-1 w-8 rounded-full bg-[#FFF1D0]/75" />
            <span className="pointer-events-none block h-1 w-8 rounded-full bg-[#FFF1D0]/75" />
          </span>
          <span className="pointer-events-none font-display text-lg leading-none">
            {STREET_TEXT.brake}
          </span>
        </HoldButton>

        <HoldButton
          inputKey="touchThrottle"
          ariaLabel={STREET_TEXT.gas}
          hitAreaClassName="h-[104px] min-w-[78px]"
          faceClassName="bg-[#2F7D4A] px-3 text-[#FFF1D0] chunky-btn-shadow-parsley group-data-[pressed=true]:translate-y-[4px] group-data-[pressed=true]:brightness-90 group-data-[pressed=true]:shadow-[0_2px_0_#1B4E2D,0_4px_8px_rgba(19,27,46,0.35)]"
        >
          <span className="pointer-events-none mb-2 flex flex-col gap-1.5" aria-hidden="true">
            <span className="pointer-events-none block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
            <span className="pointer-events-none block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
            <span className="pointer-events-none block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
          </span>
          <span className="pointer-events-none font-display text-xl leading-none">
            {STREET_TEXT.gas}
          </span>
        </HoldButton>
      </div>

      {/* Bottom right: Turbo button above Steering arrows (Left / Right) */}
      <div className="pointer-events-auto touch-control-surface flex flex-col items-end gap-3">
        <TurboButton />

        <div className="flex items-end gap-3.5">
          <HoldButton
            inputKey="touchSteerLeft"
            ariaLabel="لف يسار"
            hitAreaClassName="h-[78px] w-[78px]"
            faceClassName="bg-[#FFF1D0] text-[#1F2A44] chunky-btn-shadow-cream group-data-[pressed=true]:translate-y-[4px] group-data-[pressed=true]:bg-[#E9B44C] group-data-[pressed=true]:shadow-[0_1px_0_#C8B07E,0_3px_6px_rgba(19,27,46,0.25)]"
          >
            <ChevronLeft className="pointer-events-none h-11 w-11" strokeWidth={3.2} />
          </HoldButton>

          <HoldButton
            inputKey="touchSteerRight"
            ariaLabel="لف يمين"
            hitAreaClassName="h-[78px] w-[78px]"
            faceClassName="bg-[#FFF1D0] text-[#1F2A44] chunky-btn-shadow-cream group-data-[pressed=true]:translate-y-[4px] group-data-[pressed=true]:bg-[#E9B44C] group-data-[pressed=true]:shadow-[0_1px_0_#C8B07E,0_3px_6px_rgba(19,27,46,0.25)]"
          >
            <ChevronRight className="pointer-events-none h-11 w-11" strokeWidth={3.2} />
          </HoldButton>
        </div>
      </div>
    </div>
  );
});
