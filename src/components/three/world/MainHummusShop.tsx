import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { SHOP_CONFIG } from '@/src/config/streetConfig';
import {
  buildMergedColoredGeometry,
  type ColoredGeometryPart,
  getSharedLambertMaterial,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';
import { ArabicSignMesh } from './ArabicSignMesh';
import { getHummusPlateGeometry } from './HummusPlateMesh';
import { finalizeInstancedMesh } from './townMath';

interface MainHummusShopProps {
  enableShadows: boolean;
}

const _dummy = new THREE.Object3D();

/**
 * Damascene main hummus shop with open front, compact striped awning, warm glowing
 * interior, wooden serving counter with instanced hummus plates, and a large unobstructed
 * Arabic CanvasTexture sign mounted cleanly ABOVE the awning facing the street:
 * "بعمرو الحمص ما اجا ناعم"
 *
 * Merged into 1 static vertex-colored Lambert mesh + 1 emissive glow mesh + 1 InstancedMesh
 * for all 5 counter plates (~94 draw calls -> ~6 draw calls!).
 */
export function MainHummusShop({ enableShadows }: MainHummusShopProps) {
  const [sx, , sz] = SHOP_CONFIG.position;
  const { width, depth, height } = SHOP_CONFIG;

  const { shopGeo, glowGeo } = useMemo(() => {
    const ox = sx - depth / 2;
    const parts: ColoredGeometryPart[] = [
      // Back & side stone walls
      { geo: new THREE.BoxGeometry(0.7, height, width), color: PALETTE.sandstoneC, position: [ox - depth / 2 + 0.35, height / 2, sz] as [number, number, number] },
      { geo: new THREE.BoxGeometry(depth, height, 0.7), color: PALETTE.sandstoneB, position: [ox, height / 2, sz - width / 2 + 0.35] as [number, number, number] },
      { geo: new THREE.BoxGeometry(depth, height, 0.7), color: PALETTE.sandstoneB, position: [ox, height / 2, sz + width / 2 - 0.35] as [number, number, number] },
      // Ablaq upper front facade framing the shop sign
      { geo: new THREE.BoxGeometry(0.65, 4.8, width), color: PALETTE.sandstoneC, position: [ox + depth / 2 - 0.3, 5.8, sz] as [number, number, number] },
      // Decorative stone stringcourses BELOW and ABOVE the sign
      { geo: new THREE.BoxGeometry(0.68, 0.28, width + 0.08), color: '#8A6C56', position: [ox + depth / 2 - 0.24, 3.68, sz] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.68, 0.28, width + 0.08), color: '#8A6C56', position: [ox + depth / 2 - 0.24, 6.22, sz] as [number, number, number] },
      // Rooftop parapet
      { geo: new THREE.BoxGeometry(depth + 0.28, 0.36, width + 0.28), color: PALETTE.parsleyGreen, position: [ox, height + 0.18, sz] as [number, number, number] },
      // Interior floor & wooden shelves
      { geo: new THREE.BoxGeometry(depth - 0.8, 0.16, width - 1.0), color: '#B99C74', position: [ox - 0.2, 0.08, sz] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.6, 0.12, width - 1.8), color: '#6D472A', position: [ox - depth / 2 + 1.15, 1.55, sz] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.6, 0.12, width - 1.8), color: '#6D472A', position: [ox - depth / 2 + 1.15, 2.35, sz] as [number, number, number] },
      // Corner wooden columns
      { geo: new THREE.BoxGeometry(0.68, 3.5, 0.68), color: '#6B4427', position: [ox + depth / 2 - 0.3, 1.75, sz - width / 2 + 0.45] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.68, 3.5, 0.68), color: '#6B4427', position: [ox + depth / 2 - 0.3, 1.75, sz + width / 2 - 0.45] as [number, number, number] },
      // Awning base
      { geo: new THREE.BoxGeometry(1.85, 0.12, width - 0.2), color: PALETTE.parsleyGreen, position: [ox + depth / 2 + 0.88, 3.12, sz] as [number, number, number], rotation: [0, 0, -0.22] as [number, number, number] },
      // Open front wooden serving counter + cream countertop + gold front panel
      { geo: new THREE.BoxGeometry(1.05, 1.0, 7.6), color: '#7C4E2B', position: [-10.45, 0.5, 0] as [number, number, number] },
      { geo: new THREE.BoxGeometry(1.22, 0.1, 7.85), color: PALETTE.tahiniCream, position: [-10.4, 1.03, 0] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.06, 0.72, 7.1), color: PALETTE.chickpeaGold, position: [-9.9, 0.5, 0] as [number, number, number] },
    ];

    // Awning cream stripes
    for (const az of [-4.2, -2.1, 0, 2.1, 4.2]) {
      parts.push({
        geo: new THREE.BoxGeometry(1.86, 0.126, 0.95),
        color: PALETTE.tahiniCream,
        position: [ox + depth / 2 + 0.88, 3.128, sz + az],
        rotation: [0, 0, -0.22],
      });
    }

    // Upper Damascene window frames & pendant rods
    for (const wz of [-3.2, 0, 3.2]) {
      parts.push({
        geo: new THREE.BoxGeometry(0.14, 1.15, 1.1),
        color: '#4A3525',
        position: [ox + depth / 2 + 0.05, 7.15, sz + wz],
      });
    }
    for (const lz of [-2.8, 0, 2.8]) {
      parts.push({
        geo: new THREE.CylinderGeometry(0.03, 0.03, 0.64, 5),
        color: '#2C241E',
        position: [ox + 0.9, 3.17, sz + lz],
      });
    }

    // Warm glowing interior wall, window panes, and pendant globes
    const glowParts: ColoredGeometryPart[] = [
      { geo: new THREE.BoxGeometry(0.12, 3.3, width - 1.2), color: '#F7D292', position: [ox - depth / 2 + 0.78, 1.7, sz] as [number, number, number] },
    ];
    for (const wz of [-3.2, 0, 3.2]) {
      glowParts.push({
        geo: new THREE.BoxGeometry(0.08, 0.9, 0.84),
        color: '#FFD994',
        position: [ox + depth / 2 + 0.09, 7.15, sz + wz],
      });
    }
    for (const lz of [-2.8, 0, 2.8]) {
      glowParts.push({
        geo: new THREE.SphereGeometry(0.2, 6, 5),
        color: '#FFF0C4',
        position: [ox + 0.9, 2.85, sz + lz],
      });
    }

    return {
      shopGeo: buildMergedColoredGeometry(parts),
      glowGeo: buildMergedColoredGeometry(glowParts),
    };
  }, [sx, sz, width, depth, height]);

  const plateGeo = useMemo(() => getHummusPlateGeometry(), []);
  const sharedVertexMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const glowMat = useMemo(
    () =>
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        emissive: '#E89B3C',
        emissiveIntensity: 0.55,
      }),
    [],
  );
  const markerMat = useMemo(
    () => getSharedLambertMaterial(PALETTE.chickpeaGold, { transparent: true, opacity: 0.55 }),
    [],
  );

  const counterPlatesRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = counterPlatesRef.current;
    if (!mesh) return;
    SHOP_CONFIG.counterPlatePositions.forEach((pos, idx) => {
      _dummy.position.set(pos[0], pos[1], pos[2]);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1.1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(idx, _dummy.matrix);
    });
    finalizeInstancedMesh(mesh);
  }, []);

  useEffect(() => {
    return () => {
      shopGeo?.dispose();
      glowGeo?.dispose();
      glowMat.dispose();
    };
  }, [shopGeo, glowGeo, glowMat]);

  return (
    <group name="main_hummus_shop">
      {/* Fixed physics colliders matching original shop footprint & counter */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={[depth / 2, height / 2, width / 2]}
          position={[sx - depth / 2, height / 2, sz]}
        />
        <CuboidCollider args={[0.58, 0.55, 3.9]} position={[-10.45, 0.55, 0]} />
      </RigidBody>

      {/* Merged static shop structure (1 draw call) */}
      {shopGeo && (
        <mesh
          geometry={shopGeo}
          material={sharedVertexMat}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        />
      )}

      {/* Merged warm glowing interior, windows & pendant bulbs (1 draw call) */}
      {glowGeo && <mesh geometry={glowGeo} material={glowMat} />}

      {/* Main Arabic Shop Sign: "بعمرو الحمص ما اجا ناعم" */}
      <ArabicSignMesh
        text={SHOP_CONFIG.signText}
        position={[sx + 0.36, 4.95, sz]}
        rotation={[0, Math.PI / 2, 0]}
        width={9.6}
        height={1.85}
        variant="shop"
        thickness={0.26}
        emissiveIntensity={0.32}
      />

      {/* All 5 fresh hummus plates along the counter in 1 single InstancedMesh draw call */}
      {plateGeo && (
        <instancedMesh
          ref={counterPlatesRef}
          args={[plateGeo, sharedVertexMat, SHOP_CONFIG.counterPlatePositions.length]}
          castShadow={enableShadows}
        />
      )}

      {/* Subtle floor interaction zone marker in front of the counter */}
      <mesh
        position={[SHOP_CONFIG.counterInteractPoint[0], 0.048, SHOP_CONFIG.counterInteractPoint[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={markerMat}
      >
        <ringGeometry args={[1.2, 1.38, 20]} />
      </mesh>
    </group>
  );
}
