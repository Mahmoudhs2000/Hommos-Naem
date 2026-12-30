import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '@/src/config/gameConfig';
import { SHOP_CONFIG } from '@/src/config/streetConfig';
import { TOWN_LAYOUT } from '@/src/config/townLayout';
import { FarmZone } from './FarmZone';
import { GateArchSign } from './GateArchSign';
import { MainHummusShop } from './MainHummusShop';
import { NeighborhoodZone } from './NeighborhoodZone';
import { OldQuarterZone } from './OldQuarterZone';
import { finalizeInstancedMesh, seeded } from './townMath';

interface TownEnvironmentProps {
  enableShadows: boolean;
}

interface MainBuildingData {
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

interface WallSegmentZ {
  key: string;
  x: number;
  zStart: number;
  zEnd: number;
  height: number;
}

interface ZoneCullBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cullDist: number;
}

const STONE_COLORS = ['#E8CFA8', '#DFBA8F', '#F0DEC0', '#D9A77F', '#E4C29A'];
const SHUTTER_COLORS = ['#2F7D4A', '#354D6E', '#B85438', '#4E6B68', '#C68C3B'];
const LAUNDRY_COLORS = ['#FFF1D0', '#D9482B', '#E9B44C', '#4D7EA8', '#2F7D4A', '#E88D67'];

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/** Computes horizontal distance from point (px, pz) to an axis-aligned rectangle. */
function distToAABB(px: number, pz: number, b: ZoneCullBounds): number {
  const dx = px < b.minX ? b.minX - px : px > b.maxX ? px - b.maxX : 0;
  const dz = pz < b.minZ ? b.minZ - pz : pz > b.maxZ ? pz - b.maxZ : 0;
  return Math.hypot(dx, dz);
}

/** Splits a continuous line [minZ, maxZ] by removing gap intervals [gapMin, gapMax]. */
function splitByGaps(
  minZ: number,
  maxZ: number,
  gaps: [number, number][],
): [number, number][] {
  const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  let cursor = minZ;
  for (const [g0, g1] of sorted) {
    if (g0 > cursor + 0.5) {
      out.push([cursor, Math.min(g0, maxZ)]);
    }
    cursor = Math.max(cursor, g1);
  }
  if (cursor < maxZ - 0.5) {
    out.push([cursor, maxZ]);
  }
  return out;
}

/**
 * Full small-town Damascene world connecting:
 * - Main Hummus Shop & central boulevard
 * - 3 residential neighborhoods (يحمور، المنطار، حصين البحر)
 * - Hilltop old quarter (دوير الشيخ سعد) reached by a smooth sloped road
 * - Rural farm (مزرعة بيت كمونة) outside town
 *
 * Uses InstancedMesh, merged static BufferGeometry, simple box colliders,
 * fog, and throttled distance-based zone visibility culling for 60 FPS on Android.
 */
export function TownEnvironment({ enableShadows }: TownEnvironmentProps) {
  const m = TOWN_LAYOUT.mainRoad;
  const oq = TOWN_LAYOUT.oldQuarter;
  const farm = TOWN_LAYOUT.farm;
  const perf = TOWN_LAYOUT.performance;

  const zoneGroupsRef = useRef<Map<string, THREE.Group>>(new Map());
  const zoneCheckTimerRef = useRef(0);

  const registerZoneGroup = useMemo(
    () => (id: string, group: THREE.Group | null) => {
      if (group) {
        zoneGroupsRef.current.set(id, group);
      } else {
        zoneGroupsRef.current.delete(id);
      }
    },
    [],
  );

  // Bounding rectangles for fast zero-allocation zone culling
  const zoneBounds = useMemo<Record<string, ZoneCullBounds>>(() => {
    const bounds: Record<string, ZoneCullBounds> = {
      mainStreet: {
        minX: -32,
        maxX: 32,
        minZ: m.northEndZ,
        maxZ: m.urbanSouthEndZ,
        cullDist: perf.shopZoneCullDistance,
      },
      ruralRoad: {
        minX: -28,
        maxX: 28,
        minZ: m.urbanSouthEndZ,
        maxZ: m.southEndZ + 12,
        cullDist: perf.ruralRoadCullDistance,
      },
      [oq.id]: {
        minX: -48,
        maxX: 48,
        minZ: oq.plazaZ - 35,
        maxZ: oq.rampStartZ + 10,
        cullDist: oq.cullDistance,
      },
      [farm.id]: {
        minX: 0,
        maxX: farm.yardX + 48,
        minZ: farm.junctionZ - 48,
        maxZ: farm.junctionZ + 48,
        cullDist: farm.cullDistance,
      },
    };
    for (const n of TOWN_LAYOUT.neighborhoods) {
      bounds[n.id] = {
        minX: n.direction > 0 ? 14 : n.plazaX - 38,
        maxX: n.direction > 0 ? n.plazaX + 38 : -14,
        minZ: n.junctionZ - 40,
        maxZ: n.junctionZ + 40,
        cullDist: n.cullDistance,
      };
    }
    return bounds;
  }, [m, oq, farm, perf]);

  // Throttled zone visibility culling (every 0.25s, zero React state updates)
  useFrame(({ camera }, delta) => {
    zoneCheckTimerRef.current += delta;
    if (zoneCheckTimerRef.current < perf.zoneCheckIntervalSec) {
      return;
    }
    zoneCheckTimerRef.current = 0;

    const cx = camera.position.x;
    const cz = camera.position.z;
    zoneGroupsRef.current.forEach((group, id) => {
      const b = zoneBounds[id];
      if (!b) return;
      const dist = distToAABB(cx, cz, b);
      group.visible = dist <= b.cullDist;
    });
  });

  // Main road boundary walls with exact openings for every neighborhood junction & farm road
  const mainSideWalls = useMemo<WallSegmentZ[]>(() => {
    const westGapsUrban: [number, number][] = [];
    const eastGapsUrban: [number, number][] = [];
    const eastGapsRural: [number, number][] = [];

    for (const n of TOWN_LAYOUT.neighborhoods) {
      const openHalf = n.roadWidth / 2 + 3.2; // road + sidewalk apron
      const gap: [number, number] = [n.junctionZ - openHalf, n.junctionZ + openHalf];
      if (n.direction < 0) westGapsUrban.push(gap);
      else eastGapsUrban.push(gap);
    }

    eastGapsRural.push([farm.junctionZ - farm.branchHalfWidth - 1.2, farm.junctionZ + farm.branchHalfWidth + 1.2]);

    const segs: WallSegmentZ[] = [];
    splitByGaps(m.northEndZ, m.urbanSouthEndZ, westGapsUrban).forEach(([z0, z1], i) => {
      segs.push({ key: `wu-${i}`, x: -(m.spanHalf + 0.6), zStart: z0, zEnd: z1, height: 2.5 });
    });
    splitByGaps(m.northEndZ, m.urbanSouthEndZ, eastGapsUrban).forEach(([z0, z1], i) => {
      segs.push({ key: `eu-${i}`, x: m.spanHalf + 0.6, zStart: z0, zEnd: z1, height: 2.5 });
    });
    // Rural south extension walls/fences
    segs.push({
      key: 'wr-0',
      x: -(m.ruralHalfWidth + 1.4),
      zStart: m.urbanSouthEndZ,
      zEnd: m.southEndZ + m.ruralHalfWidth + 2,
      height: 1.8,
    });
    splitByGaps(m.urbanSouthEndZ, m.southEndZ + m.ruralHalfWidth + 2, eastGapsRural).forEach(([z0, z1], i) => {
      segs.push({ key: `er-${i}`, x: m.ruralHalfWidth + 1.4, zStart: z0, zEnd: z1, height: 1.8 });
    });
    return segs;
  }, [m, farm]);

  // Merged static BufferGeometry for all main-road dashed centerline stripes (1 draw call!)
  const mergedStripesGeo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let z = m.northEndZ + 12; z <= m.southEndZ - 10; z += 9.5) {
      const skipJunction = TOWN_LAYOUT.neighborhoods.some((n) => Math.abs(z - n.junctionZ) < 10);
      if (skipJunction) continue;
      const g = new THREE.PlaneGeometry(0.26, 3.6);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.022, z);
      parts.push(g);
    }
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged;
  }, [m]);

  // Merged distant low-poly horizon hills (1 draw call!)
  const mergedHillsGeo = useMemo(() => {
    const hillSpecs: { pos: [number, number, number]; scale: [number, number, number] }[] = [
      { pos: [-110, -8, -80], scale: [2.8, 1.8, 7.5] },
      { pos: [-340, -10, 120], scale: [3.2, 2.2, 6.5] },
      { pos: [350, -9, -110], scale: [3.0, 2.0, 6.5] },
      { pos: [340, -10, 240], scale: [3.0, 1.9, 6.2] },
      { pos: [0, -12, -490], scale: [6.0, 2.6, 2.6] },
      { pos: [-130, -10, 420], scale: [3.5, 1.7, 7.2] },
      { pos: [140, -10, 410], scale: [3.4, 1.6, 5.2] },
      { pos: [370, -12, 580], scale: [3.8, 2.1, 6.0] },
    ];
    const parts: THREE.BufferGeometry[] = [];
    for (const h of hillSpecs) {
      const g = new THREE.DodecahedronGeometry(18, 0);
      g.scale(h.scale[0], h.scale[1], h.scale[2]);
      g.translate(h.pos[0], h.pos[1], h.pos[2]);
      parts.push(g);
    }
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged;
  }, []);

  useEffect(() => {
    return () => {
      mergedStripesGeo?.dispose();
      mergedHillsGeo?.dispose();
    };
  }, [mergedStripesGeo, mergedHillsGeo]);

  // Main street buildings, lamps, trees, laundry lines
  const mainLayout = useMemo(() => {
    const buildings: MainBuildingData[] = [];
    const lamps: { x: number; z: number }[] = [];
    const trees: { x: number; z: number; scale: number }[] = [];
    const laundryLines: { z: number; y: number }[] = [];
    let seed = 1;

    for (const side of [-1, 1] as const) {
      let z = m.northEndZ + 14;
      while (z < m.urbanSouthEndZ - 12) {
        const d = 11 + Math.floor(seeded(seed++) * 5);

        // Leave clear gap for Main Hummus Shop on West side (z = 0)
        if (side === -1 && Math.abs(z) < SHOP_CONFIG.width * 0.5 + d * 0.65) {
          z += d * 0.55 + 4;
          continue;
        }
        // Leave clear gap for every side neighborhood junction opening
        const blockedByJunction = TOWN_LAYOUT.neighborhoods.some(
          (n) => n.direction === side && Math.abs(z - n.junctionZ) < n.roadWidth * 0.5 + 4.8 + d * 0.55,
        );
        if (blockedByJunction) {
          z += d * 0.55 + 5;
          continue;
        }

        const h = 7.8 + seeded(seed++) * 6.5;
        const w = 7.8 + seeded(seed++) * 2.8;
        const x = side * (m.spanHalf + w / 2 + 0.1);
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
        z += d + 1.0;
      }
    }

    for (let z = m.northEndZ + 16; z <= m.urbanSouthEndZ - 12; z += 26) {
      const nearJunction = TOWN_LAYOUT.neighborhoods.some((n) => Math.abs(z - n.junctionZ) < 12);
      if (Math.abs(z) > 10 && !nearJunction) {
        lamps.push({ x: -(m.halfWidth + 0.85), z });
      }
      if (!nearJunction) {
        lamps.push({ x: m.halfWidth + 0.85, z });
      }
    }

    for (let z = m.northEndZ + 24; z <= m.urbanSouthEndZ - 18; z += 36) {
      const nearWestGap =
        Math.abs(z) < 14 ||
        TOWN_LAYOUT.neighborhoods.some((n) => n.direction < 0 && Math.abs(z - n.junctionZ) < 15);
      const nearEastGap = TOWN_LAYOUT.neighborhoods.some(
        (n) => n.direction > 0 && Math.abs(z - n.junctionZ) < 15,
      );
      if (!nearWestGap) {
        trees.push({ x: -(m.halfWidth + 2.8), z, scale: 0.95 + seeded(seed++) * 0.3 });
      }
      if (!nearEastGap) {
        trees.push({ x: m.halfWidth + 2.8, z: z + 5, scale: 0.95 + seeded(seed++) * 0.3 });
      }
    }

    [-182, -148, -68, -32, 30, 68, 165, 195].forEach((z, i) => {
      laundryLines.push({ z, y: 6.6 + (i % 2) * 0.8 });
    });

    return { buildings, lamps, trees, laundryLines };
  }, [m]);

  // Rural southern road trees & fence posts
  const ruralLayout = useMemo(() => {
    const trees: { x: number; z: number; scale: number }[] = [];
    const fencePosts: { x: number; z: number }[] = [];
    const fenceRails: { x: number; z: number; len: number }[] = [];
    let seed = 555;

    for (let z = m.urbanSouthEndZ + 12; z < m.southEndZ - 12; z += 26) {
      trees.push({ x: -(m.ruralHalfWidth + 6.5 + seeded(seed++) * 5), z, scale: 1.05 + seeded(seed++) * 0.35 });
      trees.push({ x: m.ruralHalfWidth + 6.5 + seeded(seed++) * 5, z: z + 8, scale: 1.05 + seeded(seed++) * 0.35 });
    }
    for (let z = m.urbanSouthEndZ + 6; z <= m.southEndZ + 4; z += 12) {
      fencePosts.push({ x: -(m.ruralHalfWidth + 1.3), z });
      if (Math.abs(z - farm.junctionZ) > farm.branchHalfWidth + 2) {
        fencePosts.push({ x: m.ruralHalfWidth + 1.3, z });
      }
      if (z + 12 <= m.southEndZ + 4) {
        fenceRails.push({ x: -(m.ruralHalfWidth + 1.3), z: z + 6, len: 12 });
        if (Math.abs(z + 6 - farm.junctionZ) > farm.branchHalfWidth + 6) {
          fenceRails.push({ x: m.ruralHalfWidth + 1.3, z: z + 6, len: 12 });
        }
      }
    }
    return { trees, fencePosts, fenceRails };
  }, [m, farm]);

  const facadeRef = useRef<THREE.InstancedMesh>(null);
  const parapetRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);
  const balconyRef = useRef<THREE.InstancedMesh>(null);
  const acRef = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const laundryClothRef = useRef<THREE.InstancedMesh>(null);

  const ruralTrunkRef = useRef<THREE.InstancedMesh>(null);
  const ruralCanopyRef = useRef<THREE.InstancedMesh>(null);
  const ruralPostRef = useRef<THREE.InstancedMesh>(null);
  const ruralRailRef = useRef<THREE.InstancedMesh>(null);

  const laundryClothsCount = mainLayout.laundryLines.length * 7;

  useLayoutEffect(() => {
    const { buildings, lamps, trees, laundryLines } = mainLayout;
    buildings.forEach((b, i) => {
      _dummy.position.set(b.x, b.h / 2, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(b.w, b.h, b.d);
      _dummy.updateMatrix();
      facadeRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.color);
      facadeRef.current?.setColorAt(i, _color);

      _dummy.position.set(b.x, b.h + 0.18, b.z);
      _dummy.scale.set(b.w + 0.25, 0.36, b.d + 0.25);
      _dummy.updateMatrix();
      parapetRef.current?.setMatrixAt(i, _dummy.matrix);

      const frontX = b.x - b.side * (b.w / 2);
      _dummy.position.set(frontX - b.side * 0.06, 1.5, b.z);
      _dummy.scale.set(0.14, 2.8, b.d * 0.52);
      _dummy.updateMatrix();
      shutterRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(b.shutterColor);
      shutterRef.current?.setColorAt(i, _color);

      if (b.hasBalcony) {
        _dummy.position.set(frontX - b.side * 0.55, 4.9, b.z);
        _dummy.scale.set(1.1, 0.95, b.d * 0.48);
      } else {
        _dummy.position.set(0, -60, 0);
        _dummy.scale.set(0.01, 0.01, 0.01);
      }
      _dummy.updateMatrix();
      balconyRef.current?.setMatrixAt(i, _dummy.matrix);

      if (b.hasAC) {
        _dummy.position.set(frontX - b.side * 0.28, 3.6, b.z + b.d * 0.3);
        _dummy.scale.set(0.45, 0.56, 0.85);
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
      _dummy.rotation.set(0, i * 0.7, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.35 * t.scale, t.z);
      _dummy.updateMatrix();
      canopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : PALETTE.parsleyGreen);
      canopyRef.current?.setColorAt(i, _color);
    });

    let clothIdx = 0;
    laundryLines.forEach((line, li) => {
      for (let k = 0; k < 7; k++) {
        const t = (k + 1) / 8;
        const x = -11.5 + t * 23;
        const sag = Math.sin(t * Math.PI) * 1.1;
        _dummy.position.set(x, line.y - sag - 0.35, line.z);
        _dummy.rotation.set(0.08 * (k % 2 === 0 ? 1 : -1), 0, 0.04);
        _dummy.scale.set(1.0 + (k % 2) * 0.25, 0.72 + (k % 3) * 0.14, 0.08);
        _dummy.updateMatrix();
        laundryClothRef.current?.setMatrixAt(clothIdx, _dummy.matrix);
        _color.set(LAUNDRY_COLORS[(li * 3 + k) % LAUNDRY_COLORS.length]);
        laundryClothRef.current?.setColorAt(clothIdx, _color);
        clothIdx++;
      }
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
    finalizeInstancedMesh(laundryClothRef.current, true);
  }, [mainLayout]);

  useLayoutEffect(() => {
    ruralLayout.trees.forEach((t, i) => {
      _dummy.position.set(t.x, 1.2 * t.scale, t.z);
      _dummy.rotation.set(0, i * 0.85, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      ruralTrunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.45 * t.scale, t.z);
      _dummy.updateMatrix();
      ruralCanopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : '#5E7C4B');
      ruralCanopyRef.current?.setColorAt(i, _color);
    });

    ruralLayout.fencePosts.forEach((p, i) => {
      _dummy.position.set(p.x, 0.7, p.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      ruralPostRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    ruralLayout.fenceRails.forEach((r, i) => {
      _dummy.position.set(r.x, 0.92, r.z);
      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.scale.set(r.len, 0.14, 0.12);
      _dummy.updateMatrix();
      ruralRailRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    finalizeInstancedMesh(ruralTrunkRef.current);
    finalizeInstancedMesh(ruralCanopyRef.current, true);
    finalizeInstancedMesh(ruralPostRef.current);
    finalizeInstancedMesh(ruralRailRef.current);
  }, [ruralLayout]);

  const urbanLen = m.urbanSouthEndZ - m.northEndZ;
  const urbanCenterZ = (m.urbanSouthEndZ + m.northEndZ) / 2;
  const ruralLen = m.southEndZ - m.urbanSouthEndZ + 12;
  const ruralCenterZ = (m.southEndZ + m.urbanSouthEndZ) / 2 + 4;

  return (
    <group name="syrian_small_town">
      {/* Continuous flat physics ground plane covering the entire town base (y = 0) */}
      <RigidBody type="fixed" colliders={false} friction={1.0}>
        <CuboidCollider args={[520, 0.5, 680]} position={[0, -0.5, 160]} />
        <mesh position={[0, -0.06, 160]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[1100, 1400]} />
          <meshStandardMaterial color="#C89F74" roughness={0.96} />
        </mesh>
      </RigidBody>

      {/* Main urban road + rural southern continuation (ends cleanly at northEndZ = -215) */}
      <mesh position={[0, 0.0, urbanCenterZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[m.width, urbanLen]} />
        <meshStandardMaterial color={PALETTE.asphalt} roughness={0.91} />
      </mesh>
      <mesh position={[0, 0.002, ruralCenterZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[m.ruralHalfWidth * 2, ruralLen]} />
        <meshStandardMaterial color="#585450" roughness={0.94} />
      </mesh>

      {/* Merged dashed centerline stripes along the entire main road (1 draw call) */}
      {mergedStripesGeo && (
        <mesh geometry={mergedStripesGeo}>
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.84} />
        </mesh>
      )}

      {/* Sidewalks along the urban central road (with clean openings at junctions) */}
      {[-1, 1].map((side) => {
        const gaps: [number, number][] = TOWN_LAYOUT.neighborhoods
          .filter((n) => n.direction === side)
          .map((n) => [n.junctionZ - n.roadWidth / 2 - 2.6, n.junctionZ + n.roadWidth / 2 + 2.6]);
        return splitByGaps(m.northEndZ + 2, m.urbanSouthEndZ, gaps).map(([z0, z1], idx) => (
          <mesh
            key={`msw-${side}-${idx}`}
            position={[side * (m.halfWidth + m.sidewalkWidth / 2), 0.025, (z0 + z1) / 2]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow={enableShadows}
          >
            <planeGeometry args={[m.sidewalkWidth, z1 - z0]} />
            <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.89} />
          </mesh>
        ));
      })}

      {/* Main road side boundary colliders (split cleanly around junctions) */}
      <RigidBody type="fixed" colliders={false}>
        {mainSideWalls.map((seg) => {
          const len = seg.zEnd - seg.zStart;
          return (
            <CuboidCollider
              key={seg.key}
              args={[0.6, seg.height / 2, len / 2]}
              position={[seg.x, seg.height / 2, (seg.zStart + seg.zEnd) / 2]}
            />
          );
        })}
        {/* Funnel walls guiding players cleanly onto the sloped hill road at northEndZ */}
        <CuboidCollider
          args={[3.2, 2.0, 0.7]}
          position={[-(oq.rampHalfWidth + 3.2), 2.0, m.northEndZ]}
        />
        <CuboidCollider
          args={[3.2, 2.0, 0.7]}
          position={[oq.rampHalfWidth + 3.2, 2.0, m.northEndZ]}
        />
        {/* South road end cap */}
        <CuboidCollider
          args={[m.ruralHalfWidth + 3.0, 1.8, 0.7]}
          position={[0, 1.8, m.southEndZ + m.ruralHalfWidth + 1.8]}
        />
      </RigidBody>

      {/* Main Hummus Shop (always mounted & visible near spawn) */}
      <MainHummusShop enableShadows={enableShadows} />

      {/* Entrance Gate Signs at all 5 town areas (readable from BOTH directions, never mirrored) */}
      {TOWN_LAYOUT.neighborhoods.map((n) => (
        <GateArchSign
          key={`gate-${n.id}`}
          text={n.nameAr}
          position={[n.direction * n.gateOffsetX, 0, n.junctionZ]}
          rotationY={Math.PI / 2}
          clearWidth={n.roadWidth + 1.2}
          accentColor={n.accentColor}
          enableShadows={enableShadows}
        />
      ))}
      <GateArchSign
        key="gate-dweir"
        text={oq.nameAr}
        position={[0, 0, oq.gateZ]}
        rotationY={0}
        clearWidth={oq.rampHalfWidth * 2 + 0.8}
        accentColor={oq.accentColor}
        enableShadows={enableShadows}
      />
      <GateArchSign
        key="gate-farm"
        text={farm.nameAr}
        position={[farm.gateX, 0, farm.junctionZ]}
        rotationY={Math.PI / 2}
        clearWidth={farm.branchHalfWidth * 2 + 1.2}
        accentColor={PALETTE.parsleyGreen}
        isFarm
        enableShadows={enableShadows}
      />

      {/* CULLED MAIN STREET VISUALS */}
      <group ref={(g) => registerZoneGroup('mainStreet', g)}>
        <instancedMesh
          ref={facadeRef}
          args={[undefined, undefined, mainLayout.buildings.length]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.88} metalness={0.02} />
        </instancedMesh>
        <instancedMesh ref={parapetRef} args={[undefined, undefined, mainLayout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#8A6C56" roughness={0.85} />
        </instancedMesh>
        <instancedMesh ref={shutterRef} args={[undefined, undefined, mainLayout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.62} metalness={0.28} />
        </instancedMesh>
        <instancedMesh ref={balconyRef} args={[undefined, undefined, mainLayout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#6D472A" roughness={0.8} />
        </instancedMesh>
        <instancedMesh ref={acRef} args={[undefined, undefined, mainLayout.buildings.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#D9D4C8" roughness={0.55} metalness={0.22} />
        </instancedMesh>

        <instancedMesh ref={lampPoleRef} args={[undefined, undefined, mainLayout.lamps.length]}>
          <cylinderGeometry args={[0.06, 0.09, 4.5, 6]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.52} metalness={0.45} />
        </instancedMesh>
        <instancedMesh ref={lampBulbRef} args={[undefined, undefined, mainLayout.lamps.length]}>
          <sphereGeometry args={[0.22, 6, 6]} />
          <meshStandardMaterial color={PALETTE.warmBulb} emissive="#FFB94D" emissiveIntensity={1.5} roughness={0.2} />
        </instancedMesh>

        <instancedMesh ref={trunkRef} args={[undefined, undefined, mainLayout.trees.length]}>
          <cylinderGeometry args={[0.1, 0.14, 1.35, 6]} />
          <meshStandardMaterial color="#6D4C34" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, mainLayout.trees.length]}>
          <dodecahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial roughness={0.86} />
        </instancedMesh>

        <instancedMesh ref={laundryClothRef} args={[undefined, undefined, laundryClothsCount]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.88} />
        </instancedMesh>
        {mainLayout.laundryLines.map((line, idx) => (
          <mesh
            key={`rope-${idx}`}
            position={[0, line.y - 0.52, line.z]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.025, 0.025, 24.5, 5]} />
            <meshStandardMaterial color="#3A3530" roughness={0.9} />
          </mesh>
        ))}

        {/* Small visual curb caps closing the hill ramp mouth */}
        {[-1, 1].map((side) => (
          <mesh
            key={`funnel-${side}`}
            position={[side * (oq.rampHalfWidth + 3.2), 1.0, m.northEndZ]}
          >
            <boxGeometry args={[6.4, 2.0, 1.3]} />
            <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* CULLED RURAL SOUTHERN ROAD VISUALS */}
      <group ref={(g) => registerZoneGroup('ruralRoad', g)}>
        <instancedMesh ref={ruralTrunkRef} args={[undefined, undefined, ruralLayout.trees.length]}>
          <cylinderGeometry args={[0.12, 0.16, 1.4, 6]} />
          <meshStandardMaterial color="#6D4C34" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={ruralCanopyRef} args={[undefined, undefined, ruralLayout.trees.length]}>
          <dodecahedronGeometry args={[1.1, 0]} />
          <meshStandardMaterial roughness={0.88} />
        </instancedMesh>
        <instancedMesh ref={ruralPostRef} args={[undefined, undefined, ruralLayout.fencePosts.length]}>
          <boxGeometry args={[0.24, 1.4, 0.24]} />
          <meshStandardMaterial color="#5C3B22" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={ruralRailRef} args={[undefined, undefined, ruralLayout.fenceRails.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#7B5434" roughness={0.88} />
        </instancedMesh>
      </group>

      {/* 3 Residential Neighborhood Zones */}
      {TOWN_LAYOUT.neighborhoods.map((cfg) => (
        <NeighborhoodZone
          key={cfg.id}
          config={cfg}
          enableShadows={enableShadows}
          registerZoneGroup={registerZoneGroup}
        />
      ))}

      {/* Popular Old Quarter on the Hill */}
      <OldQuarterZone enableShadows={enableShadows} registerZoneGroup={registerZoneGroup} />

      {/* Rural Farm Outside Town */}
      <FarmZone enableShadows={enableShadows} registerZoneGroup={registerZoneGroup} />

      {/* Merged distant warm low-poly hillsides (1 draw call) */}
      {mergedHillsGeo && (
        <mesh geometry={mergedHillsGeo}>
          <meshStandardMaterial color="#C88B60" roughness={0.96} />
        </mesh>
      )}
    </group>
  );
}
