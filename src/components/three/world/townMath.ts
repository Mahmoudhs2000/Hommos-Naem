import * as THREE from 'three';

/** Deterministic pseudo-random helper so town layout is always identical & balanced */
export function seeded(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export interface ArcWallSegment {
  key: string;
  pos: [number, number, number];
  rotY: number;
  len: number;
}

/**
 * Generates perimeter wall segments around a circular turnaround plaza,
 * leaving an open entrance gap aligned with the incoming road direction.
 *
 * @param cx Plaza center X
 * @param cy Ground elevation Y of the plaza
 * @param cz Plaza center Z
 * @param radius Outer plaza radius
 * @param wallHeight Wall height above ground
 * @param openingHalfWidth Half-width of the road opening to keep clear
 * @param entranceAngleRad World angle (0 = +Z, PI/2 = +X, PI = -Z, -PI/2 = -X)
 * @param segments Number of straight chord segments
 */
export function buildPlazaArcWalls(
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  wallHeight: number,
  openingHalfWidth: number,
  entranceAngleRad: number,
  segments: number,
  prefix: string,
): ArcWallSegment[] {
  const openHalfAngle = Math.asin(Math.min(0.95, openingHalfWidth / radius));
  const totalArc = Math.PI * 2 - openHalfAngle * 2;
  const startTheta = entranceAngleRad + openHalfAngle;
  const segs: ArcWallSegment[] = [];

  for (let i = 0; i < segments; i++) {
    const theta = startTheta + ((i + 0.5) / segments) * totalArc;
    const wx = cx + Math.sin(theta) * radius;
    const wz = cz + Math.cos(theta) * radius;
    const chord = (totalArc / segments) * radius + 1.3;
    segs.push({
      key: `${prefix}-${i}`,
      pos: [wx, cy + wallHeight / 2, wz],
      rotY: theta,
      len: chord,
    });
  }

  return segs;
}

/** Reusable helper to safely update an InstancedMesh bounding sphere & flags */
export function finalizeInstancedMesh(
  mesh: THREE.InstancedMesh | null,
  hasColors = false,
): void {
  if (!mesh) return;
  mesh.instanceMatrix.needsUpdate = true;
  if (hasColors && mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
  mesh.computeBoundingSphere();
}
