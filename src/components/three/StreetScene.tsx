import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import {
  buildMergedColoredGeometry,
  type ColoredGeometryPart,
  getSharedLambertMaterial,
  getSharedVertexLambertMaterial,
} from './utils/perfGeometry';

interface StreetSceneProps {
  enableShadows: boolean;
  enableLampGlowLights?: boolean;
}

interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  trimColor: string;
  awningColor?: string;
  hasWindowGlow?: boolean;
  windowRows: number;
  faceRight?: boolean;
}

const BUILDINGS: BuildingSpec[] = [
  { x: -6.2, z: -1.5, w: 5.2, h: 5.4, d: 6.4, color: PALETTE.sandstoneC, trimColor: PALETTE.parsleyGreen, awningColor: PALETTE.parsleyGreen, hasWindowGlow: true, windowRows: 2, faceRight: true },
  { x: -6.5, z: -8.6, w: 5.6, h: 7.2, d: 6.6, color: PALETTE.sandstoneB, trimColor: PALETTE.paprikaRed, awningColor: PALETTE.paprikaRed, hasWindowGlow: true, windowRows: 3, faceRight: true },
  { x: -6.6, z: -16.2, w: 5.8, h: 6.2, d: 7.0, color: PALETTE.sandstoneA, trimColor: PALETTE.chickpeaGold, awningColor: PALETTE.chickpeaGold, hasWindowGlow: false, windowRows: 2, faceRight: true },
  { x: -6.8, z: -24.5, w: 6.0, h: 8.1, d: 7.6, color: PALETTE.sandstoneC, trimColor: PALETTE.terracotta, windowRows: 3, faceRight: true },
  { x: -6.5, z: 6.0, w: 5.4, h: 6.0, d: 6.4, color: PALETTE.sandstoneA, trimColor: PALETTE.paprikaRed, windowRows: 2, faceRight: true },
  { x: 8.2, z: -5.2, w: 5.4, h: 5.2, d: 6.5, color: PALETTE.sandstoneB, trimColor: PALETTE.parsleyGreen, awningColor: PALETTE.paprikaRed, hasWindowGlow: true, windowRows: 2, faceRight: false },
  { x: 8.4, z: -12.8, w: 5.8, h: 6.8, d: 6.8, color: PALETTE.sandstoneC, trimColor: PALETTE.chickpeaGold, awningColor: PALETTE.parsleyGreen, hasWindowGlow: true, windowRows: 3, faceRight: false },
  { x: 8.6, z: -21.0, w: 6.0, h: 7.6, d: 7.2, color: PALETTE.sandstoneA, trimColor: PALETTE.terracotta, windowRows: 3, faceRight: false },
];

/**
 * Main-menu golden-hour Damascene street merged into 3 draw calls total:
 * 1) Ground & road receiving shadows
 * 2) All buildings, awnings, lamps, olive planters, crates, sidewalks, stripes & hills (vertex-colored Lambert)
 * 3) All warm glowing windows, lamp globes & overhead string bulbs (single unlit/emissive merged mesh)
 * Zero point lights, zero MeshStandardMaterial PBR shaders (~200 draw calls -> 3 draw calls!).
 */
export function StreetScene({ enableShadows }: StreetSceneProps) {
  const { staticGeo, glowGeo } = useMemo(() => {
    const parts: ColoredGeometryPart[] = [];
    const glowParts: ColoredGeometryPart[] = [];

    // Road, sidewalks, curbs & lane stripes
    parts.push(
      { geo: new THREE.BoxGeometry(4.2, 0.18, 56), color: PALETTE.sidewalk, position: [-5.3, 0.09, -8] },
      { geo: new THREE.BoxGeometry(0.24, 0.2, 56), color: PALETTE.curb, position: [-3.22, 0.1, -8] },
      { geo: new THREE.BoxGeometry(4.2, 0.18, 56), color: PALETTE.sidewalk, position: [7.3, 0.09, -8] },
      { geo: new THREE.BoxGeometry(0.24, 0.2, 56), color: PALETTE.curb, position: [5.22, 0.1, -8] },
    );
    for (const z of [-20, -15, -10, -5, 0, 5, 10]) {
      parts.push({ geo: new THREE.PlaneGeometry(0.2, 2.2), color: PALETTE.tahiniCream, position: [1.0, 0.012, z], rotation: [-Math.PI / 2, 0, 0] });
    }

    // All 8 buildings
    for (const spec of BUILDINGS) {
      const faceSign = spec.faceRight ? 1 : -1;
      const frontX = spec.x + (spec.w / 2) * faceSign;
      parts.push(
        { geo: new THREE.BoxGeometry(spec.w, spec.h, spec.d), color: spec.color, position: [spec.x, spec.h / 2, spec.z] },
        { geo: new THREE.BoxGeometry(spec.w + 0.24, 0.32, spec.d + 0.24), color: spec.trimColor, position: [spec.x, spec.h + 0.16, spec.z] },
        { geo: new THREE.CylinderGeometry(0.42, 0.42, 0.85, 8), color: PALETTE.tahiniCreamDark, position: [spec.x - faceSign * 0.9, spec.h + 0.72, spec.z - 0.8] },
      );

      // Door & shop window
      const doorTarget = spec.hasWindowGlow ? glowParts : parts;
      doorTarget.push(
        { geo: new THREE.BoxGeometry(0.1, 2.1, 1.25), color: spec.hasWindowGlow ? '#F6C775' : '#4E3929', position: [frontX + faceSign * 0.04, 1.05, spec.z + 0.6] },
        { geo: new THREE.BoxGeometry(0.1, 1.35, 1.7), color: spec.hasWindowGlow ? '#FFDFA0' : '#3C516C', position: [frontX + faceSign * 0.04, 1.35, spec.z - 1.25] },
      );

      // Striped awning
      if (spec.awningColor) {
        const ax = frontX + faceSign * 0.62;
        parts.push({ geo: new THREE.BoxGeometry(1.38, 0.1, 4.1), color: spec.awningColor, position: [ax, 2.38, spec.z - 0.35], rotation: [0, 0, -faceSign * 0.36] });
        for (const dz of [-1.3, 0, 1.3]) {
          parts.push({ geo: new THREE.BoxGeometry(1.39, 0.105, 0.72), color: PALETTE.tahiniCream, position: [ax, 2.38, spec.z - 0.35 + dz], rotation: [0, 0, -faceSign * 0.36] });
        }
      }

      // Upper story windows + sills
      for (let row = 0; row < Math.max(0, spec.windowRows - 1); row++) {
        [-1.4, 0.35, 1.85].forEach((wz, wi) => {
          const wy = 3.6 + row * 1.9;
          const target = wi === 1 ? glowParts : parts;
          target.push({ geo: new THREE.BoxGeometry(0.1, 1.05, 0.78), color: wi === 1 ? '#FFD894' : '#354963', position: [frontX + faceSign * 0.05, wy, spec.z + wz] });
          parts.push({ geo: new THREE.BoxGeometry(0.24, 0.1, 0.94), color: PALETTE.tahiniCream, position: [frontX + faceSign * 0.15, wy - 0.56, spec.z + wz] });
        });
      }
    }

    // Streetlamps (zero point lights!)
    const lampPositions: [number, number, number][] = [
      [-3.45, 0.18, 2.8],
      [-3.45, 0.18, -7.2],
      [5.45, 0.18, -3.4],
      [5.45, 0.18, -14.2],
    ];
    for (const [lx, ly, lz] of lampPositions) {
      parts.push(
        { geo: new THREE.CylinderGeometry(0.14, 0.22, 0.36, 7), color: PALETTE.nightBlue, position: [lx, ly + 0.18, lz] },
        { geo: new THREE.CylinderGeometry(0.055, 0.08, 3.9, 6), color: PALETTE.nightBlue, position: [lx, ly + 2.2, lz] },
        { geo: new THREE.ConeGeometry(0.28, 0.16, 7), color: PALETTE.nightBlue, position: [lx, ly + 4.48, lz] },
      );
      glowParts.push({ geo: new THREE.SphereGeometry(0.22, 7, 6), color: PALETTE.warmBulb, position: [lx, ly + 4.28, lz] });
    }

    // Potted olive trees
    const planters: [number, number, number, number][] = [
      [-3.75, 0.18, -2.5, 1.08],
      [-3.75, 0.18, -11.5, 0.95],
      [5.6, 0.18, -8.5, 1.05],
    ];
    for (const [px, py, pz, s] of planters) {
      parts.push(
        { geo: new THREE.CylinderGeometry(0.38 * s, 0.28 * s, 0.68 * s, 7), color: PALETTE.terracotta, position: [px, py + 0.34 * s, pz] },
        { geo: new THREE.CylinderGeometry(0.075 * s, 0.11 * s, 1.1 * s, 5), color: '#6D4C34', position: [px, py + 1.15 * s, pz] },
        { geo: new THREE.DodecahedronGeometry(0.62 * s, 0), color: PALETTE.oliveLeaf, position: [px, py + 1.95 * s, pz] },
        { geo: new THREE.DodecahedronGeometry(0.42 * s, 0), color: PALETTE.parsleyGreen, position: [px + 0.36 * s, py + 1.78 * s, pz + 0.22 * s] },
        { geo: new THREE.DodecahedronGeometry(0.38 * s, 0), color: '#648B4E', position: [px - 0.32 * s, py + 1.82 * s, pz - 0.18 * s] },
      );
    }

    // Chickpea crates
    parts.push(
      { geo: new THREE.BoxGeometry(0.62, 0.48, 0.62), color: '#B57A42', position: [-3.7, 0.42, 0.6] },
      { geo: new THREE.BoxGeometry(0.5, 0.4, 0.5), color: PALETTE.chickpeaGoldDark, position: [-3.28, 0.38, 1.16], rotation: [0, 0.32, 0] },
      { geo: new THREE.BoxGeometry(0.42, 0.32, 0.42), color: '#C88D52', position: [-3.78, 0.82, 0.64], rotation: [0, -0.25, 0] },
    );

    // Festive overhead golden string bulbs
    for (const [z, y] of [[-2.5, 4.8], [-9.5, 5.1], [-16.5, 5.4]] as [number, number][]) {
      for (let i = 0; i <= 9; i++) {
        const t = i / 9;
        const x = -3.6 + 9.0 * t;
        const sag = Math.sin(t * Math.PI) * 0.62;
        glowParts.push({ geo: new THREE.SphereGeometry(0.075, 5, 4), color: '#FFF0BF', position: [x, y - sag, z] });
      }
    }

    // Distant warm low-poly hill silhouettes
    parts.push(
      { geo: new THREE.DodecahedronGeometry(10, 0), color: '#CE9164', position: [-12, -1.5, -42], scale: [2.4, 1.0, 1.1] },
      { geo: new THREE.DodecahedronGeometry(12, 0), color: '#C48259', position: [8, -2.0, -48], scale: [2.8, 1.15, 1.2] },
      { geo: new THREE.DodecahedronGeometry(10, 0), color: '#D59A6B', position: [28, -2.5, -38], scale: [2.0, 0.9, 1.0] },
    );

    return {
      staticGeo: buildMergedColoredGeometry(parts),
      glowGeo: buildMergedColoredGeometry(glowParts),
    };
  }, []);

  const sharedVertexMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
      }),
    [],
  );
  const groundMat = useMemo(() => getSharedLambertMaterial('#C89F74'), []);
  const asphaltMat = useMemo(() => getSharedLambertMaterial(PALETTE.asphalt), []);

  useEffect(() => {
    return () => {
      staticGeo?.dispose();
      glowGeo?.dispose();
      glowMat.dispose();
    };
  }, [staticGeo, glowGeo, glowMat]);

  return (
    <group name="golden_hour_street">
      {/* Ground base */}
      <mesh position={[0, -0.04, -10]} rotation={[-Math.PI / 2, 0, 0]} material={groundMat} receiveShadow={enableShadows}>
        <planeGeometry args={[110, 110]} />
      </mesh>
      {/* Main asphalt street */}
      <mesh position={[1.0, 0.0, -8]} rotation={[-Math.PI / 2, 0, 0]} material={asphaltMat} receiveShadow={enableShadows}>
        <planeGeometry args={[8.6, 56]} />
      </mesh>
      {/* Merged static town architecture, lamps, planters & hills (1 draw call) */}
      {staticGeo && (
        <mesh
          geometry={staticGeo}
          material={sharedVertexMat}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        />
      )}
      {/* Merged warm emissive windows, lamp globes & string lights (1 draw call) */}
      {glowGeo && <mesh geometry={glowGeo} material={glowMat} />}
    </group>
  );
}
