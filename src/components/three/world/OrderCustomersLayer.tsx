import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { getGroundHeight } from '@/src/config/townLayout';
import { type DeliveryOrder } from '@/src/services/orders';
import { useGameStore } from '@/src/store/gameStore';
import { BlobShadow } from '@/src/components/three/BlobShadow';
import {
  buildMergedColoredGeometry,
  getSharedBasicMaterial,
  getSharedVertexLambertMaterial,
} from '@/src/components/three/utils/perfGeometry';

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

    const x = 18;
    const y = 14;
    const w = 220;
    const h = 88;
    const r = 44;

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

    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(112, y + h - 2);
    ctx.lineTo(144, y + h - 2);
    ctx.lineTo(128, y + h + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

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

const _ringGeo = new THREE.RingGeometry(0.58, 0.85, 18);

interface CustomerFigureProps {
  order: DeliveryOrder;
  enableShadows: boolean;
  isWarning: boolean;
  isNearby: boolean;
}

function CustomerFigure({ order, enableShadows, isWarning, isNearby }: CustomerFigureProps) {
  const torsoRef = useRef<THREE.Group>(null);
  const waveArmRef = useRef<THREE.Mesh>(null);
  const markerRef = useRef<THREE.Sprite>(null);
  const phaseRef = useRef((order.id.charCodeAt(0) || 1) * 0.73);

  const remaining = Math.max(0, order.requiredPlates - order.deliveredPlates);
  const posY = getGroundHeight(order.doorPosition[0], order.doorPosition[2]);
  const a = order.appearance;

  const { legsGeo, torsoGeo, armGeo } = useMemo(() => {
    const legs = buildMergedColoredGeometry([
      { geo: new THREE.BoxGeometry(0.14, 0.11, 0.24), color: '#3A291F', position: [-0.12, 0.055, 0.04] },
      { geo: new THREE.CylinderGeometry(0.075, 0.068, 0.62, 6), color: a.pantsColor, position: [-0.12, 0.39, 0] },
      { geo: new THREE.BoxGeometry(0.14, 0.11, 0.24), color: '#3A291F', position: [0.12, 0.055, 0.04] },
      { geo: new THREE.CylinderGeometry(0.075, 0.068, 0.62, 6), color: a.pantsColor, position: [0.12, 0.39, 0] },
    ]);

    const torsoParts = [
      { geo: new THREE.BoxGeometry(0.46, 0.56, 0.27), color: a.shirtColor, position: [0, 0.27, 0] as [number, number, number] },
      { geo: new THREE.BoxGeometry(0.28, 0.08, 0.03), color: a.accentColor, position: [0, 0.48, 0.145] as [number, number, number] },
      // Resting arm merged into torso
      { geo: new THREE.CylinderGeometry(0.06, 0.054, 0.36, 6), color: a.shirtColor, position: [0.32, 0.25, 0] as [number, number, number], rotation: [0, 0, 0.16] as [number, number, number] },
      { geo: new THREE.SphereGeometry(0.058, 5, 5), color: a.skinColor, position: [0.35, 0.06, 0] as [number, number, number] },
      // Neck & head
      { geo: new THREE.CylinderGeometry(0.07, 0.08, 0.13, 6), color: a.skinColor, position: [0, 0.58, 0] as [number, number, number] },
      { geo: new THREE.SphereGeometry(0.185, 8, 7), color: a.skinColor, position: [0, 0.72, 0] as [number, number, number] },
      { geo: new THREE.SphereGeometry(0.022, 4, 4), color: '#1F2A44', position: [-0.065, 0.745, 0.16] as [number, number, number] },
      { geo: new THREE.SphereGeometry(0.022, 4, 4), color: '#1F2A44', position: [0.065, 0.745, 0.16] as [number, number, number] },
      { geo: new THREE.SphereGeometry(0.175, 8, 6), color: a.hairColor, position: [0, 0.75, -0.055] as [number, number, number] },
    ];
    if (a.hasMustache) {
      torsoParts.push({ geo: new THREE.BoxGeometry(0.13, 0.028, 0.03), color: a.hairColor, position: [0, 0.665, 0.172] });
    }
    if (a.hasHat) {
      torsoParts.push({ geo: new THREE.CylinderGeometry(0.165, 0.19, 0.12, 8), color: a.accentColor, position: [0, 0.84, 0] });
    }

    const arm = buildMergedColoredGeometry([
      { geo: new THREE.CylinderGeometry(0.06, 0.054, 0.36, 6), color: a.shirtColor, position: [0, -0.19, 0] },
      { geo: new THREE.SphereGeometry(0.058, 5, 5), color: a.skinColor, position: [0, -0.38, 0] },
    ]);

    return {
      legsGeo: legs,
      torsoGeo: buildMergedColoredGeometry(torsoParts),
      armGeo: arm,
    };
  }, [a]);

  useEffect(() => {
    return () => {
      legsGeo?.dispose();
      torsoGeo?.dispose();
      armGeo?.dispose();
    };
  }, [legsGeo, torsoGeo, armGeo]);

  const sharedMat = useMemo(() => getSharedVertexLambertMaterial(), []);
  const ringColor = order.timerFrozen ? '#2F7D4A' : isWarning ? '#D9482B' : '#FFD24C';
  const ringMat = useMemo(
    () => getSharedBasicMaterial(ringColor, { transparent: true, opacity: 0.78, depthWrite: false }),
    [ringColor],
  );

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

  return (
    <group
      position={[order.doorPosition[0], posY, order.doorPosition[2]]}
      rotation={[0, a.facingYaw, 0]}
    >
      {/* Shared ground ring & fake blob shadow */}
      <mesh geometry={_ringGeo} material={ringMat} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <BlobShadow width={0.95} depth={0.95} y={0.02} />

      {legsGeo && <mesh geometry={legsGeo} material={sharedMat} castShadow={enableShadows} />}

      <group ref={torsoRef} position={[0, 0.72, 0]}>
        {torsoGeo && <mesh geometry={torsoGeo} material={sharedMat} castShadow={enableShadows} />}
        {armGeo && (
          <mesh
            ref={waveArmRef}
            geometry={armGeo}
            material={sharedMat}
            position={[-0.29, 0.45, 0]}
            castShadow={enableShadows}
          />
        )}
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
