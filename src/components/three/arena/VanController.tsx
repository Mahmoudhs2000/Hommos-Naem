import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, type RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier';
import * as THREE from 'three';
import { MODEL_PATHS } from '@/src/config/assets';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { STREET_TEXT, WORLD_MODELS } from '@/src/config/streetConfig';
import {
  findNearestRoadPoint,
  getGroundHeight,
  getGroundNormal,
  isPointInDrivableArea,
  TOWN_LAYOUT,
} from '@/src/config/townLayout';
import { useGameStore } from '@/src/store/gameStore';
import { getDrivingInput, playerInput } from '@/src/store/playerInput';
import { BlobShadow } from '@/src/components/three/BlobShadow';
import { ModelErrorBoundary } from '@/src/components/three/ModelErrorBoundary';
import { PlaceholderVan } from '@/src/components/three/PlaceholderVan';
import { ArenaVanModel } from './ArenaModel';
import { type ArenaRuntimeRefs } from './arenaTypes';

interface VanControllerProps {
  enableShadows: boolean;
  runtimeRefs: ArenaRuntimeRefs;
}

const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _normal = { x: 0, y: 1, z: 0 };

function findSafeExitSpot(
  vanX: number,
  vanZ: number,
  vanYaw: number,
): {
  x: number;
  y: number;
  z: number;
  yaw: number;
} {
  const margin = getDifficultyConfig().driving.exitWallMargin;
  const sinY = Math.sin(vanYaw);
  const cosY = Math.cos(vanYaw);
  const candidates: [number, number, number][] = [
    WORLD_MODELS.van.driverDoorLocalOffset,
    ...WORLD_MODELS.van.exitFallbackOffsets,
  ];

  for (const [lx, , lz] of candidates) {
    const wx = vanX + lx * cosY + lz * sinY;
    const wz = vanZ - lx * sinY + lz * cosY;
    if (isPointInDrivableArea(wx, wz, margin)) {
      return { x: wx, y: getGroundHeight(wx, wz) + 0.08, z: wz, yaw: vanYaw };
    }
  }

  const nearest = findNearestRoadPoint(vanX, vanZ);
  return { x: nearest.x, y: nearest.y, z: nearest.z, yaw: vanYaw };
}

export function VanController({ enableShadows, runtimeRefs }: VanControllerProps) {
  const { rapier } = useRapier();
  const [initialBodyType] = useState<'fixed' | 'dynamic'>(() =>
    useGameStore.getState().playerMode === 'driving' ? 'dynamic' : 'fixed',
  );
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const chassisRef = useRef<THREE.Group>(null);
  const speedRef = useRef(0);
  const yawRef = useRef<number>(WORLD_MODELS.van.spawnYaw);
  const pitchRef = useRef(0);
  const lastCanExitRef = useRef(true);
  const lastToggleRef = useRef(0);
  const lastResetRef = useRef(0);
  const stuckTimerRef = useRef(0);
  const lastStuckRef = useRef(false);
  const lastGravityScaleRef = useRef(initialBodyType === 'fixed' ? 0 : 1);
  const isFixedRef = useRef(initialBodyType === 'fixed');
  const wasParkedRef = useRef(initialBodyType === 'fixed');
  const turboChargeRef = useRef(1); // 0..1
  const turboGraceTimerRef = useRef(0);

  const lockVanFixed = useCallback(
    (rb: RapierRigidBody) => {
      rb.setLinvel({ x: 0, y: 0, z: 0 }, false);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, false);
      rb.setBodyType(rapier.RigidBodyType.Fixed, false);
      isFixedRef.current = true;
      wasParkedRef.current = true;
      lastGravityScaleRef.current = 0;
    },
    [rapier],
  );

  const unlockVanDynamic = useCallback(
    (rb: RapierRigidBody) => {
      rb.setBodyType(rapier.RigidBodyType.Dynamic, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
      rb.setGravityScale(1, true);
      lastGravityScaleRef.current = 1;
      rb.wakeUp();
      isFixedRef.current = false;
      wasParkedRef.current = false;
    },
    [rapier],
  );

  const playerMode = useGameStore((s) => s.playerMode);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const mapOpen = useGameStore((s) => s.mapOpen);
  const ordersPanelOpen = useGameStore((s) => s.ordersPanelOpen);
  const pendingPaymentOrderId = useGameStore((s) => s.pendingPaymentOrderId);
  const activeModal = useGameStore((s) => s.activeModal);
  const vehicleToggleTick = useGameStore((s) => s.vehicleToggleTick);
  const resetVanTick = useGameStore((s) => s.resetVanTick);
  const setCanExitVan = useGameStore((s) => s.setCanExitVan);
  const setVanStuck = useGameStore((s) => s.setVanStuck);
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
    if (
      state.worldPaused ||
      state.unloadPanelOpen ||
      state.mapOpen ||
      state.ordersPanelOpen ||
      state.pendingPaymentOrderId !== null ||
      state.activeModal !== 'none'
    ) {
      return;
    }

    if (state.playerMode === 'onFoot' && state.canEnterVan) {
      if (state.handsPlates.length > 0) {
        showToast(STREET_TEXT.mustDropPlatesToast);
        return;
      }
      const rb = rigidBodyRef.current;
      if (rb) {
        unlockVanDynamic(rb);
      }
      speedRef.current = 0;
      stuckTimerRef.current = 0;
      lastStuckRef.current = false;
      setVanStuck(false);
      setPlayerMode('driving');
      return;
    }

    if (state.playerMode === 'driving' && state.canExitVan) {
      const spot = findSafeExitSpot(
        runtimeRefs.vanPos.x,
        runtimeRefs.vanPos.z,
        yawRef.current,
      );
      const rb = rigidBodyRef.current;
      if (rb) {
        lockVanFixed(rb);
      }
      runtimeRefs.pendingManSpawn = spot;
      runtimeRefs.vanSpeed = 0;
      speedRef.current = 0;
      stuckTimerRef.current = 0;
      lastStuckRef.current = false;
      turboGraceTimerRef.current = 0;
      playerInput.turboActive = false;
      setVanStuck(false);
      setPlayerMode('onFoot');
    }
  }, [
    vehicleToggleTick,
    runtimeRefs,
    setPlayerMode,
    setVanStuck,
    showToast,
    lockVanFixed,
    unlockVanDynamic,
  ]);

  // Handle "رجّع الفان" recovery — returns van to nearest road WITHOUT losing plates
  useEffect(() => {
    if (resetVanTick === 0 || resetVanTick === lastResetRef.current) {
      return;
    }
    lastResetRef.current = resetVanTick;

    const rb = rigidBodyRef.current;
    if (!rb) {
      return;
    }
    const target = findNearestRoadPoint(runtimeRefs.vanPos.x, runtimeRefs.vanPos.z);
    speedRef.current = 0;
    pitchRef.current = 0;
    yawRef.current = target.yaw;
    stuckTimerRef.current = 0;
    lastStuckRef.current = false;
    turboGraceTimerRef.current = 0;
    playerInput.turboActive = false;

    _euler.set(0, target.yaw, 0);
    _quat.setFromEuler(_euler);
    rb.setTranslation({ x: target.x, y: target.y, z: target.z }, true);
    rb.setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w }, true);
    lockVanFixed(rb);

    runtimeRefs.vanPos.x = target.x;
    runtimeRefs.vanPos.y = target.y;
    runtimeRefs.vanPos.z = target.z;
    runtimeRefs.vanYaw = target.yaw;
    runtimeRefs.vanPitch = 0;
    runtimeRefs.vanSpeed = 0;

    setVanStuck(false);
    showToast(STREET_TEXT.resetVanToast);
  }, [resetVanTick, runtimeRefs, setVanStuck, showToast, lockVanFixed]);

  useFrame((_, delta) => {
    const rb = rigidBodyRef.current;
    if (
      !rb ||
      worldPaused ||
      mapOpen ||
      ordersPanelOpen ||
      pendingPaymentOrderId !== null ||
      activeModal !== 'none'
    ) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    const drivingCfg = getDifficultyConfig().driving;
    const turboCfg = drivingCfg.turbo;
    const isDriving = playerMode === 'driving';
    let speed = speedRef.current;
    let bodyPitch = 0;
    let bodyRoll = 0;
    let hasInput = false;
    let isBoosting = false;

    if (!isDriving) {
      if (!isFixedRef.current) {
        lockVanFixed(rb);
      }
      speedRef.current = 0;
      turboGraceTimerRef.current = 0;
      turboChargeRef.current = Math.min(
        1,
        turboChargeRef.current + dt / turboCfg.rechargeSec,
      );
      playerInput.turboCharge = turboChargeRef.current;
      playerInput.turboActive = false;
      runtimeRefs.vanSpeed = 0;

      if (chassisRef.current) {
        const alpha = 1 - Math.exp(-drivingCfg.visualTiltDamping * dt);
        chassisRef.current.rotation.x += (0 - chassisRef.current.rotation.x) * alpha;
        chassisRef.current.rotation.z += (0 - chassisRef.current.rotation.z) * alpha;
      }

      if (!lastCanExitRef.current) {
        lastCanExitRef.current = true;
        setCanExitVan(true);
      }
      if (lastStuckRef.current) {
        lastStuckRef.current = false;
        setVanStuck(false);
      }
      return;
    }

    if (isFixedRef.current) {
      const { throttle, brake, turbo } = getDrivingInput();
      const wantsDrive = throttle > 0.01 || brake > 0.01 || turbo;
      if (!wantsDrive) {
        speedRef.current = 0;
        turboGraceTimerRef.current = 0;
        turboChargeRef.current = Math.min(
          1,
          turboChargeRef.current + dt / turboCfg.rechargeSec,
        );
        playerInput.turboCharge = turboChargeRef.current;
        playerInput.turboActive = false;
        runtimeRefs.vanSpeed = 0;

        if (chassisRef.current) {
          const alpha = 1 - Math.exp(-drivingCfg.visualTiltDamping * dt);
          chassisRef.current.rotation.x += (0 - chassisRef.current.rotation.x) * alpha;
          chassisRef.current.rotation.z += (0 - chassisRef.current.rotation.z) * alpha;
        }

        if (!lastCanExitRef.current) {
          lastCanExitRef.current = true;
          setCanExitVan(true);
        }
        return;
      }
      unlockVanDynamic(rb);
    }

    if (isDriving) {
      const { throttle, brake, steer, turbo } = getDrivingInput();
      const canTurboForward = speed > turboCfg.minForwardSpeed && brake < 0.1;

      if (turbo && canTurboForward && turboChargeRef.current > 0) {
        turboGraceTimerRef.current = turboCfg.releaseGraceSec;
      } else if (turboGraceTimerRef.current > 0) {
        turboGraceTimerRef.current = Math.max(0, turboGraceTimerRef.current - dt);
      }

      isBoosting =
        canTurboForward &&
        turboChargeRef.current > 0 &&
        (turbo || turboGraceTimerRef.current > 0);

      if (isBoosting) {
        turboChargeRef.current = Math.max(
          0,
          turboChargeRef.current - dt / turboCfg.durationSec,
        );
        if (turboChargeRef.current <= 0) {
          turboGraceTimerRef.current = 0;
          isBoosting = false;
        }
      } else {
        turboChargeRef.current = Math.min(
          1,
          turboChargeRef.current + dt / turboCfg.rechargeSec,
        );
      }

      hasInput = throttle > 0.05 || brake > 0.05 || isBoosting;

      const activeMaxForward = isBoosting
        ? turboCfg.maxForwardSpeed
        : drivingCfg.maxForwardSpeed;

      if (throttle > 0.01 || isBoosting) {
        const effThrottle = isBoosting ? Math.max(1, throttle) : throttle;
        const accel = isBoosting
          ? drivingCfg.acceleration * turboCfg.accelerationMultiplier
          : drivingCfg.acceleration;
        if (speed < 0) {
          speed = Math.min(0, speed + drivingCfg.brakeDeceleration * effThrottle * dt);
        } else {
          speed += accel * effThrottle * dt;
        }
        bodyPitch = -drivingCfg.visualBodyPitch * (isBoosting ? 1.45 : effThrottle);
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

      // When turbo finishes, ease smoothly down instead of slamming to normal max speed
      if (speed > activeMaxForward) {
        if (isBoosting) {
          speed = activeMaxForward;
        } else {
          speed = Math.max(
            drivingCfg.maxForwardSpeed,
            speed - drivingCfg.rollingFriction * 1.15 * dt,
          );
        }
      }
      speed = Math.max(-drivingCfg.maxReverseSpeed, speed);

      const absSpeed = Math.abs(speed);
      if (absSpeed >= drivingCfg.minSpeedForSteer && Math.abs(steer) > 0.01) {
        const speedRatio = Math.min(
          1,
          (absSpeed - drivingCfg.minSpeedForSteer) /
            Math.max(0.1, drivingCfg.fullSteerSpeed - drivingCfg.minSpeedForSteer),
        );
        const turboBlend =
          isBoosting || absSpeed > drivingCfg.maxForwardSpeed
            ? turboCfg.steerMultiplier
            : 1;
        const reverseFlip = speed >= 0 ? 1 : -1;
        yawRef.current -=
          steer * drivingCfg.maxTurnRate * speedRatio * turboBlend * reverseFlip * dt;
        bodyRoll = steer * drivingCfg.visualBodyRoll * speedRatio * (isBoosting ? 1.2 : 1);
      }
    }

    playerInput.turboCharge = turboChargeRef.current;
    playerInput.turboActive = isBoosting;

    const pos = rb.translation();
    const groundY = getGroundHeight(pos.x, pos.z);
    getGroundNormal(pos.x, pos.z, _normal);

    const forwardX = Math.sin(yawRef.current);
    const forwardZ = Math.cos(yawRef.current);

    // Exact slope angle along the van's current forward heading
    // Positive dy/ds (climbing uphill) -> negative rotation around local X tilts nose UP
    const dyDs =
      _normal.y > 0.05
        ? -(_normal.x * forwardX + _normal.z * forwardZ) / _normal.y
        : 0;
    const rawSlopePitch = Math.atan(dyDs);
    const targetPitch = Math.max(-0.32, Math.min(0.32, -rawSlopePitch));
    const pitchAlpha = 1 - Math.exp(-12 * dt);
    pitchRef.current += (targetPitch - pitchRef.current) * pitchAlpha;

    const currentVel = rb.linvel();
    const planarSpeed = Math.hypot(currentVel.x, currentVel.z);
    const achievedForwardSpeed = currentVel.x * forwardX + currentVel.z * forwardZ;

    if (Math.abs(speed) > 1.5 && Math.abs(achievedForwardSpeed) < Math.abs(speed) * 0.4) {
      speed = achievedForwardSpeed;
    }

    const heightAboveGround = pos.y - groundY;
    const onOrNearGround = heightAboveGround <= 0.45 && heightAboveGround >= -0.6;
    const isStoppedOnGround = Math.abs(speed) < 0.06 && !hasInput && onOrNearGround;

    // Align collider cleanly with yaw + slope pitch (skip when already parked so Rapier sleeps the body)
    if (!isStoppedOnGround || !wasParkedRef.current) {
      _euler.set(pitchRef.current, yawRef.current, 0);
      _quat.setFromEuler(_euler);
      rb.setRotation({ x: _quat.x, y: _quat.y, z: _quat.z, w: _quat.w }, true);
    }

    // Prevent sliding backward down hills when stopped (toggle gravityScale cleanly)
    const desiredGravity = isStoppedOnGround ? 0 : 1;
    if (desiredGravity !== lastGravityScaleRef.current) {
      lastGravityScaleRef.current = desiredGravity;
      rb.setGravityScale(desiredGravity, true);
    }

    if (isStoppedOnGround) {
      speed = 0;
      if (!wasParkedRef.current) {
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        wasParkedRef.current = true;
      }
    } else {
      wasParkedRef.current = false;
      const cosSlope = Math.cos(rawSlopePitch);
      const sinSlope = Math.sin(rawSlopePitch);
      const vx = forwardX * cosSlope * speed;
      const vz = forwardZ * cosSlope * speed;
      // Follow slope tangent cleanly & gently stick to road crest so the van never flies
      let vy = currentVel.y;
      if (onOrNearGround) {
        const slopeVy = sinSlope * speed;
        const heightError = groundY - pos.y;
        vy = slopeVy + Math.max(-6, Math.min(6, heightError * 14));
      }
      rb.setLinvel({ x: vx, y: vy, z: vz }, true);
    }

    speedRef.current = speed;

    runtimeRefs.vanPos.x = pos.x;
    runtimeRefs.vanPos.y = pos.y;
    runtimeRefs.vanPos.z = pos.z;
    runtimeRefs.vanYaw = yawRef.current;
    runtimeRefs.vanPitch = pitchRef.current;
    runtimeRefs.vanSpeed = speed;

    // Suspension pitch/roll visuals live on the inner chassis mesh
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

    // Stuck detection for "رجّع الفان" button
    const fellBelowWorld = pos.y < groundY - TOWN_LAYOUT.stuck.fallDepthThreshold;
    if (fellBelowWorld) {
      stuckTimerRef.current = TOWN_LAYOUT.stuck.triggerSeconds;
    } else if (isDriving && hasInput && planarSpeed < TOWN_LAYOUT.stuck.minSpeedThreshold) {
      stuckTimerRef.current += dt;
    } else if (planarSpeed >= 1.2) {
      stuckTimerRef.current = 0;
    }

    const isStuck =
      isDriving && (fellBelowWorld || stuckTimerRef.current >= TOWN_LAYOUT.stuck.triggerSeconds);
    if (isStuck !== lastStuckRef.current) {
      lastStuckRef.current = isStuck;
      setVanStuck(isStuck);
    }
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      type={initialBodyType}
      position={WORLD_MODELS.van.spawnPosition}
      rotation={[0, WORLD_MODELS.van.spawnYaw, 0]}
      colliders={false}
      enabledRotations={[false, false, false]}
      mass={diff.mass}
      linearDamping={0.18}
      friction={0.08}
      restitution={0.04}
    >
      <CuboidCollider
        args={WORLD_MODELS.van.colliderHalfExtents}
        position={[0, WORLD_MODELS.van.colliderCenterY, 0]}
      />
      {!enableShadows && <BlobShadow width={2.85} depth={5.1} y={0.03} />}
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
