import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { type ArabicSignVariant, getArabicSignTexture } from './arabicSignTexture';

interface ArabicSignMeshProps {
  text: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  variant?: ArabicSignVariant;
  accentColor?: string;
  /** When true, mounts front (+Z) and back (-Z rotated 180°) faces so text is never mirrored. */
  doubleSided?: boolean;
  thickness?: number;
  emissiveIntensity?: number;
}

/**
 * Renders connected right-to-left Arabic typography onto a crisp CanvasTexture
 * AFTER ensuring the bundled Lalezar webfont has finished loading.
 * Uses `key={texture ? 'ready' : 'pending'}` on the material so Three.js always
 * compiles the USE_MAP shader path once the async font texture resolves.
 */
export function ArabicSignMesh({
  text,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  width = 8.4,
  height = 1.65,
  variant = 'shop',
  accentColor,
  doubleSided = false,
  thickness = 0.24,
  emissiveIntensity = 0.22,
}: ArabicSignMeshProps) {
  const { gl } = useThree();
  const [texture, setTexture] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    let active = true;
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    void getArabicSignTexture(text, variant, maxAniso, accentColor).then((tex) => {
      if (active && tex) {
        setTexture(tex);
      }
    });
    return () => {
      active = false;
    };
  }, [text, variant, accentColor, gl]);

  const fallbackColor =
    variant === 'shop'
      ? PALETTE.tahiniCream
      : variant === 'farmGate'
        ? '#5E3D24'
        : (accentColor ?? PALETTE.nightBlue);
  const frameColor = variant === 'farmGate' ? '#432B19' : PALETTE.nightBlue;
  const frontZ = doubleSided ? thickness / 2 + 0.015 : 0.01;
  const matKey = texture ? 'sign-tex-ready' : 'sign-tex-pending';

  return (
    <group position={position} rotation={rotation}>
      {/* Solid backing signboard */}
      <mesh
        position={[0, 0, doubleSided ? 0 : -thickness / 2]}
        castShadow
      >
        <boxGeometry args={[width + 0.34, height + 0.34, thickness]} />
        <meshStandardMaterial color={frameColor} roughness={0.68} metalness={0.12} />
      </mesh>

      {/* Front Arabic painted face (+Z normal) */}
      <mesh position={[0, 0, frontZ]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          key={`front-${matKey}`}
          map={texture ?? undefined}
          color={texture ? '#FFFFFF' : fallbackColor}
          emissive={texture ? '#FFFFFF' : '#000000'}
          emissiveMap={texture ?? undefined}
          emissiveIntensity={texture ? emissiveIntensity : 0}
          roughness={0.5}
          metalness={0.02}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Back Arabic painted face (-Z normal, rotated 180° around Y so never mirrored) */}
      {doubleSided && (
        <mesh position={[0, 0, -frontZ]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[width, height]} />
          <meshStandardMaterial
            key={`back-${matKey}`}
            map={texture ?? undefined}
            color={texture ? '#FFFFFF' : fallbackColor}
            emissive={texture ? '#FFFFFF' : '#000000'}
            emissiveMap={texture ?? undefined}
            emissiveIntensity={texture ? emissiveIntensity : 0}
            roughness={0.5}
            metalness={0.02}
            side={THREE.FrontSide}
          />
        </mesh>
      )}
    </group>
  );
}
