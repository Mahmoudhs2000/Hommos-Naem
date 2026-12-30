import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { PALETTE } from '@/src/config/gameConfig';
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
 * Posts sit safely outside the drivable roadway with simple box colliders.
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

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Left & Right stone/wood support posts with simple box colliders */}
      {[-postOffsetX, postOffsetX].map((px, idx) => (
        <RigidBody key={idx} type="fixed" position={[px, 0, 0]} colliders={false}>
          <CuboidCollider args={[0.45, postHeight / 2, 0.45]} position={[0, postHeight / 2, 0]} />
          {/* Base plinth */}
          <mesh position={[0, 0.5, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[1.18, 1.0, 1.18]} />
            <meshStandardMaterial color={trimColor} roughness={0.82} />
          </mesh>
          {/* Main column */}
          <mesh
            position={[0, postHeight / 2 + 0.1, 0]}
            castShadow={enableShadows}
            receiveShadow={enableShadows}
          >
            <boxGeometry args={[0.78, postHeight - 0.2, 0.78]} />
            <meshStandardMaterial color={postColor} roughness={0.86} />
          </mesh>
          {/* Decorative cap */}
          <mesh position={[0, postHeight + 0.18, 0]}>
            <boxGeometry args={[1.12, 0.36, 1.12]} />
            <meshStandardMaterial color={trimColor} roughness={0.78} />
          </mesh>
        </RigidBody>
      ))}

      {/* Top & bottom framing crossbeams positioned cleanly ABOVE and BELOW the banner text */}
      <mesh position={[0, bannerY + bannerHeight / 2 + 0.34, 0]} castShadow={enableShadows}>
        <boxGeometry args={[postOffsetX * 2 + 0.6, 0.36, 0.44]} />
        <meshStandardMaterial color={isFarm ? '#432B19' : PALETTE.nightBlue} roughness={0.62} />
      </mesh>
      <mesh position={[0, bannerY + bannerHeight / 2 + 0.6, 0]}>
        <boxGeometry args={[postOffsetX * 2 + 0.6, 0.2, 0.32]} />
        <meshStandardMaterial color={trimColor} roughness={0.72} />
      </mesh>
      <mesh position={[0, bannerY - bannerHeight / 2 - 0.32, 0]}>
        <boxGeometry args={[postOffsetX * 2 + 0.6, 0.28, 0.4]} />
        <meshStandardMaterial color={isFarm ? '#432B19' : PALETTE.nightBlue} roughness={0.62} />
      </mesh>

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
