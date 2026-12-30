import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { TOWN_LAYOUT } from '@/src/config/townLayout';
import {
  buildMergedColoredGeometry,
  type ColoredGeometryPart,
  getSharedInstancedLambertMaterial,
  getSharedLambertMaterial,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';
import { buildPlazaArcWalls, finalizeInstancedMesh, seeded } from './townMath';

interface FarmZoneProps {
  enableShadows: boolean;
  registerZoneGroup: (id: string, group: THREE.Group | null) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * مزرعة بيت كمونة — rural farm outside town.
 * All yard fences, farmhouse, barn, water tower, guardhouse & shed merge into
 * 1 vertex-colored Lambert draw call; groves/fences/crops/hay remain InstancedMeshes.
 */
export function FarmZone({ enableShadows, registerZoneGroup }: FarmZoneProps) {
  const farm = TOWN_LAYOUT.farm;
  const roadStartX = TOWN_LAYOUT.mainRoad.ruralHalfWidth;
  const roadLen = farm.yardX - roadStartX;
  const roadCenterX = (roadStartX + farm.yardX) / 2;

  const yardFences = useMemo(
    () =>
      buildPlazaArcWalls(
        farm.yardX,
        0,
        farm.junctionZ,
        farm.yardRadius,
        1.45,
        farm.branchHalfWidth + 1.2,
        -Math.PI / 2,
        12,
        'farm-fw',
      ),
    [farm],
  );

  // Merge all static farm buildings and yard perimeter fences into 1 draw call
  const mergedStaticGeo = useMemo(() => {
    const parts: ColoredGeometryPart[] = [];
    for (const fw of yardFences) {
      parts.push(
        { geo: new THREE.BoxGeometry(fw.len, 0.2, 0.16), color: '#6D4A2E', position: [fw.pos[0], fw.pos[1] - 0.15, fw.pos[2]], rotation: [0, fw.rotY, 0] },
        { geo: new THREE.BoxGeometry(fw.len, 0.2, 0.16), color: '#6D4A2E', position: [fw.pos[0], fw.pos[1] + 0.42, fw.pos[2]], rotation: [0, fw.rotY, 0] },
      );
    }

    // Farmhouse (North edge)
    const fx = farm.yardX;
    const fz = farm.junctionZ - farm.yardRadius - 6.5;
    parts.push(
      { geo: new THREE.BoxGeometry(14, 5.4, 9.5), color: PALETTE.sandstoneC, position: [fx, 2.7, fz] },
      { geo: new THREE.ConeGeometry(10.4, 2.8, 4), color: PALETTE.terracotta, position: [fx, 6.65, fz], rotation: [0, Math.PI / 4, 0] },
      { geo: new THREE.BoxGeometry(11.2, 0.26, 2.6), color: '#6D472A', position: [fx, 3.2, fz + 5.9] },
      { geo: new THREE.BoxGeometry(1.6, 2.6, 0.16), color: '#5A3921', position: [fx, 1.3, fz + 4.82] },
      { geo: new THREE.BoxGeometry(1.4, 1.25, 0.14), color: '#FFD994', position: [fx - 3.4, 2.2, fz + 4.82] },
      { geo: new THREE.BoxGeometry(1.4, 1.25, 0.14), color: '#FFD994', position: [fx + 3.4, 2.2, fz + 4.82] },
      { geo: new THREE.BoxGeometry(0.9, 2.2, 0.9), color: '#9E6E52', position: [fx + 4.2, 7.1, fz - 1.2] },
    );
    for (const px of [-4.8, -1.6, 1.6, 4.8]) {
      parts.push({ geo: new THREE.BoxGeometry(0.28, 3.2, 0.28), color: '#5C3B22', position: [fx + px, 1.6, fz + 6.9] });
    }

    // Storage barn (East edge)
    const bx = farm.yardX + farm.yardRadius + 6.5;
    const bz = farm.junctionZ - 6;
    parts.push(
      { geo: new THREE.BoxGeometry(8.5, 4.6, 12.0), color: '#DFC9A4', position: [bx, 2.3, bz] },
      { geo: new THREE.BoxGeometry(9.0, 0.5, 12.6), color: PALETTE.parsleyGreen, position: [bx, 4.85, bz] },
      { geo: new THREE.BoxGeometry(0.16, 3.0, 3.6), color: '#5A3921', position: [bx - 4.32, 1.5, bz] },
    );

    // Water tank tower, guardhouse & shed
    parts.push(
      { geo: new THREE.CylinderGeometry(0.25, 0.35, 5.2, 6), color: '#5A636E', position: [farm.yardX + 18, 2.6, farm.junctionZ - 22] },
      { geo: new THREE.CylinderGeometry(1.65, 1.65, 1.8, 10), color: '#DCE5EA', position: [farm.yardX + 18, 5.6, farm.junctionZ - 22] },
      { geo: new THREE.BoxGeometry(6.2, 3.8, 5.8), color: PALETTE.sandstoneB, position: [farm.yardX - 24, 1.9, farm.junctionZ - 19] },
      { geo: new THREE.BoxGeometry(8.2, 3.8, 5.2), color: '#C89F74', position: [farm.yardX + 10, 1.9, farm.junctionZ + farm.yardRadius + 4.8] },
    );

    return buildMergedColoredGeometry(parts);
  }, [yardFences, farm]);

  useEffect(() => {
    return () => {
      mergedStaticGeo?.dispose();
    };
  }, [mergedStaticGeo]);

  const layout = useMemo(() => {
    const oliveTrees: { x: number; z: number; scale: number }[] = [];
    const fencePosts: { x: number; z: number }[] = [];
    const fenceRails: { x: number; z: number; len: number; rotY: number }[] = [];
    const cropRows: { x: number; z: number; w: number; d: number; color: string }[] = [];
    const hayBales: { x: number; z: number; rotY: number }[] = [];
    let seed = 909;

    for (let x = 28; x < farm.yardX - 18; x += 26) {
      oliveTrees.push({ x: x + seeded(seed++) * 6, z: farm.junctionZ - 14 - seeded(seed++) * 8, scale: 1.05 + seeded(seed++) * 0.35 });
      oliveTrees.push({ x: x + seeded(seed++) * 6, z: farm.junctionZ + 14 + seeded(seed++) * 8, scale: 1.05 + seeded(seed++) * 0.35 });
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = farm.yardRadius + 16 + seeded(seed++) * 18;
      if (Math.cos(a) < -0.55 && Math.abs(Math.sin(a)) < 0.35) continue;
      oliveTrees.push({
        x: farm.yardX + Math.cos(a) * r,
        z: farm.junctionZ + Math.sin(a) * r,
        scale: 1.15 + seeded(seed++) * 0.4,
      });
    }

    for (let x = 18; x < farm.yardX - farm.yardRadius; x += 10) {
      fencePosts.push({ x, z: farm.junctionZ - (farm.branchHalfWidth + 1.1) });
      fencePosts.push({ x, z: farm.junctionZ + (farm.branchHalfWidth + 1.1) });
      if (x + 10 <= farm.yardX - farm.yardRadius) {
        fenceRails.push({ x: x + 5, z: farm.junctionZ - (farm.branchHalfWidth + 1.1), len: 10, rotY: 0 });
        fenceRails.push({ x: x + 5, z: farm.junctionZ + (farm.branchHalfWidth + 1.1), len: 10, rotY: 0 });
      }
    }

    for (let r = 0; r < 6; r++) {
      cropRows.push({
        x: 155,
        z: farm.junctionZ - 26 - r * 4.2,
        w: 118,
        d: 2.4,
        color: r % 2 === 0 ? '#C99B3E' : '#58823D',
      });
      cropRows.push({
        x: 155,
        z: farm.junctionZ + 26 + r * 4.2,
        w: 118,
        d: 2.4,
        color: r % 2 === 0 ? '#5D8C42' : '#7BA049',
      });
    }

    [
      [farm.yardX - 18, farm.junctionZ + 14],
      [farm.yardX - 15.5, farm.junctionZ + 15.2],
      [farm.yardX + 18, farm.junctionZ + 12],
      [farm.yardX + 20, farm.junctionZ + 14.5],
    ].forEach(([hx, hz], idx) => {
      hayBales.push({ x: hx, z: hz, rotY: idx * 0.45 });
    });

    return { oliveTrees, fencePosts, fenceRails, cropRows, hayBales };
  }, [farm]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const postRef = useRef<THREE.InstancedMesh>(null);
  const railRef = useRef<THREE.InstancedMesh>(null);
  const cropRef = useRef<THREE.InstancedMesh>(null);
  const hayRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const { oliveTrees, fencePosts, fenceRails, cropRows, hayBales } = layout;

    oliveTrees.forEach((t, i) => {
      _dummy.position.set(t.x, 1.2 * t.scale, t.z);
      _dummy.rotation.set(0, i * 1.1, 0);
      _dummy.scale.setScalar(t.scale);
      _dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(t.x, 2.45 * t.scale, t.z);
      _dummy.updateMatrix();
      canopyRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(i % 2 === 0 ? PALETTE.oliveLeaf : '#5E7C4B');
      canopyRef.current?.setColorAt(i, _color);
    });

    fencePosts.forEach((p, i) => {
      _dummy.position.set(p.x, 0.72, p.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      postRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    fenceRails.forEach((r, i) => {
      _dummy.position.set(r.x, 0.95, r.z);
      _dummy.rotation.set(0, r.rotY, 0);
      _dummy.scale.set(r.len, 0.14, 0.12);
      _dummy.updateMatrix();
      railRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    cropRows.forEach((c, i) => {
      _dummy.position.set(c.x, 0.16, c.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(c.w, 0.34, c.d);
      _dummy.updateMatrix();
      cropRef.current?.setMatrixAt(i, _dummy.matrix);
      _color.set(c.color);
      cropRef.current?.setColorAt(i, _color);
    });

    hayBales.forEach((b, i) => {
      _dummy.position.set(b.x, 0.65, b.z);
      _dummy.rotation.set(Math.PI / 2, 0, b.rotY);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      hayRef.current?.setMatrixAt(i, _dummy.matrix);
    });

    finalizeInstancedMesh(trunkRef.current);
    finalizeInstancedMesh(canopyRef.current, true);
    finalizeInstancedMesh(postRef.current);
    finalizeInstancedMesh(railRef.current);
    finalizeInstancedMesh(cropRef.current, true);
    finalizeInstancedMesh(hayRef.current);
  }, [layout]);

  const sideWallLen = Math.max(12, farm.yardX - farm.yardRadius - roadStartX);
  const sideWallCenterX = roadStartX + sideWallLen / 2;

  const vertexMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const instancedMat = useMemo(() => getSharedInstancedLambertMaterial(), []);
  const dirtRoadMat = useMemo(() => getSharedLambertMaterial('#8F7558'), []);
  const dirtYardMat = useMemo(() => getSharedLambertMaterial('#A38664'), []);
  const postMat = useMemo(() => getSharedLambertMaterial('#5C3B22'), []);
  const railMat = useMemo(() => getSharedLambertMaterial('#7B5434'), []);
  const hayMat = useMemo(() => getSharedLambertMaterial('#D8A743'), []);
  const trunkMat = useMemo(() => getSharedLambertMaterial('#6B4A32'), []);

  return (
    <group name="farm_beit_kammouneh">
      {/* ALWAYS-ACTIVE FIXED PHYSICS */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[sideWallLen / 2, 1.5, 0.5]}
          position={[sideWallCenterX, 1.5, farm.junctionZ - farm.branchHalfWidth - 1.0]}
        />
        <CuboidCollider
          args={[sideWallLen / 2, 1.5, 0.5]}
          position={[sideWallCenterX, 1.5, farm.junctionZ + farm.branchHalfWidth + 1.0]}
        />
      </RigidBody>
      {yardFences.map((fw) => (
        <RigidBody
          key={fw.key}
          type="fixed"
          position={fw.pos}
          rotation={[0, fw.rotY, 0]}
          colliders={false}
        >
          <CuboidCollider args={[fw.len / 2, 1.2, 0.45]} />
        </RigidBody>
      ))}

      {/* Packed-earth rural road & turnaround yard */}
      <mesh position={[roadCenterX, 0.008, farm.junctionZ]} rotation={[-Math.PI / 2, 0, 0]} material={dirtRoadMat} receiveShadow={enableShadows}>
        <planeGeometry args={[roadLen, farm.branchHalfWidth * 2]} />
      </mesh>
      <mesh position={[farm.yardX, 0.01, farm.junctionZ]} rotation={[-Math.PI / 2, 0, 0]} material={dirtYardMat} receiveShadow={enableShadows}>
        <circleGeometry args={[farm.yardRadius, 20]} />
      </mesh>

      {/* CULLED VISUAL GROUP */}
      <group ref={(g) => registerZoneGroup(farm.id, g)}>
        {/* Merged yard fences + farmhouse + barn + tower + guardhouse + shed (1 draw call!) */}
        {mergedStaticGeo && (
          <mesh
            geometry={mergedStaticGeo}
            material={vertexMat}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
          />
        )}

        <instancedMesh ref={cropRef} args={[undefined, undefined, layout.cropRows.length]} material={instancedMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={postRef} args={[undefined, undefined, layout.fencePosts.length]} material={postMat}>
          <boxGeometry args={[0.24, 1.45, 0.24]} />
        </instancedMesh>
        <instancedMesh ref={railRef} args={[undefined, undefined, layout.fenceRails.length]} material={railMat}>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
        <instancedMesh ref={hayRef} args={[undefined, undefined, layout.hayBales.length]} material={hayMat}>
          <cylinderGeometry args={[0.85, 0.85, 1.25, 7]} />
        </instancedMesh>
        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.oliveTrees.length]} material={trunkMat}>
          <cylinderGeometry args={[0.12, 0.17, 1.45, 5]} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.oliveTrees.length]} material={instancedMat}>
          <dodecahedronGeometry args={[1.15, 0]} />
        </instancedMesh>
      </group>
    </group>
  );
}
