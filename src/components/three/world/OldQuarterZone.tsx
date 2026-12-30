import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { buildRampSegments, TOWN_LAYOUT } from '@/src/config/townLayout';
import {
  buildMergedColoredGeometry,
  type ColoredGeometryPart,
  getSharedInstancedLambertMaterial,
  getSharedLambertMaterial,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';
import { buildPlazaArcWalls, finalizeInstancedMesh, seeded } from './townMath';

interface OldQuarterZoneProps {
  enableShadows: boolean;
  registerZoneGroup: (id: string, group: THREE.Group | null) => void;
}

interface OldHouseData {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  side: -1 | 1;
  color: string;
  shutterColor: string;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * دوير الشيخ سعد — popular old quarter atop a hillside.
 * All ramp road slabs, curbs, skirts, plaza walls, well & welcome arch merge
 * into 2 vertex-colored Lambert draw calls while keeping all Rapier slab colliders intact.
 */
export function OldQuarterZone({ enableShadows, registerZoneGroup }: OldQuarterZoneProps) {
  const oq = TOWN_LAYOUT.oldQuarter;
  const rampSegments = useMemo(() => buildRampSegments(), []);
  const slabThickness = 1.2;
  const streetLen = Math.abs(oq.plazaZ - oq.rampEndZ);
  const streetCenterZ = (oq.rampEndZ + oq.plazaZ) / 2;
  const plateauDepth = 132;
  const plateauCenterZ = oq.rampEndZ - plateauDepth / 2;

  const plazaWalls = useMemo(
    () =>
      buildPlazaArcWalls(
        0,
        oq.elevation,
        oq.plazaZ,
        oq.plazaRadius,
        2.1,
        oq.streetSpanHalf,
        0,
        10,
        'oq-pw',
      ),
    [oq.elevation, oq.plazaZ, oq.plazaRadius, oq.streetSpanHalf],
  );

  // Merge all 12 ramp road slabs + 24 curbs + earth skirts + plateau + sidewalks into 1 draw call
  const mergedTerrainGeo = useMemo(() => {
    const parts: ColoredGeometryPart[] = [];
    const halfT = slabThickness / 2;
    for (const seg of rampSegments) {
      const posY = seg.centerY - halfT * Math.cos(seg.angleX);
      const posZ = seg.centerZ - halfT * Math.sin(seg.angleX);
      const skirtTop = Math.max(0.0, seg.centerY - slabThickness - 0.12);
      const skirtHeight = skirtTop + 0.4;

      parts.push({
        geo: new THREE.BoxGeometry(oq.rampHalfWidth * 2, slabThickness, seg.length),
        color: '#4A4947',
        position: [0, posY, posZ],
        rotation: [seg.angleX, 0, 0],
      });

      const cosA = Math.cos(seg.angleX);
      const sinA = Math.sin(seg.angleX);
      for (const side of [-1, 1]) {
        const localY = halfT + 0.65;
        parts.push({
          geo: new THREE.BoxGeometry(0.9, 1.4, seg.length),
          color: PALETTE.sandstoneB,
          position: [
            side * (oq.rampHalfWidth + 0.45),
            posY + localY * cosA,
            posZ + localY * sinA,
          ],
          rotation: [seg.angleX, 0, 0],
        });
      }

      if (skirtTop > 0.08) {
        parts.push({
          geo: new THREE.BoxGeometry(oq.rampHalfWidth * 2 + 12, skirtHeight, 9.2),
          color: '#BFA07A',
          position: [0, skirtTop / 2 - 0.2, seg.centerZ],
        });
      }
    }

    // Solid hillside mass & hilltop sidewalks
    parts.push(
      { geo: new THREE.BoxGeometry(128, oq.elevation, plateauDepth), color: '#BFA07A', position: [0, oq.elevation / 2 - 0.04, plateauCenterZ] },
      { geo: new THREE.PlaneGeometry(3.5, streetLen), color: '#C8B79D', position: [-(oq.streetHalfWidth + 1.75), oq.elevation + 0.04, streetCenterZ], rotation: [-Math.PI / 2, 0, 0] },
      { geo: new THREE.PlaneGeometry(3.5, streetLen), color: '#C8B79D', position: [oq.streetHalfWidth + 1.75, oq.elevation + 0.04, streetCenterZ], rotation: [-Math.PI / 2, 0, 0] },
    );

    return buildMergedColoredGeometry(parts);
  }, [rampSegments, oq, plateauCenterZ, streetLen, streetCenterZ]);

  // Merge plaza walls, stone well & welcome arch into 1 draw call inside culled group
  const mergedStaticGeo = useMemo(() => {
    const parts: ColoredGeometryPart[] = [];
    for (const pw of plazaWalls) {
      parts.push(
        { geo: new THREE.BoxGeometry(pw.len, 2.1, 1.0), color: PALETTE.sandstoneB, position: pw.pos, rotation: [0, pw.rotY, 0] },
        { geo: new THREE.BoxGeometry(pw.len + 0.1, 0.22, 1.16), color: oq.accentColor, position: [pw.pos[0], pw.pos[1] + 1.15, pw.pos[2]], rotation: [0, pw.rotY, 0] },
      );
    }

    // Central stone well & wooden canopy
    parts.push(
      { geo: new THREE.CylinderGeometry(oq.wellRadius, oq.wellRadius + 0.22, 1.3, 10), color: '#B8A68C', position: [0, oq.elevation + 0.65, oq.plazaZ] },
      { geo: new THREE.CylinderGeometry(oq.wellRadius - 0.35, oq.wellRadius - 0.35, 0.2, 10), color: '#27404C', position: [0, oq.elevation + 1.15, oq.plazaZ] },
      { geo: new THREE.BoxGeometry(0.24, 2.6, 0.24), color: '#5C3B22', position: [-1.5, oq.elevation + 2.4, oq.plazaZ] },
      { geo: new THREE.BoxGeometry(0.24, 2.6, 0.24), color: '#5C3B22', position: [1.5, oq.elevation + 2.4, oq.plazaZ] },
      { geo: new THREE.BoxGeometry(3.8, 0.24, 1.4), color: '#6D472A', position: [0, oq.elevation + 3.7, oq.plazaZ] },
    );

    // Overhead stone arch welcoming drivers at top of hill
    parts.push(
      { geo: new THREE.BoxGeometry(1.5, 7.2, 1.7), color: PALETTE.sandstoneC, position: [-7.8, oq.elevation + 3.6, oq.rampEndZ - 4] },
      { geo: new THREE.BoxGeometry(1.5, 7.2, 1.7), color: PALETTE.sandstoneC, position: [7.8, oq.elevation + 3.6, oq.rampEndZ - 4] },
      { geo: new THREE.BoxGeometry(17.1, 1.35, 1.7), color: PALETTE.sandstoneB, position: [0, oq.elevation + 7.2, oq.rampEndZ - 4] },
    );

    return buildMergedColoredGeometry(parts);
  }, [plazaWalls, oq]);

  useEffect(() => {
    return () => {
      mergedTerrainGeo?.dispose();
      mergedStaticGeo?.dispose();
    };
  }, [mergedTerrainGeo, mergedStaticGeo]);

  const layout = useMemo(() => {
    const houses: OldHouseData[] = [];
    const trees: { x: number; z: number; scale: number }[] = [];
    const lamps: { x: number; z: number }[] = [];
    let seed = 707;

    for (const side of [-1, 1] as const) {
      let z = oq.rampEndZ - 8;
      while (z > oq.plazaZ + oq.plazaRadius - 1) {
        const d = 6.5 + seeded(seed++) * 3.5;
        const h = 4.8 + seeded(seed++) * 3.4;
        const w = 6.0 + seeded(seed++) * 2.8;
        houses.push({
          x: side * (oq.streetSpanHalf + w / 2 + 0.1),
          z: z - d / 2,
          w,
          h,
          d,
          side,
          color: oq.facadeColors[Math.floor(seeded(seed++) * oq.facadeColors.length)],
          shutterColor: oq.shutterColors[Math.floor(seeded(seed++) * oq.shutterColors.length)],
        });
        z -= d + 0.5;
      }
    }

    const ringCount = 7;
    for (let i = 0; i < ringCount; i++) {
      const a = 0.72 + (i / (ringCount - 1)) * (Math.PI * 2 - 1.44);
      const r = oq.plazaRadius + 5.8;
      houses.push({
        x: Math.sin(a) * r,
        z: oq.plazaZ + Math.cos(a) * r,
        w: 7.2 + seeded(seed++) * 2.5,
        h: 5.0 + seeded(seed++) * 3.2,
        d: 6.8 + seeded(seed++) * 2.2,
        side: Math.sin(a) >= 0 ? 1 : -1,
        color: oq.facadeColors[Math.floor(seeded(seed++) * oq.facadeColors.length)],
        shutterColor: oq.shutterColors[Math.floor(seeded(seed++) * oq.shutterColors.length)],
      });
    }

    for (let z = oq.rampEndZ - 14; z >= oq.plazaZ + 22; z -= 24) {
      lamps.push({ x: -(oq.streetHalfWidth + 0.75), z });
      lamps.push({ x: oq.streetHalfWidth + 0.75, z });
      trees.push({ x: -(oq.streetHalfWidth + 2.0), z: z - 8, scale: 0.92 + seeded(seed++) * 0.25 });
      trees.push({ x: oq.streetHalfWidth + 2.0, z: z - 4, scale: 0.92 + seeded(seed++) * 0.25 });
    }

    for (let i = 0; i < 6; i++) {
      const z = oq.rampStartZ - 16 - i * 15;
      trees.push({ x: -11.5 - seeded(seed++) * 6, z, scale: 1.05 + seeded(seed++) * 0.3 });
      trees.push({ x: 11.5 + seeded(seed++) * 6, z, scale: 1.05 + seeded(seed++) * 0.3 });
    }

    return { houses, trees, lamps };
  }, [oq]);

  const facadeRef = useRef<THREE.InstancedMesh>(null);
  const roofTrimRef = useRef<THREE.InstancedMesh>(null);
  const shutterRef = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const { houses, trees, lamps } = layout;

    houses.forEach((h, i) => {
      _dummy.position.set(h.x, oq.elevation + h.h / 2, h.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(h.w, h.h, h.d);
      _dummy.updateMatrix();
      facadeRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(h.color);
      facadeRef.current?.setColorAt(i, _color);

      _dummy.position.set(h.x, oq.elevation + h.h + 0.14, h.z);
      _dummy.scale.set(h.w + 0.25, 0.28, h.d + 0.25);
      _dummy.updateMatrix();
      roofTrimRef.current?.setMatrixAt(i, _dummy.matrix);

      const frontX = h.x - h.side * (h.w / 2);
      _dummy.position.set(frontX - h.side * 0.08, oq.elevation + 1.35, h.z);
      _dummy.scale.set(0.16, 2.3, h.d * 0.42);
      _dummy.updateMatrix();
      shutterRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(h.shutterColor);
      shutterRef.current?.setColorAt(i, _color);
    });

    lamps.forEach((l, i) => {
      _dummy.position.set(l.x, oq.elevation + 2.0, l.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      lampPoleRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(l.x, oq.elevation + 4.1, l.z);
      _dummy.updateMatrix();
      lampBulbRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    trees.forEach((t, i) => {
      const baseY = t.z <= oq.rampEndZ ? oq.elevation : Math.max(0, ((oq.rampStartZ - t.z) / (oq.rampStartZ - oq.rampEndZ)) * oq.elevation * 0.72);
      _dummy.position.set(t.x, baseY + 1.1 * t.scale, t.z);
      _dummy.rotation.set(0, i * 0.9, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, baseY + 2.25 * t.scale, t.z);
      _dummy.updateMatrix();
      canopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : '#63804E');
      canopyRef.current?.setColorAt(i, _color);
    });

    finalizeInstancedMesh(facadeRef.current, true);
    finalizeInstancedMesh(roofTrimRef.current);
    finalizeInstancedMesh(shutterRef.current, true);
    finalizeInstancedMesh(lampPoleRef.current);
    finalizeInstancedMesh(lampBulbRef.current);
    finalizeInstancedMesh(trunkRef.current);
    finalizeInstancedMesh(canopyRef.current, true);
  }, [layout, oq]);

  const vertexMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const instancedMat = useMemo(() => getSharedInstancedLambertMaterial(), []);
  const streetMat = useMemo(() => getSharedLambertMaterial('#665E54'), []);
  const plazaMat = useMemo(() => getSharedLambertMaterial('#6B6257'), []);
  const roofTrimMat = useMemo(() => getSharedLambertMaterial(oq.accentColor), [oq.accentColor]);
  const poleMat = useMemo(() => getSharedLambertMaterial(PALETTE.nightBlue), []);
  const bulbMat = useMemo(() => getSharedLambertMaterial(PALETTE.warmBulb, { emissive: '#FFB94D', emissiveIntensity: 1.0 }), []);
  const trunkMat = useMemo(() => getSharedLambertMaterial('#6D4C34'), []);

  return (
    <group name="old_quarter_dweir_sheikh_saad">
      {/* ALWAYS-ACTIVE PHYSICS: exact 12 sloped ramp slabs (unchanged geometry/colliders!) */}
      {rampSegments.map((seg) => {
        const halfT = slabThickness / 2;
        const posY = seg.centerY - halfT * Math.cos(seg.angleX);
        const posZ = seg.centerZ - halfT * Math.sin(seg.angleX);
        return (
          <RigidBody
            key={`ramp-${seg.index}`}
            type="fixed"
            position={[0, posY, posZ]}
            rotation={[seg.angleX, 0, 0]}
            colliders={false}
            friction={0.95}
          >
            <CuboidCollider args={[oq.rampHalfWidth, halfT, seg.length / 2]} />
            <CuboidCollider
              args={[0.45, 1.3, seg.length / 2]}
              position={[-(oq.rampHalfWidth + 0.45), halfT + 1.3, 0]}
            />
            <CuboidCollider
              args={[0.45, 1.3, seg.length / 2]}
              position={[oq.rampHalfWidth + 0.45, halfT + 1.3, 0]}
            />
          </RigidBody>
        );
      })}

      {/* Hilltop plateau physics ground & well */}
      <RigidBody type="fixed" colliders={false} friction={1.0}>
        <CuboidCollider
          args={[oq.plazaRadius + 22, 1.0, plateauDepth / 2]}
          position={[0, oq.elevation - 1.0, plateauCenterZ]}
        />
        <CuboidCollider
          args={[0.6, 2.5, streetLen / 2]}
          position={[-(oq.streetSpanHalf + 0.6), oq.elevation + 2.5, streetCenterZ]}
        />
        <CuboidCollider
          args={[0.6, 2.5, streetLen / 2]}
          position={[oq.streetSpanHalf + 0.6, oq.elevation + 2.5, streetCenterZ]}
        />
        <CylinderCollider args={[2.0, oq.wellRadius]} position={[0, oq.elevation + 2.0, oq.plazaZ]} />
      </RigidBody>

      {/* Turnaround square perimeter wall colliders */}
      {plazaWalls.map((pw) => (
        <RigidBody
          key={pw.key}
          type="fixed"
          position={pw.pos}
          rotation={[0, pw.rotY, 0]}
          colliders={false}
        >
          <CuboidCollider args={[pw.len / 2, 1.05, 0.6]} />
        </RigidBody>
      ))}

      {/* Merged ramp slabs, curbs, skirts, hillside mass & sidewalks (1 draw call!) */}
      {mergedTerrainGeo && (
        <mesh geometry={mergedTerrainGeo} material={vertexMat} receiveShadow={enableShadows} />
      )}

      {/* Hilltop cobblestone street & turnaround square */}
      <mesh
        position={[0, oq.elevation + 0.008, streetCenterZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={streetMat}
        receiveShadow={enableShadows}
      >
        <planeGeometry args={[oq.streetHalfWidth * 2 + 2.0, streetLen]} />
      </mesh>
      <mesh
        position={[0, oq.elevation + 0.014, oq.plazaZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={plazaMat}
        receiveShadow={enableShadows}
      >
        <circleGeometry args={[oq.plazaRadius, 20]} />
      </mesh>

      {/* CULLED VISUAL GROUP */}
      <group ref={(g) => registerZoneGroup(oq.id, g)}>
        {/* Merged plaza walls + well + welcome arch (1 draw call!) */}
        {mergedStaticGeo && (
          <mesh
            geometry={mergedStaticGeo}
            material={vertexMat}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
          />
        )}

        <instancedMesh
          ref={facadeRef}
          args={[undefined, undefined, layout.houses.length]}
          material={instancedMat}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={roofTrimRef} args={[undefined, undefined, layout.houses.length]} material={roofTrimMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={shutterRef} args={[undefined, undefined, layout.houses.length]} material={instancedMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>

        <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.lamps.length]} material={poleMat}>
          <cylinderGeometry args={[0.06, 0.08, 4.0, 5]} />
        </instancedMesh>
        <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.lamps.length]} material={bulbMat}>
          <sphereGeometry args={[0.2, 5, 4]} />
        </instancedMesh>
        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]} material={trunkMat}>
          <cylinderGeometry args={[0.1, 0.15, 1.4, 5]} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.trees.length]} material={instancedMat}>
          <dodecahedronGeometry args={[1.05, 0]} />
        </instancedMesh>
      </group>
    </group>
  );
}
