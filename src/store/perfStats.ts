/**
 * Mutable performance snapshot updated inside the R3F render loop without
 * triggering React state updates or object allocations per frame.
 */
export interface PerfStatsSnapshot {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  active: boolean;
}

export const perfStats: PerfStatsSnapshot = {
  fps: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textures: 0,
  active: false,
};
