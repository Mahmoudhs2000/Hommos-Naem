import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import type * as THREE from 'three';
import { WORLD_MODELS } from '@/src/config/streetConfig';
import { normalizeModel } from '@/src/components/three/utils/normalizeModel';

interface ArenaVanModelProps {
  url: string;
  enableShadows: boolean;
}

/**
 * Loads `van.glb`, normalizes bounding box, applies `forwardRotationY`,
 * converts PBR materials to lightweight Lambert shading for mobile WebView,
 * and intentionally skips auto-playing the panel/door open animations.
 */
export function ArenaVanModel({ url, enableShadows }: ArenaVanModelProps) {
  const gltf = useGLTF(url);

  const { normalizedScene, createdMaterials } = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    const created: THREE.Material[] = [];
    normalizeModel(cloned, WORLD_MODELS.van.targetMaxSize, enableShadows, {
      convertToLambert: true,
      createdMaterialsOut: created,
    });
    return { normalizedScene: cloned, createdMaterials: created };
  }, [gltf.scene, enableShadows]);

  useEffect(() => {
    return () => {
      createdMaterials.forEach((m) => m.dispose());
    };
  }, [createdMaterials]);

  return (
    <group rotation={[0, WORLD_MODELS.van.forwardRotationY, 0]}>
      <primitive object={normalizedScene} />
    </group>
  );
}
