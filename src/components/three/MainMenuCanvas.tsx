import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { MODEL_PATHS } from '@/src/config/assets';
import {
  ARABIC_TEXT,
  CAMERA_CONFIG,
  MODEL_TUNING,
  PALETTE,
  RENDER_CONFIG,
} from '@/src/config/gameConfig';
import { useGameStore } from '@/src/store/gameStore';
import { detectSoftwareGl } from './utils/isSoftwareGl';
import { BlobShadow } from './BlobShadow';
import { GlbModel } from './GlbModel';
import { GoldenHourSky } from './GoldenHourSky';
import { MenuCameraRig } from './MenuCameraRig';
import { ModelErrorBoundary } from './ModelErrorBoundary';
import { PerfStatsProbe } from './PerfStatsProbe';
import { PlaceholderMan } from './PlaceholderMan';
import { PlaceholderVan } from './PlaceholderVan';
import { StreetScene } from './StreetScene';

function HeroAssets({ enableShadows }: { enableShadows: boolean }) {
  const setModelStatus = useGameStore((s) => s.setModelStatus);

  const handleVanLoaded = useCallback(() => setModelStatus('van', 'loaded'), [setModelStatus]);
  const handleVanFallback = useCallback(() => setModelStatus('van', 'fallback'), [setModelStatus]);

  return (
    <>
      <group
        position={MODEL_TUNING.van.position}
        rotation={[0, MODEL_TUNING.van.rotationY, 0]}
      >
        {!enableShadows && <BlobShadow width={2.9} depth={5.1} y={0.025} />}
        <ModelErrorBoundary
          onError={handleVanFallback}
          fallback={<PlaceholderVan enableShadows={enableShadows} />}
        >
          <Suspense fallback={<PlaceholderVan enableShadows={enableShadows} />}>
            <GlbModel
              url={MODEL_PATHS.van}
              targetMaxSize={MODEL_TUNING.van.targetMaxSize}
              enableShadows={enableShadows}
              onLoaded={handleVanLoaded}
            />
          </Suspense>
        </ModelErrorBoundary>
      </group>

      <group
        position={MODEL_TUNING.man.position}
        rotation={[0, MODEL_TUNING.man.rotationY, 0]}
      >
        <PlaceholderMan enableShadows={enableShadows} waveOnIdle />
      </group>
    </>
  );
}

export function MainMenuCanvas() {
  const graphicsQuality = useGameStore((s) => s.settings.graphicsQuality);
  const isAppHidden = useGameStore((s) => s.isAppHidden);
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

  useEffect(() => {
    return () => {
      setContextLost(false);
    };
  }, []);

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
        frameloop={isAppHidden ? 'never' : 'always'}
        dpr={pixelRatio}
        shadows={enableShadows ? 'soft' : false}
        camera={{
          fov: CAMERA_CONFIG.fov,
          near: CAMERA_CONFIG.near,
          far: CAMERA_CONFIG.far,
          position: CAMERA_CONFIG.basePosition,
        }}
        gl={{
          antialias: quality.antialias && !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          outputColorSpace: THREE.SRGBColorSpace,
        }}
        onCreated={({ gl }) => {
          const domElement = gl.domElement;
          domElement.addEventListener(
            'webglcontextlost',
            (event) => {
              event.preventDefault();
              setContextLost(true);
            },
            false,
          );
          domElement.addEventListener(
            'webglcontextrestored',
            () => {
              setContextLost(false);
            },
            false,
          );
        }}
      >
        <color attach="background" args={[PALETTE.fogColor]} />
        <fog attach="fog" args={[PALETTE.fogColor, 20, 62]} />

        <GoldenHourSky />

        {/* Cool sky / warm ground fill + single directional key sun light */}
        <hemisphereLight args={['#B8D0F0', '#C98A52', 0.95]} />
        <directionalLight
          position={[-7.5, 9.5, 6.2]}
          color="#FFD696"
          intensity={2.35}
          castShadow={enableShadows}
          shadow-mapSize-width={shadowSize}
          shadow-mapSize-height={shadowSize}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={11}
          shadow-camera-bottom={-11}
          shadow-camera-near={1}
          shadow-camera-far={34}
          shadow-bias={-0.0005}
          shadow-normalBias={0.025}
        />

        <StreetScene enableShadows={enableShadows} />
        <HeroAssets enableShadows={enableShadows} />
        <MenuCameraRig />
        <PerfStatsProbe />
      </Canvas>
    </div>
  );
}
