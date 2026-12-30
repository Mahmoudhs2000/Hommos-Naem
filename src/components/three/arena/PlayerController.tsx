import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, type RapierRigidBody, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
import { MODEL_PATHS } from '@/src/config/assets';
import { getDifficultyConfig } from '@/src/config/difficulty';
import { SHOP_CONFIG, TOUCH_TUNING, WORLD_MODELS } from '@/src/config/streetConfig';
import { useGameStore } from '@/src/store/gameStore';
import { getMoveVector } from '@/src/store/playerInput';
import { ModelErrorBoundary } from '@/src/components/three/ModelErrorBoundary';
import { PlaceholderMan } from '@/src/components/three/PlaceholderMan';
import { HummusPlateMesh } from '@/src/components/three/world/HummusPlateMesh';
import { ArenaManModel } from './ArenaModel';
import { type ArenaRuntimeRefs, dampAngle } from './arenaTypes';

interface PlayerControllerProps {
  enableShadows: boolean;
  runtimeRefs: ArenaRuntimeRefs;
}

const HIDDEN_PARKING_Y = -25;

export function PlayerController({ enableShadows, runtimeRefs }: PlayerControllerProps) {
  const rigidBodyRef = useRef<RapierRigidBody>(null);
  const meshWrapperRef = useRef<THREE.Group | null>(null);
  const velocityRef = useRef({ x: 0, z: 0 });
  const lastCanEnterRef = useRef(false);
  const lastNearShopRef = useRef(false);
  const lastNearBackDoorRef = useRef(false);
  const wasDrivingRef = useRef(false);

  const playerMode = useGameStore((s) => s.playerMode);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const unloadPanelOpen = useGameStore((s) => s.unloadPanelOpen);
  const handsPlates = useGameStore((s) => s.handsPlates);
  const setCanEnterVan = useGameStore((s) => s.setCanEnterVan);
  const setNearShopCounter = useGameStore((s) => s.setNearShopCounter);
  const setNearVanBackDoor = useGameStore((s) => s.setNearVanBackDoor);

  const { colliderHalfHeight, colliderRadius, carriedPlateOffsets } = WORLD_MODELS.man;
  const isOnFoot = playerMode === 'onFoot';
  const movementLocked = worldPaused || unloadPanelOpen;

  useFrame((_, delta) => {
    const rb = rigidBodyRef.current;
    if (!rb) {
      return;
    }

    if (movementLocked) {
      if (isOnFoot) {
        const currentLinvel = rb.linvel();
        rb.setLinvel({ x: 0, y: currentLinvel.y, z: 0 }, true);
        velocityRef.current.x = 0;
        velocityRef.current.z = 0;
        runtimeRefs.manMoving = false;
      }
      return;
    }

    const dt = Math.min(delta, 0.05);
    const diff = getDifficultyConfig().onFoot;

    // Handle transition back to onFoot: place at free spot beside the driver door
    if (isOnFoot && wasDrivingRef.current) {
      wasDrivingRef.current = false;
      const spawn = runtimeRefs.pendingManSpawn;
      if (spawn) {
        rb.setTranslation({ x: spawn.x, y: spawn.y, z: spawn.z }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        runtimeRefs.manPos.x = spawn.x;
        runtimeRefs.manPos.y = spawn.y;
        runtimeRefs.manPos.z = spawn.z;
        runtimeRefs.manYaw = spawn.yaw;
        runtimeRefs.pendingManSpawn = null;
      }
      velocityRef.current.x = 0;
      velocityRef.current.z = 0;
    }

    // Hide & park collider below ground while driving so it never interferes with the van
    if (!isOnFoot) {
      if (!wasDrivingRef.current) {
        wasDrivingRef.current = true;
        runtimeRefs.manMoving = false;
        velocityRef.current.x = 0;
        velocityRef.current.z = 0;
        rb.setTranslation({ x: 0, y: HIDDEN_PARKING_Y, z: 0 }, true);
        rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
        if (lastCanEnterRef.current) {
          lastCanEnterRef.current = false;
          setCanEnterVan(false);
        }
        if (lastNearShopRef.current) {
          lastNearShopRef.current = false;
          setNearShopCounter(false);
        }
        if (lastNearBackDoorRef.current) {
          lastNearBackDoorRef.current = false;
          setNearVanBackDoor(false);
        }
      }
      return;
    }

    // Camera-relative horizontal movement
    const move = getMoveVector();
    const mag = Math.hypot(move.x, move.y);
    const hasInput = mag > TOUCH_TUNING.joystickDeadzone;

    let targetVx = 0;
    let targetVz = 0;

    if (hasInput) {
      const scaledMag = Math.min(1, mag);
      const nx = move.x / mag;
      const ny = move.y / mag;
      const worldX = runtimeRefs.camRight.x * nx + runtimeRefs.camForward.x * ny;
      const worldZ = runtimeRefs.camRight.z * nx + runtimeRefs.camForward.z * ny;
      const worldLen = Math.hypot(worldX, worldZ) || 1;
      const dirX = worldX / worldLen;
      const dirZ = worldZ / worldLen;

      targetVx = dirX * diff.maxSpeed * scaledMag;
      targetVz = dirZ * diff.maxSpeed * scaledMag;

      const targetYaw = Math.atan2(dirX, dirZ);
      runtimeRefs.manYaw = dampAngle(
        runtimeRefs.manYaw,
        targetYaw,
        diff.turnDamping,
        dt,
      );
    }

    const accel = hasInput ? diff.acceleration : diff.deceleration;
    const blend = 1 - Math.exp(-accel * dt);
    velocityRef.current.x += (targetVx - velocityRef.current.x) * blend;
    velocityRef.current.z += (targetVz - velocityRef.current.z) * blend;

    const currentLinvel = rb.linvel();
    rb.setLinvel(
      { x: velocityRef.current.x, y: currentLinvel.y, z: velocityRef.current.z },
      true,
    );

    const pos = rb.translation();
    runtimeRefs.manPos.x = pos.x;
    runtimeRefs.manPos.y = pos.y;
    runtimeRefs.manPos.z = pos.z;

    const horizSpeed = Math.hypot(velocityRef.current.x, velocityRef.current.z);
    runtimeRefs.manMoving = horizSpeed > 0.35;

    if (meshWrapperRef.current) {
      meshWrapperRef.current.rotation.y = runtimeRefs.manYaw;
    }

    const sinY = Math.sin(runtimeRefs.vanYaw);
    const cosY = Math.cos(runtimeRefs.vanYaw);

    // 1. Distance to van's driver door
    const doorLocal = WORLD_MODELS.van.driverDoorLocalOffset;
    const doorWorldX = runtimeRefs.vanPos.x + doorLocal[0] * cosY + doorLocal[2] * sinY;
    const doorWorldZ = runtimeRefs.vanPos.z - doorLocal[0] * sinY + doorLocal[2] * cosY;
    const canEnter = Math.hypot(pos.x - doorWorldX, pos.z - doorWorldZ) <= diff.enterVanDistance;
    if (canEnter !== lastCanEnterRef.current) {
      lastCanEnterRef.current = canEnter;
      setCanEnterVan(canEnter);
    }

    // 2. Distance to van's back loading door
    const backLocal = WORLD_MODELS.van.backDoorLocalOffset;
    const backWorldX = runtimeRefs.vanPos.x + backLocal[0] * cosY + backLocal[2] * sinY;
    const backWorldZ = runtimeRefs.vanPos.z - backLocal[0] * sinY + backLocal[2] * cosY;
    const nearBack =
      Math.hypot(pos.x - backWorldX, pos.z - backWorldZ) <= diff.vanBackDoorDistance;
    if (nearBack !== lastNearBackDoorRef.current) {
      lastNearBackDoorRef.current = nearBack;
      setNearVanBackDoor(nearBack);
    }

    // 3. Distance to main hummus shop counter
    const [cx, , cz] = SHOP_CONFIG.counterInteractPoint;
    const nearShop = Math.hypot(pos.x - cx, pos.z - cz) <= diff.shopCounterDistance;
    if (nearShop !== lastNearShopRef.current) {
      lastNearShopRef.current = nearShop;
      setNearShopCounter(nearShop);
    }
  });

  return (
    <RigidBody
      ref={rigidBodyRef}
      type="dynamic"
      position={WORLD_MODELS.man.spawnPosition}
      colliders={false}
      enabledRotations={[false, false, false]}
      friction={0.0}
      restitution={0.0}
      linearDamping={0.2}
      gravityScale={isOnFoot ? 1 : 0}
    >
      <CapsuleCollider
        args={[colliderHalfHeight, colliderRadius]}
        position={[0, colliderHalfHeight + colliderRadius, 0]}
      />
      <group
        ref={meshWrapperRef}
        visible={isOnFoot}
        rotation={[0, WORLD_MODELS.man.spawnYaw, 0]}
      >
        <ModelErrorBoundary fallback={<PlaceholderMan enableShadows={enableShadows} />}>
          <Suspense fallback={<PlaceholderMan enableShadows={enableShadows} />}>
            <ArenaManModel
              url={MODEL_PATHS.man}
              enableShadows={enableShadows}
              isMovingRef={runtimeRefs}
              carryingCount={handsPlates.length}
            />
          </Suspense>
        </ModelErrorBoundary>

        {/* Carried 3D hummus plates visible in front of the man (one per hand) */}
        {handsPlates.map((plate, idx) => {
          const offset = carriedPlateOffsets[idx] ?? carriedPlateOffsets[0];
          return (
            <HummusPlateMesh
              key={plate.id}
              position={offset}
              scale={1.08}
              castShadow={enableShadows}
            />
          );
        })}
      </group>
    </RigidBody>
  );
}
