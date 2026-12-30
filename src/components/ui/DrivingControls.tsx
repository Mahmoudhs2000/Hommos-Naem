import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { playerInput } from '@/src/store/playerInput';
import { platform } from '@/src/services/platform';

interface HoldButtonProps {
  ariaLabel: string;
  onActiveChange: (active: boolean) => void;
  className: string;
  children: React.ReactNode;
}

/**
 * Multi-touch safe hold button using pointer capture.
 * Releases cleanly on pointerup, pointercancel, lostpointercapture, and unmount
 * so pedals and steering arrows can NEVER get stuck.
 */
function HoldButton({
  ariaLabel,
  onActiveChange,
  className,
  children,
}: HoldButtonProps) {
  const activePointers = useRef(new Set<number>());
  const btnRef = useRef<HTMLButtonElement>(null);

  const syncVisualAndValue = () => {
    const isPressed = activePointers.current.size > 0;
    onActiveChange(isPressed);
    if (btnRef.current) {
      btnRef.current.dataset.pressed = isPressed ? 'true' : 'false';
    }
  };

  useEffect(() => {
    const pointers = activePointers.current;
    return () => {
      pointers.clear();
      onActiveChange(false);
    };
  }, [onActiveChange]);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const wasEmpty = activePointers.current.size === 0;
    activePointers.current.add(event.pointerId);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore unsupported capture errors.
    }
    if (wasEmpty) {
      platform.haptic('light');
    }
    syncVisualAndValue();
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!activePointers.current.has(event.pointerId)) {
      return;
    }
    activePointers.current.delete(event.pointerId);
    syncVisualAndValue();
  };

  return (
    <button
      ref={btnRef}
      type="button"
      data-pressed="false"
      aria-label={ariaLabel}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(event) => event.preventDefault()}
      style={{ touchAction: 'none' }}
      className={className}
    >
      {children}
    </button>
  );
}

/**
 * Driving HUD controls strictly laid out with `dir="ltr"` so
 * left/right pedals and steering arrows are never mirrored in Arabic RTL.
 * - Bottom left: brake ("فرامل") + gas ("بنزين")
 * - Bottom right: left arrow + right arrow
 */
export function DrivingControls() {
  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between safe-area-panel"
    >
      {/* Bottom left: Brake & Gas pedals */}
      <div className="pointer-events-auto flex items-end gap-3.5">
        <HoldButton
          ariaLabel={STREET_TEXT.brake}
          onActiveChange={(active) => {
            playerInput.touchBrake = active ? 1 : 0;
          }}
          className="flex min-h-[82px] min-w-[74px] cursor-pointer select-none flex-col items-center justify-center rounded-2xl border-[3.5px] border-[#1F2A44] bg-[#D9482B] px-3 text-[#FFF1D0] transition-transform duration-75 chunky-btn-shadow-paprika data-[pressed=true]:translate-y-[4px] data-[pressed=true]:brightness-90"
        >
          <span className="mb-1.5 flex flex-col gap-1" aria-hidden="true">
            <span className="block h-1 w-8 rounded-full bg-[#FFF1D0]/75" />
            <span className="block h-1 w-8 rounded-full bg-[#FFF1D0]/75" />
          </span>
          <span className="font-display text-lg leading-none">{STREET_TEXT.brake}</span>
        </HoldButton>

        <HoldButton
          ariaLabel={STREET_TEXT.gas}
          onActiveChange={(active) => {
            playerInput.touchThrottle = active ? 1 : 0;
          }}
          className="flex min-h-[104px] min-w-[78px] cursor-pointer select-none flex-col items-center justify-center rounded-2xl border-[3.5px] border-[#1F2A44] bg-[#2F7D4A] px-3 text-[#FFF1D0] transition-transform duration-75 chunky-btn-shadow-parsley data-[pressed=true]:translate-y-[4px] data-[pressed=true]:brightness-90"
        >
          <span className="mb-2 flex flex-col gap-1.5" aria-hidden="true">
            <span className="block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
            <span className="block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
            <span className="block h-1 w-8 rounded-full bg-[#FFF1D0]/80" />
          </span>
          <span className="font-display text-xl leading-none">{STREET_TEXT.gas}</span>
        </HoldButton>
      </div>

      {/* Bottom right: Steering arrows (Left / Right) */}
      <div className="pointer-events-auto flex items-end gap-3.5">
        <HoldButton
          ariaLabel="لف يسار"
          onActiveChange={(active) => {
            playerInput.touchSteerLeft = active ? 1 : 0;
          }}
          className="flex h-[78px] w-[78px] cursor-pointer select-none items-center justify-center rounded-2xl border-[3.5px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44] transition-transform duration-75 chunky-btn-shadow-cream data-[pressed=true]:translate-y-[4px] data-[pressed=true]:bg-[#E9B44C]"
        >
          <ChevronLeft className="h-11 w-11" strokeWidth={3.2} />
        </HoldButton>

        <HoldButton
          ariaLabel="لف يمين"
          onActiveChange={(active) => {
            playerInput.touchSteerRight = active ? 1 : 0;
          }}
          className="flex h-[78px] w-[78px] cursor-pointer select-none items-center justify-center rounded-2xl border-[3.5px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44] transition-transform duration-75 chunky-btn-shadow-cream data-[pressed=true]:translate-y-[4px] data-[pressed=true]:bg-[#E9B44C]"
        >
          <ChevronRight className="h-11 w-11" strokeWidth={3.2} />
        </HoldButton>
      </div>
    </div>
  );
}
