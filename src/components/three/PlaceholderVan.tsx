import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';

interface PlaceholderVanProps {
  enableShadows?: boolean;
}

const WHEEL_RADIUS = 0.34;
const WHEEL_WIDTH = 0.24;

export function PlaceholderVan({ enableShadows = true }: PlaceholderVanProps) {
  const bodyRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!bodyRef.current) {
      return;
    }
    const t = state.clock.getElapsedTime();
    // Subtle friendly engine idle rumble
    bodyRef.current.position.y = Math.sin(t * 7.5) * 0.008;
    bodyRef.current.rotation.z = Math.sin(t * 3.7) * 0.003;
  });

  const wheelPositions: [number, number, number][] = [
    [-0.88, WHEEL_RADIUS, 1.15],
    [0.88, WHEEL_RADIUS, 1.15],
    [-0.88, WHEEL_RADIUS, -1.18],
    [0.88, WHEEL_RADIUS, -1.18],
  ];

  return (
    <group name="placeholder_van">
      {/* Grounded contact shadow disc for crisp visual grounding */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.55, 4.75]} />
        <meshBasicMaterial
          color="#1F2A44"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>

      {/* Four wheels grounded flush at y = 0 */}
      {wheelPositions.map((pos, idx) => (
        <group key={idx} position={pos} rotation={[0, 0, Math.PI / 2]}>
          <mesh castShadow={enableShadows} receiveShadow={enableShadows}>
            <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 16]} />
            <meshStandardMaterial color="#252830" roughness={0.88} metalness={0.05} />
          </mesh>
          <mesh position={[0, pos[0] > 0 ? 0.11 : -0.11, 0]}>
            <cylinderGeometry args={[0.19, 0.19, 0.05, 12]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.35} metalness={0.25} />
          </mesh>
          <mesh position={[0, pos[0] > 0 ? 0.138 : -0.138, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.04, 10]} />
            <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.4} metalness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Chassis axles */}
      <mesh position={[0, WHEEL_RADIUS, 1.15]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 1.66, 8]} />
        <meshStandardMaterial color="#222732" roughness={0.7} metalness={0.5} />
      </mesh>
      <mesh position={[0, WHEEL_RADIUS, -1.18]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, 1.66, 8]} />
        <meshStandardMaterial color="#222732" roughness={0.7} metalness={0.5} />
      </mesh>

      {/* Suspended van body */}
      <group ref={bodyRef}>
        {/* Lower undercarriage skirt */}
        <mesh position={[0, 0.44, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.66, 0.22, 3.92]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.75} metalness={0.15} />
        </mesh>

        {/* Main lower hull (Chickpea Gold) */}
        <mesh position={[0, 0.88, -0.04]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.82, 0.72, 4.18]} />
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.42} metalness={0.08} />
        </mesh>

        {/* Parsley green racing trim stripe */}
        <mesh position={[0, 1.24, -0.04]} castShadow={enableShadows}>
          <boxGeometry args={[1.85, 0.14, 4.2]} />
          <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.48} metalness={0.05} />
        </mesh>

        {/* Upper cabin body (Tahini Cream) */}
        <mesh position={[0, 1.72, -0.22]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.76, 0.86, 3.74]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.45} metalness={0.04} />
        </mesh>

        {/* Front hood slope */}
        <mesh position={[0, 1.46, 1.8]} rotation={[0.42, 0, 0]} castShadow={enableShadows}>
          <boxGeometry args={[1.72, 0.56, 0.62]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.45} metalness={0.04} />
        </mesh>

        {/* Rounded roof cap */}
        <mesh position={[0, 2.2, -0.2]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.66, 0.16, 3.58]} />
          <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.42} metalness={0.08} />
        </mesh>

        {/* Front windshield */}
        <mesh position={[0, 1.76, 1.66]} rotation={[-0.14, 0, 0]}>
          <boxGeometry args={[1.5, 0.56, 0.08]} />
          <meshStandardMaterial
            color="#355070"
            roughness={0.12}
            metalness={0.55}
          />
        </mesh>

        {/* Side front cab windows */}
        <mesh position={[0.89, 1.74, 1.05]}>
          <boxGeometry args={[0.04, 0.5, 0.86]} />
          <meshStandardMaterial color="#355070" roughness={0.12} metalness={0.55} />
        </mesh>
        <mesh position={[-0.89, 1.74, 1.05]}>
          <boxGeometry args={[0.04, 0.5, 0.86]} />
          <meshStandardMaterial color="#355070" roughness={0.12} metalness={0.55} />
        </mesh>

        {/* Serving window awning on side facing camera (+X) */}
        <mesh position={[0.92, 1.72, -0.42]}>
          <boxGeometry args={[0.04, 0.6, 1.6]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.35} metalness={0.2} />
        </mesh>
        {/* Warm interior glow inside serving hatch */}
        <mesh position={[0.935, 1.72, -0.42]}>
          <boxGeometry args={[0.02, 0.48, 1.44]} />
          <meshStandardMaterial
            color="#FFD584"
            emissive="#FFB84D"
            emissiveIntensity={0.55}
            roughness={0.6}
          />
        </mesh>
        {/* Striped serving canopy */}
        <mesh position={[1.18, 2.04, -0.42]} rotation={[0, 0, -0.45]} castShadow={enableShadows}>
          <boxGeometry args={[0.62, 0.06, 1.72]} />
          <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.78} metalness={0.02} />
        </mesh>
        <mesh position={[1.18, 2.05, -0.42]} rotation={[0, 0, -0.45]}>
          <boxGeometry args={[0.62, 0.065, 0.44]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.78} metalness={0.02} />
        </mesh>
        {/* Serving counter shelf */}
        <mesh position={[1.05, 1.4, -0.42]} castShadow={enableShadows}>
          <boxGeometry args={[0.28, 0.06, 1.66]} />
          <meshStandardMaterial color="#A46B39" roughness={0.72} metalness={0.05} />
        </mesh>

        {/* Front paprika bumper + brushed chrome accent */}
        <mesh position={[0, 0.56, 2.13]} castShadow={enableShadows}>
          <boxGeometry args={[1.92, 0.24, 0.22]} />
          <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.4} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.56, -2.18]} castShadow={enableShadows}>
          <boxGeometry args={[1.9, 0.22, 0.18]} />
          <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.4} metalness={0.18} />
        </mesh>

        {/* Front grille */}
        <mesh position={[0, 0.9, 2.07]}>
          <boxGeometry args={[0.96, 0.34, 0.06]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.5} metalness={0.45} />
        </mesh>

        {/* Round friendly headlights */}
        {[-0.64, 0.64].map((x) => (
          <group key={x} position={[x, 0.92, 2.06]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.17, 0.17, 0.06, 14]} />
              <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.35} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.13, 0.13, 0.03, 14]} />
              <meshStandardMaterial
                color="#FFF6D6"
                emissive="#FFCF70"
                emissiveIntensity={1.2}
                roughness={0.15}
              />
            </mesh>
          </group>
        ))}

        {/* Taillights */}
        {[-0.7, 0.7].map((x) => (
          <mesh key={x} position={[x, 0.96, -2.14]}>
            <boxGeometry args={[0.24, 0.14, 0.06]} />
            <meshStandardMaterial
              color={PALETTE.paprikaRed}
              emissive={PALETTE.paprikaRed}
              emissiveIntensity={0.6}
              roughness={0.25}
            />
          </mesh>
        ))}

        {/* Side mirrors */}
        {[-0.98, 0.98].map((x) => (
          <group key={x} position={[x, 1.62, 1.4]}>
            <mesh>
              <boxGeometry args={[0.16, 0.05, 0.05]} />
              <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.5} metalness={0.4} />
            </mesh>
            <mesh position={[x > 0 ? 0.08 : -0.08, 0, 0]}>
              <boxGeometry args={[0.08, 0.24, 0.14]} />
              <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.4} metalness={0.1} />
            </mesh>
          </group>
        ))}

        {/* Roof rack frame */}
        <mesh position={[0, 2.34, -0.35]}>
          <boxGeometry args={[1.28, 0.06, 1.75]} />
          <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.5} metalness={0.45} />
        </mesh>

        {/* Giant playful Hummus Bowl roof mascot sign */}
        <group position={[0, 2.38, -0.35]}>
          {/* Terracotta bowl */}
          <mesh position={[0, 0.24, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.62, 0.42, 0.44, 18]} />
            <meshStandardMaterial color={PALETTE.terracotta} roughness={0.65} metalness={0.05} />
          </mesh>
          {/* Bowl cream rim */}
          <mesh position={[0, 0.44, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.6, 0.055, 8, 22]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.4} metalness={0.04} />
          </mesh>
          {/* Creamy hummus filling */}
          <mesh position={[0, 0.43, 0]} scale={[1, 0.3, 1]}>
            <sphereGeometry args={[0.56, 16, 10]} />
            <meshStandardMaterial color="#F2D492" roughness={0.78} metalness={0.02} />
          </mesh>
          {/* Olive oil pool in the center */}
          <mesh position={[0, 0.57, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.045, 6, 16]} />
            <meshStandardMaterial color="#B9A62A" roughness={0.18} metalness={0.15} />
          </mesh>
          {/* Chickpeas in the center */}
          {[
            [0.06, 0.59, 0.03],
            [-0.07, 0.59, 0.05],
            [0.01, 0.6, -0.07],
          ].map((cp, i) => (
            <mesh key={i} position={cp as [number, number, number]}>
              <sphereGeometry args={[0.065, 8, 8]} />
              <meshStandardMaterial color="#D9A03C" roughness={0.6} />
            </mesh>
          ))}
          {/* Parsley green leaf garnish */}
          <mesh position={[0.16, 0.6, -0.14]} rotation={[0.4, 0.5, 0.3]}>
            <coneGeometry args={[0.1, 0.24, 5]} />
            <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.72} />
          </mesh>
          {/* Paprika red sprinkle dots */}
          <mesh position={[-0.22, 0.57, -0.14]}>
            <sphereGeometry args={[0.038, 6, 6]} />
            <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.85} />
          </mesh>
          <mesh position={[0.26, 0.56, 0.14]}>
            <sphereGeometry args={[0.035, 6, 6]} />
            <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.85} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
