import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';

interface PlaceholderManProps {
  enableShadows?: boolean;
}

export function PlaceholderMan({ enableShadows = true }: PlaceholderManProps) {
  const torsoRef = useRef<THREE.Group>(null);
  const waveArmRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.72 + Math.sin(t * 2.4) * 0.015;
    }
    if (waveArmRef.current) {
      waveArmRef.current.rotation.z = -2.35 + Math.sin(t * 3.8) * 0.26;
      waveArmRef.current.rotation.x = Math.sin(t * 1.9) * 0.08;
    }
    if (headRef.current) {
      headRef.current.rotation.z = Math.sin(t * 1.4) * 0.04;
      headRef.current.rotation.y = Math.sin(t * 0.9) * 0.08;
    }
  });

  return (
    <group name="placeholder_man">
      {/* Grounded contact shadow */}
      <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial
          color="#1F2A44"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </mesh>

      {/* Shoes seated flush on y = 0 */}
      {[-0.12, 0.12].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.055, 0.04]} castShadow={enableShadows}>
            <boxGeometry args={[0.14, 0.11, 0.24]} />
            <meshStandardMaterial color="#3A291F" roughness={0.78} />
          </mesh>
          {/* Legs / trousers */}
          <mesh position={[0, 0.39, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.078, 0.068, 0.62, 10]} />
            <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* Breathing upper body */}
      <group ref={torsoRef} position={[0, 0.72, 0]}>
        {/* Cream shirt torso */}
        <mesh position={[0, 0.27, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.48, 0.56, 0.28]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.8} />
        </mesh>

        {/* Parsley green apron */}
        <mesh position={[0, 0.14, 0.145]} castShadow={enableShadows}>
          <boxGeometry args={[0.38, 0.66, 0.04]} />
          <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.78} />
        </mesh>
        {/* Apron pocket accent */}
        <mesh position={[0, 0.08, 0.17]}>
          <boxGeometry args={[0.2, 0.14, 0.025]} />
          <meshStandardMaterial color={PALETTE.chickpeaGold} roughness={0.72} />
        </mesh>
        {/* Apron neck strap */}
        <mesh position={[0, 0.52, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.11, 0.018, 6, 14]} />
          <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.78} />
        </mesh>

        {/* Head & cap */}
        <group ref={headRef} position={[0, 0.72, 0]}>
          {/* Neck */}
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.075, 0.085, 0.14, 10]} />
            <meshStandardMaterial color="#D9A077" roughness={0.72} />
          </mesh>
          {/* Head sphere */}
          <mesh castShadow={enableShadows}>
            <sphereGeometry args={[0.19, 14, 12]} />
            <meshStandardMaterial color="#E0A97E" roughness={0.7} />
          </mesh>
          {/* Cheerful dark eyes */}
          <mesh position={[-0.068, 0.03, 0.165]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#1F2A44" roughness={0.25} />
          </mesh>
          <mesh position={[0.068, 0.03, 0.165]}>
            <sphereGeometry args={[0.024, 8, 8]} />
            <meshStandardMaterial color="#1F2A44" roughness={0.25} />
          </mesh>
          {/* Classic friendly mustache */}
          <mesh position={[-0.048, -0.055, 0.172]} rotation={[0, 0, 0.25]}>
            <boxGeometry args={[0.095, 0.032, 0.03]} />
            <meshStandardMaterial color="#2D211A" roughness={0.85} />
          </mesh>
          <mesh position={[0.048, -0.055, 0.172]} rotation={[0, 0, -0.25]}>
            <boxGeometry args={[0.095, 0.032, 0.03]} />
            <meshStandardMaterial color="#2D211A" roughness={0.85} />
          </mesh>
          {/* Hair back */}
          <mesh position={[0, 0.02, -0.06]}>
            <sphereGeometry args={[0.18, 12, 10]} />
            <meshStandardMaterial color="#2D211A" roughness={0.88} />
          </mesh>
          {/* Paprika red delivery cap */}
          <mesh position={[0, 0.12, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.175, 0.195, 0.12, 14]} />
            <meshStandardMaterial color={PALETTE.paprikaRed} roughness={0.62} />
          </mesh>
          {/* Cap visor */}
          <mesh position={[0, 0.075, 0.16]} rotation={[0.18, 0, 0]} castShadow={enableShadows}>
            <boxGeometry args={[0.25, 0.032, 0.18]} />
            <meshStandardMaterial color={PALETTE.paprikaRedDark} roughness={0.65} />
          </mesh>
        </group>

        {/* Left arm holding a warm plate of hummus */}
        <group position={[0.29, 0.44, 0.05]} rotation={[-0.9, 0, 0.15]}>
          <mesh position={[0, -0.18, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.062, 0.055, 0.36, 10]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <sphereGeometry args={[0.06, 8, 8]} />
            <meshStandardMaterial color="#E0A97E" roughness={0.7} />
          </mesh>
          {/* Small hummus tray held steady */}
          <group position={[0.02, -0.42, 0.06]} rotation={[0.9, 0, 0]}>
            <mesh castShadow={enableShadows}>
              <cylinderGeometry args={[0.15, 0.11, 0.055, 14]} />
              <meshStandardMaterial color={PALETTE.terracotta} roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.035, 0]}>
              <cylinderGeometry args={[0.125, 0.125, 0.025, 14]} />
              <meshStandardMaterial color="#F2D492" roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.055, 0]}>
              <sphereGeometry args={[0.022, 6, 6]} />
              <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.75} />
            </mesh>
          </group>
        </group>

        {/* Right arm waving cheerfully */}
        <group ref={waveArmRef} position={[-0.31, 0.46, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.062, 0.055, 0.38, 10]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.39, 0]}>
            <sphereGeometry args={[0.062, 8, 8]} />
            <meshStandardMaterial color="#E0A97E" roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
