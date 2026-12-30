import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { WORLD_CAMERA } from '@/src/config/streetConfig';
import { getGroundHeight } from '@/src/config/townLayout';
import { useGameStore } from '@/src/store/gameStore';
import { playerInput } from '@/src/store/playerInput';
import { type ArenaRuntimeRefs } from './arenaTypes';

interface ArenaCameraRigProps {
  runtimeRefs: ArenaRuntimeRefs;
}

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _currentTarget = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function clampAboveTerrain(pos: THREE.Vector3): void {
  const groundY = getGroundHeight(pos.x, pos.z);
  const minAllowedY = groundY + WORLD_CAMERA.minHeight;
  if (pos.y < minAllowedY) {
    pos.y = minAllowedY;
  }
}

/**
 * Smooth frame-rate-independent third-person follow camera for both
 * `onFoot` and `driving` modes across the entire small town & hillside slopes.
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

      // Gentle pitch offset so uphill/downhill driving always shows the road ahead
      const slopeLift = Math.sin(runtimeRefs.vanPitch) * 2.4;

      _desiredPos.set(
        runtimeRefs.vanPos.x - forwardX * cfg.distance,
        runtimeRefs.vanPos.y + cfg.height + slopeLift,
        runtimeRefs.vanPos.z - forwardZ * cfg.distance,
      );
      _desiredTarget.set(
        runtimeRefs.vanPos.x + forwardX * cfg.lookAheadDistance,
        runtimeRefs.vanPos.y + cfg.lookAtHeight - slopeLift * 0.55,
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

    clampAboveTerrain(_desiredPos);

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
      clampAboveTerrain(camera.position);

      _currentTarget.lerp(_desiredTarget, targetAlpha);
      camera.lookAt(_currentTarget);
    }

    // Subtle FOV kick while turbo boost is active
    if (camera instanceof THREE.PerspectiveCamera) {
      const turboCfg = getDifficultyConfig().driving.turbo;
      const targetFov =
        WORLD_CAMERA.fov + (isDriving && playerInput.turboActive ? turboCfg.fovBoost : 0);
      const fovDelta = targetFov - camera.fov;
      if (Math.abs(fovDelta) > 0.02) {
        const fovAlpha = 1 - Math.exp(-turboCfg.fovDamping * dt);
        camera.fov += fovDelta * fovAlpha;
        camera.updateProjectionMatrix();
      }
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
