import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { getGroundHeight } from '@/src/config/townLayout';
import { type DeliveryOrder } from '@/src/services/orders';
import { useGameStore } from '@/src/store/gameStore';

function createRemainingPlatesTexture(
  remaining: number,
  isWarning: boolean,
  isFrozen: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const fill = isFrozen ? '#2F7D4A' : isWarning ? '#D9482B' : '#FFF1D0';
    const textColor = isFrozen || isWarning ? '#FFF1D0' : '#1F2A44';
    const accent = isFrozen ? '#E9B44C' : isWarning ? '#FFE066' : '#E9B44C';

    // Rounded badge pill
    const x = 18;
    const y = 14;
    const w = 220;
    const h = 88;
    const r = 44;

    // Hard offset shadow
    ctx.fillStyle = '#1F2A44';
    ctx.beginPath();
    ctx.roundRect(x, y + 8, w, h, r);
    ctx.fill();

    ctx.fillStyle = fill;
    ctx.strokeStyle = '#1F2A44';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.stroke();

    // Pointer triangle underneath
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(112, y + h - 2);
    ctx.lineTo(144, y + h - 2);
    ctx.lineTo(128, y + h + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mini hummus bowl icon on left side
    ctx.fillStyle = '#C66A4B';
    ctx.beginPath();
    ctx.arc(76, y + h / 2 + 2, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(76, y + h / 2 + 2, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2F7D4A';
    ctx.beginPath();
    ctx.arc(76, y + h / 2 + 2, 5, 0, Math.PI * 2);
    ctx.fill();

    // Remaining plate count
    ctx.fillStyle = textColor;
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`×${remaining}`, 154, y + h / 2 + 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface CustomerFigureProps {
  order: DeliveryOrder;
  enableShadows: boolean;
  isWarning: boolean;
  isNearby: boolean;
}

function CustomerFigure({ order, enableShadows, isWarning, isNearby }: CustomerFigureProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const waveArmRef = useRef<THREE.Group>(null);
  const markerRef = useRef<THREE.Sprite>(null);
  const phaseRef = useRef(Math.random() * Math.PI * 2);

  const remaining = Math.max(0, order.requiredPlates - order.deliveredPlates);
  const posY = getGroundHeight(order.doorPosition[0], order.doorPosition[2]);

  const markerTexture = useMemo(
    () => createRemainingPlatesTexture(remaining, isWarning, order.timerFrozen),
    [remaining, isWarning, order.timerFrozen],
  );

  useEffect(() => {
    return () => {
      markerTexture.dispose();
    };
  }, [markerTexture]);

  useFrame((state) => {
    const t = state.clock.getElapsedTime() + phaseRef.current;
    if (torsoRef.current) {
      torsoRef.current.position.y = 0.72 + Math.sin(t * 2.5) * 0.015;
    }
    if (waveArmRef.current) {
      const waveAmp = isNearby ? 0.38 : 0.14;
      const baseAngle = isNearby ? -2.35 : -0.35;
      waveArmRef.current.rotation.z = baseAngle + Math.sin(t * (isNearby ? 5.2 : 2.1)) * waveAmp;
    }
    if (markerRef.current) {
      markerRef.current.position.y = 2.62 + Math.sin(t * 3.1) * 0.1;
    }
  });

  const a = order.appearance;

  return (
    <group
      ref={rootRef}
      position={[order.doorPosition[0], posY, order.doorPosition[2]]}
      rotation={[0, a.facingYaw, 0]}
    >
      {/* Ground contact shadow + warm golden spot ring */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.58, 0.85, 20]} />
        <meshBasicMaterial
          color={order.timerFrozen ? '#2F7D4A' : isWarning ? '#D9482B' : '#FFD24C'}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.42, 14]} />
        <meshBasicMaterial color="#1F2A44" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      {/* Legs & shoes */}
      {[-0.12, 0.12].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, 0.055, 0.04]} castShadow={enableShadows}>
            <boxGeometry args={[0.14, 0.11, 0.24]} />
            <meshStandardMaterial color="#3A291F" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.39, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.075, 0.068, 0.62, 8]} />
            <meshStandardMaterial color={a.pantsColor} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Upper torso */}
      <group ref={torsoRef} position={[0, 0.72, 0]}>
        <mesh position={[0, 0.27, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.46, 0.56, 0.27]} />
          <meshStandardMaterial color={a.shirtColor} roughness={0.78} />
        </mesh>

        {/* Simple scarf/collar accent */}
        <mesh position={[0, 0.48, 0.145]}>
          <boxGeometry args={[0.28, 0.08, 0.03]} />
          <meshStandardMaterial color={a.accentColor} roughness={0.72} />
        </mesh>

        {/* Head */}
        <group position={[0, 0.72, 0]}>
          <mesh position={[0, -0.14, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 0.13, 8]} />
            <meshStandardMaterial color={a.skinColor} roughness={0.72} />
          </mesh>
          <mesh castShadow={enableShadows}>
            <sphereGeometry args={[0.185, 12, 10]} />
            <meshStandardMaterial color={a.skinColor} roughness={0.72} />
          </mesh>
          {/* Eyes */}
          <mesh position={[-0.065, 0.025, 0.16]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#1F2A44" roughness={0.3} />
          </mesh>
          <mesh position={[0.065, 0.025, 0.16]}>
            <sphereGeometry args={[0.022, 6, 6]} />
            <meshStandardMaterial color="#1F2A44" roughness={0.3} />
          </mesh>
          {/* Mustache (varied) */}
          {a.hasMustache && (
            <mesh position={[0, -0.055, 0.172]}>
              <boxGeometry args={[0.13, 0.028, 0.03]} />
              <meshStandardMaterial color={a.hairColor} roughness={0.85} />
            </mesh>
          )}
          {/* Hair */}
          <mesh position={[0, 0.03, -0.055]}>
            <sphereGeometry args={[0.175, 10, 8]} />
            <meshStandardMaterial color={a.hairColor} roughness={0.88} />
          </mesh>
          {/* Optional cap/headwear */}
          {a.hasHat && (
            <mesh position={[0, 0.12, 0]} castShadow={enableShadows}>
              <cylinderGeometry args={[0.165, 0.19, 0.12, 12]} />
              <meshStandardMaterial color={a.accentColor} roughness={0.68} />
            </mesh>
          )}
        </group>

        {/* Resting arm */}
        <group position={[0.29, 0.44, 0]} rotation={[0, 0, 0.16]}>
          <mesh position={[0, -0.19, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.06, 0.054, 0.36, 8]} />
            <meshStandardMaterial color={a.shirtColor} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <sphereGeometry args={[0.058, 6, 6]} />
            <meshStandardMaterial color={a.skinColor} roughness={0.72} />
          </mesh>
        </group>

        {/* Waving arm */}
        <group ref={waveArmRef} position={[-0.29, 0.45, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.06, 0.054, 0.36, 8]} />
            <meshStandardMaterial color={a.shirtColor} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.38, 0]}>
            <sphereGeometry args={[0.058, 6, 6]} />
            <meshStandardMaterial color={a.skinColor} roughness={0.72} />
          </mesh>
        </group>
      </group>

      {/* Floating remaining-plates marker above head */}
      <sprite ref={markerRef} position={[0, 2.62, 0]} scale={[1.65, 0.825, 1]}>
        <spriteMaterial map={markerTexture} transparent depthTest={false} toneMapped={false} />
      </sprite>
    </group>
  );
}

/**
 * Renders all active order customers waiting at their assigned house doors.
 */
export function OrderCustomersLayer({ enableShadows }: { enableShadows: boolean }) {
  const orders = useGameStore((s) => s.orders);
  const nearOrderCustomerId = useGameStore((s) => s.nearOrderCustomerId);
  const warningThreshold = getDifficultyConfig().orders.timeLimit.warningSeconds;

  return (
    <group name="order-customers-layer">
      {orders.map((order) => {
        const isWarning = !order.timerFrozen && order.remainingSec <= warningThreshold;
        return (
          <CustomerFigure
            key={order.id}
            order={order}
            enableShadows={enableShadows}
            isWarning={isWarning}
            isNearby={nearOrderCustomerId === order.id}
          />
        );
      })}
    </group>
  );
}
