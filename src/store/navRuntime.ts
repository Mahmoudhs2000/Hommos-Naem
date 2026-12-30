/**
 * Transient mutable navigation telemetry read/written in `useFrame` and `rAF`.
 * Keeps continuous player position, heading, remaining distance, and next-turn
 * angle outside Zustand so navigation triggers ZERO React re-renders per frame.
 */
export interface NavRuntimeState {
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;

  /** Live metrics for the top-center guidance banner */
  remainingMeters: number;
  nextTurnAngleDeg: number; // 0 = straight, negative = turn left, positive = turn right
}

export const navRuntime: NavRuntimeState = {
  playerX: 0,
  playerY: 0,
  playerZ: 0,
  playerYaw: 0,
  remainingMeters: 0,
  nextTurnAngleDeg: 0,
};
