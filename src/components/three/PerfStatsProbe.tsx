import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DEBUG_CONFIG } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { perfStats } from '@/src/store/perfStats';

/**
 * Lightweight probe mounted inside `<Canvas>` that samples WebGL renderer stats
 * and smoothed FPS into `perfStats` with zero per-frame React updates.
 */
export function PerfStatsProbe() {
  const { gl } = useThree();
  const showSetting = useGameStore((s) => s.settings.showPerfOverlay);
  const enabled = DEBUG_CONFIG.showPerfOverlay || showSetting;

  const frameCountRef = useRef(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    perfStats.active = enabled;
    if (!enabled) {
      perfStats.fps = 0;
    }
    return () => {
      perfStats.active = false;
    };
  }, [enabled]);

  useFrame((_, delta) => {
    if (!enabled) {
      return;
    }
    frameCountRef.current += 1;
    elapsedRef.current += delta;

    // Sample renderer counters ~4 times per second
    if (elapsedRef.current >= 0.25) {
      const fps = frameCountRef.current / Math.max(0.001, elapsedRef.current);
      perfStats.fps = Math.round(fps);
      perfStats.drawCalls = gl.info.render.calls;
      perfStats.triangles = gl.info.render.triangles;
      perfStats.geometries = gl.info.memory.geometries;
      perfStats.textures = gl.info.memory.textures;
      frameCountRef.current = 0;
      elapsedRef.current = 0;
    }
  });

  return null;
}
