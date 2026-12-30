/**
 * Transient mutable input state read inside R3F `useFrame` loops.
 * Keeping continuous touch/keyboard inputs outside Zustand selectors
 * ensures ZERO React re-renders every frame.
 */
export interface PlayerInputState {
  /** Touch virtual joystick (-1..1). X right positive, Y up positive. */
  joystickX: number;
  joystickY: number;
  /** Driving pedal states (0..1) */
  touchThrottle: number;
  touchBrake: number;
  /** Touch steering (-1 left, +1 right) */
  touchSteerLeft: number;
  touchSteerRight: number;
  /** Keyboard states for desktop browser testing */
  keyUp: boolean;
  keyDown: boolean;
  keyLeft: boolean;
  keyRight: boolean;
}

export const playerInput: PlayerInputState = {
  joystickX: 0,
  joystickY: 0,
  touchThrottle: 0,
  touchBrake: 0,
  touchSteerLeft: 0,
  touchSteerRight: 0,
  keyUp: false,
  keyDown: false,
  keyLeft: false,
  keyRight: false,
};

export function resetPlayerInput(): void {
  playerInput.joystickX = 0;
  playerInput.joystickY = 0;
  playerInput.touchThrottle = 0;
  playerInput.touchBrake = 0;
  playerInput.touchSteerLeft = 0;
  playerInput.touchSteerRight = 0;
  playerInput.keyUp = false;
  playerInput.keyDown = false;
  playerInput.keyLeft = false;
  playerInput.keyRight = false;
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
} {
  const throttle = Math.min(1, Math.max(playerInput.touchThrottle, playerInput.keyUp ? 1 : 0));
  const brake = Math.min(1, Math.max(playerInput.touchBrake, playerInput.keyDown ? 1 : 0));
  const left = Math.max(playerInput.touchSteerLeft, playerInput.keyLeft ? 1 : 0);
  const right = Math.max(playerInput.touchSteerRight, playerInput.keyRight ? 1 : 0);
  // -1 = steer left, +1 = steer right
  const steer = right - left;
  return { throttle, brake, steer };
}
