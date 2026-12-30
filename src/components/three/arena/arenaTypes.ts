import { WORLD_MODELS } from '@/src/config/streetConfig';

/**
 * Shared mutable refs read inside R3F `useFrame` loops for zero-GC,
 * zero-re-render communication between player, van, and camera controllers.
 */
export interface ArenaRuntimeRefs {
  manPos: { x: number; y: number; z: number };
  manYaw: number;
  manMoving: boolean;

  vanPos: { x: number; y: number; z: number };
  vanYaw: number;
  vanPitch: number;
  vanSpeed: number;

  camForward: { x: number; z: number };
  camRight: { x: number; z: number };

  /** Optional one-shot teleport position set when exiting the van */
  pendingManSpawn: { x: number; y: number; z: number; yaw: number } | null;
}

export function createArenaRuntimeRefs(): ArenaRuntimeRefs {
  return {
    manPos: {
      x: WORLD_MODELS.man.spawnPosition[0],
      y: WORLD_MODELS.man.spawnPosition[1],
      z: WORLD_MODELS.man.spawnPosition[2],
    },
    manYaw: WORLD_MODELS.man.spawnYaw,
    manMoving: false,

    vanPos: {
      x: WORLD_MODELS.van.spawnPosition[0],
      y: WORLD_MODELS.van.spawnPosition[1],
      z: WORLD_MODELS.van.spawnPosition[2],
    },
    vanYaw: WORLD_MODELS.van.spawnYaw,
    vanPitch: 0,
    vanSpeed: 0,

    camForward: { x: 0, z: 1 },
    camRight: { x: -1, z: 0 },

    pendingManSpawn: null,
  };
}

export function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  const diff = shortestAngleDelta(current, target);
  const t = 1 - Math.exp(-lambda * dt);
  return current + diff * t;
}
