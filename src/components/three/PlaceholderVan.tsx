import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { BlobShadow } from './BlobShadow';
import {
  buildMergedColoredGeometry,
  getSharedVertexLambertMaterial,
} from './utils/perfGeometry';

interface PlaceholderVanProps {
  enableShadows?: boolean;
}

const WHEEL_RADIUS = 0.34;
const WHEEL_WIDTH = 0.24;

let cachedVanGeos: { chassis: THREE.BufferGeometry | null; body: THREE.BufferGeometry | null } | null = null;

function getVanGeos() {
  if (cachedVanGeos) {
    return cachedVanGeos;
  }

  const chassisParts = [
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 1.66, 7), color: '#222732', position: [0, WHEEL_RADIUS, 1.15] as [number, number, number], rotation: [0, 0, Math.PI / 2] as [number, number, number] },
    { geo: new THREE.CylinderGeometry(0.06, 0.06, 1.66, 7), color: '#222732', position: [0, WHEEL_RADIUS, -1.18] as [number, number, number], rotation: [0, 0, Math.PI / 2] as [number, number, number] },
  ];
  const wheels: [number, number, number][] = [
    [-0.88, WHEEL_RADIUS, 1.15],
    [0.88, WHEEL_RADIUS, 1.15],
    [-0.88, WHEEL_RADIUS, -1.18],
    [0.88, WHEEL_RADIUS, -1.18],
  ];
  for (const [x, y, z] of wheels) {
    const out = x > 0 ? 1 : -1;
    chassisParts.push(
      { geo: new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 12), color: '#252830', position: [x, y, z], rotation: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.19, 0.19, 0.05, 10), color: PALETTE.tahiniCream, position: [x + out * 0.11, y, z], rotation: [0, 0, Math.PI / 2] },
      { geo: new THREE.CylinderGeometry(0.075, 0.075, 0.04, 8), color: PALETTE.paprikaRed, position: [x + out * 0.138, y, z], rotation: [0, 0, Math.PI / 2] },
    );
  }

  const bodyParts = [
    { geo: new THREE.BoxGeometry(1.66, 0.22, 3.92), color: PALETTE.nightBlue, position: [0, 0.44, 0] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.82, 0.72, 4.18), color: PALETTE.chickpeaGold, position: [0, 0.88, -0.04] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.85, 0.14, 4.2), color: PALETTE.parsleyGreen, position: [0, 1.24, -0.04] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.76, 0.86, 3.74), color: PALETTE.tahiniCream, position: [0, 1.72, -0.22] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.72, 0.56, 0.62), color: PALETTE.tahiniCream, position: [0, 1.46, 1.8] as [number, number, number], rotation: [0.42, 0, 0] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.66, 0.16, 3.58), color: PALETTE.paprikaRed, position: [0, 2.2, -0.2] as [number, number, number] },
    // Windows
    { geo: new THREE.BoxGeometry(1.5, 0.56, 0.08), color: '#355070', position: [0, 1.76, 1.66] as [number, number, number], rotation: [-0.14, 0, 0] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.04, 0.5, 0.86), color: '#355070', position: [0.89, 1.74, 1.05] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.04, 0.5, 0.86), color: '#355070', position: [-0.89, 1.74, 1.05] as [number, number, number] },
    // Serving hatch & awning
    { geo: new THREE.BoxGeometry(0.04, 0.6, 1.6), color: PALETTE.nightBlue, position: [0.92, 1.72, -0.42] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.02, 0.48, 1.44), color: '#FFD584', position: [0.935, 1.72, -0.42] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.62, 0.06, 1.72), color: PALETTE.paprikaRed, position: [1.18, 2.04, -0.42] as [number, number, number], rotation: [0, 0, -0.45] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.62, 0.065, 0.44), color: PALETTE.tahiniCream, position: [1.18, 2.05, -0.42] as [number, number, number], rotation: [0, 0, -0.45] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.28, 0.06, 1.66), color: '#A46B39', position: [1.05, 1.4, -0.42] as [number, number, number] },
    // Bumpers & grille
    { geo: new THREE.BoxGeometry(1.92, 0.24, 0.22), color: PALETTE.paprikaRed, position: [0, 0.56, 2.13] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.9, 0.22, 0.18), color: PALETTE.paprikaRed, position: [0, 0.56, -2.18] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.96, 0.34, 0.06), color: PALETTE.nightBlue, position: [0, 0.9, 2.07] as [number, number, number] },
    // Headlights & taillights
    { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), color: PALETTE.nightBlue, position: [-0.64, 0.92, 2.06] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.03, 10), color: '#FFF6D6', position: [-0.64, 0.92, 2.092] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10), color: PALETTE.nightBlue, position: [0.64, 0.92, 2.06] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.03, 10), color: '#FFF6D6', position: [0.64, 0.92, 2.092] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.24, 0.14, 0.06), color: PALETTE.paprikaRed, position: [-0.7, 0.96, -2.14] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.24, 0.14, 0.06), color: PALETTE.paprikaRed, position: [0.7, 0.96, -2.14] as [number, number, number] },
    // Mirrors & roof rack
    { geo: new THREE.BoxGeometry(0.16, 0.05, 0.05), color: PALETTE.nightBlue, position: [-0.98, 1.62, 1.4] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.08, 0.24, 0.14), color: PALETTE.paprikaRed, position: [-1.06, 1.62, 1.4] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.16, 0.05, 0.05), color: PALETTE.nightBlue, position: [0.98, 1.62, 1.4] as [number, number, number] },
    { geo: new THREE.BoxGeometry(0.08, 0.24, 0.14), color: PALETTE.paprikaRed, position: [1.06, 1.62, 1.4] as [number, number, number] },
    { geo: new THREE.BoxGeometry(1.28, 0.06, 1.75), color: PALETTE.nightBlue, position: [0, 2.34, -0.35] as [number, number, number] },
    // Roof Hummus Bowl mascot
    { geo: new THREE.CylinderGeometry(0.62, 0.42, 0.44, 12), color: PALETTE.terracotta, position: [0, 2.62, -0.35] as [number, number, number] },
    { geo: new THREE.TorusGeometry(0.6, 0.055, 6, 14), color: PALETTE.tahiniCream, position: [0, 2.82, -0.35] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.SphereGeometry(0.56, 10, 7), color: '#F2D492', position: [0, 2.81, -0.35] as [number, number, number], scale: [1, 0.3, 1] as [number, number, number] },
    { geo: new THREE.TorusGeometry(0.24, 0.045, 5, 10), color: '#B9A62A', position: [0, 2.95, -0.35] as [number, number, number], rotation: [Math.PI / 2, 0, 0] as [number, number, number] },
    { geo: new THREE.SphereGeometry(0.065, 6, 5), color: '#D9A03C', position: [0.06, 2.97, -0.32] as [number, number, number] },
    { geo: new THREE.SphereGeometry(0.065, 6, 5), color: '#D9A03C', position: [-0.07, 2.97, -0.3] as [number, number, number] },
    { geo: new THREE.ConeGeometry(0.1, 0.24, 4), color: PALETTE.parsleyGreen, position: [0.16, 2.98, -0.49] as [number, number, number], rotation: [0.4, 0.5, 0.3] as [number, number, number] },
  ];

  cachedVanGeos = {
    chassis: buildMergedColoredGeometry(chassisParts),
    body: buildMergedColoredGeometry(bodyParts),
  };
  return cachedVanGeos;
}

/**
 * Fallback procedural van merged into 2 vertex-colored Lambert draw calls + shared BlobShadow.
 */
export function PlaceholderVan({ enableShadows = true }: PlaceholderVanProps) {
  const bodyRef = useRef<THREE.Mesh>(null);
  const geos = useMemo(() => getVanGeos(), []);
  const sharedMat = useMemo(() => getSharedVertexLambertMaterial(), []);

  useFrame((state) => {
    if (!bodyRef.current) return;
    const t = state.clock.getElapsedTime();
    bodyRef.current.position.y = Math.sin(t * 7.5) * 0.008;
    bodyRef.current.rotation.z = Math.sin(t * 3.7) * 0.003;
  });

  return (
    <group name="placeholder_van">
      <BlobShadow width={2.9} depth={5.1} y={0.02} />
      {geos.chassis && (
        <mesh geometry={geos.chassis} material={sharedMat} castShadow={enableShadows} receiveShadow={enableShadows} />
      )}
      {geos.body && (
        <mesh ref={bodyRef} geometry={geos.body} material={sharedMat} castShadow={enableShadows} receiveShadow={enableShadows} />
      )}
    </group>
  );
}
