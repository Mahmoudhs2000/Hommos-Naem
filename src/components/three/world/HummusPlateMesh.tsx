import { PALETTE } from '@/src/config/gameConfig';

interface HummusPlateMeshProps {
  position?: [number, number, number];
  scale?: number;
  castShadow?: boolean;
}

/**
 * Simple low-poly 3D hummus plate:
 * ceramic bowl, hummus swirl mound, olive oil center pool, chickpeas, paprika, parsley leaf.
 */
export function HummusPlateMesh({
  position = [0, 0, 0],
  scale = 1,
  castShadow = false,
}: HummusPlateMeshProps) {
  return (
    <group position={position} scale={scale} name="hummus_plate">
      {/* Ceramic bowl base */}
      <mesh position={[0, 0.04, 0]} castShadow={castShadow}>
        <cylinderGeometry args={[0.21, 0.14, 0.08, 12]} />
        <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.38} metalness={0.05} />
      </mesh>
      {/* Paprika rim accent band */}
      <mesh position={[0, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.205, 0.015, 6, 14]} />
        <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.5} />
      </mesh>
      {/* Creamy hummus mound */}
      <mesh position={[0, 0.08, 0]} scale={[1, 0.25, 1]}>
        <sphereGeometry args={[0.185, 12, 8]} />
        <meshStandardMaterial color="#F2D492" roughness={0.78} />
      </mesh>
      {/* Hummus swirl ridge */}
      <mesh position={[0, 0.11, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.105, 0.016, 6, 14]} />
        <meshStandardMaterial color="#E9C375" roughness={0.75} />
      </mesh>
      {/* Olive oil golden pool */}
      <mesh position={[0, 0.118, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.075, 10]} />
        <meshStandardMaterial color="#B5A124" roughness={0.2} metalness={0.12} />
      </mesh>
      {/* A few whole chickpeas */}
      <mesh position={[0.025, 0.128, 0.015]}>
        <sphereGeometry args={[0.024, 6, 6]} />
        <meshStandardMaterial color="#D9A03C" roughness={0.58} />
      </mesh>
      <mesh position={[-0.03, 0.128, 0.01]}>
        <sphereGeometry args={[0.023, 6, 6]} />
        <meshStandardMaterial color="#E2AA46" roughness={0.58} />
      </mesh>
      <mesh position={[0.0, 0.13, -0.03]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#D9A03C" roughness={0.58} />
      </mesh>
      {/* Paprika sprinkle */}
      <mesh position={[0.11, 0.118, -0.05]}>
        <sphereGeometry args={[0.014, 5, 5]} />
        <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.85} />
      </mesh>
      <mesh position={[-0.1, 0.118, 0.06]}>
        <sphereGeometry args={[0.013, 5, 5]} />
        <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.85} />
      </mesh>
      {/* Tiny fresh parsley leaf */}
      <mesh position={[0.055, 0.134, -0.04]} rotation={[0.4, 0.3, 0.4]}>
        <coneGeometry args={[0.026, 0.06, 4]} />
        <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.75} />
      </mesh>
    </group>
  );
}
