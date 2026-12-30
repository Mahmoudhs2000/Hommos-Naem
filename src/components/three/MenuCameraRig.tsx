import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '@/src/config/gameConfig';

const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _currentTarget = new THREE.Vector3(
  CAMERA_CONFIG.baseTarget[0],
  CAMERA_CONFIG.baseTarget[1],
  CAMERA_CONFIG.baseTarget[2],
);

/**
 * Slow subtle sinusoidal camera drift for the live main menu street.
 * Frames the van and delivery man on the left-center so RTL Arabic UI on the right stays completely clear.
 */
export function MenuCameraRig() {
  const { camera } = useThree();
  const initializedRef = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime() * CAMERA_CONFIG.driftSpeed;

    _desiredPos.set(
      CAMERA_CONFIG.basePosition[0] + Math.sin(t) * CAMERA_CONFIG.driftX,
      CAMERA_CONFIG.basePosition[1] + Math.sin(t * 0.72) * CAMERA_CONFIG.driftY,
      CAMERA_CONFIG.basePosition[2] + Math.cos(t * 0.6) * CAMERA_CONFIG.driftZ,
    );

    _desiredTarget.set(
      CAMERA_CONFIG.baseTarget[0] + Math.sin(t * 0.5) * CAMERA_CONFIG.targetDriftX,
      CAMERA_CONFIG.baseTarget[1] + Math.cos(t * 0.45) * CAMERA_CONFIG.targetDriftY,
      CAMERA_CONFIG.baseTarget[2],
    );

    if (!initializedRef.current) {
      camera.position.copy(_desiredPos);
      _currentTarget.copy(_desiredTarget);
      camera.lookAt(_currentTarget);
      initializedRef.current = true;
      return;
    }

    const alpha = 1 - Math.exp(-CAMERA_CONFIG.damping * dt);
    camera.position.lerp(_desiredPos, alpha);
    _currentTarget.lerp(_desiredTarget, alpha);
    camera.lookAt(_currentTarget);
  });

  return null;
}
