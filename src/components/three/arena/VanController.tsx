import { Suspense, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { MODEL_PATHS } from '@/src/config/assets';
import { getDifficultyConfig } from '@/src/config/difficulty';
import {
  STREET_TEXT,
  STREET_WORLD,
  WORLD_MODELS,
} from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { getDrivingInput } from '@/src/store/playerInput';
import { ModelErrorBoundary } from '@/src/components/three/ModelErrorBoundary';
import { PlaceholderVan } from '@/src/components/three/PlaceholderVan';
import { ArenaVanModel } from './ArenaModel';
import { type ArenaRuntimeRefs } from './arenaTypes';

interface VanControllerProps {
  enableShadows: boolean;
  runtimeRefs: ArenaRuntimeRefs;
}

const _quat = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);

/**
 * Checks whether a world-space exit candidate is inside the street/plaza bounds
 * and clear of the central turnaround fountains.
 */
function isExitSpotClear(x: number, z: number): boolean {
  const margin = getDifficultyConfig().driving.exitWallMargin;
  const { halfLength, streetSpanHalf, plazaRadius, fountainRadius } = STREET_WORLD;

  // Inside straight street bounds
  if (Math.abs(z) <= halfLength - 14) {
    return Math.abs(x) <= streetSpanHalf - margin;
  }

  // Inside north or south circular turning plaza
  const plazaCenterZ = z < 0 ? -halfLength : halfLength;
  const distFromCenter = Math.hypot(x, z - plazaCenterZ);
  return distFromCenter <= plazaRadius - margin && distFromCenter >= fountainRadius + 0.9;
}

function findSafeExitSpot(vanX: number, vanZ: number, vanYaw: number): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  const sinY = Math.sin(vanYaw);
  const cosY = Math.cos(vanYaw);
  const candidates: [number, number, number][] = [
    WORLD_MODELS.van.driverDoorLocalOffset,
    ...WORLD_MODELS.van.exitFallbackOffsets,
  ];

  for (const [lx, , lz] of candidates) {
    const wx = vanX + lx * cosY + lz * sinY;
    const wz = vanZ - lx * sinY + lz * cosY;
    if (isExitSpotClear(wx, wz)) {
      return { x: wx, y: 0.08, z: wz, yaw: vanYaw };
    }
  }

  const limitX = STREET_WORLD.streetSpanHalf - 2.0;
  return {
    x: Math.max(-limitX, Math.min(limitX, vanX)),
    y: 0.08,
    z: vanZ + 3.0,
    yaw: vanYaw,
  };
}

export function VanController({ enableShadows, runtimeRefs }: VanControllerProps) {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const speedRef = useRef(0);
  const yawRef = useRef(WORLD_MODELS.van.spawnYaw);
  const lastCanExitRef = useRef(true);
  const lastToggleRef = useRef(0);

  const playerMode = useGameStore((s) => s.playerMode);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const vehicleToggleTick = useGameStore((s) => s.vehicleToggleTick);
  const setCanExitVan = useGameStore((s) => s.setCanExitVan);
  const setPlayerMode = useGameStore((s) => s.setPlayerMode);
  const showToast = useGameStore((s) => s.showToast);

  const diff = getDifficultyConfig().driving;

  // Handle enter / exit requests triggered by HUD buttons or keyboard 'E'
  useEffect(() => {
    if (vehicleToggleTick === 0 || vehicleToggleTick === lastToggleRef.current) {
      return;
    }
    lastToggleRef.current = vehicleToggleTick;

    const state = useGameStore.getState();
    if (state.worldPaused || state.unloadPanelOpen) {
      return;
    }

    if (state.playerMode === 'onFoot' && state.canEnterVan) {
      // Player cannot enter the van while carrying hummus plates
      if (state.handsPlates.length > 0) {
        showToast(STREET_TEXT.mustDropPlatesToast);
        return;
      }
      speedRef.current = 0;
      setPlayerMode('driving');
      return;
    }

    if (state.playerMode === 'driving' && state.canExitVan) {
      const spot = findSafeExitSpot(
        runtimeRefs.vanPos.x,
        runtimeRefs.vanPos.z,
        yawRef.current,
      );
      runtimeRefs.pendingManSpawn = spot;
      speedRef.current = 0;
      setPlayerMode('onFoot');
    }
  }, [vehicleToggleTick, runtimeRefs, setPlayerMode, showToast]);

  useFrame((_, delta) => {
    const rb = rigidBodyRef.current;
    if (!rb || worldPaused) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    const drivingCfg = getDifficultyConfig().driving;
    const isDriving = playerMode === 'driving';
    let speed = speedRef.current;
    let bodyPitch = 0;
    let bodyRoll = 0;

    if (isDriving) {
      const { throttle, brake, steer } = getDrivingInput();

      if (throttle > 0.01) {
        if (speed < 0) {
          speed = Math.min(0, speed + drivingCfg.brakeDeceleration * throttle * dt);
        } else {
          speed += drivingCfg.acceleration * throttle * dt;
        }
        bodyPitch = -drivingCfg.visualBodyPitch * throttle;
      } else if (brake > 0.01) {
        if (speed > 0.15) {
          speed = Math.max(0, speed - drivingCfg.brakeDeceleration * brake * dt);
          bodyPitch = drivingCfg.visualBodyPitch * 1.2 * brake;
        } else {
          speed -= drivingCfg.reverseAcceleration * brake * dt;
          bodyPitch = drivingCfg.visualBodyPitch * 0.55 * brake;
        }
      } else {
        const frictionStep = drivingCfg.rollingFriction * dt;
        if (Math.abs(speed) <= frictionStep) {
          speed = 0;
        } else {
          speed -= Math.sign(speed) * frictionStep;
        }
      }

      speed = Math.max(
        -drivingCfg.maxReverseSpeed,
        Math.min(drivingCfg.maxForwardSpeed, speed),
      );

      const absSpeed = Math.abs(speed);
      if (absSpeed >= drivingCfg.minSpeedForSteer && Math.abs(steer) > 0.01) {
        const speedRatio = Math.min(
          1,
          (absSpeed - drivingCfg.minSpeedForSteer) /
            Math.max(0.1, drivingCfg.fullSteerSpeed - drivingCfg.minSpeedForSteer),
        );
        const reverseFlip = speed >= 0 ? 1 : -1;
        yawRef.current -= steer * drivingCfg.maxTurnRate * speedRatio * reverseFlip * dt;
        bodyRoll = steer * drivingCfg.visualBodyRoll * speedRatio;
      }
    } else {
      const frictionStep = drivingCfg.brakeDeceleration * 0.65 * dt;
      if (Math.abs(speed) <= frictionStep) {
        speed = 0;
      } else {
        speed -= Math.sign(speed) * frictionStep;
      }
    }

    speedRef.current = speed;

    _quat.setFromAxisAngle(_yAxis, yawRef.current);
    rb.setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w }, true);

    const forwardX = Math.sin(yawRef.current);
    const forwardZ = Math.cos(yawRef.current);
    const currentVel = rb.linvel();

    const achievedForwardSpeed = currentVel.x * forwardX + currentVel.z * forwardZ;
    if (Math.abs(speed) > 1.5 && Math.abs(achievedForwardSpeed) < Math.abs(speed) * 0.45) {
      speed = achievedForwardSpeed;
    }

    rb.setLinvel({ x: forwardX * speed, y: currentVel.y, z: forwardZ * speed }, true);

    const pos = rb.translation();
    runtimeRefs.vanPos.x = pos.x;
    runtimeRefs.vanPos.y = pos.y;
    runtimeRefs.vanPos.z = pos.z;
    runtimeRefs.vanYaw = yawRef.current;
    runtimeRefs.vanSpeed = speed;

    if (chassisRef.current) {
      const alpha = 1 - Math.exp(-drivingCfg.visualTiltDamping * dt);
      chassisRef.current.rotation.x += (bodyPitch - chassisRef.current.rotation.x) * alpha;
      chassisRef.current.rotation.z += (bodyRoll - chassisRef.current.rotation.z) * alpha;
    }

    const canExit = Math.abs(speed) <= drivingCfg.exitMaxSpeed;
    if (canExit !== lastCanExitRef.current) {
      lastCanExitRef.current = canExit;
      setCanExitVan(canExit);
    }
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      type="dynamic"
      position={WORLD_MODELS.van.spawnPosition}
      rotation={[0, WORLD_MODELS.van.spawnYaw, 0]}
      colliders={false}
      enabledRotations={[false, false, false]}
      mass={diff.mass}
      linearDamping={0.25}
      friction={0.1}
      restitution={0.05}
    >
      <CuboidCollider
        args={WORLD_MODELS.van.colliderHalfExtents}
        position={[0, WORLD_MODELS.van.colliderCenterY, 0]}
      />
      <group ref={chassisRef}>
        <ModelErrorBoundary fallback={<PlaceholderVan enableShadows={enableShadows} />}>
          <Suspense fallback={<PlaceholderVan enableShadows={enableShadows} />}>
            <ArenaVanModel url={MODEL_PATHS.van} enableShadows={enableShadows} />
          </Suspense>
        </ModelErrorBoundary>
      </group>
    </RigidBody>
  );
}
