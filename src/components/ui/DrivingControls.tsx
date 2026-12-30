import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { useHoldControl } from '@/src/hooks/useHoldControl';
import type { HoldInputKey } from '@/src/store/playerInput';

interface HoldButtonProps {
  inputKey: HoldInputKey;
  ariaLabel: string;
  hitAreaClassName: string;
  faceClassName: string;
  children: React.ReactNode;
}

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
 * Driving HUD controls strictly laid out with `dir="ltr"` so
 * left/right pedals and steering arrows are never mirrored in Arabic RTL.
 * - Bottom left: brake ("فرامل") + gas ("بنزين")
 * - Bottom right: left arrow + right arrow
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

      {/* Bottom right: Steering arrows (Left / Right) */}
      <div className="pointer-events-auto touch-control-surface flex items-end gap-3.5">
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
  );
});
