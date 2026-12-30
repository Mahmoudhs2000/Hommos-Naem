import { useEffect, useState } from 'react';
import { DEBUG_CONFIG } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { perfStats } from '@/src/store/perfStats';

interface DisplayStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

/**
 * Toggleable performance debug overlay displaying FPS, draw calls, triangles,
 * geometries, and textures. Polls `perfStats` at 2.5 Hz (zero per-frame renders).
 */
export function PerfDebugOverlay() {
  const showSetting = useGameStore((s) => s.settings.showPerfOverlay);
  const enabled = DEBUG_CONFIG.showPerfOverlay || showSetting;

  const [stats, setStats] = useState<DisplayStats>({
    fps: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  });

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const read = () => {
      setStats({
        fps: perfStats.fps,
        drawCalls: perfStats.drawCalls,
        triangles: perfStats.triangles,
        geometries: perfStats.geometries,
        textures: perfStats.textures,
      });
    };
    read();
    const id = window.setInterval(read, 400);
    return () => window.clearInterval(id);
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  const trisK = (stats.triangles / 1000).toFixed(1);
  const callsWarn = stats.drawCalls > 150;
  const trisWarn = stats.triangles > 200_000;

  return (
    <div
      dir="ltr"
      className="pointer-events-none fixed left-2 top-2 z-[60] rounded-lg border border-white/20 bg-[#131B2E]/85 px-2.5 py-1.5 font-mono text-[11px] leading-tight text-[#FFF1D0] shadow-md"
    >
      <div className="flex gap-3">
        <span>
          FPS: <strong className={stats.fps < 30 ? 'text-[#FF7A59]' : 'text-[#8CE99A]'}>{stats.fps}</strong>
        </span>
        <span>
          Calls: <strong className={callsWarn ? 'text-[#FF7A59]' : 'text-[#FFE066]'}>{stats.drawCalls}</strong>
        </span>
      </div>
      <div className="flex gap-3">
        <span>
          Tris: <strong className={trisWarn ? 'text-[#FF7A59]' : 'text-[#FFE066]'}>{trisK}k</strong>
        </span>
        <span>Geo: {stats.geometries}</span>
        <span>Tex: {stats.textures}</span>
      </div>
    </div>
  );
}
