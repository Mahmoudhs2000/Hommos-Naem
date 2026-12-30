import { useMemo } from 'react';
import { PALETTE } from '@/src/config/gameConfig';

interface StreetSceneProps {
  enableShadows: boolean;
  enableLampGlowLights: boolean;
}

interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  trimColor: string;
  awningColor?: string;
  hasWindowGlow?: boolean;
  windowRows: number;
  faceRight?: boolean;
}

const BUILDINGS: BuildingSpec[] = [
  // Left side of street (behind the van & man)
  {
    x: -6.2,
    z: -1.5,
    w: 5.2,
    h: 5.4,
    d: 6.4,
    color: PALETTE.sandstoneC,
    trimColor: PALETTE.parsleyGreen,
    awningColor: PALETTE.parsleyGreen,
    hasWindowGlow: true,
    windowRows: 2,
    faceRight: true,
  },
  {
    x: -6.5,
    z: -8.6,
    w: 5.6,
    h: 7.2,
    d: 6.6,
    color: PALETTE.sandstoneB,
    trimColor: PALETTE.paprikaRed,
    awningColor: PALETTE.paprikaRed,
    hasWindowGlow: true,
    windowRows: 3,
    faceRight: true,
  },
  {
    x: -6.6,
    z: -16.2,
    w: 5.8,
    h: 6.2,
    d: 7.0,
    color: PALETTE.sandstoneA,
    trimColor: PALETTE.chickpeaGold,
    awningColor: PALETTE.chickpeaGold,
    hasWindowGlow: false,
    windowRows: 2,
    faceRight: true,
  },
  {
    x: -6.8,
    z: -24.5,
    w: 6.0,
    h: 8.1,
    d: 7.6,
    color: PALETTE.sandstoneC,
    trimColor: PALETTE.terracotta,
    windowRows: 3,
    faceRight: true,
  },
  {
    x: -6.5,
    z: 6.0,
    w: 5.4,
    h: 6.0,
    d: 6.4,
    color: PALETTE.sandstoneA,
    trimColor: PALETTE.paprikaRed,
    windowRows: 2,
    faceRight: true,
  },
  // Right side of street (kept low/pushed back slightly to keep warm sky glowing)
  {
    x: 8.2,
    z: -5.2,
    w: 5.4,
    h: 5.2,
    d: 6.5,
    color: PALETTE.sandstoneB,
    trimColor: PALETTE.parsleyGreen,
    awningColor: PALETTE.paprikaRed,
    hasWindowGlow: true,
    windowRows: 2,
    faceRight: false,
  },
  {
    x: 8.4,
    z: -12.8,
    w: 5.8,
    h: 6.8,
    d: 6.8,
    color: PALETTE.sandstoneC,
    trimColor: PALETTE.chickpeaGold,
    awningColor: PALETTE.parsleyGreen,
    hasWindowGlow: true,
    windowRows: 3,
    faceRight: false,
  },
  {
    x: 8.6,
    z: -21.0,
    w: 6.0,
    h: 7.6,
    d: 7.2,
    color: PALETTE.sandstoneA,
    trimColor: PALETTE.terracotta,
    windowRows: 3,
    faceRight: false,
  },
];

function StylizedBuilding({ spec, enableShadows }: { spec: BuildingSpec; enableShadows: boolean }) {
  const faceSign = spec.faceRight ? 1 : -1;
  const frontX = spec.w / 2 * faceSign;

  return (
    <group position={[spec.x, 0, spec.z]}>
      {/* Main plaster mass */}
      <mesh
        position={[0, spec.h / 2, 0]}
        castShadow={enableShadows}
        receiveShadow={enableShadows}
      >
        <boxGeometry args={[spec.w, spec.h, spec.d]} />
        <meshStandardMaterial color={spec.color} roughness={0.86} metalness={0.02} />
      </mesh>

      {/* Rooftop parapet lip */}
      <mesh position={[0, spec.h + 0.16, 0]} castShadow={enableShadows}>
        <boxGeometry args={[spec.w + 0.24, 0.32, spec.d + 0.24]} />
        <meshStandardMaterial color={spec.trimColor} roughness={0.78} metalness={0.04} />
      </mesh>

      {/* Small rooftop water tank accent */}
      <mesh position={[-faceSign * 0.9, spec.h + 0.72, -0.8]} castShadow={enableShadows}>
        <cylinderGeometry args={[0.42, 0.42, 0.85, 8]} />
        <meshStandardMaterial color={PALETTE.tahiniCreamDark} roughness={0.55} metalness={0.25} />
      </mesh>

      {/* Ground-floor warm doorway */}
      <mesh position={[frontX + faceSign * 0.04, 1.05, 0.6]}>
        <boxGeometry args={[0.1, 2.1, 1.25]} />
        <meshStandardMaterial
          color={spec.hasWindowGlow ? '#F6C775' : '#4E3929'}
          emissive={spec.hasWindowGlow ? '#E89B3C' : '#000000'}
          emissiveIntensity={spec.hasWindowGlow ? 0.35 : 0}
          roughness={0.7}
        />
      </mesh>

      {/* Shop window next to door */}
      <mesh position={[frontX + faceSign * 0.04, 1.35, -1.25]}>
        <boxGeometry args={[0.1, 1.35, 1.7]} />
        <meshStandardMaterial
          color={spec.hasWindowGlow ? '#FFDFA0' : '#3C516C'}
          emissive={spec.hasWindowGlow ? '#F0A442' : '#000000'}
          emissiveIntensity={spec.hasWindowGlow ? 0.42 : 0}
          roughness={0.28}
          metalness={0.18}
        />
      </mesh>

      {/* Striped Levantine shop awning */}
      {spec.awningColor && (
        <group position={[frontX + faceSign * 0.62, 2.38, -0.35]}>
          <mesh rotation={[0, 0, -faceSign * 0.36]} castShadow={enableShadows}>
            <boxGeometry args={[1.38, 0.1, 4.1]} />
            <meshStandardMaterial color={spec.awningColor} roughness={0.82} />
          </mesh>
          <mesh rotation={[0, 0, -faceSign * 0.36]}>
            <boxGeometry args={[1.39, 0.105, 0.72]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0, -1.3]} rotation={[0, 0, -faceSign * 0.36]}>
            <boxGeometry args={[1.39, 0.105, 0.72]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.82} />
          </mesh>
          <mesh position={[0, 0, 1.3]} rotation={[0, 0, -faceSign * 0.36]}>
            <boxGeometry args={[1.39, 0.105, 0.72]} />
            <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.82} />
          </mesh>
        </group>
      )}

      {/* Upper story recessed windows */}
      {Array.from({ length: Math.max(0, spec.windowRows - 1) }).map((_, row) =>
        [-1.4, 0.35, 1.85].map((wz, wi) => (
          <group key={`${row}-${wi}`} position={[frontX + faceSign * 0.05, 3.6 + row * 1.9, wz]}>
            <mesh>
              <boxGeometry args={[0.1, 1.05, 0.78]} />
              <meshStandardMaterial
                color={wi === 1 ? '#FFD894' : '#354963'}
                emissive={wi === 1 ? '#E89B3C' : '#000000'}
                emissiveIntensity={wi === 1 ? 0.38 : 0}
                roughness={0.35}
                metalness={0.18}
              />
            </mesh>
            {/* Window sill */}
            <mesh position={[faceSign * 0.1, -0.56, 0]}>
              <boxGeometry args={[0.24, 0.1, 0.94]} />
              <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.82} />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}

function StreetLamp({
  position,
  enableShadows,
  enableGlowLight,
}: {
  position: [number, number, number];
  enableShadows: boolean;
  enableGlowLight: boolean;
}) {
  return (
    <group position={position}>
      {/* Base */}
      <mesh position={[0, 0.18, 0]} castShadow={enableShadows}>
        <cylinderGeometry args={[0.14, 0.22, 0.36, 8]} />
        <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.55} metalness={0.45} />
      </mesh>
      {/* Pole */}
      <mesh position={[0, 2.2, 0]} castShadow={enableShadows}>
        <cylinderGeometry args={[0.055, 0.08, 3.9, 8]} />
        <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.5} metalness={0.5} />
      </mesh>
      {/* Glowing amber globe */}
      <mesh position={[0, 4.28, 0]}>
        <sphereGeometry args={[0.22, 10, 8]} />
        <meshStandardMaterial
          color={PALETTE.warmBulb}
          emissive="#FFB94D"
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
      {/* Cap */}
      <mesh position={[0, 4.48, 0]}>
        <coneGeometry args={[0.28, 0.16, 8]} />
        <meshStandardMaterial color={PALETTE.nightBlue} roughness={0.5} metalness={0.5} />
      </mesh>
      {enableGlowLight && (
        <pointLight
          position={[0, 4.1, 0]}
          color="#FFC875"
          intensity={3.5}
          distance={9}
          decay={2}
        />
      )}
    </group>
  );
}

function OlivePlanter({
  position,
  scale = 1,
  enableShadows,
}: {
  position: [number, number, number];
  scale?: number;
  enableShadows: boolean;
}) {
  return (
    <group position={position} scale={scale}>
      {/* Terracotta pot */}
      <mesh position={[0, 0.34, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
        <cylinderGeometry args={[0.38, 0.28, 0.68, 8]} />
        <meshStandardMaterial color={PALETTE.terracotta} roughness={0.82} />
      </mesh>
      {/* Trunk */}
      <mesh position={[0, 1.15, 0]} castShadow={enableShadows}>
        <cylinderGeometry args={[0.075, 0.11, 1.1, 6]} />
        <meshStandardMaterial color="#6D4C34" roughness={0.92} />
      </mesh>
      {/* Low-poly olive canopy cluster */}
      <mesh position={[0, 1.95, 0]} castShadow={enableShadows}>
        <dodecahedronGeometry args={[0.62, 0]} />
        <meshStandardMaterial color={PALETTE.oliveLeaf} roughness={0.86} />
      </mesh>
      <mesh position={[0.36, 1.78, 0.22]} castShadow={enableShadows}>
        <dodecahedronGeometry args={[0.42, 0]} />
        <meshStandardMaterial color={PALETTE.parsleyGreen} roughness={0.85} />
      </mesh>
      <mesh position={[-0.32, 1.82, -0.18]} castShadow={enableShadows}>
        <dodecahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#648B4E" roughness={0.86} />
      </mesh>
    </group>
  );
}

function StringLightsSpan({ z, y }: { z: number; y: number }) {
  const bulbs = useMemo(() => {
    const items: [number, number, number][] = [];
    const count = 9;
    const startX = -3.6;
    const endX = 5.4;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = startX + (endX - startX) * t;
      const sag = Math.sin(t * Math.PI) * 0.62;
      items.push([x, y - sag, z]);
    }
    return items;
  }, [z, y]);

  return (
    <group>
      {bulbs.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.075, 6, 6]} />
          <meshStandardMaterial
            color="#FFF0BF"
            emissive="#FFB94D"
            emissiveIntensity={1.8}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

export function StreetScene({ enableShadows, enableLampGlowLights }: StreetSceneProps) {
  return (
    <group name="golden_hour_street">
      {/* Wide ground base extending cleanly to horizon fog */}
      <mesh position={[0, -0.04, -10]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[110, 110]} />
        <meshStandardMaterial color="#C89F74" roughness={0.95} metalness={0} />
      </mesh>

      {/* Main asphalt street */}
      <mesh position={[1.0, 0.0, -8]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[8.6, 56]} />
        <meshStandardMaterial color={PALETTE.asphalt} roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Subtle dashed lane markings (raised slightly on Y to prevent Z-fighting) */}
      {[-20, -15, -10, -5, 0, 5, 10].map((z) => (
        <mesh key={z} position={[1.0, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 2.2]} />
          <meshStandardMaterial color={PALETTE.tahiniCream} roughness={0.85} />
        </mesh>
      ))}

      {/* Left sidewalk */}
      <mesh position={[-5.3, 0.09, -8]} receiveShadow={enableShadows}>
        <boxGeometry args={[4.2, 0.18, 56]} />
        <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.88} />
      </mesh>
      {/* Left curb trim */}
      <mesh position={[-3.22, 0.1, -8]} receiveShadow={enableShadows}>
        <boxGeometry args={[0.24, 0.2, 56]} />
        <meshStandardMaterial color={PALETTE.curb} roughness={0.86} />
      </mesh>

      {/* Right sidewalk */}
      <mesh position={[7.3, 0.09, -8]} receiveShadow={enableShadows}>
        <boxGeometry args={[4.2, 0.18, 56]} />
        <meshStandardMaterial color={PALETTE.sidewalk} roughness={0.88} />
      </mesh>
      <mesh position={[5.22, 0.1, -8]} receiveShadow={enableShadows}>
        <boxGeometry args={[0.24, 0.2, 56]} />
        <meshStandardMaterial color={PALETTE.curb} roughness={0.86} />
      </mesh>

      {/* Levantine low-poly shopfronts & apartment blocks */}
      {BUILDINGS.map((spec, idx) => (
        <StylizedBuilding key={idx} spec={spec} enableShadows={enableShadows} />
      ))}

      {/* Warm streetlamps */}
      <StreetLamp
        position={[-3.45, 0.18, 2.8]}
        enableShadows={enableShadows}
        enableGlowLight={enableLampGlowLights}
      />
      <StreetLamp
        position={[-3.45, 0.18, -7.2]}
        enableShadows={enableShadows}
        enableGlowLight={false}
      />
      <StreetLamp
        position={[5.45, 0.18, -3.4]}
        enableShadows={enableShadows}
        enableGlowLight={enableLampGlowLights}
      />
      <StreetLamp
        position={[5.45, 0.18, -14.2]}
        enableShadows={enableShadows}
        enableGlowLight={false}
      />

      {/* Potted olive trees along the sidewalks */}
      <OlivePlanter position={[-3.75, 0.18, -2.5]} scale={1.08} enableShadows={enableShadows} />
      <OlivePlanter position={[-3.75, 0.18, -11.5]} scale={0.95} enableShadows={enableShadows} />
      <OlivePlanter position={[5.6, 0.18, -8.5]} scale={1.05} enableShadows={enableShadows} />

      {/* Decorative chickpea delivery crates beside the hero shop */}
      <group position={[-3.7, 0.18, 0.6]}>
        <mesh position={[0, 0.24, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[0.62, 0.48, 0.62]} />
          <meshStandardMaterial color="#B57A42" roughness={0.86} />
        </mesh>
        <mesh position={[0.42, 0.2, 0.56]} rotation={[0, 0.32, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.5, 0.4, 0.5]} />
          <meshStandardMaterial color={PALETTE.chickpeaGoldDark} roughness={0.84} />
        </mesh>
        <mesh position={[-0.08, 0.64, 0.04]} rotation={[0, -0.25, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.42, 0.32, 0.42]} />
          <meshStandardMaterial color="#C88D52" roughness={0.85} />
        </mesh>
      </group>

      {/* Festive overhead golden string lights */}
      <StringLightsSpan z={-2.5} y={4.8} />
      <StringLightsSpan z={-9.5} y={5.1} />
      <StringLightsSpan z={-16.5} y={5.4} />

      {/* Distant warm low-poly hill silhouettes fading into golden fog */}
      <mesh position={[-12, -1.5, -42]} scale={[2.4, 1.0, 1.1]}>
        <dodecahedronGeometry args={[10, 0]} />
        <meshStandardMaterial color="#CE9164" roughness={0.96} />
      </mesh>
      <mesh position={[8, -2.0, -48]} scale={[2.8, 1.15, 1.2]}>
        <dodecahedronGeometry args={[12, 0]} />
        <meshStandardMaterial color="#C48259" roughness={0.96} />
      </mesh>
      <mesh position={[28, -2.5, -38]} scale={[2.0, 0.9, 1.0]}>
        <dodecahedronGeometry args={[10, 0]} />
        <meshStandardMaterial color="#D59A6B" roughness={0.96} />
      </mesh>
    </group>
  );
}
