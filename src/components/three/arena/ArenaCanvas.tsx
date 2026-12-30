import { Suspense, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { STREET_WORLD, WORLD_CAMERA } from '@/src/config/streetConfig';
import { ARABIC_TEXT, DEBUG_CONFIG, PALETTE, RENDER_CONFIG } from '@/src/config/gameConfig';
import { TOWN_LAYOUT } from '@/src/config/townLayout';
import { useGameStore } from '@/src/store/gameStore';
import { detectSoftwareGl } from '@/src/components/three/utils/isSoftwareGl';
import { GoldenHourSky } from '@/src/components/three/GoldenHourSky';
import { RoomEnvLight } from '@/src/components/three/RoomEnvLight';
import { NavigationWorldLayer } from '@/src/components/three/world/NavigationWorldLayer';
import { OrderCustomersLayer } from '@/src/components/three/world/OrderCustomersLayer';
import { TownEnvironment } from '@/src/components/three/world/TownEnvironment';
import { ArenaCameraRig } from './ArenaCameraRig';
import { PlayerController } from './PlayerController';
import { VanController } from './VanController';
import { type ArenaRuntimeRefs, createArenaRuntimeRefs } from './arenaTypes';

/**
 * Moves the single directional key light with the active player/van position
 * (snapped to a 2m grid) so crisp shadows follow you everywhere across town.
 */
function FollowShadowLight({
  enableShadows,
  shadowSize,
  runtimeRefs,
}: {
  enableShadows: boolean;
  shadowSize: number;
  runtimeRefs: ArenaRuntimeRefs;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const playerMode = useGameStore((s) => s.playerMode);
  const ext = TOWN_LAYOUT.performance.shadowExtent;

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;
    const focus = playerMode === 'driving' ? runtimeRefs.vanPos : runtimeRefs.manPos;
    const sx = Math.round(focus.x / 2) * 2;
    const sy = Math.round(focus.y / 2) * 2;
    const sz = Math.round(focus.z / 2) * 2;
    light.position.set(sx + 20, sy + 32, sz + 18);
    light.target.position.set(sx, sy, sz);
    light.target.updateMatrixWorld();
  });

  return (
    <directionalLight
      ref={lightRef}
      position={[20, 32, 18]}
      color="#FFD696"
      intensity={2.25}
      castShadow={enableShadows}
      shadow-mapSize-width={shadowSize}
      shadow-mapSize-height={shadowSize}
      shadow-camera-left={-ext}
      shadow-camera-right={ext}
      shadow-camera-top={ext}
      shadow-camera-bottom={-ext}
      shadow-camera-near={2}
      shadow-camera-far={110}
      shadow-bias={-0.0006}
      shadow-normalBias={0.04}
    />
  );
}

export function ArenaCanvas() {
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const isAppHidden = useGameStore((s) => s.isAppHidden);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const mapOpen = useGameStore((s) => s.mapOpen);
  const ordersPanelOpen = useGameStore((s) => s.ordersPanelOpen);
  const pendingPaymentOrderId = useGameStore((s) => s.pendingPaymentOrderId);
  const activeModal = useGameStore((s) => s.activeModal);
  const worldSessionId = useGameStore((s) => s.worldSessionId);
  const [contextLost, setContextLost] = useState(false);

  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const quality = RENDER_CONFIG.qualityPresets[graphicsQuality];

  const pixelRatio = useMemo(() => {
    if (isSoftwareGl) {
      return RENDER_CONFIG.softwarePixelRatio;
    }
    const native = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return Math.min(native, quality.pixelRatioCap, RENDER_CONFIG.maxPixelRatio);
  }, [isSoftwareGl, quality.pixelRatioCap]);

  const enableShadows = quality.shadows && !isSoftwareGl;
  const shadowSize = quality.shadowMapSize;
  const perf = TOWN_LAYOUT.performance;

  const runtimeRefs = useMemo(() => createArenaRuntimeRefs(), [worldSessionId]);

  if (contextLost) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#3A5379] via-[#B97A6A] to-[#F4B66D] p-6 text-center">
        <p className="font-display text-3xl text-[#FFF1D0] title-paint-shadow">
          {ARABIC_TEXT.webglFallbackTitle}
        </p>
        <p className="mt-2 max-w-sm font-body text-sm text-[#FFF1D0]/90">
          {ARABIC_TEXT.webglFallbackBody}
        </p>
      </div>
    );
  }

  return (
    <div className="touch-control-surface fixed inset-0 h-full w-full" aria-hidden="true">
      <Canvas
        key={worldSessionId}
        className="touch-control-surface"
        style={{ touchAction: 'none' }}
        frameloop={isAppHidden ? 'never' : 'always'}
        dpr={pixelRatio}
        shadows={enableShadows ? 'soft' : false}
        camera={{
          fov: WORLD_CAMERA.fov,
          near: WORLD_CAMERA.near,
          far: perf.cameraFar,
          position: [2.5, 3.6, 5.5],
        }}
        gl={{
          antialias: quality.antialias && !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            'webglcontextlost',
            (event) => {
              event.preventDefault();
              setContextLost(true);
            },
            false,
          );
          gl.domElement.addEventListener(
            'webglcontextrestored',
            () => {
              setContextLost(false);
            },
            false,
          );
        }}
      >
        <color attach="background" args={[PALETTE.fogColor]} />
        <fog attach="fog" args={[PALETTE.fogColor, perf.fogNear, perf.fogFar]} />

        <GoldenHourSky />
        <RoomEnvLight />

        <hemisphereLight args={['#B8D0F0', '#C98A52', 0.88]} />
        <FollowShadowLight
          enableShadows={enableShadows}
          shadowSize={shadowSize}
          runtimeRefs={runtimeRefs}
        />

        {quality.enableRimLight && (
          <directionalLight position={[-18, 16, -28]} color="#FFA95C" intensity={0.74} />
        )}

        <Suspense fallback={null}>
          <Physics
            debug={DEBUG_CONFIG.showColliders}
            gravity={[0, STREET_WORLD.gravity, 0]}
            paused={
              worldPaused ||
              mapOpen ||
              ordersPanelOpen ||
              pendingPaymentOrderId !== null ||
              activeModal !== 'none' ||
              isAppHidden
            }
            timeStep={1 / 60}
          >
            <TownEnvironment enableShadows={enableShadows} />
            <VanController enableShadows={enableShadows} runtimeRefs={runtimeRefs} />
            <PlayerController enableShadows={enableShadows} runtimeRefs={runtimeRefs} />
          </Physics>
        </Suspense>

        <OrderCustomersLayer enableShadows={enableShadows} />
        <NavigationWorldLayer runtimeRefs={runtimeRefs} />
        <ArenaCameraRig runtimeRefs={runtimeRefs} />
      </Canvas>
    </div>
  );
}
