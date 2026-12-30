import { useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { TOWN_LAYOUT } from '@/src/config/townLayout';
import { buildPlazaArcWalls, finalizeInstancedMesh, seeded } from './townMath';

interface FarmZoneProps {
  enableShadows: boolean;
  registerZoneGroup: (id: string, group: THREE.Group | null) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

/**
 * مزرعة بيت كمونة — rural farm outside town (~60s drive from the shop).
 * Features a packed-earth branch road, wide turnaround yard, composite Syrian
 * farmhouse, storage barn, crop fields, rustic wooden fences, hay bales, and
 * an olive tree grove (all heavily instanced for 60 FPS on Android).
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
        -Math.PI / 2, // opens toward -X (incoming rural road)
        12,
        'farm-fw',
      ),
    [farm],
  );

  const layout = useMemo(() => {
    const oliveTrees: { x: number; z: number; scale: number }[] = [];
    const fencePosts: { x: number; z: number }[] = [];
    const fenceRails: { x: number; z: number; len: number; rotY: number }[] = [];
    const cropRows: { x: number; z: number; w: number; d: number; color: string }[] = [];
    const hayBales: { x: number; z: number; rotY: number }[] = [];
    let seed = 909;

    // Olive grove flanking both sides of the rural branch road and around the farm
    for (let x = 28; x < farm.yardX - 18; x += 26) {
      oliveTrees.push({ x: x + seeded(seed++) * 6, z: farm.junctionZ - 14 - seeded(seed++) * 8, scale: 1.05 + seeded(seed++) * 0.35 });
      oliveTrees.push({ x: x + seeded(seed++) * 6, z: farm.junctionZ + 14 + seeded(seed++) * 8, scale: 1.05 + seeded(seed++) * 0.35 });
    }
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = farm.yardRadius + 16 + seeded(seed++) * 18;
      if (Math.cos(a) < -0.55 && Math.abs(Math.sin(a)) < 0.35) continue; // keep road open
      oliveTrees.push({
        x: farm.yardX + Math.cos(a) * r,
        z: farm.junctionZ + Math.sin(a) * r,
        scale: 1.15 + seeded(seed++) * 0.4,
      });
    }

    // Wooden fence rails running along both sides of the rural road
    for (let x = 18; x < farm.yardX - farm.yardRadius; x += 10) {
      fencePosts.push({ x, z: farm.junctionZ - (farm.branchHalfWidth + 1.1) });
      fencePosts.push({ x, z: farm.junctionZ + (farm.branchHalfWidth + 1.1) });
      if (x + 10 <= farm.yardX - farm.yardRadius) {
        fenceRails.push({ x: x + 5, z: farm.junctionZ - (farm.branchHalfWidth + 1.1), len: 10, rotY: 0 });
        fenceRails.push({ x: x + 5, z: farm.junctionZ + (farm.branchHalfWidth + 1.1), len: 10, rotY: 0 });
      }
    }

    // Neat plowed crop rows (wheat gold & irrigated green) on both sides of the rural road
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

    // Scattered hay bales around the edge of the yard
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

  return (
    <group name="farm_beit_kammouneh">
      {/* ALWAYS-ACTIVE PHYSICS: rural road side fences & yard perimeter */}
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

      {/* Packed-earth rural road & dirt turnaround yard */}
      <mesh position={[roadCenterX, 0.008, farm.junctionZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[roadLen, farm.branchHalfWidth * 2]} />
        <meshStandardMaterial color="#8F7558" roughness={0.96} />
      </mesh>
      <mesh position={[farm.yardX, 0.01, farm.junctionZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <circleGeometry args={[farm.yardRadius, 24]} />
        <meshStandardMaterial color="#A38664" roughness={0.96} />
      </mesh>

      {/* CULLED VISUAL GROUP */}
      <group ref={(g) => registerZoneGroup(farm.id, g)}>
        {/* Yard wooden perimeter fences */}
        {yardFences.map((fw) => (
          <group key={`vis-${fw.key}`} position={fw.pos} rotation={[0, fw.rotY, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <boxGeometry args={[fw.len, 0.2, 0.16]} />
              <meshStandardMaterial color="#6D4A2E" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <boxGeometry args={[fw.len, 0.2, 0.16]} />
              <meshStandardMaterial color="#6D4A2E" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Composite Syrian farmhouse on the North edge of the farm yard */}
        <group position={[farm.yardX, 0, farm.junctionZ - farm.yardRadius - 6.5]}>
          {/* Main stone house */}
          <mesh position={[0, 2.7, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[14, 5.4, 9.5]} />
            <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.88} />
          </mesh>
          {/* Sloped terracotta roof */}
          <mesh position={[0, 6.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={enableShadows}>
            <coneGeometry args={[10.4, 2.8, 4]} />
            <meshStandardMaterial color={PALETTE.terracotta} roughness={0.8} />
          </mesh>
          {/* Front shaded porch roof & columns */}
          <mesh position={[0, 3.2, 5.9]}>
            <boxGeometry args={[11.2, 0.26, 2.6]} />
            <meshStandardMaterial color="#6D472A" roughness={0.82} />
          </mesh>
          {[-4.8, -1.6, 1.6, 4.8].map((px, i) => (
            <mesh key={i} position={[px, 1.6, 6.9]}>
              <boxGeometry args={[0.28, 3.2, 0.28]} />
              <meshStandardMaterial color="#5C3B22" roughness={0.84} />
            </mesh>
          ))}
          {/* Wooden door & glowing windows */}
          <mesh position={[0, 1.3, 4.82]}>
            <boxGeometry args={[1.6, 2.6, 0.16]} />
            <meshStandardMaterial color="#5A3921" roughness={0.78} />
          </mesh>
          {[-3.4, 3.4].map((wx, i) => (
            <mesh key={i} position={[wx, 2.2, 4.82]}>
              <boxGeometry args={[1.4, 1.25, 0.14]} />
              <meshStandardMaterial color="#FFD994" emissive="#E89B3C" emissiveIntensity={0.35} roughness={0.32} />
            </mesh>
          ))}
          {/* Chimney */}
          <mesh position={[4.2, 7.1, -1.2]}>
            <boxGeometry args={[0.9, 2.2, 0.9]} />
            <meshStandardMaterial color="#9E6E52" roughness={0.9} />
          </mesh>
        </group>

        {/* Olive storage barn (East side of yard) */}
        <group position={[farm.yardX + farm.yardRadius + 6.5, 0, farm.junctionZ - 6]}>
          <mesh position={[0, 2.3, 0]} castShadow={enableShadows}>
            <boxGeometry args={[8.5, 4.6, 12.0]} />
            <meshStandardMaterial color="#DFC9A4" roughness={0.88} />
          </mesh>
          <mesh position={[0, 4.85, 0]}>
            <boxGeometry args={[9.0, 0.5, 12.6]} />
            <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.78} />
          </mesh>
          <mesh position={[-4.32, 1.5, 0]}>
            <boxGeometry args={[0.16, 3.0, 3.6]} />
            <meshStandardMaterial color="#5A3921" roughness={0.8} />
          </mesh>
        </group>

        {/* Water tank tower beside the barn */}
        <group position={[farm.yardX + 18, 0, farm.junctionZ - 22]}>
          <mesh position={[0, 2.6, 0]}>
            <cylinderGeometry args={[0.25, 0.35, 5.2, 6]} />
            <meshStandardMaterial color="#5A636E" roughness={0.6} metalness={0.4} />
          </mesh>
          <mesh position={[0, 5.6, 0]}>
            <cylinderGeometry args={[1.65, 1.65, 1.8, 10]} />
            <meshStandardMaterial color="#DCE5EA" roughness={0.45} metalness={0.22} />
          </mesh>
        </group>

        {/* Small guardhouse (West side of yard) */}
        <mesh position={[farm.yardX - 24, 1.9, farm.junctionZ - 19]} castShadow={enableShadows}>
          <boxGeometry args={[6.2, 3.8, 5.8]} />
          <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.88} />
        </mesh>

        {/* Southern storage shed */}
        <mesh position={[farm.yardX + 10, 1.9, farm.junctionZ + farm.yardRadius + 4.8]}>
          <boxGeometry args={[8.2, 3.8, 5.2]} />
          <meshStandardMaterial color="#C89F74" roughness={0.9} />
        </mesh>

        {/* Instanced plowed crop fields */}
        <instancedMesh ref={cropRef} args={[undefined, undefined, layout.cropRows.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.95} />
        </instancedMesh>

        {/* Instanced rural wooden fences */}
        <instancedMesh ref={postRef} args={[undefined, undefined, layout.fencePosts.length]}>
          <boxGeometry args={[0.24, 1.45, 0.24]} />
          <meshStandardMaterial color="#5C3B22" roughness={0.9} />
        </instancedMesh>
        <instancedMesh ref={railRef} args={[undefined, undefined, layout.fenceRails.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#7B5434" roughness={0.88} />
        </instancedMesh>

        {/* Instanced hay bales */}
        <instancedMesh ref={hayRef} args={[undefined, undefined, layout.hayBales.length]}>
          <cylinderGeometry args={[0.85, 0.85, 1.25, 8]} />
          <meshStandardMaterial color="#D8A743" roughness={0.96} />
        </instancedMesh>

        {/* Instanced olive grove */}
        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.oliveTrees.length]}>
          <cylinderGeometry args={[0.12, 0.17, 1.45, 6]} />
          <meshStandardMaterial color="#6B4A32" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.oliveTrees.length]}>
          <dodecahedronGeometry args={[1.15, 0]} />
          <meshStandardMaterial roughness={0.88} />
        </instancedMesh>
      </group>
    </group>
  );
}
