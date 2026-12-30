import React, { useCallback, useEffect, useRef } from 'react';
import { TOUCH_TUNING } from '@/src/config/streetConfig';
import { playerInput, registerInputResetListener } from '@/src/store/playerInput';

/**
 * Multi-touch virtual joystick using Pointer Events + isolated pointer capture.
 * Updates DOM transform directly via ref and writes to `playerInput`
 * for zero React re-renders per frame.
 */
export const VirtualJoystick = React.memo(function VirtualJoystick() {
  const baseRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const resetStickVisual = useCallback(() => {
    const capturedId = activePointerId.current;
    activePointerId.current = null;
    if (capturedId !== null && baseRef.current) {
      try {
        if (baseRef.current.hasPointerCapture(capturedId)) {
          baseRef.current.releasePointerCapture(capturedId);
        }
      } catch {
        // Ignore if capture was already released.
      }
    }
    if (thumbRef.current) {
      thumbRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, []);

  const resetStick = useCallback(
    (eventType?: string) => {
      const prevId = activePointerId.current;
      resetStickVisual();
      playerInput.joystickX = 0;
      playerInput.joystickY = 0;
      playerInput.joystickPointerId = null;
      if (eventType) {
        playerInput.lastEvent = `joystick:${eventType}(#${prevId ?? '-'})`;
      }
    },
    [resetStickVisual],
  );

  const updateStick = useCallback((clientX: number, clientY: number) => {
    const maxR = TOUCH_TUNING.joystickMaxRadius;
    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const clampedX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const clampedY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

    // Invert Y so dragging UP gives positive forward (+1)
    playerInput.joystickX = clampedX / maxR;
    playerInput.joystickY = -clampedY / maxR;

    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0px)`;
    }
  }, []);

  // Listen for global input resets (background, pause, mode/screen change)
  useEffect(() => {
    const unregister = registerInputResetListener(() => {
      resetStickVisual();
    });
    return () => {
      unregister();
    };
  }, [resetStickVisual]);

  // Unmount-only cleanup
  useEffect(() => {
    return () => {
      if (activePointerId.current !== null) {
        resetStick('unmount');
      }
    };
  }, [resetStick]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null || playerInput.joystickPointerId !== null) {
      return;
    }
    const { touchThrottle, touchBrake, touchSteerLeft, touchSteerRight, touchTurbo } =
      playerInput.buttonPointers;
    if (
      event.pointerId === touchThrottle ||
      event.pointerId === touchBrake ||
      event.pointerId === touchSteerLeft ||
      event.pointerId === touchSteerRight ||
      event.pointerId === touchTurbo
    ) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();
    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }

    activePointerId.current = event.pointerId;
    playerInput.joystickPointerId = event.pointerId;
    playerInput.lastEvent = `joystick:pointerdown(#${event.pointerId})`;

    originRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture unsupported.
    }
    updateStick(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    updateStick(event.clientX, event.clientY);
  };

  const handlePointerRelease = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) {
      return;
    }
    event.stopPropagation();
    resetStick(event.type);
  };

  return (
    <div
      ref={baseRef}
      role="application"
      aria-label="عصا التحكم بالحركة"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onLostPointerCapture={handlePointerRelease}
      onContextMenu={(event) => event.preventDefault()}
      draggable={false}
      className="pointer-events-auto touch-control-surface relative flex h-[126px] w-[126px] items-center justify-center rounded-full border-[4px] border-[#1F2A44] bg-[#1F2A44]/55 shadow-[0_6px_0_rgba(19,27,46,0.5)]"
    >
      {/* Subtle cross orientation ticks */}
      <span className="pointer-events-none absolute top-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
      <span className="pointer-events-none absolute bottom-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
      <span className="pointer-events-none absolute left-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
      <span className="pointer-events-none absolute right-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />

      {/* Movable thumb cap */}
      <div
        ref={thumbRef}
        className="pointer-events-none flex h-[58px] w-[58px] items-center justify-center rounded-full border-[3.5px] border-[#1F2A44] bg-[#E9B44C] shadow-[0_4px_0_#A6721A]"
        style={{ willChange: 'transform' }}
      >
        <div className="pointer-events-none h-5 w-5 rounded-full border-[2px] border-[#1F2A44]/35 bg-[#FFF1D0]/70" />
      </div>
    </div>
  );
});
