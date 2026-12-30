import React, { useCallback, useEffect, useRef } from 'react';
import { TOUCH_TUNING } from '@/src/config/streetConfig';
import { playerInput, registerInputResetListener } from '@/src/store/playerInput';

/**
 * Floating multi-touch virtual joystick covering the bottom-left zone.
 * - Center appears exactly where the thumb first touches and stays fixed until release.
 * - Radial 15% deadzone followed by a smooth response curve (light push = slow walk).
 * - Updates DOM transforms directly via refs for zero React re-renders per frame.
 */
export const VirtualJoystick = React.memo(function VirtualJoystick() {
  const zoneRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const resetStickVisual = useCallback(() => {
    const capturedId = activePointerId.current;
    activePointerId.current = null;
    if (capturedId !== null && zoneRef.current) {
      try {
        if (zoneRef.current.hasPointerCapture(capturedId)) {
          zoneRef.current.releasePointerCapture(capturedId);
        }
      } catch {
        // Ignore if capture was already released.
      }
    }
    if (baseRef.current) {
      baseRef.current.style.left = '86px';
      baseRef.current.style.top = 'calc(100% - 86px)';
      baseRef.current.style.opacity = '0.42';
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
    const deadzone = TOUCH_TUNING.joystickDeadzone;
    const curve = TOUCH_TUNING.joystickResponseCurve;

    const dx = clientX - originRef.current.x;
    const dy = clientY - originRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const clampedX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const clampedY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

    // Raw radial magnitude (0..1); invert Y so pushing UP gives positive forward (+1)
    const rawX = clampedX / maxR;
    const rawY = -clampedY / maxR;
    const rawMag = Math.hypot(rawX, rawY);

    if (rawMag <= deadzone) {
      playerInput.joystickX = 0;
      playerInput.joystickY = 0;
    } else {
      const normalized = Math.min(1, (rawMag - deadzone) / (1 - deadzone));
      const curved = Math.pow(normalized, curve);
      const scale = curved / rawMag;
      playerInput.joystickX = rawX * scale;
      playerInput.joystickY = rawY * scale;
    }

    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0px)`;
    }
  }, []);

  // Listen for global input resets (background, pause, map, mode/screen change)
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
    if (
      activePointerId.current !== null ||
      playerInput.joystickPointerId !== null ||
      event.pointerId === playerInput.cameraDragPointerId
    ) {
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
    if (
      event.target instanceof Element &&
      event.target.closest('button, [role="button"]')
    ) {
      return;
    }

    event.stopPropagation();
    event.preventDefault();

    const zoneRect = zoneRef.current?.getBoundingClientRect();
    if (!zoneRect) {
      return;
    }

    activePointerId.current = event.pointerId;
    playerInput.joystickPointerId = event.pointerId;
    playerInput.lastEvent = `joystick:pointerdown(#${event.pointerId})`;

    // Anchor floating joystick center exactly where the thumb first landed
    originRef.current = { x: event.clientX, y: event.clientY };

    if (baseRef.current) {
      const localX = event.clientX - zoneRect.left;
      const localY = event.clientY - zoneRect.top;
      baseRef.current.style.left = `${localX}px`;
      baseRef.current.style.top = `${localY}px`;
      baseRef.current.style.opacity = '1';
    }
    if (thumbRef.current) {
      thumbRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }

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
      ref={zoneRef}
      dir="ltr"
      role="application"
      aria-label="عصا التحكم بالحركة"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onLostPointerCapture={handlePointerRelease}
      onContextMenu={(event) => event.preventDefault()}
      draggable={false}
      className="pointer-events-auto touch-control-surface fixed bottom-0 left-0 top-[76px] z-0 w-1/2"
    >
      {/* Floating joystick ring (centers at initial touch point, rests subtly in bottom-left) */}
      <div
        ref={baseRef}
        className="pointer-events-none absolute flex h-[126px] w-[126px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[4px] border-[#1F2A44] bg-[#1F2A44]/55 shadow-[0_6px_0_rgba(19,27,46,0.5)] transition-opacity duration-100"
        style={{
          left: '86px',
          top: 'calc(100% - 86px)',
          opacity: 0.42,
        }}
      >
        <span className="pointer-events-none absolute top-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
        <span className="pointer-events-none absolute bottom-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
        <span className="pointer-events-none absolute left-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />
        <span className="pointer-events-none absolute right-2.5 h-2 w-2 rounded-full bg-[#FFF1D0]/55" />

        <div
          ref={thumbRef}
          className="pointer-events-none flex h-[56px] w-[56px] items-center justify-center rounded-full border-[3.5px] border-[#1F2A44] bg-[#E9B44C] shadow-[0_4px_0_#A6721A]"
          style={{ willChange: 'transform' }}
        >
          <div className="pointer-events-none h-5 w-5 rounded-full border-[2px] border-[#1F2A44]/35 bg-[#FFF1D0]/70" />
        </div>
      </div>
    </div>
  );
});
