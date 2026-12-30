import { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { STREET_WORLD, WORLD_CAMERA } from '@/src/config/streetConfig';
import { ARABIC_TEXT, PALETTE, RENDER_CONFIG } from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { detectSoftwareGl } from '@/src/components/three/utils/isSoftwareGl';
import { GoldenHourSky } from '@/src/components/three/GoldenHourSky';
import { RoomEnvLight } from '@/src/components/three/RoomEnvLight';
import { SyrianStreetEnvironment } from '@/src/components/three/world/SyrianStreetEnvironment';
import { ArenaCameraRig } from './ArenaCameraRig';
import { PlayerController } from './PlayerController';
import { VanController } from './VanController';
import { createArenaRuntimeRefs } from './arenaTypes';

export function ArenaCanvas() {
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const isAppHidden = useGameStore((s) => s.isAppHidden);
  const worldPaused = useGameStore((s) => s.worldPaused);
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
    <div className="fixed inset-0 h-full w-full" aria-hidden="true">
      <Canvas
        key={worldSessionId}
        frameloop={isAppHidden ? 'never' : 'always'}
        dpr={pixelRatio}
        shadows={enableShadows ? 'soft' : false}
        camera={{
          fov: WORLD_CAMERA.fov,
          near: WORLD_CAMERA.near,
          far: WORLD_CAMERA.far,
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
        <fog attach="fog" args={[PALETTE.fogColor, 42, 128]} />

        <GoldenHourSky />
        <RoomEnvLight />

        <hemisphereLight args={['#B8D0F0', '#C98A52', 0.88]} />
        <directionalLight
          position={[18, 28, 18]}
          color="#FFD696"
          intensity={2.25}
          castShadow={enableShadows}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-left={-36}
          shadow-camera-right={36}
          shadow-camera-top={36}
          shadow-camera-bottom={-36}
          shadow-camera-near={2}
          shadow-camera-far={95}
          shadow-bias={-0.0005}
          shadow-normalBias={0.03}
        />

        {quality.enableRimLight && (
          <directionalLight position={[-14, 12, -24]} color="#FFA95C" intensity={0.78} />
        )}

        <Suspense fallback={null}>
          <Physics
            gravity={[0, STREET_WORLD.gravity, 0]}
            paused={worldPaused || isAppHidden}
            timeStep={1 / 60}
          >
            <SyrianStreetEnvironment enableShadows={enableShadows} />
            <VanController enableShadows={enableShadows} runtimeRefs={runtimeRefs} />
            <PlayerController enableShadows={enableShadows} runtimeRefs={runtimeRefs} />
          </Physics>
        </Suspense>

        <ArenaCameraRig runtimeRefs={runtimeRefs} />
      </Canvas>
    </div>
  );
}
