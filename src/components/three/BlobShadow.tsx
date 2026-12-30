import { useMemo } from 'react';
import { getBlobShadowResources } from '@/src/components/three/utils/perfGeometry';

interface BlobShadowProps {
  /** Full diameter/width along local X */
  width?: number;
  /** Full diameter/depth along local Z */
  depth?: number;
  y?: number;
}

/**
 * Lightweight shared fake contact shadow plane rendered with zero shadow-map cost.
 * Uses a single cached radial CanvasTexture, PlaneGeometry, and MeshBasicMaterial app-wide.
 */
export function BlobShadow({ width = 1.0, depth = 1.0, y = 0.025 }: BlobShadowProps) {
  const { geometry, material } = useMemo(() => getBlobShadowResources(), []);

  return (
    <mesh
      geometry={geometry}
      material={material}
      position={[0, y, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[width, depth, 1]}
      renderOrder={1}
    />
  );
}
