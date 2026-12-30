import { useEffect, useMemo } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import {
  buildMergedColoredGeometry,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';
import { ArabicSignMesh } from './ArabicSignMesh';

interface GateArchSignProps {
  text: string;
  position: [number, number, number];
  /** Rotation around Y axis (0 spans across a Z-running road; PI/2 spans across an X-running road) */
  rotationY?: number;
  /** Clear opening width between inner post edges (must comfortably fit the van) */
  clearWidth: number;
  accentColor: string;
  isFarm?: boolean;
  enableShadows: boolean;
}

/**
 * Tall overhead entrance gate with two flanking posts and a wide double-sided
 * Arabic CanvasTexture banner readable from both directions without mirroring.
 * All 9 structural parts merge into 1 single vertex-colored MeshLambertMaterial draw call.
 */
export function GateArchSign({
  text,
  position,
  rotationY = 0,
  clearWidth,
  accentColor,
  isFarm = false,
  enableShadows,
}: GateArchSignProps) {
  const postOffsetX = clearWidth / 2 + 0.9;
  const postHeight = 8.9;
  const bannerY = 7.05; // Bottom edge ~5.85m (van is ~2.3m tall -> ample clearance)
  const bannerWidth = Math.min(clearWidth + 0.6, 13.6);
  const bannerHeight = 2.15;
  const postColor = isFarm ? '#5C3B22' : PALETTE.sandstoneC;
  const trimColor = isFarm ? PALETTE.chickpeaGold : accentColor;
  const beamColor = isFarm ? '#432B19' : PALETTE.nightBlue;

  const structureGeo = useMemo(() => {
    const parts = [];
    for (const px of [-postOffsetX, postOffsetX]) {
      parts.push(
        { geo: new THREE.BoxGeometry(1.18, 1.0, 1.18), color: trimColor, position: [px, 0.5, 0] as [number, number, number] },
        { geo: new THREE.BoxGeometry(0.78, postHeight - 0.2, 0.78), color: postColor, position: [px, postHeight / 2 + 0.1, 0] as [number, number, number] },
        { geo: new THREE.BoxGeometry(1.12, 0.36, 1.12), color: trimColor, position: [px, postHeight + 0.18, 0] as [number, number, number] },
      );
    }
    // Top & bottom framing crossbeams cleanly ABOVE and BELOW the banner text
    parts.push(
      { geo: new THREE.BoxGeometry(postOffsetX * 2 + 0.6, 0.36, 0.44), color: beamColor, position: [0, bannerY + bannerHeight / 2 + 0.34, 0] as [number, number, number] },
      { geo: new THREE.BoxGeometry(postOffsetX * 2 + 0.6, 0.2, 0.32), color: trimColor, position: [0, bannerY + bannerHeight / 2 + 0.6, 0] as [number, number, number] },
      { geo: new THREE.BoxGeometry(postOffsetX * 2 + 0.6, 0.28, 0.4), color: beamColor, position: [0, bannerY - bannerHeight / 2 - 0.32, 0] as [number, number, number] },
    );
    return buildMergedColoredGeometry(parts);
  }, [postOffsetX, postHeight, bannerY, bannerHeight, postColor, trimColor, beamColor]);

  useEffect(() => {
    return () => {
      structureGeo?.dispose();
    };
  }, [structureGeo]);

  const sharedMat = useMemo(() => getSharedVertexLambertMaterial(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Simple fixed box colliders for both posts */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.45, postHeight / 2, 0.45]} position={[-postOffsetX, postHeight / 2, 0]} />
        <CuboidCollider args={[0.45, postHeight / 2, 0.45]} position={[postOffsetX, postHeight / 2, 0]} />
      </RigidBody>

      {/* Single merged draw call for posts, plinths, caps, and crossbeams */}
      {structureGeo && (
        <mesh
          geometry={structureGeo}
          material={sharedMat}
          castShadow={enableShadows}
          receiveShadow={enableShadows}
        />
      )}

      {/* Double-sided Arabic banner: front (+Z) and back (-Z rotated 180°) */}
      <ArabicSignMesh
        text={text}
        position={[0, bannerY, 0]}
        width={bannerWidth}
        height={bannerHeight}
        variant={isFarm ? 'farmGate' : 'gate'}
        accentColor={accentColor}
        doubleSided
        thickness={0.34}
        emissiveIntensity={0.28}
      />
    </group>
  );
}
