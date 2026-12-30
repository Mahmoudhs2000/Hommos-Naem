import type React from 'react';
import { useCallback, useEffect, useRef } from 'react';
import { platform, type HapticStyle } from '@/src/services/platform';
import {
  registerInputResetListener,
  setHoldInput,
  type HoldInputKey,
} from '@/src/store/playerInput';

export interface UseHoldControlOptions {
  inputKey: HoldInputKey;
  hapticStyle?: HapticStyle;
}

export interface HoldControlBindings {
  ref: React.RefObject<HTMLButtonElement | null>;
  onPointerDown: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerCancel: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onLostPointerCapture: (event: React.PointerEvent<HTMLButtonElement>) => void;
  onContextMenu: (event: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Shared multi-touch safe hold control hook backed by Pointer Events + pointer capture.
 *
 * - Stores the active pointerId and held state in refs / non-reactive `playerInput`
 *   so parent re-renders NEVER cancel an active hold.
 * - Releases ONLY on `pointerup`, `pointercancel`, or `lostpointercapture` matching
 *   the captured pointerId (never on `pointerleave` or `pointerout`).
 * - Triggers haptics once on initial press only.
 */
export function useHoldControl({
  inputKey,
  hapticStyle = 'light',
}: UseHoldControlOptions): HoldControlBindings {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const keyRef = useRef<HoldInputKey>(inputKey);
  const hapticStyleRef = useRef<HapticStyle>(hapticStyle);

  keyRef.current = inputKey;
  hapticStyleRef.current = hapticStyle;

  const clearVisual = useCallback(() => {
    if (buttonRef.current) {
      buttonRef.current.dataset.pressed = 'false';
    }
  }, []);

  const releaseActivePointer = useCallback(
    (eventType: string, pointerId: number | null) => {
      const capturedId = activePointerIdRef.current;
      activePointerIdRef.current = null;
      clearVisual();
      setHoldInput(keyRef.current, false, pointerId ?? capturedId, eventType);

      if (capturedId !== null && buttonRef.current) {
        try {
          if (buttonRef.current.hasPointerCapture(capturedId)) {
            buttonRef.current.releasePointerCapture(capturedId);
          }
        } catch {
          // Ignore if capture was already released by the browser/WebView.
        }
      }
    },
    [clearVisual],
  );

  // Listen for global input resets (background, pause, mode/screen change)
  useEffect(() => {
    const unregister = registerInputResetListener(() => {
      const capturedId = activePointerIdRef.current;
      activePointerIdRef.current = null;
      clearVisual();
      if (capturedId !== null && buttonRef.current) {
        try {
          if (buttonRef.current.hasPointerCapture(capturedId)) {
            buttonRef.current.releasePointerCapture(capturedId);
          }
        } catch {
          // Ignore release errors during global reset.
        }
      }
    });

    return () => {
      unregister();
    };
  }, [clearVisual]);

  // Unmount-only safety cleanup (never re-runs on parent re-renders)
  useEffect(() => {
    return () => {
      if (activePointerIdRef.current !== null) {
        const capturedId = activePointerIdRef.current;
        activePointerIdRef.current = null;
        setHoldInput(keyRef.current, false, capturedId, 'unmount');
      }
    };
  }, []);

  const onPointerDown = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    // Ignore additional fingers while this button already owns an active pointer.
    if (activePointerIdRef.current !== null) {
      return;
    }

    const pointerId = event.pointerId;
    activePointerIdRef.current = pointerId;

    try {
      event.currentTarget.setPointerCapture(pointerId);
    } catch {
      // Ignore unsupported capture errors on older WebViews.
    }

    if (buttonRef.current) {
      buttonRef.current.dataset.pressed = 'true';
    }

    setHoldInput(keyRef.current, true, pointerId, 'pointerdown');
    platform.haptic(hapticStyleRef.current);
  }, []);

  const handleRelease = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (event.pointerId !== activePointerIdRef.current) {
        return;
      }
      event.stopPropagation();
      releaseActivePointer(event.type, event.pointerId);
    },
    [releaseActivePointer],
  );

  const onContextMenu = useCallback((event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
  }, []);

  return {
    ref: buttonRef,
    onPointerDown,
    onPointerUp: handleRelease,
    onPointerCancel: handleRelease,
    onLostPointerCapture: handleRelease,
    onContextMenu,
  };
}
