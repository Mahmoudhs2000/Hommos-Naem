import { useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { SHOP_CONFIG, STREET_WORLD } from '@/src/config/streetConfig';
import { PALETTE } from '@/src/config/gameConfig';
import { MainHummusShop } from './MainHummusShop';

interface SyrianStreetEnvironmentProps {
  enableShadows: boolean;
}

interface BuildingInstanceData {
  x: number;
  z: number;
  w: number; // along X
  h: number;
  d: number; // along Z
  side: -1 | 1;
  color: string;
  shutterColor: string;
  hasBalcony: boolean;
  hasAC: boolean;
}

// Deterministic pseudo-random helper so street layout is always identical & pleasing
function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const STONE_COLORS = ['#E8CFA8', '#DFBA8F', '#F0DEC0', '#D9A77F', '#E4C29A'];
const SHUTTER_COLORS = ['#2F7D4A', '#354D6E', '#B85438', '#4E6B68', '#C68C3B'];
const LAUNDRY_COLORS = ['#FFF1D0', '#D9482B', '#E9B44C', '#4D7EA8', '#2F7D4A', '#E88D67'];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function SyrianStreetEnvironment({ enableShadows }: SyrianStreetEnvironmentProps) {
  const {
    length,
    halfLength,
    roadWidth,
    halfRoadWidth,
    sidewalkWidth,
    streetSpanHalf,
    plazaRadius,
    fountainRadius,
    plazaWallSegments,
    wallHeight,
  } = STREET_WORLD;

  // Generate low-poly Damascene buildings lining both sides of the 200-unit street
  const layout = useMemo(() => {
    const buildings: BuildingInstanceData[] = [];
    const lamps: { x: number; z: number }[] = [];
    const trees: { x: number; z: number; scale: number }[] = [];
    const laundryLines: { z: number; y: number }[] = [];

    let seed = 1;
    const sides: (-1 | 1)[] = [-1, 1];
    for (const side of sides) {
      let z = -halfLength + 12;
      while (z < halfLength - 12) {
        const d = 10 + Math.floor(seeded(seed++) * 5);
        // Leave clear gap on West side around z = 0 for the Main Hummus Shop
        if (side === -1 && Math.abs(z) < SHOP_CONFIG.width * 0.5 + d * 0.55) {
          z += d * 0.5 + 4;
          continue;
        }
        const h = 7.5 + seeded(seed++) * 6.5;
        const w = 7.5 + seeded(seed++) * 3.0;
        const x = side * (streetSpanHalf + w / 2 + 0.1);
        buildings.push({
          x,
          z,
          w,
          h,
          d,
          side,
          color: STONE_COLORS[Math.floor(seeded(seed++) * STONE_COLORS.length)],
          shutterColor: SHUTTER_COLORS[Math.floor(seeded(seed++) * SHUTTER_COLORS.length)],
          hasBalcony: seeded(seed++) > 0.25,
          hasAC: seeded(seed++) > 0.3,
        });
        z += d + 0.8;
      }
    }

    // Street lamps along both sidewalks every 22 units
    for (let z = -88; z <= 88; z += 22) {
      if (Math.abs(z) > 8) {
        lamps.push({ x: -(halfRoadWidth + 0.8), z });
      }
      lamps.push({ x: halfRoadWidth + 0.8, z });
    }

    // Olive / bitter-orange trees in stone planters
    const treeZSpots = [-74, -52, -30, -14, 15, 34, 58, 78];
    treeZSpots.forEach((z, idx) => {
      trees.push({ x: -(halfRoadWidth + 2.8), z, scale: 0.95 + seeded(idx + 50) * 0.32 });
      trees.push({ x: halfRoadWidth + 2.8, z: z + 5, scale: 0.95 + seeded(idx + 80) * 0.32 });
    });

    // Laundry lines spanning across the street between balconies
    [-68, -42, -18, 22, 48, 72].forEach((z, i) => {
      laundryLines.push({ z, y: 6.4 + (i % 2) * 0.9 });
    });

    return { buildings, lamps, trees, laundryLines };
  }, [halfLength, halfRoadWidth, streetSpanHalf]);

  // InstancedMesh refs for low draw-call budget on mobile
  const facadeRef = useRef<THREE.InstancedMesh>(null);
  const parapetRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);
  const balconyRef = useRef<THREE.InstancedMesh>(null);
  const acRef = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const potRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const laundryClothRef = useRef<THREE.InstancedMesh>(null);

  const laundryClothsCount = layout.laundryLines.length * 7;

  useLayoutEffect(() => {
    const { buildings, lamps, trees, laundryLines } = layout;

    // 1. Buildings: stone facades, parapets, shop shutters, wooden balconies, AC units
    buildings.forEach((b, i) => {
      // Facade
      _dummy.position.set(b.x, b.h / 2, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      facadeRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      facadeRef.current?.setColorAt(i, _color);

      // Rooftop parapet trim
      _dummy.position.set(b.x, b.h + 0.18, b.z);
      _dummy.scale.set(b.w + 0.25, 0.36, b.d + 0.25);
      _dummy.updateMatrix();
      parapetRef.current?.setMatrixAt(i, _dummy.matrix);

      const frontX = b.x - b.side * (b.w / 2);

      // Shop shutter
      _dummy.position.set(frontX - b.side * 0.06, 1.5, b.z);
      _dummy.scale.set(0.14, 2.8, b.d * 0.52);
      _dummy.updateMatrix();
      shutterRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.shutterColor);
      shutterRef.current?.setColorAt(i, _color);

      // Wooden balcony
      if (b.hasBalcony) {
        _dummy.position.set(frontX - b.side * 0.55, 4.9, b.z);
        _dummy.scale.set(1.1, 0.95, b.d * 0.48);
      } else {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      }
      _dummy.updateMatrix();
      balconyRef.current?.setMatrixAt(i, _dummy.matrix);

      // Wall-mounted AC unit
      if (b.hasAC) {
        _dummy.position.set(frontX - b.side * 0.28, 3.6, b.z + b.d * 0.3);
        _dummy.scale.set(0.45, 0.56, 0.85);
      } else {
        _dummy.position.set(0, -50, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      }
      _dummy.updateMatrix();
      acRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    if (facadeRef.current) {
      facadeRef.current.instanceMatrix.needsUpdate = true;
      if (facadeRef.current.instanceColor) facadeRef.current.instanceColor.needsUpdate = true;
      facadeRef.current.computeBoundingSphere();
    }
    if (parapetRef.current) {
      parapetRef.current.instanceMatrix.needsUpdate = true;
      parapetRef.current.computeBoundingSphere();
    }
    if (shutterRef.current) {
      shutterRef.current.instanceMatrix.needsUpdate = true;
      if (shutterRef.current.instanceColor) shutterRef.current.instanceColor.needsUpdate = true;
      shutterRef.current.computeBoundingSphere();
    }
    if (balconyRef.current) {
      balconyRef.current.instanceMatrix.needsUpdate = true;
      balconyRef.current.computeBoundingSphere();
    }
    if (acRef.current) {
      acRef.current.instanceMatrix.needsUpdate = true;
      acRef.current.computeBoundingSphere();
    }

    // 2. Street lamps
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
    if (lampPoleRef.current) {
      lampPoleRef.current.instanceMatrix.needsUpdate = true;
      lampPoleRef.current.computeBoundingSphere();
    }
    if (lampBulbRef.current) {
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.computeBoundingSphere();
    }

    // 3. Trees in terracotta planters
    trees.forEach((t, i) => {
      _dummy.position.set(t.x, 0.36 * t.scale, t.z);
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      potRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 1.3 * t.scale, t.z);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.35 * t.scale, t.z);
      _dummy.updateMatrix();
      canopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : PALETTE.parsleyGreen);
      canopyRef.current?.setColorAt(i, _color);
    });
    if (potRef.current) {
      potRef.current.instanceMatrix.needsUpdate = true;
      potRef.current.computeBoundingSphere();
    }
    if (trunkRef.current) {
      trunkRef.current.instanceMatrix.needsUpdate = true;
      trunkRef.current.computeBoundingSphere();
    }
    if (canopyRef.current) {
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) canopyRef.current.instanceColor.needsUpdate = true;
      canopyRef.current.computeBoundingSphere();
    }

    // 4. Laundry clothes hanging overhead across the street
    let clothIdx = 0;
    laundryLines.forEach((line, li) => {
      for (let k = 0; k < 7; k++) {
        const t = (k + 1) / 8;
        const x = -11.5 + t * 23;
        const sag = Math.sin(t * Math.PI) * 1.15;
        _dummy.position.set(x, line.y - sag - 0.38, line.z);
        _dummy.rotation.set(0.08 * ((k % 2 === 0 ? 1 : -1)), 0, 0.04);
        _dummy.scale.set(1.0 + (k % 2) * 0.25, 0.72 + (k % 3) * 0.14, 0.08);
        _dummy.updateMatrix();
        laundryClothRef.current?.setMatrixAt(clothIdx, _dummy.matrix);
        _color.set(LAUNDRY_COLORS[(li * 3 + k) % LAUNDRY_COLORS.length]);
        laundryClothRef.current?.setColorAt(clothIdx, _color);
        clothIdx++;
      }
    });
    if (laundryClothRef.current) {
      laundryClothRef.current.instanceMatrix.needsUpdate = true;
      if (laundryClothRef.current.instanceColor) {
        laundryClothRef.current.instanceColor.needsUpdate = true;
      }
      laundryClothRef.current.computeBoundingSphere();
    }
  }, [layout]);

  // Build outer perimeter wall segments for both circular turnaround plazas
  // leaving the straight street entrance (|x| <= 12.5) completely open!
  const plazaWalls = useMemo(() => {
    const segs: {
      key: string;
      pos: [number, number, number];
      rotY: number;
      len: number;
    }[] = [];

    const openHalfAngle = Math.asin(Math.min(0.95, streetSpanHalf / plazaRadius));
    const totalArc = Math.PI * 2 - openHalfAngle * 2;
    const ends = [-halfLength, halfLength];

    for (const cz of ends) {
      // North plaza (cz < 0): street enters from +Z (theta = 0)
      // South plaza (cz > 0): street enters from -Z (theta = PI)
      const startTheta = cz < 0 ? openHalfAngle : Math.PI + openHalfAngle;
      for (let i = 0; i < plazaWallSegments; i++) {
        const theta = startTheta + ((i + 0.5) / plazaWallSegments) * totalArc;
        const wx = Math.sin(theta) * plazaRadius;
        const wz = cz + Math.cos(theta) * plazaRadius;
        const chord = (totalArc / plazaWallSegments) * plazaRadius + 1.2;
        segs.push({
          key: `pw-${cz}-${i}`,
          pos: [wx, wallHeight / 2, wz],
          rotY: theta,
          len: chord,
        });
      }
    }
    return segs;
  }, [halfLength, streetSpanHalf, plazaRadius, plazaWallSegments, wallHeight]);

  // Dashed lane stripes along Z
  const laneStripes = useMemo(() => {
    const arr: number[] = [];
    for (let z = -halfLength + 12; z <= halfLength - 12; z += 7.5) {
      arr.push(z);
    }
    return arr;
  }, [halfLength]);

  return (
    <group name="syrian_damascene_street">
      {/* Wide flat physics ground covering road, sidewalks, and both turning plazas */}
      <RigidBody type="fixed" colliders={false} friction={1.0}>
        <CuboidCollider args={[plazaRadius + 18, 0.5, halfLength + plazaRadius + 12]} position={[0, -0.5, 0]} />
        {/* Warm desert terrain stretching beyond the street */}
        <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[280, 340]} />
          <meshStandardMaterial color="#C89F74" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* Main 200-unit asphalt street */}
      <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[roadWidth, length]} />
        <meshStandardMaterial color={PALETTE.asphalt} roughness={0.9} metalness={0.03} />
      </mesh>

      {/* North & South circular turning plazas (cul-de-sac roundabouts) */}
      {[-halfLength, halfLength].map((cz) => (
        <group key={`plaza-${cz}`} position={[0, 0, cz]}>
          <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <circleGeometry args={[plazaRadius, 28]} />
            <meshStandardMaterial color={PALETTE.asphalt} roughness={0.9} />
          </mesh>
          {/* Decorative cream ring painted around the turnaround */}
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[10.5, 11.0, 28]} />
            <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.82} />
          </mesh>
          {/* Small central Damascene fountain planter */}
          <RigidBody type="fixed" colliders={false}>
            <CylinderCollider args={[0.8, fountainRadius]} position={[0, 0.8, 0]} />
            <mesh position={[0, 0.42, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
              <cylinderGeometry args={[fountainRadius, fountainRadius + 0.18, 0.84, 10]} />
              <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.84} />
            </mesh>
            <mesh position={[0, 0.86, 0]}>
              <cylinderGeometry args={[fountainRadius - 0.35, fountainRadius - 0.35, 0.08, 10]} />
              <meshStandardMaterial color="#4D8BA8" roughness={0.2} metalness={0.18} />
            </mesh>
            <mesh position={[0, 1.35, 0]} castShadow={enableShadows}>
              <cylinderGeometry args={[0.24, 0.36, 0.9, 8]} />
              <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.85, 0]}>
              <cylinderGeometry args={[0.72, 0.34, 0.24, 8]} />
              <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.75} />
            </mesh>
          </RigidBody>
        </group>
      ))}

      {/* Subtle smooth stone sidewalks (low visual profile so walking & wheels glide cleanly) */}
      <mesh position={[-(halfRoadWidth + sidewalkWidth / 2), 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[sidewalkWidth, length - 4]} />
        <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.88} />
      </mesh>
      <mesh position={[halfRoadWidth + sidewalkWidth / 2, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[sidewalkWidth, length - 4]} />
        <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.88} />
      </mesh>

      {/* Center dashed road stripes */}
      {laneStripes.map((z) => (
        <mesh key={`lane-${z}`} position={[0, 0.015, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.24, 3.2]} />
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.84} />
        </mesh>
      ))}

      {/* Side straight building-line physics boundaries */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[0.6, 2.5, halfLength - 16]}
          position={[-(streetSpanHalf + 0.6), 2.5, 0]}
        />
        <CuboidCollider
          args={[0.6, 2.5, halfLength - 16]}
          position={[streetSpanHalf + 0.6, 2.5, 0]}
        />
      </RigidBody>

      {/* Curved turnaround plaza boundary walls */}
      {plazaWalls.map((pw) => (
        <RigidBody key={pw.key} type="fixed" position={pw.pos} rotation={[0, pw.rotY, 0]} colliders={false}>
          <CuboidCollider args={[pw.len / 2, wallHeight / 2, 0.6]} />
          <mesh castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[pw.len, wallHeight, 1.1]} />
            <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.86} />
          </mesh>
          <mesh position={[0, wallHeight / 2 + 0.14, 0]}>
            <boxGeometry args={[pw.len + 0.1, 0.28, 1.24]} />
            <meshStandardMaterial color={PALETTE.terracotta} roughness={0.82} />
          </mesh>
        </RigidBody>
      ))}

      {/* Main Hummus Shop with Arabic sign and counter plates */}
      <MainHummusShop enableShadows={enableShadows} />

      {/* Instanced Damascene buildings & street details */}
      <instancedMesh
        ref={facadeRef}
        args={[undefined, undefined, layout.buildings.length]}
        castShadow={enableShadows}
        receiveShadow={enableShadows}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.88} metalness={0.02} />
      </instancedMesh>

      <instancedMesh
        ref={parapetRef}
        args={[undefined, undefined, layout.buildings.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#8A6C56" roughness={0.85} />
      </instancedMesh>

      <instancedMesh
        ref={shutterRef}
        args={[undefined, undefined, layout.buildings.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.62} metalness={0.28} />
      </instancedMesh>

      <instancedMesh
        ref={balconyRef}
        args={[undefined, undefined, layout.buildings.length]}
        castShadow={enableShadows}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#6D472A" roughness={0.8} />
      </instancedMesh>

      <instancedMesh
        ref={acRef}
        args={[undefined, undefined, layout.buildings.length]}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#D9D4C8" roughness={0.55} metalness={0.22} />
      </instancedMesh>

      {/* Instanced street lamps */}
      <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.lamps.length]}>
        <cylinderGeometry args={[0.06, 0.09, 4.5, 6]} />
        <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.52} metalness={0.45} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.lamps.length]}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshStandardMaterial
          color={PALETTE.warmBulb}
          emissive="#FFB94D"
          emissiveIntensity={1.5}
          roughness={0.2}
        />
      </instancedMesh>

      {/* Instanced olive trees */}
      <instancedMesh ref={potRef} args={[undefined, undefined, layout.trees.length]}>
        <cylinderGeometry args={[0.5, 0.36, 0.72, 7]} />
        <meshStandardMaterial color={PALETTE.terracotta} roughness={0.84} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]}>
        <cylinderGeometry args={[0.1, 0.14, 1.35, 6]} />
        <meshStandardMaterial color="#6D4C34" roughness={0.92} />
      </instancedMesh>
      <instancedMesh
        ref={canopyRef}
        args={[undefined, undefined, layout.trees.length]}
        castShadow={enableShadows}
      >
        <dodecahedronGeometry args={[0.92, 0]} />
        <meshStandardMaterial roughness={0.86} />
      </instancedMesh>

      {/* Instanced overhead laundry clothes */}
      <instancedMesh ref={laundryClothRef} args={[undefined, undefined, laundryClothsCount]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.88} />
      </instancedMesh>

      {/* Simple dark cord lines overhead for laundry */}
      {layout.laundryLines.map((line, idx) => (
        <mesh key={`rope-${idx}`} position={[0, line.y - 0.52, line.z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.025, 0.025, 24.5, 5]} />
          <meshStandardMaterial color="#3A3530" roughness={0.9} />
        </mesh>
      ))}

      {/* Distant warm low-poly hillsides (Qasioun vibe) */}
      <mesh position={[-58, -4, -30]} scale={[1.8, 1.6, 5.2]}>
        <dodecahedronGeometry args={[18, 0]} />
        <meshStandardMaterial color="#C88B60" roughness={0.96} />
      </mesh>
      <mesh position={[64, -5, 10]} scale={[1.6, 1.4, 4.8]}>
        <dodecahedronGeometry args={[18, 0]} />
        <meshStandardMaterial color="#D19568" roughness={0.96} />
      </mesh>
      <mesh position={[0, -5, -148]} scale={[3.4, 1.5, 1.4]}>
        <dodecahedronGeometry args={[18, 0]} />
        <meshStandardMaterial color="#C28157" roughness={0.96} />
      </mesh>
    </group>
  );
}
