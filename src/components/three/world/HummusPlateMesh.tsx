import { useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import {
  buildMergedColoredGeometry,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';

interface HummusPlateMeshProps {
  position?: [number, number, number];
  scale?: number;
  castShadow?: boolean;
}

let cachedPlateGeo: THREE.BufferGeometry | null = null;

/** Cached single vertex-colored geometry for a classic hummus plate (11 meshes → 1 draw call!) */
export function getHummusPlateGeometry(): THREE.BufferGeometry | null {
  if (cachedPlateGeo) {
    return cachedPlateGeo;
  }
  cachedPlateGeo = buildMergedColoredGeometry([
    // Ceramic bowl base
    { geo: new THREE.CylinderGeometry(0.21, 0.14, 0.08, 10), color: PALETTE.tahiniCream, position: [0, 0.04, 0] },
    // Paprika rim accent band
    { geo: new THREE.TorusGeometry(0.205, 0.015, 5, 12), color: PALETTE.paprikaRed, position: [0, 0.075, 0], rotation: [Math.PI / 2, 0, 0] },
    // Creamy hummus mound
    { geo: new THREE.SphereGeometry(0.185, 10, 6), color: '#F2D492', position: [0, 0.08, 0], scale: [1, 0.25, 1] },
    // Hummus swirl ridge
    { geo: new THREE.TorusGeometry(0.105, 0.016, 5, 12), color: '#E9C375', position: [0, 0.11, 0], rotation: [Math.PI / 2, 0, 0] },
    // Olive oil golden pool
    { geo: new THREE.CircleGeometry(0.075, 8), color: '#B5A124', position: [0, 0.118, 0], rotation: [-Math.PI / 2, 0, 0] },
    // Whole chickpeas
    { geo: new THREE.SphereGeometry(0.024, 5, 4), color: '#D9A03C', position: [0.025, 0.128, 0.015] },
    { geo: new THREE.SphereGeometry(0.023, 5, 4), color: '#E2AA46', position: [-0.03, 0.128, 0.01] },
    { geo: new THREE.SphereGeometry(0.022, 5, 4), color: '#D9A03C', position: [0.0, 0.13, -0.03] },
    // Paprika sprinkle
    { geo: new THREE.SphereGeometry(0.014, 4, 4), color: PALETTE.paprikaRed, position: [0.11, 0.118, -0.05] },
    { geo: new THREE.SphereGeometry(0.013, 4, 4), color: PALETTE.paprikaRed, position: [-0.1, 0.118, 0.06] },
    // Fresh parsley leaf
    { geo: new THREE.ConeGeometry(0.026, 0.06, 4), color: PALETTE.parsleyGreen, position: [0.055, 0.134, -0.04], rotation: [0.4, 0.3, 0.4] },
  ]);
  return cachedPlateGeo;
}

/**
 * Merged single-draw-call low-poly 3D hummus plate using shared vertex-colored Lambert shading.
 */
export function HummusPlateMesh({
  position = [0, 0, 0],
  scale = 1,
  castShadow = false,
}: HummusPlateMeshProps) {
  const geo = useMemo(() => getHummusPlateGeometry(), []);
  const mat = useMemo(() => getSharedVertexLambertMaterial(), []);

  if (!geo) return null;

  return (
    <mesh
      name="hummus_plate"
      geometry={geo}
      material={mat}
      position={position}
      scale={scale}
      castShadow={castShadow}
    />
  );
}
