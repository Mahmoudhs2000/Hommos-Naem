import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * Generates a lightweight procedural studio environment map using RoomEnvironment.
 * Zero CDN or external HDR presets required (Capacitor/offline ready).
 */
export function RoomEnvLight() {
  const { gl, scene } = useThree();

  const envMap = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    return target;
  }, [gl]);

  useEffect(() => {
    const previousEnv = scene.environment;
    scene.environment = envMap.texture;
    return () => {
      scene.environment = previousEnv;
      envMap.dispose();
    };
  }, [scene, envMap]);

  return null;
}
