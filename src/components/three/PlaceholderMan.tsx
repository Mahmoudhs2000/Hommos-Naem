import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '@/src/config/gameConfig';
import { WORLD_MODELS } from '@/src/config/streetConfig';
import { BlobShadow } from './BlobShadow';
import {
  buildMergedColoredGeometry,
  getSharedVertexLambertMaterial,
} from './utils/perfGeometry';

interface PlaceholderManProps {
  enableShadows?: boolean;
  /** Optional mutable movement state so gameplay walking animates smoothly without React re-renders */
  isMovingRef?: { readonly manMoving: boolean };
  /** Whether to show the cheerful waving animation (main menu) */
  waveOnIdle?: boolean;
}

interface ManParts {
  leftLeg: THREE.BufferGeometry | null;
  rightLeg: THREE.BufferGeometry | null;
  torsoHead: THREE.BufferGeometry | null;
  leftArm: THREE.BufferGeometry | null;
  rightArm: THREE.BufferGeometry | null;
}

let cachedManParts: ManParts | null = null;

function getManParts(): ManParts {
  if (cachedManParts) {
    return cachedManParts;
  }

  const legGeo = (x: number) =>
    buildMergedColoredGeometry([
      { geo: new THREE.BoxGeometry(0.14, 0.11, 0.24), color: '#3A291F', position: [x, 0.055, 0.04] },
      { geo: new THREE.CylinderGeometry(0.078, 0.068, 0.62, 8), color: PALETTE.nightBlue, position: [x, 0.39, 0] },
    ]);

  const torsoHead = buildMergedColoredGeometry([
    // Shirt torso
    { geo: new THREE.BoxGeometry(0.48, 0.56, 0.28), color: PALETTE.tahiniCream, position: [0, 0.27, 0] },
    // Parsley apron + pocket + strap
    { geo: new THREE.BoxGeometry(0.38, 0.66, 0.04), color: PALETTE.parsleyGreen, position: [0, 0.14, 0.145] },
    { geo: new THREE.BoxGeometry(0.2, 0.14, 0.025), color: PALETTE.chickpeaGold, position: [0, 0.08, 0.17] },
    { geo: new THREE.TorusGeometry(0.11, 0.018, 5, 10), color: PALETTE.parsleyGreen, position: [0, 0.52, 0.02], rotation: [Math.PI / 2, 0, 0] },
    // Neck & head
    { geo: new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8), color: '#D9A077', position: [0, 0.58, 0] },
    { geo: new THREE.SphereGeometry(0.19, 10, 8), color: '#E0A97E', position: [0, 0.72, 0] },
    // Eyes
    { geo: new THREE.SphereGeometry(0.024, 5, 5), color: '#1F2A44', position: [-0.068, 0.75, 0.165] },
    { geo: new THREE.SphereGeometry(0.024, 5, 5), color: '#1F2A44', position: [0.068, 0.75, 0.165] },
    // Friendly mustache
    { geo: new THREE.BoxGeometry(0.095, 0.032, 0.03), color: '#2D211A', position: [-0.048, 0.665, 0.172], rotation: [0, 0, 0.25] },
    { geo: new THREE.BoxGeometry(0.095, 0.032, 0.03), color: '#2D211A', position: [0.048, 0.665, 0.172], rotation: [0, 0, -0.25] },
    // Hair back
    { geo: new THREE.SphereGeometry(0.18, 8, 7), color: '#2D211A', position: [0, 0.74, -0.06] },
    // Delivery cap & visor
    { geo: new THREE.CylinderGeometry(0.175, 0.195, 0.12, 10), color: PALETTE.paprikaRed, position: [0, 0.84, 0] },
    { geo: new THREE.BoxGeometry(0.25, 0.032, 0.18), color: PALETTE.paprikaRedDark, position: [0, 0.795, 0.16], rotation: [0.18, 0, 0] },
  ]);

  const leftArm = buildMergedColoredGeometry([
    { geo: new THREE.CylinderGeometry(0.062, 0.055, 0.36, 7), color: PALETTE.tahiniCream, position: [0, -0.18, 0] },
    { geo: new THREE.SphereGeometry(0.06, 6, 5), color: '#E0A97E', position: [0, -0.37, 0] },
  ]);

  const rightArm = buildMergedColoredGeometry([
    { geo: new THREE.CylinderGeometry(0.062, 0.055, 0.38, 7), color: PALETTE.tahiniCream, position: [0, -0.19, 0] },
    { geo: new THREE.SphereGeometry(0.062, 6, 5), color: '#E0A97E', position: [0, -0.39, 0] },
  ]);

  cachedManParts = {
    leftLeg: legGeo(-0.12),
    rightLeg: legGeo(0.12),
    torsoHead,
    leftArm,
    rightArm,
  };
  return cachedManParts;
}

/**
 * Built-in procedural delivery man character.
 * Uses merged vertex-colored MeshLambertMaterial limbs (5 draw calls total instead of 23 PBR draws!)
 * with smooth idle breathing, optional waving (menu), and walk cycle bob/swing (gameplay).
 */
export function PlaceholderMan({
  enableShadows = true,
  isMovingRef,
  waveOnIdle = true,
}: PlaceholderManProps) {
  const parts = useMemo(() => getManParts(), []);
  const sharedMat = useMemo(() => getSharedVertexLambertMaterial(), []);

  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const moving = Boolean(isMovingRef?.manMoving);
    const t = state.clock.getElapsedTime();

    if (moving) {
      const cfg = WORLD_MODELS.man.proceduralMotion;
      phaseRef.current += dt * cfg.walkBobFreq;
      const swing = Math.sin(phaseRef.current);
      if (rootRef.current) {
        rootRef.current.position.y = Math.abs(swing) * cfg.walkBobHeight;
      }
      if (torsoRef.current) {
        torsoRef.current.position.y = 0.72;
        torsoRef.current.rotation.z = swing * cfg.walkSwayRoll;
      }
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing * 0.45;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing * 0.45;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.4;
      if (rightArmRef.current) {
        rightArmRef.current.rotation.x = swing * 0.4;
        rightArmRef.current.rotation.z = 0;
      }
    } else {
      const alpha = 1 - Math.exp(-10 * dt);
      if (rootRef.current) {
        rootRef.current.position.y *= 1 - alpha;
      }
      if (torsoRef.current) {
        torsoRef.current.position.y = 0.72 + Math.sin(t * 2.4) * 0.015;
        torsoRef.current.rotation.z *= 1 - alpha;
      }
      if (leftLegRef.current) leftLegRef.current.rotation.x *= 1 - alpha;
      if (rightLegRef.current) rightLegRef.current.rotation.x *= 1 - alpha;
      if (leftArmRef.current) {
        const targetX = waveOnIdle ? -0.5 : 0;
        leftArmRef.current.rotation.x += (targetX - leftArmRef.current.rotation.x) * alpha;
      }
      if (rightArmRef.current) {
        if (waveOnIdle) {
          rightArmRef.current.rotation.z = -2.35 + Math.sin(t * 3.8) * 0.26;
          rightArmRef.current.rotation.x = Math.sin(t * 1.9) * 0.08;
        } else {
          rightArmRef.current.rotation.z *= 1 - alpha;
          rightArmRef.current.rotation.x *= 1 - alpha;
        }
      }
    }
  });

  return (
    <group name="placeholder_man">
      <BlobShadow width={0.95} depth={0.95} y={0.02} />

      <group ref={rootRef}>
        {parts.leftLeg && (
          <mesh
            ref={leftLegRef}
            geometry={parts.leftLeg}
            material={sharedMat}
            castShadow={enableShadows}
          />
        )}
        {parts.rightLeg && (
          <mesh
            ref={rightLegRef}
            geometry={parts.rightLeg}
            material={sharedMat}
            castShadow={enableShadows}
          />
        )}

        <group ref={torsoRef} position={[0, 0.72, 0]}>
          {parts.torsoHead && (
            <mesh
              geometry={parts.torsoHead}
              material={sharedMat}
              castShadow={enableShadows}
            />
          )}
          {parts.leftArm && (
            <mesh
              ref={leftArmRef}
              geometry={parts.leftArm}
              material={sharedMat}
              position={[0.29, 0.44, 0.03]}
              castShadow={enableShadows}
            />
          )}
          {parts.rightArm && (
            <mesh
              ref={rightArmRef}
              geometry={parts.rightArm}
              material={sharedMat}
              position={[-0.31, 0.46, 0]}
              castShadow={enableShadows}
            />
          )}
        </group>
      </group>
    </group>
  );
}
