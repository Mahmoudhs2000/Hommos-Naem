import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { STREET_WORLD, WORLD_CAMERA } from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { type ArenaRuntimeRefs } from './arenaTypes';

interface ArenaCameraRigProps {
  runtimeRefs: ArenaRuntimeRefs;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _currentTarget = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function clampInsideStreet(pos: THREE.Vector3): void {
  const { halfLength, streetSpanHalf, plazaRadius } = STREET_WORLD;
  const margin = WORLD_CAMERA.wallClipMargin;

  if (Math.abs(pos.z) <= halfLength - 14) {
    const limitX = streetSpanHalf - margin;
    pos.x = Math.max(-limitX, Math.min(limitX, pos.x));
  } else {
    const plazaCenterZ = pos.z < 0 ? -halfLength : halfLength;
    const dx = pos.x;
    const dz = pos.z - plazaCenterZ;
    const dist = Math.hypot(dx, dz);
    const maxR = plazaRadius - margin;
    if (dist > maxR && dist > 0.001) {
      pos.x = (dx / dist) * maxR;
      pos.z = plazaCenterZ + (dz / dist) * maxR;
    }
  }

  pos.y = Math.max(WORLD_CAMERA.minHeight, pos.y);
}

/**
 * Smooth frame-rate-independent third-person follow camera for both
 * `onFoot` and `driving` modes along the 200-unit Syrian street & roundabouts.
 */
export function ArenaCameraRig({ runtimeRefs }: ArenaCameraRigProps) {
  const { camera } = useThree();
  const initializedRef = useRef(false);
  const playerMode = useGameStore((s) => s.playerMode);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const isDriving = playerMode === 'driving';

    if (isDriving) {
      const cfg = WORLD_CAMERA.driving;
      const forwardX = Math.sin(runtimeRefs.vanYaw);
      const forwardZ = Math.cos(runtimeRefs.vanYaw);

      _desiredPos.set(
        runtimeRefs.vanPos.x - forwardX * cfg.distance,
        runtimeRefs.vanPos.y + cfg.height,
        runtimeRefs.vanPos.z - forwardZ * cfg.distance,
      );
      _desiredTarget.set(
        runtimeRefs.vanPos.x + forwardX * cfg.lookAheadDistance,
        runtimeRefs.vanPos.y + cfg.lookAtHeight,
        runtimeRefs.vanPos.z + forwardZ * cfg.lookAheadDistance,
      );
    } else {
      const cfg = WORLD_CAMERA.onFoot;
      const forwardX = Math.sin(runtimeRefs.manYaw);
      const forwardZ = Math.cos(runtimeRefs.manYaw);

      _desiredPos.set(
        runtimeRefs.manPos.x - forwardX * cfg.distance,
        runtimeRefs.manPos.y + cfg.height,
        runtimeRefs.manPos.z - forwardZ * cfg.distance,
      );
      _desiredTarget.set(
        runtimeRefs.manPos.x,
        runtimeRefs.manPos.y + cfg.lookAtHeight,
        runtimeRefs.manPos.z,
      );
    }

    clampInsideStreet(_desiredPos);

    if (!initializedRef.current) {
      camera.position.copy(_desiredPos);
      _currentTarget.copy(_desiredTarget);
      camera.lookAt(_currentTarget);
      initializedRef.current = true;
    } else {
      const cfg = isDriving ? WORLD_CAMERA.driving : WORLD_CAMERA.onFoot;
      const posAlpha = 1 - Math.exp(-cfg.positionDamping * dt);
      const targetAlpha = 1 - Math.exp(-cfg.targetDamping * dt);

      camera.position.lerp(_desiredPos, posAlpha);
      clampInsideStreet(camera.position);

      _currentTarget.lerp(_desiredTarget, targetAlpha);
      camera.lookAt(_currentTarget);
    }

    // Publish camera horizontal basis vectors for camera-relative on-foot joystick control
    camera.getWorldDirection(_camDir);
    const len = Math.hypot(_camDir.x, _camDir.z) || 1;
    const fx = _camDir.x / len;
    const fz = _camDir.z / len;
    runtimeRefs.camForward.x = fx;
    runtimeRefs.camForward.z = fz;
    runtimeRefs.camRight.x = -fz;
    runtimeRefs.camRight.z = fx;
  });

  return null;
}
