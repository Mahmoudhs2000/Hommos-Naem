import { useEffect, useMemo } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODEL_PATHS } from '@/src/config/assets';
import { normalizeModel } from './utils/normalizeModel';

// Preload van.glb as soon as the module is imported so LoadingScreen tracks real progress.
useGLTF.preload(MODEL_PATHS.van);

interface GlbModelProps {
  url: string;
  targetMaxSize: number;
  playIdleAnimation?: boolean;
  enableShadows?: boolean;
  onLoaded?: () => void;
}

export function GlbModel({
  url,
  targetMaxSize,
  playIdleAnimation = false,
  enableShadows = true,
  onLoaded,
}: GlbModelProps) {
  const gltf = useGLTF(url);

  const { normalizedScene, createdMaterials } = useMemo(() => {
    const cloned = cloneSkeleton(gltf.scene);
    const created: THREE.Material[] = [];
    normalizeModel(cloned, targetMaxSize, enableShadows, {
      convertToLambert: true,
      createdMaterialsOut: created,
    });
    return { normalizedScene: cloned, createdMaterials: created };
  }, [gltf.scene, targetMaxSize, enableShadows]);

  useEffect(() => {
    return () => {
      createdMaterials.forEach((m) => m.dispose());
    };
  }, [createdMaterials]);

  const { actions, names } = useAnimations(gltf.animations, normalizedScene);

  useEffect(() => {
    onLoaded?.();
  }, [onLoaded]);

  useEffect(() => {
    if (!playIdleAnimation || names.length === 0) {
      return;
    }
    const idleName =
      names.find((name) => /idle/i.test(name)) ?? names[0];
    const action = actions[idleName];
    if (action) {
      action.reset().fadeIn(0.25).play();
      return () => {
        action.fadeOut(0.2);
      };
    }
  }, [actions, names, playIdleAnimation]);

  return <primitive object={normalizedScene} />;
}
