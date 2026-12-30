/**
 * Single source of truth for the small town layout, road network,
 * sloped hillside profile, neighborhood styling, and physics/camera bounds.
 *
 * Edit distances, widths, hill elevation, colors, or landmark types here —
 * roads, buildings, gate signs, colliders, stuck recovery, and delivery addresses
 * all derive directly from this configuration.
 */

export type TownAreaId =
  | 'yahmour'
  | 'mintar'
  | 'hussein_bahr'
  | 'dweir_sheikh_saad'
  | 'beit_kammouneh_farm';

export type LandmarkType = 'clock_tower' | 'water_tower' | 'sea_arch';

export interface ResidentialNeighborhoodConfig {
  id: 'yahmour' | 'mintar' | 'hussein_bahr';
  nameAr: string;
  /** Z coordinate where this branch leaves the central main road (x = 0) */
  junctionZ: number;
  /** +1 = East (+X), -1 = West (-X) */
  direction: 1 | -1;
  /** Center X of the turnaround plaza at the end of the neighborhood road */
  plazaX: number;
  roadWidth: number;
  plazaRadius: number;
  fountainRadius: number;
  /** Gate sign X position along the branch road (distance from main road center) */
  gateOffsetX: number;
  /** Distinct facade palette for visual identity */
  facadeColors: string[];
  accentColor: string;
  shutterColors: string[];
  landmark: LandmarkType;
  /** Distance from camera beyond which non-essential visuals are hidden */
  cullDistance: number;
}

export const TOWN_LAYOUT = {
  /** Central main road running North (-Z) to South (+Z) along x = 0 */
  mainRoad: {
    width: 16,
    halfWidth: 8,
    sidewalkWidth: 4.5,
    /** Total half-span from west to east building line inside town */
    spanHalf: 12.5,
    /** North end of flat main road (meets the hill ramp to دوير الشيخ سعد) */
    northEndZ: -215,
    /** Where urban buildings/sidewalks transition into rural farm road */
    urbanSouthEndZ: 255,
    /** South end of main road where rural road branches East to the farm */
    southEndZ: 580,
    /** Width of the rural southern extension */
    ruralHalfWidth: 6.5,
    wallHeight: 2.2,
  },

  /** Three residential neighborhoods branching off the central main road */
  neighborhoods: [
    {
      id: 'yahmour',
      nameAr: 'يحمور',
      junctionZ: -110,
      direction: 1,
      plazaX: 270,
      roadWidth: 14,
      plazaRadius: 22,
      fountainRadius: 2.8,
      gateOffsetX: 28,
      facadeColors: ['#E9BE96', '#F1CCA8', '#DFA77C', '#E8B38B'],
      accentColor: '#C66A4B',
      shutterColors: ['#2F7D4A', '#3B6352', '#8C4E32'],
      landmark: 'clock_tower',
      cullDistance: 235,
    },
    {
      id: 'mintar',
      nameAr: 'المنطار',
      junctionZ: 120,
      direction: -1,
      plazaX: -275,
      roadWidth: 14,
      plazaRadius: 22,
      fountainRadius: 2.8,
      gateOffsetX: 28,
      facadeColors: ['#CAD6DC', '#D8E1E5', '#B9C8D0', '#E3E7E2'],
      accentColor: '#3A5E7A',
      shutterColors: ['#315173', '#496A81', '#C88E26'],
      landmark: 'water_tower',
      cullDistance: 235,
    },
    {
      id: 'hussein_bahr',
      nameAr: 'حصين البحر',
      junctionZ: 225,
      direction: 1,
      plazaX: 265,
      roadWidth: 14,
      plazaRadius: 22,
      fountainRadius: 2.8,
      gateOffsetX: 28,
      facadeColors: ['#F4EFE4', '#ECE3D3', '#E4ECEC', '#F2E7D8'],
      accentColor: '#2B7A8B',
      shutterColors: ['#2B7A8B', '#3E92A3', '#2F7D4A'],
      landmark: 'sea_arch',
      cullDistance: 235,
    },
  ] as readonly ResidentialNeighborhoodConfig[],

  /** Popular old quarter on a hill north of the main road */
  oldQuarter: {
    id: 'dweir_sheikh_saad' as const,
    nameAr: 'دوير الشيخ سعد',
    /** Flat entry gate sits just before the ramp begins */
    gateZ: -206,
    /** Ramp runs North from rampStartZ (y=0) to rampEndZ (y=elevation) */
    rampStartZ: -215,
    rampEndZ: -315,
    elevation: 14,
    /** Number of smooth colliders/visual slabs along the ease-in/out slope */
    rampSegments: 12,
    rampHalfWidth: 6.5,
    /** Flat narrower cobblestone street on top of the hill */
    streetHalfWidth: 5.5,
    streetSpanHalf: 9.0,
    plazaZ: -405,
    plazaRadius: 19,
    wellRadius: 2.2,
    facadeColors: ['#DFD0B5', '#D4C1A0', '#E6D9C2', '#CDB592'],
    accentColor: '#8B6240',
    shutterColors: ['#4E6B68', '#7A4B30', '#2F7D4A'],
    cullDistance: 245,
  },

  /** Rural farm outside town, ~60s drive from the shop */
  farm: {
    id: 'beit_kammouneh_farm' as const,
    nameAr: 'مزرعة بيت كمونة',
    junctionZ: 580,
    branchHalfWidth: 6.5,
    gateX: 34,
    yardX: 300,
    yardRadius: 26,
    cullDistance: 255,
  },

  /** Performance & fog tuning for mid-range Android */
  performance: {
    fogNear: 68,
    fogFar: 245,
    cameraFar: 295,
    zoneCheckIntervalSec: 0.28,
    shadowExtent: 34,
    /** Keep central main street visible from slightly further away */
    shopZoneCullDistance: 235,
    ruralRoadCullDistance: 255,
  },

  /** Stuck van detection & recovery button */
  stuck: {
    /** Minimum time trying to throttle/brake with almost no movement */
    triggerSeconds: 2.0,
    /** Forward/planar speed threshold below which we count as stuck (m/s) */
    minSpeedThreshold: 0.45,
    /** Distance below the local road height that triggers immediate recovery prompt */
    fallDepthThreshold: 2.2,
  },
} as const;

// ---------- Analytic Height, Slope & Bounds Helpers ----------

/** Smooth cubic Hermite interpolation (0 → 1 with 0 slope at both ends). */
function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

/** Derivative of smoothstep01 with respect to t. */
function smoothstep01Deriv(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  return 6 * t * (1 - t);
}

/**
 * Exact elevation of the hill road to دوير الشيخ سعد as a function of Z.
 * Both the visual ramp segments, Rapier colliders, camera clamping, and van
 * pitch read from this single function so nothing ever sticks or floats.
 */
export function getRampHeightAtZ(z: number): number {
  const { rampStartZ, rampEndZ, elevation } = TOWN_LAYOUT.oldQuarter;
  if (z >= rampStartZ) return 0;
  if (z <= rampEndZ) return elevation;
  const t = (rampStartZ - z) / (rampStartZ - rampEndZ);
  return elevation * smoothstep01(t);
}

/** Returns dY/dZ along the ramp (negative because going toward -Z climbs up). */
export function getRampSlopeDz(z: number): number {
  const { rampStartZ, rampEndZ, elevation } = TOWN_LAYOUT.oldQuarter;
  if (z >= rampStartZ || z <= rampEndZ) return 0;
  const len = rampStartZ - rampEndZ;
  const t = (rampStartZ - z) / len;
  return -(elevation * smoothstep01Deriv(t)) / len;
}

/** Returns the ground elevation at any world (x, z) inside the playable town. */
export function getGroundHeight(x: number, z: number): number {
  const { rampStartZ, rampEndZ, elevation, rampHalfWidth, streetSpanHalf, plazaZ, plazaRadius } =
    TOWN_LAYOUT.oldQuarter;

  // Inside ramp corridor
  if (z < rampStartZ && z > rampEndZ && Math.abs(x) <= rampHalfWidth + 6) {
    return getRampHeightAtZ(z);
  }
  // Hilltop street & plaza
  if (z <= rampEndZ) {
    if (Math.abs(x) <= streetSpanHalf + 18 || Math.hypot(x, z - plazaZ) <= plazaRadius + 16) {
      return elevation;
    }
  }
  return 0;
}

/** Returns unit surface normal at (x, z) for aligning the van pitch on slopes. */
export function getGroundNormal(x: number, z: number, out: { x: number; y: number; z: number }): void {
  const { rampStartZ, rampEndZ, rampHalfWidth } = TOWN_LAYOUT.oldQuarter;
  if (z < rampStartZ && z > rampEndZ && Math.abs(x) <= rampHalfWidth + 6) {
    const dyDz = getRampSlopeDz(z);
    // Tangent along +Z is (0, dyDz, 1), so upward normal is (0, 1, -dyDz) normalized
    const invLen = 1 / Math.hypot(1, dyDz);
    out.x = 0;
    out.y = invLen;
    out.z = -dyDz * invLen;
    return;
  }
  out.x = 0;
  out.y = 1;
  out.z = 0;
}

/**
 * Checks whether (x, z) sits safely inside any drivable road, sidewalk, or plaza.
 * Used for safe van exit placement, camera wall clamping, and stuck detection.
 */
export function isPointInDrivableArea(x: number, z: number, margin = 1.0): boolean {
  const m = TOWN_LAYOUT.mainRoad;

  // 1. Main urban street + sidewalks
  if (z >= m.northEndZ - 2 && z <= m.urbanSouthEndZ + 2) {
    if (Math.abs(x) <= m.spanHalf - margin) {
      return true;
    }
  }

  // 2. Rural southern main road
  if (z > m.urbanSouthEndZ && z <= m.southEndZ + m.ruralHalfWidth) {
    if (Math.abs(x) <= m.ruralHalfWidth + 1.5 - margin) {
      return true;
    }
  }

  // 3. Residential neighborhoods (roads + turnaround plazas)
  for (const n of TOWN_LAYOUT.neighborhoods) {
    const halfRoad = n.roadWidth / 2;
    const minX = n.direction > 0 ? 0 : n.plazaX;
    const maxX = n.direction > 0 ? n.plazaX : 0;
    if (x >= minX && x <= maxX && Math.abs(z - n.junctionZ) <= halfRoad + 2.4 - margin) {
      return true;
    }
    const distPlaza = Math.hypot(x - n.plazaX, z - n.junctionZ);
    if (distPlaza <= n.plazaRadius - margin && distPlaza >= n.fountainRadius + 0.65) {
      return true;
    }
  }

  // 4. Old quarter hill ramp + hilltop street + turnaround square
  const oq = TOWN_LAYOUT.oldQuarter;
  if (z <= oq.rampStartZ + 2 && z >= oq.rampEndZ - 2) {
    if (Math.abs(x) <= oq.rampHalfWidth - margin) {
      return true;
    }
  }
  if (z <= oq.rampEndZ + 2 && z >= oq.plazaZ) {
    if (Math.abs(x) <= oq.streetSpanHalf - margin) {
      return true;
    }
  }
  const distOqPlaza = Math.hypot(x, z - oq.plazaZ);
  if (distOqPlaza <= oq.plazaRadius - margin && distOqPlaza >= oq.wellRadius + 0.65) {
    return true;
  }

  // 5. Farm branch road + turnaround yard
  const farm = TOWN_LAYOUT.farm;
  if (x >= 0 && x <= farm.yardX && Math.abs(z - farm.junctionZ) <= farm.branchHalfWidth + 1.5 - margin) {
    return true;
  }
  if (Math.hypot(x - farm.yardX, z - farm.junctionZ) <= farm.yardRadius - margin) {
    return true;
  }

  return false;
}

/**
 * Finds the nearest safe road centerline point for the "رجّع الفان" recovery button.
 * Returns position seated on the road surface and a yaw aligned along the road.
 */
export function findNearestRoadPoint(
  x: number,
  z: number,
): { x: number; y: number; z: number; yaw: number } {
  const m = TOWN_LAYOUT.mainRoad;
  const oq = TOWN_LAYOUT.oldQuarter;
  const farm = TOWN_LAYOUT.farm;

  let bestDistSq = Infinity;
  let best = { x: -3.5, y: 0.08, z: 4.0, yaw: 0 };

  const consider = (cx: number, cz: number, yaw: number) => {
    const dx = x - cx;
    const dz = z - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = {
        x: cx,
        y: getGroundHeight(cx, cz) + 0.12,
        z: cz,
        yaw,
      };
    }
  };

  // Main road centerline
  consider(0, Math.max(m.northEndZ + 6, Math.min(m.southEndZ - 6, z)), z >= 0 ? 0 : Math.PI);

  // Neighborhood branches
  for (const n of TOWN_LAYOUT.neighborhoods) {
    const clampedX =
      n.direction > 0
        ? Math.max(12, Math.min(n.plazaX - n.fountainRadius - 4.5, x))
        : Math.min(-12, Math.max(n.plazaX + n.fountainRadius + 4.5, x));
    consider(clampedX, n.junctionZ, n.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
  }

  // Old quarter hill ramp & hilltop street
  if (z <= oq.rampStartZ) {
    const clampedZ = Math.max(oq.plazaZ + oq.wellRadius + 5.5, Math.min(oq.rampStartZ - 2, z));
    consider(0, clampedZ, Math.PI);
  }

  // Farm branch road
  const farmClampedX = Math.max(12, Math.min(farm.yardX - 8, x));
  consider(farmClampedX, farm.junctionZ, Math.PI / 2);

  return best;
}

/**
 * Generates deterministic ramp segment transforms matching `getRampHeightAtZ(z)`.
 * Used identically for BOTH Rapier box colliders AND rendered road/wall geometry.
 */
export interface RampSegmentData {
  index: number;
  centerZ: number;
  centerY: number;
  length: number;
  angleX: number; // rotation around X axis so surface aligns with slope
}

export function buildRampSegments(): RampSegmentData[] {
  const { rampStartZ, rampEndZ, rampSegments } = TOWN_LAYOUT.oldQuarter;
  const totalLen = rampStartZ - rampEndZ;
  const dz = totalLen / rampSegments;
  const segs: RampSegmentData[] = [];

  for (let i = 0; i < rampSegments; i++) {
    const z0 = rampStartZ - i * dz;
    const z1 = z0 - dz;
    const y0 = getRampHeightAtZ(z0);
    const y1 = getRampHeightAtZ(z1);
    const dy = y1 - y0; // positive when rising toward -Z
    const segLen = Math.hypot(dz, dy);
    // For a box rotated around +X by angleX, local -Z goes to y = +sin(angleX) * z
    const angleX = Math.atan2(dy, dz);
    segs.push({
      index: i,
      centerZ: (z0 + z1) / 2,
      centerY: (y0 + y1) / 2,
      length: segLen + 0.35, // slight overlap removes micro-seams
      angleX,
    });
  }

  return segs;
}
