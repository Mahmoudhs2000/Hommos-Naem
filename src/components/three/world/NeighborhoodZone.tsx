import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { type LandmarkType, type ResidentialNeighborhoodConfig, TOWN_LAYOUT } from '@/src/config/townLayout';
import {
  buildMergedColoredGeometry,
  type ColoredGeometryPart,
  getSharedInstancedLambertMaterial,
  getSharedLambertMaterial,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';
import { buildPlazaArcWalls, finalizeInstancedMesh, seeded } from './townMath';

interface NeighborhoodZoneProps {
  config: ResidentialNeighborhoodConfig;
  enableShadows: boolean;
  registerZoneGroup: (id: string, group: THREE.Group | null) => void;
}

interface ApartmentData {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  side: -1 | 1;
  color: string;
  shutterColor: string;
  hasBalcony: boolean;
  hasAC: boolean;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function appendLandmarkParts(
  parts: ColoredGeometryPart[],
  cx: number,
  cz: number,
  type: LandmarkType,
  accentColor: string,
  fountainRadius: number,
) {
  if (type === 'clock_tower') {
    parts.push(
      { geo: new THREE.CylinderGeometry(fountainRadius, fountainRadius + 0.2, 1.5, 8), color: PALETTE.sandstoneC, position: [cx, 0.75, cz] },
      { geo: new THREE.BoxGeometry(2.5, 9.6, 2.5), color: PALETTE.sandstoneB, position: [cx, 6.2, cz] },
      { geo: new THREE.BoxGeometry(2.8, 0.5, 2.8), color: accentColor, position: [cx, 9.5, cz] },
      { geo: new THREE.BoxGeometry(2.85, 2.0, 2.85), color: PALETTE.sandstoneC, position: [cx, 12.6, cz] },
      { geo: new THREE.ConeGeometry(2.0, 2.8, 4), color: accentColor, position: [cx, 14.9, cz] },
    );
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      parts.push({
        geo: new THREE.CircleGeometry(0.78, 10),
        color: PALETTE.tahiniCream,
        position: [cx + Math.sin(ry) * 1.3, 10.6, cz + Math.cos(ry) * 1.3],
        rotation: [0, ry, 0],
      });
    }
    return;
  }

  if (type === 'water_tower') {
    parts.push(
      { geo: new THREE.CylinderGeometry(fountainRadius, fountainRadius + 0.15, 1.1, 10), color: '#B9C4CB', position: [cx, 0.55, cz] },
      { geo: new THREE.TorusGeometry(1.55, 0.12, 5, 10), color: PALETTE.nightBlue, position: [cx, 5.6, cz], rotation: [Math.PI / 2, 0, 0] },
      { geo: new THREE.CylinderGeometry(2.35, 2.15, 3.6, 10), color: '#E6ECEF', position: [cx, 10.6, cz] },
      { geo: new THREE.CylinderGeometry(2.38, 2.38, 0.72, 10), color: accentColor, position: [cx, 10.7, cz] },
      { geo: new THREE.ConeGeometry(2.55, 1.35, 10), color: PALETTE.nightBlue, position: [cx, 13.0, cz] },
    );
    for (const [lx, lz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
      parts.push({ geo: new THREE.CylinderGeometry(0.16, 0.24, 9.2, 6), color: accentColor, position: [cx + lx, 5.2, cz + lz] });
    }
    return;
  }

  // 'sea_arch' — coastal limestone arch monument for حصين البحر
  parts.push(
    { geo: new THREE.CylinderGeometry(fountainRadius, fountainRadius + 0.15, 0.96, 10), color: '#F2EEE4', position: [cx, 0.48, cz] },
    { geo: new THREE.CylinderGeometry(fountainRadius - 0.38, fountainRadius - 0.38, 0.08, 10), color: '#2D96A8', position: [cx, 0.96, cz] },
    { geo: new THREE.BoxGeometry(0.92, 6.4, 1.1), color: '#F6F1E6', position: [cx - 1.55, 4.1, cz] },
    { geo: new THREE.BoxGeometry(0.92, 6.4, 1.1), color: '#F6F1E6', position: [cx + 1.55, 4.1, cz] },
    { geo: new THREE.TorusGeometry(1.55, 0.46, 6, 12, Math.PI), color: accentColor, position: [cx, 7.2, cz] },
    { geo: new THREE.SphereGeometry(0.42, 7, 6), color: PALETTE.chickpeaGold, position: [cx, 9.5, cz] },
  );
}

/**
 * Reusable residential neighborhood zone (يحمور، المنطار، حصين البحر).
 * Static plaza walls, decorative ring & landmark merge into 1 draw call;
 * buildings, lamps, trees & lane stripes use shared MeshLambertMaterial InstancedMeshes.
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
  const sideWallLen = Math.max(4, Math.abs(plazaX - mainEdgeX) - plazaRadius + 4);
  const sideWallCenterX = mainEdgeX + direction * (sideWallLen / 2);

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

  // Merge all plaza walls + landmark + decorative ring into 1 single vertex-colored mesh
  const mergedStaticGeo = useMemo(() => {
    const parts: ColoredGeometryPart[] = [
      { geo: new THREE.RingGeometry(11, 11.6, 20), color: accentColor, position: [plazaX, 0.02, junctionZ], rotation: [-Math.PI / 2, 0, 0] },
    ];
    for (const pw of plazaWalls) {
      parts.push(
        { geo: new THREE.BoxGeometry(pw.len, TOWN_LAYOUT.mainRoad.wallHeight, 1.05), color: PALETTE.sandstoneC, position: pw.pos, rotation: [0, pw.rotY, 0] },
        { geo: new THREE.BoxGeometry(pw.len + 0.1, 0.28, 1.2), color: accentColor, position: [pw.pos[0], pw.pos[1] + TOWN_LAYOUT.mainRoad.wallHeight / 2 + 0.14, pw.pos[2]], rotation: [0, pw.rotY, 0] },
      );
    }
    appendLandmarkParts(parts, plazaX, junctionZ, landmark, accentColor, fountainRadius);
    return buildMergedColoredGeometry(parts);
  }, [plazaWalls, plazaX, junctionZ, landmark, accentColor, fountainRadius]);

  // Merge both sidewalks into 1 mesh
  const sidewalksGeo = useMemo(() => {
    const parts: ColoredGeometryPart[] = [-1, 1].map((side) => ({
      geo: new THREE.PlaneGeometry(sideWallLen + 6, sidewalkW),
      color: PALETTE.sidewalk,
      position: [sideWallCenterX, 0.025, junctionZ + side * (halfRoad + sidewalkW / 2)],
      rotation: [-Math.PI / 2, 0, 0],
    }));
    return buildMergedColoredGeometry(parts);
  }, [sideWallLen, sideWallCenterX, junctionZ, halfRoad, sidewalkW]);

  useEffect(() => {
    return () => {
      mergedStaticGeo?.dispose();
      sidewalksGeo?.dispose();
    };
  }, [mergedStaticGeo, sidewalksGeo]);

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
        const h = 9.5 + seeded(seed++) * 8.0;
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

    for (let dist = minDist + 8; dist < maxDist; dist += 28) {
      const x = direction * dist;
      lamps.push({ x, z: junctionZ - (halfRoad + 0.9) });
      lamps.push({ x, z: junctionZ + (halfRoad + 0.9) });
      trees.push({ x: x + direction * 11, z: junctionZ - (halfRoad + 2.3), scale: 0.95 + seeded(seed++) * 0.28 });
      trees.push({ x: x + direction * 11, z: junctionZ + (halfRoad + 2.3), scale: 0.95 + seeded(seed++) * 0.28 });
    }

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

  const vertexMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const instancedMat = useMemo(() => getSharedInstancedLambertMaterial(), []);
  const asphaltMat = useMemo(() => getSharedLambertMaterial(PALETTE.asphalt), []);
  const stripeMat = useMemo(() => getSharedLambertMaterial(PALETTE.chickpeaGold), []);
  const parapetMat = useMemo(() => getSharedLambertMaterial(accentColor), [accentColor]);
  const balconyMat = useMemo(() => getSharedLambertMaterial('#6D472A'), []);
  const acMat = useMemo(() => getSharedLambertMaterial('#D9D4C8'), []);
  const poleMat = useMemo(() => getSharedLambertMaterial(PALETTE.nightBlue), []);
  const bulbMat = useMemo(() => getSharedLambertMaterial(PALETTE.warmBulb, { emissive: '#FFB94D', emissiveIntensity: 1.0 }), []);
  const trunkMat = useMemo(() => getSharedLambertMaterial('#6D4C34'), []);

  return (
    <group name={`neighborhood_${id}`}>
      {/* ALWAYS-ACTIVE FIXED PHYSICS COLLIDERS */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[sideWallLen / 2, 2.5, 0.6]}
          position={[sideWallCenterX, 2.5, junctionZ - spanHalf - 0.6]}
        />
        <CuboidCollider
          args={[sideWallLen / 2, 2.5, 0.6]}
          position={[sideWallCenterX, 2.5, junctionZ + spanHalf + 0.6]}
        />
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

      {/* Road surface, turnaround plaza & merged sidewalks */}
      <mesh position={[roadCenterX, 0.005, junctionZ]} rotation={[-Math.PI / 2, 0, 0]} material={asphaltMat} receiveShadow={enableShadows}>
        <planeGeometry args={[roadLen, roadWidth]} />
      </mesh>
      <mesh position={[plazaX, 0.006, junctionZ]} rotation={[-Math.PI / 2, 0, 0]} material={asphaltMat} receiveShadow={enableShadows}>
        <circleGeometry args={[plazaRadius, 20]} />
      </mesh>
      {sidewalksGeo && <mesh geometry={sidewalksGeo} material={vertexMat} />}

      {/* CULLED VISUAL GROUP */}
      <group ref={(g) => registerZoneGroup(id, g)}>
        {/* Merged plaza walls + decorative ring + unique landmark (1 draw call!) */}
        {mergedStaticGeo && (
          <mesh
            geometry={mergedStaticGeo}
            material={vertexMat}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
          />
        )}

        <instancedMesh ref={stripeRef} args={[undefined, undefined, layout.stripes.length]} material={stripeMat}>
          <planeGeometry args={[3.4, 0.24]} />
        </instancedMesh>

        <instancedMesh
          ref={facadeRef}
          args={[undefined, undefined, layout.buildings.length]}
          material={instancedMat}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={parapetRef} args={[undefined, undefined, layout.buildings.length]} material={parapetMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={shutterRef} args={[undefined, undefined, layout.buildings.length]} material={instancedMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={balconyRef} args={[undefined, undefined, layout.buildings.length]} material={balconyMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={acRef} args={[undefined, undefined, layout.buildings.length]} material={acMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>

        <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.lamps.length]} material={poleMat}>
          <cylinderGeometry args={[0.06, 0.09, 4.5, 5]} />
        </instancedMesh>
        <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.lamps.length]} material={bulbMat}>
          <sphereGeometry args={[0.22, 5, 4]} />
        </instancedMesh>

        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]} material={trunkMat}>
          <cylinderGeometry args={[0.1, 0.14, 1.35, 5]} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.trees.length]} material={instancedMat}>
          <dodecahedronGeometry args={[0.98, 0]} />
        </instancedMesh>
      </group>
    </group>
  );
}
