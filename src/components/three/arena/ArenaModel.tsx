import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { WORLD_MODELS } from '@/src/config/streetConfig';
import { normalizeModel } from '@/src/components/three/utils/normalizeModel';

interface ArenaVanModelProps {
  url: string;
  enableShadows: boolean;
}

/**
 * Loads `van.glb`, normalizes bounding box, applies `forwardRotationY`,
 * and intentionally skips auto-playing the panel/door open animations.
 */
export function ArenaVanModel({ url, enableShadows }: ArenaVanModelProps) {
  const gltf = useGLTF(url);

  const normalizedScene = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    return normalizeModel(cloned, WORLD_MODELS.van.targetMaxSize, enableShadows);
  }, [gltf.scene, enableShadows]);

  return (
    <group rotation={[0, WORLD_MODELS.van.forwardRotationY, 0]}>
      <primitive object={normalizedScene} />
    </group>
  );
}

interface ArenaManModelProps {
  url: string;
  enableShadows: boolean;
  isMovingRef: { readonly manMoving: boolean };
  carryingCount: number;
}

/**
 * Loads `man.glb` using `SkeletonUtils.clone` so SkinnedMesh bones remain valid.
 * Plays mapped `Take 001` walk clip when moving (and fades out when idle with gentle breathing).
 * If a future `man.glb` adds `idle` or `carry` clips, they crossfade automatically.
 */
export function ArenaManModel({
  url,
  enableShadows,
  isMovingRef,
  carryingCount,
}: ArenaManModelProps) {
  const gltf = useGLTF(url);
  const animRootRef = useRef<THREE.Group>(null);
  const activeClipKeyRef = useRef<'idle' | 'walk' | 'carry' | null>(null);
  const phaseRef = useRef(0);

  const normalizedScene = useMemo(() => {
    // SkeletonUtils.clone preserves SkinnedMesh bone bindings for rigged GLB characters
    const cloned = cloneSkeleton(gltf.scene);
    return normalizeModel(cloned, WORLD_MODELS.man.targetMaxSize, enableShadows);
  }, [gltf.scene, enableShadows]);

  const { actions, names } = useAnimations(gltf.animations, normalizedScene);

  const resolvedClips = useMemo(() => {
    const cfg = WORLD_MODELS.man.animations;
    const findClip = (explicit: string | null, pattern: RegExp): string | null => {
      if (explicit && names.includes(explicit)) {
        return explicit;
      }
      return names.find((name) => pattern.test(name)) ?? null;
    };
    return {
      idle: findClip(cfg.idle, cfg.idleFallbackPattern),
      walk: findClip(cfg.walk, cfg.walkFallbackPattern),
      carry: findClip(cfg.carry, cfg.carryFallbackPattern),
    };
  }, [names]);

  const hasWalkClip = Boolean(resolvedClips.walk);

  useEffect(() => {
    activeClipKeyRef.current = null;
    return () => {
      Object.values(actions).forEach((action) => action?.stop());
    };
  }, [actions]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const moving = isMovingRef.manMoving;
    const carrying = carryingCount > 0;
    const fade = WORLD_MODELS.man.animations.crossfadeDuration;

    // 1. Crossfade between real GLB clips (Take 001 walk, optional idle / carry)
    let desiredKey: 'idle' | 'walk' | 'carry' | null = null;
    if (carrying && resolvedClips.carry && !moving) {
      desiredKey = 'carry';
    } else if (moving && resolvedClips.walk) {
      desiredKey = 'walk';
    } else if (resolvedClips.idle) {
      desiredKey = 'idle';
    }

    if (desiredKey !== activeClipKeyRef.current) {
      const prevClipName =
        activeClipKeyRef.current === 'walk'
          ? resolvedClips.walk
          : activeClipKeyRef.current === 'carry'
            ? resolvedClips.carry
            : resolvedClips.idle;
      const nextClipName =
        desiredKey === 'walk'
          ? resolvedClips.walk
          : desiredKey === 'carry'
            ? resolvedClips.carry
            : resolvedClips.idle;

      if (prevClipName && actions[prevClipName]) {
        actions[prevClipName]?.fadeOut(fade);
      }
      if (nextClipName && actions[nextClipName]) {
        actions[nextClipName]?.reset().fadeIn(fade).play();
      }
      activeClipKeyRef.current = desiredKey;
    }

    // 2. Subtle idle breathing (and light walk bob only if no walk clip exists)
    if (animRootRef.current) {
      const cfg = WORLD_MODELS.man.proceduralMotion;
      if (moving && !hasWalkClip) {
        phaseRef.current += dt * cfg.walkBobFreq;
        const targetY = Math.abs(Math.sin(phaseRef.current)) * cfg.walkBobHeight;
        const targetRoll = Math.sin(phaseRef.current) * cfg.walkSwayRoll;
        const alpha = 1 - Math.exp(-12 * dt);
        animRootRef.current.position.y += (targetY - animRootRef.current.position.y) * alpha;
        animRootRef.current.rotation.z += (targetRoll - animRootRef.current.rotation.z) * alpha;
        animRootRef.current.scale.y += (1 - animRootRef.current.scale.y) * alpha;
      } else if (!moving && !resolvedClips.idle) {
        const breath = Math.sin(state.clock.getElapsedTime() * cfg.idleBreathFreq);
        const targetScaleY = 1 + breath * cfg.idleBreathScale;
        const alpha = 1 - Math.exp(-10 * dt);
        animRootRef.current.position.y += (0 - animRootRef.current.position.y) * alpha;
        animRootRef.current.rotation.z += (0 - animRootRef.current.rotation.z) * alpha;
        animRootRef.current.scale.y += (targetScaleY - animRootRef.current.scale.y) * alpha;
      } else {
        const alpha = 1 - Math.exp(-10 * dt);
        animRootRef.current.position.y += (0 - animRootRef.current.position.y) * alpha;
        animRootRef.current.rotation.z += (0 - animRootRef.current.rotation.z) * alpha;
        animRootRef.current.scale.y += (1 - animRootRef.current.scale.y) * alpha;
      }
    }
  });

  return (
    <group ref={animRootRef}>
      <group rotation={[0, WORLD_MODELS.man.forwardRotationY, 0]}>
        <primitive object={normalizedScene} />
      </group>
    </group>
  );
}
