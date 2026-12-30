import { useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { type LandmarkType, type ResidentialNeighborhoodConfig, TOWN_LAYOUT } from '@/src/config/townLayout';
import { buildPlazaArcWalls, finalizeInstancedMesh, seeded } from './townMath';

interface NeighborhoodZoneProps {
  config: ResidentialNeighborhoodConfig;
  enableShadows: boolean;
  registerZoneGroup: (id: string, group: THREE.Group | null) => void;
}

interface ApartmentData {
  x: number;
  z: number;
  w: number; // along X
  h: number;
  d: number; // along Z
  side: -1 | 1; // -1 = North of road (-Z), +1 = South of road (+Z)
  color: string;
  shutterColor: string;
  hasBalcony: boolean;
  hasAC: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function NeighborhoodLandmark({
  type,
  accentColor,
  fountainRadius,
  enableShadows,
}: {
  type: LandmarkType;
  accentColor: string;
  fountainRadius: number;
  enableShadows: boolean;
}) {
  if (type === 'clock_tower') {
    return (
      <group>
        {/* Stone octagonal base */}
        <mesh position={[0, 0.75, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <cylinderGeometry args={[fountainRadius, fountainRadius + 0.2, 1.5, 8]} />
          <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.86} />
        </mesh>
        {/* Tower shaft */}
        <mesh position={[0, 6.2, 0]} castShadow={enableShadows}>
          <boxGeometry args={[2.5, 9.6, 2.5]} />
          <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.84} />
        </mesh>
        {/* Accent stone band */}
        <mesh position={[0, 9.5, 0]}>
          <boxGeometry args={[2.8, 0.5, 2.8]} />
          <meshStandardMaterial color={accentColor} roughness={0.78} />
        </mesh>
        {/* Clock faces on all 4 sides */}
        {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((ry, i) => (
          <mesh
            key={i}
            position={[Math.sin(ry) * 1.3, 10.6, Math.cos(ry) * 1.3]}
            rotation={[0, ry, 0]}
          >
            <circleGeometry args={[0.78, 12]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.4} emissive="#FFE199" emissiveIntensity={0.25} />
          </mesh>
        ))}
        {/* Clock tower upper crown */}
        <mesh position={[0, 12.6, 0]} castShadow={enableShadows}>
          <boxGeometry args={[2.85, 2.0, 2.85]} />
          <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.84} />
        </mesh>
        <mesh position={[0, 14.9, 0]} castShadow={enableShadows}>
          <coneGeometry args={[2.0, 2.8, 4]} />
          <meshStandardMaterial color={accentColor} roughness={0.72} />
        </mesh>
      </group>
    );
  }

  if (type === 'water_tower') {
    return (
      <group>
        {/* Circular concrete base planter */}
        <mesh position={[0, 0.55, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <cylinderGeometry args={[fountainRadius, fountainRadius + 0.15, 1.1, 10]} />
          <meshStandardMaterial color="#B9C4CB" roughness={0.88} />
        </mesh>
        {/* 4 steel support legs */}
        {[
          [-1.1, -1.1],
          [1.1, -1.1],
          [-1.1, 1.1],
          [1.1, 1.1],
        ].map(([lx, lz], i) => (
          <mesh key={i} position={[lx, 5.2, lz]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.16, 0.24, 9.2, 6]} />
            <meshStandardMaterial color={accentColor} roughness={0.55} metalness={0.35} />
          </mesh>
        ))}
        {/* Elevated cross brace ring */}
        <mesh position={[0, 5.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.55, 0.12, 6, 12]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.6} metalness={0.35} />
        </mesh>
        {/* Cylindrical water tank */}
        <mesh position={[0, 10.6, 0]} castShadow={enableShadows}>
          <cylinderGeometry args={[2.35, 2.15, 3.6, 12]} />
          <meshStandardMaterial color="#E6ECEF" roughness={0.48} metalness={0.18} />
        </mesh>
        {/* Painted blue stripe */}
        <mesh position={[0, 10.7, 0]}>
          <cylinderGeometry args={[2.38, 2.38, 0.72, 12]} />
          <meshStandardMaterial color={accentColor} roughness={0.52} />
        </mesh>
        {/* Conical cap */}
        <mesh position={[0, 13.0, 0]}>
          <coneGeometry args={[2.55, 1.35, 12]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.55} metalness={0.28} />
        </mesh>
      </group>
    );
  }

  // 'sea_arch' — coastal limestone arch monument for حصين البحر
  return (
    <group>
      {/* Turquoise water fountain basin */}
      <mesh position={[0, 0.48, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
        <cylinderGeometry args={[fountainRadius, fountainRadius + 0.15, 0.96, 12]} />
        <meshStandardMaterial color="#F2EEE4" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.96, 0]}>
        <cylinderGeometry args={[fountainRadius - 0.38, fountainRadius - 0.38, 0.08, 12]} />
        <meshStandardMaterial color="#2D96A8" roughness={0.18} metalness={0.16} />
      </mesh>
      {/* Two arch pillars */}
      {[-1.55, 1.55].map((px, i) => (
        <mesh key={i} position={[px, 4.1, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.92, 6.4, 1.1]} />
          <meshStandardMaterial color="#F6F1E6" roughness={0.8} />
        </mesh>
      ))}
      {/* Overhead curved coastal arch */}
      <mesh position={[0, 7.2, 0]} castShadow={enableShadows}>
        <torusGeometry args={[1.55, 0.46, 8, 14, Math.PI]} />
        <meshStandardMaterial color={accentColor} roughness={0.7} />
      </mesh>
      {/* Small coastal lantern crest */}
      <mesh position={[0, 9.5, 0]}>
        <sphereGeometry args={[0.42, 8, 8]} />
        <meshStandardMaterial color={PALETTE.chickpeaGold} emissive="#FFB94D" emissiveIntensity={0.9} roughness={0.25} />
      </mesh>
    </group>
  );
}

/**
 * Reusable residential neighborhood zone (يحمور، المنطار، حصين البحر).
 * Colliders remain permanently active for rock-solid physics; heavy visual meshes
 * live under `visualGroupRef` and toggle visibility when far from the camera.
 */
export function NeighborhoodZone({
  config,
  enableShadows,
  registerZoneGroup,
}: NeighborhoodZoneProps) {
  const {
    id,
    junctionZ,
    direction,
    plazaX,
    roadWidth,
    plazaRadius,
    fountainRadius,
    facadeColors,
    accentColor,
    shutterColors,
    landmark,
  } = config;

  const halfRoad = roadWidth / 2;
  const sidewalkW = 3.2;
  const spanHalf = halfRoad + sidewalkW;
  const mainEdgeX = direction * (TOWN_LAYOUT.mainRoad.spanHalf + 0.5);
  const roadStartX = direction * TOWN_LAYOUT.mainRoad.halfWidth;
  const roadEndX = plazaX;
  const roadLen = Math.abs(roadEndX - roadStartX);
  const roadCenterX = (roadStartX + roadEndX) / 2;

  // Entrance angle from plaza center back toward the main road
  const entranceAngle = direction > 0 ? -Math.PI / 2 : Math.PI / 2;
  const plazaWalls = useMemo(
    () =>
      buildPlazaArcWalls(
        plazaX,
        0,
        junctionZ,
        plazaRadius,
        TOWN_LAYOUT.mainRoad.wallHeight,
        spanHalf,
        entranceAngle,
        10,
        `nw-${id}`,
      ),
    [plazaX, junctionZ, plazaRadius, spanHalf, entranceAngle, id],
  );

  // Deterministic buildings, lamps, trees, and dashed lane stripes
  const layout = useMemo(() => {
    const buildings: ApartmentData[] = [];
    const lamps: { x: number; z: number }[] = [];
    const trees: { x: number; z: number; scale: number }[] = [];
    const stripes: number[] = [];

    let seed = id === 'yahmour' ? 101 : id === 'mintar' ? 202 : 303;
    const minDist = TOWN_LAYOUT.mainRoad.spanHalf + 10;
    const maxDist = Math.abs(plazaX) - plazaRadius - 2;

    for (const side of [-1, 1] as const) {
      let dist = minDist;
      while (dist < maxDist) {
        const w = 13 + Math.floor(seeded(seed++) * 7);
        const h = 9.5 + seeded(seed++) * 8.0; // taller residential apartment blocks
        const d = 9.0 + seeded(seed++) * 3.0;
        const bx = direction * (dist + w / 2);
        const bz = junctionZ + side * (spanHalf + d / 2 + 0.2);

        buildings.push({
          x: bx,
          z: bz,
          w,
          h,
          d,
          side,
          color: facadeColors[Math.floor(seeded(seed++) * facadeColors.length)],
          shutterColor: shutterColors[Math.floor(seeded(seed++) * shutterColors.length)],
          hasBalcony: seeded(seed++) > 0.18,
          hasAC: seeded(seed++) > 0.25,
        });
        dist += w + 2.2;
      }
    }

    // Ring of buildings framing the turnaround square
    const plazaRingCount = 5;
    for (let i = 0; i < plazaRingCount; i++) {
      const a = entranceAngle + Math.PI * 0.42 + (i / (plazaRingCount - 1)) * Math.PI * 1.16;
      const r = plazaRadius + 8.5;
      buildings.push({
        x: plazaX + Math.sin(a) * r,
        z: junctionZ + Math.cos(a) * r,
        w: 11 + seeded(seed++) * 4,
        h: 10 + seeded(seed++) * 7,
        d: 9 + seeded(seed++) * 3,
        side: Math.cos(a) >= 0 ? 1 : -1,
        color: facadeColors[Math.floor(seeded(seed++) * facadeColors.length)],
        shutterColor: shutterColors[Math.floor(seeded(seed++) * shutterColors.length)],
        hasBalcony: true,
        hasAC: true,
      });
    }

    // Lamps & olive trees lining the neighborhood street
    for (let dist = minDist + 8; dist < maxDist; dist += 28) {
      const x = direction * dist;
      lamps.push({ x, z: junctionZ - (halfRoad + 0.9) });
      lamps.push({ x, z: junctionZ + (halfRoad + 0.9) });
      trees.push({ x: x + direction * 11, z: junctionZ - (halfRoad + 2.3), scale: 0.95 + seeded(seed++) * 0.28 });
      trees.push({ x: x + direction * 11, z: junctionZ + (halfRoad + 2.3), scale: 0.95 + seeded(seed++) * 0.28 });
    }

    // Dashed centerline stripes
    for (let dist = 16; dist < Math.abs(plazaX) - plazaRadius; dist += 9.5) {
      stripes.push(direction * dist);
    }

    return { buildings, lamps, trees, stripes };
  }, [id, direction, junctionZ, plazaX, plazaRadius, halfRoad, spanHalf, facadeColors, shutterColors, entranceAngle]);

  const facadeRef = useRef<THREE.InstancedMesh>(null);
  const parapetRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);
  const balconyRef = useRef<THREE.InstancedMesh>(null);
  const acRef = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const stripeRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const { buildings, lamps, trees, stripes } = layout;

    buildings.forEach((b, i) => {
      _dummy.position.set(b.x, b.h / 2, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      facadeRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      facadeRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, b.h + 0.2, b.z);
      _dummy.scale.set(b.w + 0.3, 0.4, b.d + 0.3);
      _dummy.updateMatrix();
      parapetRef.current?.setMatrixAt(i, _dummy.matrix);

      const frontZ = b.z - b.side * (b.d / 2);
      _dummy.position.set(b.x, 1.55, frontZ - b.side * 0.08);
      _dummy.scale.set(b.w * 0.46, 2.7, 0.16);
      _dummy.updateMatrix();
      shutterRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.shutterColor);
      shutterRef.current?.setColorAt(i, _color);

      if (b.hasBalcony) {
        _dummy.position.set(b.x, 5.4, frontZ - b.side * 0.52);
        _dummy.scale.set(b.w * 0.52, 0.95, 1.05);
      } else {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      }
      _dummy.updateMatrix();
      balconyRef.current?.setMatrixAt(i, _dummy.matrix);

      if (b.hasAC) {
        _dummy.position.set(b.x + b.w * 0.28, 4.0, frontZ - b.side * 0.28);
        _dummy.scale.set(0.88, 0.55, 0.45);
      } else {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      }
      _dummy.updateMatrix();
      acRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    lamps.forEach((l, i) => {
      _dummy.position.set(l.x, 2.25, l.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      lampPoleRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(l.x, 4.6, l.z);
      _dummy.updateMatrix();
      lampBulbRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    trees.forEach((t, i) => {
      _dummy.position.set(t.x, 1.15 * t.scale, t.z);
      _dummy.rotation.set(0, i * 0.8, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.35 * t.scale, t.z);
      _dummy.updateMatrix();
      canopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : PALETTE.parsleyGreen);
      canopyRef.current?.setColorAt(i, _color);
    });

    stripes.forEach((sx, i) => {
      _dummy.position.set(sx, 0.02, junctionZ);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      stripeRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    finalizeInstancedMesh(facadeRef.current, true);
    finalizeInstancedMesh(parapetRef.current);
    finalizeInstancedMesh(shutterRef.current, true);
    finalizeInstancedMesh(balconyRef.current);
    finalizeInstancedMesh(acRef.current);
    finalizeInstancedMesh(lampPoleRef.current);
    finalizeInstancedMesh(lampBulbRef.current);
    finalizeInstancedMesh(trunkRef.current);
    finalizeInstancedMesh(canopyRef.current, true);
    finalizeInstancedMesh(stripeRef.current);
  }, [layout, junctionZ]);

  const sideWallLen = Math.max(4, Math.abs(plazaX - mainEdgeX) - plazaRadius + 4);
  const sideWallCenterX = mainEdgeX + direction * (sideWallLen / 2);

  return (
    <group name={`neighborhood_${id}`}>
      {/* ALWAYS-ACTIVE PHYSICS COLLIDERS (road walls, plaza arc walls, central landmark) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[sideWallLen / 2, 2.5, 0.6]}
          position={[sideWallCenterX, 2.5, junctionZ - spanHalf - 0.6]}
        />
        <CuboidCollider
          args={[sideWallLen / 2, 2.5, 0.6]}
          position={[sideWallCenterX, 2.5, junctionZ + spanHalf + 0.6]}
        />
      </RigidBody>

      <RigidBody type="fixed" colliders={false}>
        <CylinderCollider args={[2.5, fountainRadius]} position={[plazaX, 2.5, junctionZ]} />
      </RigidBody>

      {plazaWalls.map((pw) => (
        <RigidBody
          key={pw.key}
          type="fixed"
          position={pw.pos}
          rotation={[0, pw.rotY, 0]}
          colliders={false}
        >
          <CuboidCollider args={[pw.len / 2, TOWN_LAYOUT.mainRoad.wallHeight / 2, 0.6]} />
        </RigidBody>
      ))}

      {/* Road surface & turnaround asphalt (lightweight, always visible so horizon roads look continuous) */}
      <mesh position={[roadCenterX, 0.005, junctionZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[roadLen, roadWidth]} />
        <meshStandardMaterial color={PALETTE.asphalt} roughness={0.92} />
      </mesh>
      <mesh position={[plazaX, 0.006, junctionZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <circleGeometry args={[plazaRadius, 24]} />
        <meshStandardMaterial color={PALETTE.asphalt} roughness={0.92} />
      </mesh>
      {/* Sidewalks along both sides of the branch road */}
      {[-1, 1].map((side) => (
        <mesh
          key={`sw-${side}`}
          position={[sideWallCenterX, 0.025, junctionZ + side * (halfRoad + sidewalkW / 2)]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[sideWallLen + 6, sidewalkW]} />
          <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.9} />
        </mesh>
      ))}

      {/* CULLED VISUAL GROUP (hidden when camera is beyond config.cullDistance) */}
      <group ref={(g) => registerZoneGroup(id, g)}>
        {/* Plaza decorative gold ring */}
        <mesh position={[plazaX, 0.02, junctionZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[11, 11.6, 24]} />
          <meshStandardMaterial color={accentColor} roughness={0.8} />
        </mesh>

        {/* Plaza curved visual walls */}
        {plazaWalls.map((pw) => (
          <group key={`vis-${pw.key}`} position={pw.pos} rotation={[0, pw.rotY, 0]}>
            <mesh receiveShadow={enableShadows}>
              <boxGeometry args={[pw.len, TOWN_LAYOUT.mainRoad.wallHeight, 1.05]} />
              <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.86} />
            </mesh>
            <mesh position={[0, TOWN_LAYOUT.mainRoad.wallHeight / 2 + 0.14, 0]}>
              <boxGeometry args={[pw.len + 0.1, 0.28, 1.2]} />
              <meshStandardMaterial color={accentColor} roughness={0.8} />
            </mesh>
          </group>
        ))}

        {/* Unique neighborhood landmark in the center of the turnaround square */}
        <group position={[plazaX, 0, junctionZ]}>
          <NeighborhoodLandmark
            type={landmark}
            accentColor={accentColor}
            fountainRadius={fountainRadius}
            enableShadows={enableShadows}
          />
        </group>

        {/* Instanced dashed lane stripes */}
        <instancedMesh ref={stripeRef} args={[undefined, undefined, layout.stripes.length]}>
          <planeGeometry args={[3.4, 0.24]} />
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.84} />
        </instancedMesh>

        {/* Instanced apartment buildings */}
        <instancedMesh
          ref={facadeRef}
          args={[undefined, undefined, layout.buildings.length]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.88} metalness={0.02} />
        </instancedMesh>
        <instancedMesh ref={parapetRef} args={[undefined, undefined, layout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={accentColor} roughness={0.84} />
        </instancedMesh>
        <instancedMesh ref={shutterRef} args={[undefined, undefined, layout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.62} metalness={0.25} />
        </instancedMesh>
        <instancedMesh ref={balconyRef} args={[undefined, undefined, layout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#6D472A" roughness={0.8} />
        </instancedMesh>
        <instancedMesh ref={acRef} args={[undefined, undefined, layout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#D9D4C8" roughness={0.55} metalness={0.22} />
        </instancedMesh>

        {/* Instanced street lamps */}
        <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.lamps.length]}>
          <cylinderGeometry args={[0.06, 0.09, 4.5, 6]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.52} metalness={0.45} />
        </instancedMesh>
        <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.lamps.length]}>
          <sphereGeometry args={[0.22, 6, 6]} />
          <meshStandardMaterial color={PALETTE.warmBulb} emissive="#FFB94D" emissiveIntensity={1.4} roughness={0.2} />
        </instancedMesh>

        {/* Instanced olive trees */}
        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]}>
          <cylinderGeometry args={[0.1, 0.14, 1.35, 6]} />
          <meshStandardMaterial color="#6D4C34" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.trees.length]}>
          <dodecahedronGeometry args={[0.98, 0]} />
          <meshStandardMaterial roughness={0.86} />
        </instancedMesh>
      </group>
    </group>
  );
}
