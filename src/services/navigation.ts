import { getLocationById, TOWN_LOCATIONS } from '@/src/config/locations';
import { SHOP_CONFIG, STREET_TEXT } from '@/src/config/streetConfig';
import { getGroundHeight, getRampSlopeDz, TOWN_LAYOUT, type TownAreaId } from '@/src/config/townLayout';

export type NavLocationId = TownAreaId | 'shop';

export interface NavPoint {
  x: number;
  y: number;
  z: number;
}

export interface NavDestination {
  locationId: NavLocationId;
  doorId?: string;
  label: string;
  position: NavPoint;
  arrivalRadius: number;
}

export interface MapPlaceInfo {
  id: NavLocationId;
  label: string;
  position: NavPoint;
  /** SVG label offset so adjacent place labels never overlap */
  labelOffsetX: number;
  labelOffsetY: number;
  labelAnchor: 'start' | 'middle' | 'end';
  accentColor: string;
}

export interface NavRoute {
  points: NavPoint[];
  totalMeters: number;
}

export interface RoadDashTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

interface GraphNode {
  id: string;
  x: number;
  y: number;
  z: number;
}

interface GraphEdge {
  from: string;
  to: string;
  length: number;
}

interface RoadGraph {
  nodes: Map<string, GraphNode>;
  edges: GraphEdge[];
  adjacency: Map<string, { to: string; length: number }[]>;
}

let cachedGraph: RoadGraph | null = null;

function dist3(a: NavPoint, b: NavPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Generates the bidirectional road network graph directly from `TOWN_LAYOUT`.
 * Never hardcoded separately from the 3D world.
 */
export function getRoadGraph(): RoadGraph {
  if (cachedGraph) {
    return cachedGraph;
  }

  const m = TOWN_LAYOUT.mainRoad;
  const oq = TOWN_LAYOUT.oldQuarter;
  const farm = TOWN_LAYOUT.farm;
  const [yahmour, mintar, husseinBahr] = TOWN_LAYOUT.neighborhoods;

  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const adjacency = new Map<string, { to: string; length: number }[]>();

  const addNode = (id: string, x: number, z: number) => {
    const y = getGroundHeight(x, z);
    nodes.set(id, { id, x, y, z });
    adjacency.set(id, []);
  };

  const addEdge = (a: string, b: string) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    const len = dist3(na, nb);
    edges.push({ from: a, to: b, length: len });
    adjacency.get(a)?.push({ to: b, length: len });
    adjacency.get(b)?.push({ to: a, length: len });
  };

  // Central main road spine (sorted North -> South)
  addNode('oq-plaza', 0, oq.plazaZ);
  addNode('oq-top', 0, oq.rampEndZ);
  // Intermediate ramp nodes follow the curved hillside height accurately
  const rampStops = 3;
  const rampIds: string[] = [];
  for (let i = rampStops; i >= 1; i--) {
    const z = oq.rampStartZ - (i / (rampStops + 1)) * (oq.rampStartZ - oq.rampEndZ);
    const id = `oq-ramp-${i}`;
    addNode(id, 0, z);
    rampIds.push(id);
  }
  addNode('oq-base', 0, oq.rampStartZ);
  addNode('j-yahmour', 0, yahmour.junctionZ);
  addNode('shop', 0, SHOP_CONFIG.position[2]);
  addNode('j-mintar', 0, mintar.junctionZ);
  addNode('j-hussein', 0, husseinBahr.junctionZ);
  addNode('j-farm', 0, farm.junctionZ);

  addEdge('oq-plaza', 'oq-top');
  let prev = 'oq-top';
  for (const rid of rampIds) {
    addEdge(prev, rid);
    prev = rid;
  }
  addEdge(prev, 'oq-base');
  addEdge('oq-base', 'j-yahmour');
  addEdge('j-yahmour', 'shop');
  addEdge('shop', 'j-mintar');
  addEdge('j-mintar', 'j-hussein');
  addEdge('j-hussein', 'j-farm');

  // Neighborhood branches
  addNode('p-yahmour', yahmour.plazaX, yahmour.junctionZ);
  addEdge('j-yahmour', 'p-yahmour');

  addNode('p-mintar', mintar.plazaX, mintar.junctionZ);
  addEdge('j-mintar', 'p-mintar');

  addNode('p-hussein', husseinBahr.plazaX, husseinBahr.junctionZ);
  addEdge('j-hussein', 'p-hussein');

  // Rural farm branch
  addNode('farm-yard', farm.yardX, farm.junctionZ);
  addEdge('j-farm', 'farm-yard');

  // Ensure m is referenced cleanly if future roads are added
  void m;

  cachedGraph = { nodes, edges, adjacency };
  return cachedGraph;
}

interface EdgeProjection {
  edge: GraphEdge;
  point: NavPoint;
  t: number; // 0..1 along edge
  distToQuery: number;
}

function projectPointOntoGraph(graph: RoadGraph, x: number, z: number): EdgeProjection {
  let best: EdgeProjection | null = null;

  for (const edge of graph.edges) {
    const a = graph.nodes.get(edge.from)!;
    const b = graph.nodes.get(edge.to)!;
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / lenSq)) : 0;
    const px = a.x + vx * t;
    const pz = a.z + vz * t;
    const py = getGroundHeight(px, pz);
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.distToQuery) {
      best = { edge, point: { x: px, y: py, z: pz }, t, distToQuery: d };
    }
  }

  return best!;
}

/**
 * Shortest-path A* over the road graph with exact edge projections for any
 * start position and destination (including specific house doors!).
 */
export function buildRoadRoute(startX: number, startZ: number, target: NavPoint): NavRoute {
  const graph = getRoadGraph();
  const startProj = projectPointOntoGraph(graph, startX, startZ);
  const goalProj = projectPointOntoGraph(graph, target.x, target.z);

  const sameEdge =
    startProj.edge.from === goalProj.edge.from && startProj.edge.to === goalProj.edge.to;

  if (sameEdge) {
    const points: NavPoint[] = [startProj.point, goalProj.point];
    if (dist3(goalProj.point, target) > 1.5) {
      points.push({ x: target.x, y: getGroundHeight(target.x, target.z), z: target.z });
    }
    return { points: simplifyRoute(points), totalMeters: polylineLength(points) };
  }

  // Clone adjacency with virtual start/goal nodes attached to their projected edges
  const START = '__start__';
  const GOAL = '__goal__';
  const adj = new Map<string, { to: string; length: number }[]>();
  const coords = new Map<string, NavPoint>();

  graph.nodes.forEach((n, id) => {
    coords.set(id, { x: n.x, y: n.y, z: n.z });
    adj.set(id, [...(graph.adjacency.get(id) ?? [])]);
  });

  const attachVirtual = (id: string, proj: EdgeProjection) => {
    coords.set(id, proj.point);
    const a = graph.nodes.get(proj.edge.from)!;
    const b = graph.nodes.get(proj.edge.to)!;
    const dA = dist3(proj.point, a);
    const dB = dist3(proj.point, b);
    adj.set(id, [
      { to: a.id, length: dA },
      { to: b.id, length: dB },
    ]);
    adj.get(a.id)?.push({ to: id, length: dA });
    adj.get(b.id)?.push({ to: id, length: dB });
  };

  attachVirtual(START, startProj);
  attachVirtual(GOAL, goalProj);

  // A* search
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();
  const cameFrom = new Map<string, string>();
  const openSet = new Set<string>([START]);
  const closedSet = new Set<string>();

  gScore.set(START, 0);
  fScore.set(START, dist3(startProj.point, goalProj.point));

  while (openSet.size > 0) {
    let current: string | null = null;
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = id;
      }
    }
    if (!current) break;

    if (current === GOAL) {
      const rawPoints: NavPoint[] = [];
      let cursor: string | undefined = GOAL;
      while (cursor) {
        const pt = coords.get(cursor);
        if (pt) rawPoints.push(pt);
        cursor = cameFrom.get(cursor);
      }
      rawPoints.reverse();
      if (dist3(goalProj.point, target) > 1.5) {
        rawPoints.push({ x: target.x, y: getGroundHeight(target.x, target.z), z: target.z });
      }
      const clean = simplifyRoute(rawPoints);
      return { points: clean, totalMeters: polylineLength(clean) };
    }

    openSet.delete(current);
    closedSet.add(current);

    const neighbors = adj.get(current) ?? [];
    for (const edge of neighbors) {
      if (closedSet.has(edge.to)) continue;
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.length;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        const h = dist3(coords.get(edge.to)!, goalProj.point);
        fScore.set(edge.to, tentativeG + h);
        openSet.add(edge.to);
      }
    }
  }

  // Fallback direct line
  const fallback = [startProj.point, { x: target.x, y: getGroundHeight(target.x, target.z), z: target.z }];
  return { points: fallback, totalMeters: polylineLength(fallback) };
}

function simplifyRoute(points: NavPoint[]): NavPoint[] {
  if (points.length <= 2) return points;
  const out: NavPoint[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (dist3(out[out.length - 1], points[i]) > 0.75) {
      out.push(points[i]);
    }
  }
  if (out.length === 1) out.push(points[points.length - 1]);
  return out;
}

export function polylineLength(points: NavPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist3(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Resolves any location id (and optional specific house door id from config/locations.ts)
 * into a concrete NavDestination.
 */
export function resolveDestination(
  locationId: NavLocationId,
  doorId?: string,
): NavDestination | null {
  if (locationId === 'shop') {
    const [cx, , cz] = SHOP_CONFIG.counterInteractPoint;
    return {
      locationId: 'shop',
      label: STREET_TEXT.shopPlaceName,
      position: { x: -3.5, y: 0, z: cz },
      arrivalRadius: Math.max(14, Math.hypot(cx - -3.5, 0)),
    };
  }

  const area = getLocationById(locationId);
  if (!area) {
    return null;
  }

  if (doorId) {
    const door = area.doors.find((d) => d.id === doorId);
    if (door) {
      const [px, py, pz] = door.parkingSpot.position;
      return {
        locationId,
        doorId: door.id,
        label: door.label,
        position: { x: px, y: py, z: pz },
        arrivalRadius: 9.5,
      };
    }
  }

  const [cx, cy, cz] = area.center;
  return {
    locationId,
    label: area.nameAr,
    position: { x: cx, y: cy, z: cz },
    arrivalRadius: 24,
  };
}

/** Returns all 6 labeled places displayed on the top-down SVG map. */
export function getMapPlaces(): MapPlaceInfo[] {
  const places: MapPlaceInfo[] = [
    {
      id: 'shop',
      label: STREET_TEXT.shopPlaceName,
      position: { x: 0, y: 0, z: SHOP_CONFIG.position[2] },
      labelOffsetX: -22,
      labelOffsetY: 6,
      labelAnchor: 'end',
      accentColor: '#D9482B',
    },
  ];

  for (const loc of TOWN_LOCATIONS) {
    let labelOffsetX = 0;
    let labelOffsetY = -28;
    let labelAnchor: 'start' | 'middle' | 'end' = 'middle';
    let accentColor = '#2F7D4A';

    if (loc.id === 'yahmour') {
      const cfg = TOWN_LAYOUT.neighborhoods.find((n) => n.id === 'yahmour');
      accentColor = cfg?.accentColor ?? accentColor;
      labelOffsetX = 0;
      labelOffsetY = -36;
    } else if (loc.id === 'mintar') {
      const cfg = TOWN_LAYOUT.neighborhoods.find((n) => n.id === 'mintar');
      accentColor = cfg?.accentColor ?? accentColor;
      labelOffsetX = 0;
      labelOffsetY = -36;
    } else if (loc.id === 'hussein_bahr') {
      const cfg = TOWN_LAYOUT.neighborhoods.find((n) => n.id === 'hussein_bahr');
      accentColor = cfg?.accentColor ?? accentColor;
      labelOffsetX = 0;
      labelOffsetY = 46;
    } else if (loc.id === 'dweir_sheikh_saad') {
      accentColor = TOWN_LAYOUT.oldQuarter.accentColor;
      labelOffsetX = 0;
      labelOffsetY = -34;
    } else if (loc.id === 'beit_kammouneh_farm') {
      accentColor = '#2F7D4A';
      labelOffsetX = 0;
      labelOffsetY = 46;
    }

    places.push({
      id: loc.id,
      label: loc.nameAr,
      position: { x: loc.center[0], y: loc.center[1], z: loc.center[2] },
      labelOffsetX,
      labelOffsetY,
      labelAnchor,
      accentColor,
    });
  }

  return places;
}

/**
 * Computes minimum horizontal distance from (px, pz) to the active route polyline.
 * Used to detect off-route driving and trigger recalculation.
 */
export function distanceToRoute(points: NavPoint[], px: number, pz: number): {
  dist: number;
  segIndex: number;
  projPoint: NavPoint;
} {
  let bestDist = Infinity;
  let bestSeg = 0;
  let bestPt: NavPoint = points[0] ?? { x: px, y: 0, z: pz };

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - a.x) * vx + (pz - a.z) * vz) / lenSq)) : 0;
    const cx = a.x + vx * t;
    const cz = a.z + vz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < bestDist) {
      bestDist = d;
      bestSeg = i;
      bestPt = { x: cx, y: getGroundHeight(cx, cz), z: cz };
    }
  }

  return { dist: bestDist, segIndex: bestSeg, projPoint: bestPt };
}

/**
 * Computes remaining distance along the road AND the relative bearing (degrees)
 * to the next turn waypoint ahead (not straight through walls to the final goal).
 */
export function computeTurnGuidance(
  points: NavPoint[],
  px: number,
  pz: number,
  playerYaw: number,
): { remainingMeters: number; nextTurnAngleDeg: number } {
  if (points.length < 2) {
    return { remainingMeters: 0, nextTurnAngleDeg: 0 };
  }

  const { segIndex, projPoint } = distanceToRoute(points, px, pz);

  // Sum remaining road meters from projection to destination
  let remaining = dist3(projPoint, points[segIndex + 1]);
  for (let i = segIndex + 1; i < points.length - 1; i++) {
    remaining += dist3(points[i], points[i + 1]);
  }

  // Pick a target point ahead along the road (next turn or ~22m lookahead)
  let target = points[segIndex + 1];
  const distToNextNode = Math.hypot(target.x - px, target.z - pz);
  if (distToNextNode < 14 && segIndex + 2 < points.length) {
    target = points[segIndex + 2];
  } else {
    // Walk forward until hitting a significant turn corner or reaching lookahead
    let accum = distToNextNode;
    for (let i = segIndex + 1; i < points.length - 1; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const dx1 = p1.x - p0.x;
      const dz1 = p1.z - p0.z;
      const dx2 = p2.x - p1.x;
      const dz2 = p2.z - p1.z;
      const l1 = Math.hypot(dx1, dz1);
      const l2 = Math.hypot(dx2, dz2);
      if (l1 > 0.5 && l2 > 0.5) {
        const dot = (dx1 * dx2 + dz1 * dz2) / (l1 * l2);
        // Angle change > ~25 deg marks a turn corner
        if (dot < 0.9) {
          target = p1;
          break;
        }
      }
      accum += l2;
      if (accum > 65) {
        target = p1;
        break;
      }
      target = p2;
    }
  }

  // Compute screen-relative arrow angle: 0° = straight ahead, +deg = right, -deg = left
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  // Right vector in world XZ for right-handed Y-up where forward=(0,1) => right=(-1,0)
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const toX = target.x - px;
  const toZ = target.z - pz;
  const forwardDot = toX * fwdX + toZ * fwdZ;
  const rightDot = toX * rightX + toZ * rightZ;
  const angleRad = Math.atan2(rightDot, forwardDot);

  return {
    remainingMeters: Math.max(0, Math.round(remaining)),
    nextTurnAngleDeg: (angleRad * 180) / Math.PI,
  };
}

/**
 * Samples evenly-spaced glowing dash transforms along a road route,
 * hugging the hillside ramp elevation and slope pitch smoothly.
 */
export function sampleRouteDashes(points: NavPoint[], spacing = 5.2): RoadDashTransform[] {
  const dashes: RoadDashTransform[] = [];
  if (points.length < 2) return dashes;

  let carry = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segHoriz = Math.hypot(dx, dz);
    if (segHoriz < 0.2) continue;

    const dirX = dx / segHoriz;
    const dirZ = dz / segHoriz;
    const yaw = Math.atan2(dirX, dirZ);

    let s = carry;
    while (s <= segHoriz) {
      const x = a.x + dirX * s;
      const z = a.z + dirZ * s;
      const y = getGroundHeight(x, z) + 0.1;
      const slopeDz = Math.abs(x) <= TOWN_LAYOUT.oldQuarter.rampHalfWidth + 4 ? getRampSlopeDz(z) : 0;
      const dyDs = slopeDz * dirZ;
      const pitch = -Math.atan(dyDs);
      dashes.push({ x, y, z, yaw, pitch });
      s += spacing;
    }
    carry = s - segHoriz;
  }

  return dashes;
}
