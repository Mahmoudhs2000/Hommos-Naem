import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { STREET_TEXT } from '@/src/config/streetConfig';
import { getGroundHeight } from '@/src/config/townLayout';
import {
  buildRoadRoute,
  computeTurnGuidance,
  distanceToRoute,
  sampleRouteDashes,
} from '@/src/services/navigation';
import { useGameStore } from '@/src/store/gameStore';
import { navRuntime } from '@/src/store/navRuntime';
import { type ArenaRuntimeRefs } from '@/src/components/three/arena/arenaTypes';

interface NavigationWorldLayerProps {
  runtimeRefs: ArenaRuntimeRefs;
}

const MAX_ROUTE_DASHES = 480;
const NAV_CHECK_INTERVAL_SEC = 0.33;
const OFF_ROUTE_RECALC_METERS = 26;
const DASH_SPACING_METERS = 5.2;

const _dummy = new THREE.Object3D();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Renders the 3D navigation guidance visuals inside the world:
 * - Bright dashed route line hugging the asphalt and hillside ramp slope
 * - Far-visible destination light beacon & ground ring
 * - Throttled off-route recalculation + arrival check (zero per-frame React state)
 */
export function NavigationWorldLayer({ runtimeRefs }: NavigationWorldLayerProps) {
  const dashesRef = useRef<THREE.InstancedMesh>(null);
  const beaconGroupRef = useRef<THREE.Group>(null);
  const groundRingRef = useRef<THREE.Mesh>(null);
  const checkAccumRef = useRef(0);
  const pulseTimeRef = useRef(0);

  const playerMode = useGameStore((s) => s.playerMode);
  const worldPaused = useGameStore((s) => s.worldPaused);
  const mapOpen = useGameStore((s) => s.mapOpen);
  const navDestination = useGameStore((s) => s.navDestination);
  const navRoute = useGameStore((s) => s.navRoute);
  const navRouteTick = useGameStore((s) => s.navRouteTick);
  const clearDestination = useGameStore((s) => s.clearDestination);
  const updateNavRoute = useGameStore((s) => s.updateNavRoute);
  const showToast = useGameStore((s) => s.showToast);

  const dashGeo = useMemo(() => new THREE.BoxGeometry(1.15, 0.08, 2.35), []);
  const dashMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#FFE066',
        emissive: '#FFB81C',
        emissiveIntensity: 1.25,
        roughness: 0.35,
        metalness: 0.05,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      dashGeo.dispose();
      dashMat.dispose();
    };
  }, [dashGeo, dashMat]);

  // Seed live player pose into navRuntime immediately on mount / mode change
  useEffect(() => {
    const pos = playerMode === 'driving' ? runtimeRefs.vanPos : runtimeRefs.manPos;
    const yaw = playerMode === 'driving' ? runtimeRefs.vanYaw : runtimeRefs.manYaw;
    navRuntime.playerX = pos.x;
    navRuntime.playerY = pos.y;
    navRuntime.playerZ = pos.z;
    navRuntime.playerYaw = yaw;
  }, [playerMode, runtimeRefs]);

  // Rebuild instanced route dashes only when the route actually changes
  useEffect(() => {
    const mesh = dashesRef.current;
    if (!mesh) return;

    if (!navRoute || navRoute.points.length < 2) {
      mesh.count = 0;
      mesh.visible = false;
      mesh.instanceMatrix.needsUpdate = true;
      return;
    }

    const dashes = sampleRouteDashes(navRoute.points, DASH_SPACING_METERS);
    const count = Math.min(dashes.length, MAX_ROUTE_DASHES);

    for (let i = 0; i < count; i++) {
      const d = dashes[i];
      _dummy.position.set(d.x, d.y, d.z);
      _euler.set(d.pitch, d.yaw, 0, 'YXZ');
      _dummy.quaternion.setFromEuler(_euler);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }

    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    checkAccumRef.current = NAV_CHECK_INTERVAL_SEC; // update turn banner immediately
  }, [navRoute, navRouteTick]);

  // Position beacon on terrain height at active destination
  const beaconPos = useMemo<[number, number, number] | null>(() => {
    if (!navDestination) return null;
    const { x, z } = navDestination.position;
    return [x, getGroundHeight(x, z), z];
  }, [navDestination]);

  useFrame((_, delta) => {
    // Keep live player pose synced for MapOverlay & NavigationHud even when paused/open
    const mode = useGameStore.getState().playerMode;
    const pos = mode === 'driving' ? runtimeRefs.vanPos : runtimeRefs.manPos;
    const yaw = mode === 'driving' ? runtimeRefs.vanYaw : runtimeRefs.manYaw;
    navRuntime.playerX = pos.x;
    navRuntime.playerY = pos.y;
    navRuntime.playerZ = pos.z;
    navRuntime.playerYaw = yaw;

    if (worldPaused || mapOpen || !navDestination || !navRoute) {
      return;
    }

    const dt = Math.min(delta, 0.05);
    pulseTimeRef.current += dt;

    // Gentle pulse on destination ground ring
    if (groundRingRef.current) {
      const s = 1 + Math.sin(pulseTimeRef.current * 3.8) * 0.14;
      groundRingRef.current.scale.set(s, s, 1);
    }

    // Subtle shimmer on beacon pillar opacity is cheap without allocations
    checkAccumRef.current += dt;
    if (checkAccumRef.current < NAV_CHECK_INTERVAL_SEC) {
      return;
    }
    checkAccumRef.current = 0;

    // 1. Arrival check
    const distToGoal = Math.hypot(
      pos.x - navDestination.position.x,
      pos.z - navDestination.position.z,
    );
    if (distToGoal <= navDestination.arrivalRadius) {
      navRuntime.remainingMeters = 0;
      navRuntime.nextTurnAngleDeg = 0;
      showToast(STREET_TEXT.arrivedToast);
      clearDestination();
      return;
    }

    // 2. Update remaining distance & next-turn arrow angle
    const guidance = computeTurnGuidance(navRoute.points, pos.x, pos.z, yaw);
    navRuntime.remainingMeters = guidance.remainingMeters;
    navRuntime.nextTurnAngleDeg = guidance.nextTurnAngleDeg;

    // 3. Off-route detection & automatic A* recalculation
    const offRoute = distanceToRoute(navRoute.points, pos.x, pos.z);
    if (offRoute.dist > OFF_ROUTE_RECALC_METERS) {
      const recalculated = buildRoadRoute(pos.x, pos.z, navDestination.position);
      updateNavRoute(recalculated);
      const nextGuidance = computeTurnGuidance(recalculated.points, pos.x, pos.z, yaw);
      navRuntime.remainingMeters = nextGuidance.remainingMeters;
      navRuntime.nextTurnAngleDeg = nextGuidance.nextTurnAngleDeg;
    }
  });

  return (
    <group name="navigation-world-layer">
      <instancedMesh
        ref={dashesRef}
        args={[dashGeo, dashMat, MAX_ROUTE_DASHES]}
        frustumCulled={false}
        visible={false}
        renderOrder={2}
      />

      {beaconPos && (
        <group ref={beaconGroupRef} position={beaconPos}>
          {/* Outer translucent golden sky beam visible across town */}
          <mesh position={[0, 48, 0]} renderOrder={3}>
            <cylinderGeometry args={[0.95, 1.85, 96, 20, 1, true]} />
            <meshBasicMaterial
              color="#FFD24C"
              transparent
              opacity={0.28}
              depthWrite={false}
              side={THREE.DoubleSide}
              fog={false}
              toneMapped={false}
            />
          </mesh>

          {/* Brighter inner core shaft */}
          <mesh position={[0, 48, 0]} renderOrder={4}>
            <cylinderGeometry args={[0.32, 0.56, 96, 12, 1, true]} />
            <meshBasicMaterial
              color="#FFF4B8"
              transparent
              opacity={0.52}
              depthWrite={false}
              side={THREE.DoubleSide}
              fog={false}
              toneMapped={false}
            />
          </mesh>

          {/* Ground target ring */}
          <mesh
            ref={groundRingRef}
            position={[0, 0.16, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            renderOrder={3}
          >
            <ringGeometry args={[2.1, 3.05, 32]} />
            <meshBasicMaterial
              color="#FFD24C"
              transparent
              opacity={0.85}
              depthWrite={false}
              side={THREE.DoubleSide}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
