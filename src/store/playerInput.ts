/**
 * Transient mutable input state read inside R3F `useFrame` loops.
 * Keeping continuous touch/keyboard inputs outside Zustand selectors
 * ensures ZERO React re-renders every frame.
 */
export type HoldInputKey =
  | 'touchThrottle'
  | 'touchBrake'
  | 'touchSteerLeft'
  | 'touchSteerRight'
  | 'touchTurbo';

export interface PlayerInputState {
  /** Touch virtual joystick (-1..1). X right positive, Y up positive. */
  joystickX: number;
  joystickY: number;
  joystickPointerId: number | null;

  /** On-foot camera horizontal drag (isolated from joystick & buttons) */
  cameraDragPointerId: number | null;
  cameraYawDeltaAccum: number;
  cameraRecenterRequested: boolean;

  /** Driving pedal states (0..1) */
  touchThrottle: number;
  touchBrake: number;
  /** Touch steering (0..1) */
  touchSteerLeft: number;
  touchSteerRight: number;
  /** Touch turbo boost (0..1) */
  touchTurbo: number;

  /** Active pointerId held by each button (for isolation & debug overlay) */
  buttonPointers: Record<HoldInputKey, number | null>;

  /** Keyboard states for desktop browser testing */
  keyUp: boolean;
  keyDown: boolean;
  keyLeft: boolean;
  keyRight: boolean;
  keyTurbo: boolean;

  /** Non-reactive turbo state written by VanController and read by HUD ring + Camera + Debug */
  turboCharge: number; // 0..1
  turboActive: boolean;

  /** Last pointer/input event summary for debug overlay */
  lastEvent: string;
}

export const playerInput: PlayerInputState = {
  joystickX: 0,
  joystickY: 0,
  joystickPointerId: null,
  cameraDragPointerId: null,
  cameraYawDeltaAccum: 0,
  cameraRecenterRequested: false,
  touchThrottle: 0,
  touchBrake: 0,
  touchSteerLeft: 0,
  touchSteerRight: 0,
  touchTurbo: 0,
  buttonPointers: {
    touchThrottle: null,
    touchBrake: null,
    touchSteerLeft: null,
    touchSteerRight: null,
    touchTurbo: null,
  },
  keyUp: false,
  keyDown: false,
  keyLeft: false,
  keyRight: false,
  keyTurbo: false,
  turboCharge: 1,
  turboActive: false,
  lastEvent: 'idle',
};

type ResetListener = () => void;
const resetListeners = new Set<ResetListener>();

export function registerInputResetListener(listener: ResetListener): () => void {
  resetListeners.add(listener);
  return () => {
    resetListeners.delete(listener);
  };
}

export function setHoldInput(
  key: HoldInputKey,
  pressed: boolean,
  pointerId: number | null,
  eventType?: string,
): void {
  playerInput[key] = pressed ? 1 : 0;
  playerInput.buttonPointers[key] = pressed ? pointerId : null;
  if (eventType) {
    playerInput.lastEvent = `${key}:${eventType}(#${pointerId ?? '-'})`;
  }
}

export function resetPlayerInput(reason = 'reset'): void {
  playerInput.joystickX = 0;
  playerInput.joystickY = 0;
  playerInput.joystickPointerId = null;
  playerInput.cameraDragPointerId = null;
  playerInput.cameraYawDeltaAccum = 0;
  playerInput.cameraRecenterRequested = false;
  playerInput.touchThrottle = 0;
  playerInput.touchBrake = 0;
  playerInput.touchSteerLeft = 0;
  playerInput.touchSteerRight = 0;
  playerInput.touchTurbo = 0;
  playerInput.buttonPointers.touchThrottle = null;
  playerInput.buttonPointers.touchBrake = null;
  playerInput.buttonPointers.touchSteerLeft = null;
  playerInput.buttonPointers.touchSteerRight = null;
  playerInput.buttonPointers.touchTurbo = null;
  playerInput.keyUp = false;
  playerInput.keyDown = false;
  playerInput.keyLeft = false;
  playerInput.keyRight = false;
  playerInput.keyTurbo = false;
  playerInput.turboActive = false;
  playerInput.lastEvent = `reset:${reason}`;

  resetListeners.forEach((listener) => listener());
}

export function getMoveVector(): { x: number; y: number } {
  const kx = (playerInput.keyRight ? 1 : 0) - (playerInput.keyLeft ? 1 : 0);
  const ky = (playerInput.keyUp ? 1 : 0) - (playerInput.keyDown ? 1 : 0);

  let x = playerInput.joystickX + kx;
  let y = playerInput.joystickY + ky;
  const lenSq = x * x + y * y;
  if (lenSq > 1) {
    const inv = 1 / Math.sqrt(lenSq);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

export function getDrivingInput(): {
  throttle: number;
  brake: number;
  steer: number;
  turbo: boolean;
} {
  const throttle = Math.min(1, Math.max(playerInput.touchThrottle, playerInput.keyUp ? 1 : 0));
  const brake = Math.min(1, Math.max(playerInput.touchBrake, playerInput.keyDown ? 1 : 0));
  const left = Math.max(playerInput.touchSteerLeft, playerInput.keyLeft ? 1 : 0);
  const right = Math.max(playerInput.touchSteerRight, playerInput.keyRight ? 1 : 0);
  const turbo = playerInput.touchTurbo > 0.5 || playerInput.keyTurbo;
  // -1 = steer left, +1 = steer right
  const steer = right - left;
  return { throttle, brake, steer, turbo };
}
