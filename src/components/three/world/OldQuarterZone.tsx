import { useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { buildRampSegments, TOWN_LAYOUT } from '@/src/config/townLayout';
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
 * Reached via a 12-segment ease-in/ease-out sloped road (`getRampHeightAtZ`)
 * whose Rapier slab colliders match the rendered road surface to 0.000mm.
 */
export function OldQuarterZone({ enableShadows, registerZoneGroup }: OldQuarterZoneProps) {
  const oq = TOWN_LAYOUT.oldQuarter;
  const rampSegments = useMemo(() => buildRampSegments(), []);
  const slabThickness = 1.2;

  const plazaWalls = useMemo(
    () =>
      buildPlazaArcWalls(
        0,
        oq.elevation,
        oq.plazaZ,
        oq.plazaRadius,
        2.1,
        oq.streetSpanHalf,
        0, // opens toward +Z (incoming hilltop street)
        10,
        'oq-pw',
      ),
    [oq.elevation, oq.plazaZ, oq.plazaRadius, oq.streetSpanHalf],
  );

  const layout = useMemo(() => {
    const houses: OldHouseData[] = [];
    const trees: { x: number; z: number; scale: number }[] = [];
    const lamps: { x: number; z: number }[] = [];
    let seed = 707;

    // Dense small stone houses flanking both sides of the narrow hilltop street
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

    // Ring of small old stone houses around the top turnaround square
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

    // Hilltop lamps & olive trees
    for (let z = oq.rampEndZ - 14; z >= oq.plazaZ + 22; z -= 24) {
      lamps.push({ x: -(oq.streetHalfWidth + 0.75), z });
      lamps.push({ x: oq.streetHalfWidth + 0.75, z });
      trees.push({ x: -(oq.streetHalfWidth + 2.0), z: z - 8, scale: 0.92 + seeded(seed++) * 0.25 });
      trees.push({ x: oq.streetHalfWidth + 2.0, z: z - 4, scale: 0.92 + seeded(seed++) * 0.25 });
    }

    // Extra olive trees along the ramp hillside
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
      // Olive trees sit on local ground elevation (0 along ramp base, elevation on hilltop)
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

  const streetLen = Math.abs(oq.plazaZ - oq.rampEndZ);
  const streetCenterZ = (oq.rampEndZ + oq.plazaZ) / 2;
  const plateauDepth = 132;
  const plateauCenterZ = oq.rampEndZ - plateauDepth / 2; // +Z face sits EXACTLY at rampEndZ (-315)

  return (
    <group name="old_quarter_dweir_sheikh_saad">
      {/* ALWAYS-ACTIVE PHYSICS: 12 smooth sloped ramp slabs aligned identically to getRampHeightAtZ */}
      {rampSegments.map((seg) => {
        const halfT = slabThickness / 2;
        const posY = seg.centerY - halfT * Math.cos(seg.angleX);
        const posZ = seg.centerZ - halfT * Math.sin(seg.angleX);
        // Vertical earth skirt sits strictly BELOW the slab bottom face (never pokes through road)
        const skirtTop = Math.max(0.0, seg.centerY - slabThickness - 0.12);
        const skirtHeight = skirtTop + 0.4;
        return (
          <group key={`ramp-${seg.index}`}>
            <RigidBody
              type="fixed"
              position={[0, posY, posZ]}
              rotation={[seg.angleX, 0, 0]}
              colliders={false}
              friction={0.95}
            >
              <CuboidCollider args={[oq.rampHalfWidth, halfT, seg.length / 2]} />
              {/* Sloped cobblestone/asphalt road surface */}
              <mesh receiveShadow={enableShadows}>
                <boxGeometry args={[oq.rampHalfWidth * 2, slabThickness, seg.length]} />
                <meshStandardMaterial color="#4A4947" roughness={0.92} />
              </mesh>
              {/* Side stone guard curbs along the hill road */}
              {[-1, 1].map((side) => (
                <mesh
                  key={side}
                  position={[side * (oq.rampHalfWidth + 0.45), halfT + 0.65, 0]}
                >
                  <boxGeometry args={[0.9, 1.4, seg.length]} />
                  <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.88} />
                </mesh>
              ))}
              <CuboidCollider
                args={[0.45, 1.3, seg.length / 2]}
                position={[-(oq.rampHalfWidth + 0.45), halfT + 1.3, 0]}
              />
              <CuboidCollider
                args={[0.45, 1.3, seg.length / 2]}
                position={[oq.rampHalfWidth + 0.45, halfT + 1.3, 0]}
              />
            </RigidBody>

            {/* Under-ramp hillside earth embankment strictly beneath the slab */}
            {skirtTop > 0.08 && (
              <mesh position={[0, skirtTop / 2 - 0.2, seg.centerZ]}>
                <boxGeometry args={[oq.rampHalfWidth * 2 + 12, skirtHeight, 9.2]} />
                <meshStandardMaterial color="#BFA07A" roughness={0.96} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Solid hillside mass strictly behind rampEndZ (top sits 4cm under cobblestone road) */}
      <mesh
        position={[0, oq.elevation / 2 - 0.04, plateauCenterZ]}
        receiveShadow={enableShadows}
      >
        <boxGeometry args={[128, oq.elevation, plateauDepth]} />
        <meshStandardMaterial color="#BFA07A" roughness={0.96} />
      </mesh>

      {/* Hilltop plateau physics ground (+Z edge EXACTLY flush with rampEndZ at y = elevation) */}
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
      </RigidBody>

      {/* Central hilltop stone well collider */}
      <RigidBody type="fixed" colliders={false}>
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

      {/* Hilltop cobblestone street & turnaround square (flush with ramp top at rampEndZ) */}
      <mesh
        position={[0, oq.elevation + 0.008, streetCenterZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={enableShadows}
      >
        <planeGeometry args={[oq.streetHalfWidth * 2 + 2.0, streetLen]} />
        <meshStandardMaterial color="#665E54" roughness={0.94} />
      </mesh>
      <mesh
        position={[0, oq.elevation + 0.014, oq.plazaZ]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={enableShadows}
      >
        <circleGeometry args={[oq.plazaRadius, 24]} />
        <meshStandardMaterial color="#6B6257" roughness={0.94} />
      </mesh>
      {/* Narrow stone sidewalks */}
      {[-1, 1].map((side) => (
        <mesh
          key={`oq-sw-${side}`}
          position={[side * (oq.streetHalfWidth + 1.75), oq.elevation + 0.04, streetCenterZ]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[3.5, streetLen]} />
          <meshStandardMaterial color="#C8B79D" roughness={0.9} />
        </mesh>
      ))}

      {/* CULLED VISUAL GROUP */}
      <group ref={(g) => registerZoneGroup(oq.id, g)}>
        {/* Old-quarter plaza perimeter walls */}
        {plazaWalls.map((pw) => (
          <group key={`vis-${pw.key}`} position={pw.pos} rotation={[0, pw.rotY, 0]}>
            <mesh receiveShadow={enableShadows}>
              <boxGeometry args={[pw.len, 2.1, 1.0]} />
              <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.88} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[pw.len + 0.1, 0.22, 1.16]} />
              <meshStandardMaterial color={oq.accentColor} roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Hilltop center landmark: old stone well & olive shade canopy */}
        <group position={[0, oq.elevation, oq.plazaZ]}>
          <mesh position={[0, 0.65, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <cylinderGeometry args={[oq.wellRadius, oq.wellRadius + 0.22, 1.3, 10]} />
            <meshStandardMaterial color="#B8A68C" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[oq.wellRadius - 0.35, oq.wellRadius - 0.35, 0.2, 10]} />
            <meshStandardMaterial color="#27404C" roughness={0.25} />
          </mesh>
          {[-1.5, 1.5].map((px, i) => (
            <mesh key={i} position={[px, 2.4, 0]}>
              <boxGeometry args={[0.24, 2.6, 0.24]} />
              <meshStandardMaterial color="#5C3B22" roughness={0.82} />
            </mesh>
          ))}
          <mesh position={[0, 3.7, 0]}>
            <boxGeometry args={[3.8, 0.24, 1.4]} />
            <meshStandardMaterial color="#6D472A" roughness={0.82} />
          </mesh>
          {/* Decorative archway spanning the hilltop street entry */}
        </group>

        {/* Overhead old stone arch welcoming drivers at top of hill (pillars clear of road) */}
        <group position={[0, oq.elevation, oq.rampEndZ - 4]}>
          {[-7.8, 7.8].map((ax, i) => (
            <mesh key={i} position={[ax, 3.6, 0]}>
              <boxGeometry args={[1.5, 7.2, 1.7]} />
              <meshStandardMaterial color={PALETTE.sandstoneC} roughness={0.86} />
            </mesh>
          ))}
          <mesh position={[0, 7.2, 0]}>
            <boxGeometry args={[17.1, 1.35, 1.7]} />
            <meshStandardMaterial color={PALETTE.sandstoneB} roughness={0.86} />
          </mesh>
        </group>

        {/* Instanced dense small stone houses */}
        <instancedMesh
          ref={facadeRef}
          args={[undefined, undefined, layout.houses.length]}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.9} metalness={0.01} />
        </instancedMesh>
        <instancedMesh ref={roofTrimRef} args={[undefined, undefined, layout.houses.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={oq.accentColor} roughness={0.84} />
        </instancedMesh>
        <instancedMesh ref={shutterRef} args={[undefined, undefined, layout.houses.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial roughness={0.7} metalness={0.2} />
        </instancedMesh>

        {/* Instanced lanterns & olive trees */}
        <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.lamps.length]}>
          <cylinderGeometry args={[0.06, 0.08, 4.0, 6]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.55} metalness={0.4} />
        </instancedMesh>
        <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.lamps.length]}>
          <sphereGeometry args={[0.2, 6, 6]} />
          <meshStandardMaterial color={PALETTE.warmBulb} emissive="#FFB94D" emissiveIntensity={1.5} roughness={0.2} />
        </instancedMesh>
        <instancedMesh ref={trunkRef} args={[undefined, undefined, layout.trees.length]}>
          <cylinderGeometry args={[0.1, 0.15, 1.4, 6]} />
          <meshStandardMaterial color="#6D4C34" roughness={0.92} />
        </instancedMesh>
        <instancedMesh ref={canopyRef} args={[undefined, undefined, layout.trees.length]}>
          <dodecahedronGeometry args={[1.05, 0]} />
          <meshStandardMaterial roughness={0.86} />
        </instancedMesh>
      </group>
    </group>
  );
}
