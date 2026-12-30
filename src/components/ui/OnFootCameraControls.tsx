import React, { useCallback, useEffect, useRef } from 'react';
import { LocateFixed } from 'lucide-react';
import { STREET_TEXT, TOUCH_TUNING } from '@/src/config/streetConfig';
import { playerInput, registerInputResetListener } from '@/src/store/playerInput';

/**
 * Right-half horizontal touch-drag pad for orbiting the on-foot camera.
 * - Tracked by its own isolated pointerId via setPointerCapture.
 * - Ignores touches starting on buttons or owned by the joystick.
 * - Horizontal drag ONLY; never alters vertical angle or man heading.
 */
export const OnFootCameraDragZone = React.memo(function OnFootCameraDragZone() {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const lastXRef = useRef(0);
  const startedDraggingRef = useRef(false);

  const releaseDrag = useCallback(() => {
    const id = activePointerId.current;
    activePointerId.current = null;
    startedDraggingRef.current = false;
    playerInput.cameraDragPointerId = null;
    if (id !== null && padRef.current) {
      try {
        if (padRef.current.hasPointerCapture(id)) {
          padRef.current.releasePointerCapture(id);
        }
      } catch {
        // Ignore if capture was already released.
      }
    }
  }, []);

  useEffect(() => {
    const unregister = registerInputResetListener(() => {
      releaseDrag();
    });
    return () => {
      unregister();
    };
  }, [releaseDrag]);

  useEffect(() => {
    return () => {
      if (activePointerId.current !== null) {
        releaseDrag();
      }
    };
  }, [releaseDrag]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (
      activePointerId.current !== null ||
      playerInput.cameraDragPointerId !== null ||
      event.pointerId === playerInput.joystickPointerId
    ) {
      return;
    }
    if (
      event.target !== event.currentTarget ||
      (event.target instanceof Element &&
        event.target.closest('button, [role="button"], [role="application"]'))
    ) {
      return;
    }

    event.preventDefault();
    activePointerId.current = event.pointerId;
    playerInput.cameraDragPointerId = event.pointerId;
    lastXRef.current = event.clientX;
    startedDraggingRef.current = false;

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture unsupported.
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) {
      return;
    }
    event.preventDefault();
    const dx = event.clientX - lastXRef.current;
    if (!startedDraggingRef.current) {
      if (Math.abs(dx) < TOUCH_TUNING.cameraDragDeadzonePx) {
        return;
      }
      startedDraggingRef.current = true;
    }
    lastXRef.current = event.clientX;
    // Drag right looks right (decreases yaw in right-handed Y-up where +yaw rotates CCW)
    playerInput.cameraYawDeltaAccum -= dx * TOUCH_TUNING.cameraDragSensitivity;
    playerInput.cameraRecenterRequested = false;
  };

  const handlePointerRelease = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) {
      return;
    }
    releaseDrag();
  };

  return (
    <div
      ref={padRef}
      aria-hidden="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      onLostPointerCapture={handlePointerRelease}
      onContextMenu={(event) => event.preventDefault()}
      draggable={false}
      className="pointer-events-auto touch-control-surface fixed bottom-0 right-0 top-0 z-0 w-1/2"
    />
  );
});

/**
 * Small round recenter button that swings the on-foot camera smoothly behind the man.
 */
export const OnFootRecenterButton = React.memo(function OnFootRecenterButton() {
  return (
    <button
      type="button"
      aria-label={STREET_TEXT.recenterCamera}
      onClick={() => {
        playerInput.cameraRecenterRequested = true;
      }}
      className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[#1F2A44] bg-[#FFF1D0] text-[#1F2A44] transition-transform active:translate-y-[2px]"
      style={{ boxShadow: '0 3px 0 #1F2A44' }}
    >
      <LocateFixed className="pointer-events-none h-5 w-5 text-[#1F2A44]" strokeWidth={2.7} />
    </button>
  );
});
