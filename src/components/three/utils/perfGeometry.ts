import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface ColoredGeometryPart {
  geo: THREE.BufferGeometry;
  color: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

const _tmpColor = new THREE.Color();
const _lambertCache = new Map<string, THREE.MeshLambertMaterial>();
const _basicCache = new Map<string, THREE.MeshBasicMaterial>();
let _vertexColorLambert: THREE.MeshLambertMaterial | null = null;
let _blobShadowTex: THREE.CanvasTexture | null = null;
let _blobShadowGeo: THREE.PlaneGeometry | null = null;
let _blobShadowMat: THREE.MeshBasicMaterial | null = null;

/**
 * Returns a shared `MeshLambertMaterial` keyed by color and optional emissive/flags
 * so identical materials never allocate duplicate WebGL shader programs or state switches.
 */
export function getSharedLambertMaterial(
  color: string,
  opts?: {
    emissive?: string;
    emissiveIntensity?: number;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
    fog?: boolean;
    toneMapped?: boolean;
  },
): THREE.MeshLambertMaterial {
  const key = [
    color,
    opts?.emissive ?? '',
    opts?.emissiveIntensity ?? 0,
    opts?.side ?? THREE.FrontSide,
    opts?.transparent ? 1 : 0,
    opts?.opacity ?? 1,
    opts?.fog === false ? 0 : 1,
    opts?.toneMapped === false ? 0 : 1,
  ].join('|');

  let mat = _lambertCache.get(key);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({
      color,
      emissive: opts?.emissive ?? '#000000',
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
      side: opts?.side ?? THREE.FrontSide,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      fog: opts?.fog ?? true,
      toneMapped: opts?.toneMapped ?? true,
    });
    _lambertCache.set(key, mat);
  }
  return mat;
}

/**
 * Shared vertex-colored `MeshLambertMaterial` used by merged zone buildings,
 * shops, gates, props, and hummus plates (1 draw call per merged group!).
 */
export function getSharedVertexLambertMaterial(): THREE.MeshLambertMaterial {
  if (!_vertexColorLambert) {
    _vertexColorLambert = new THREE.MeshLambertMaterial({
      vertexColors: true,
    });
  }
  return _vertexColorLambert;
}

/**
 * Shared `MeshLambertMaterial` with no baked color so `InstancedMesh.setColorAt` works cleanly.
 */
export function getSharedInstancedLambertMaterial(): THREE.MeshLambertMaterial {
  return getSharedLambertMaterial('#FFFFFF');
}

export function getSharedBasicMaterial(
  color: string,
  opts?: {
    transparent?: boolean;
    opacity?: number;
    depthWrite?: boolean;
    side?: THREE.Side;
    fog?: boolean;
    toneMapped?: boolean;
  },
): THREE.MeshBasicMaterial {
  const key = [
    color,
    opts?.transparent ? 1 : 0,
    opts?.opacity ?? 1,
    opts?.depthWrite === false ? 0 : 1,
    opts?.side ?? THREE.FrontSide,
    opts?.fog === false ? 0 : 1,
    opts?.toneMapped === false ? 0 : 1,
  ].join('|');

  let mat = _basicCache.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color,
      transparent: opts?.transparent ?? false,
      opacity: opts?.opacity ?? 1,
      depthWrite: opts?.depthWrite ?? true,
      side: opts?.side ?? THREE.FrontSide,
      fog: opts?.fog ?? true,
      toneMapped: opts?.toneMapped ?? true,
    });
    _basicCache.set(key, mat);
  }
  return mat;
}

/**
 * Merges multiple transformed geometries with flat vertex colors into a single
 * non-indexed BufferGeometry (disposing all intermediate inputs automatically).
 */
export function buildMergedColoredGeometry(parts: ColoredGeometryPart[]): THREE.BufferGeometry | null {
  if (parts.length === 0) {
    return null;
  }

  const normalized: THREE.BufferGeometry[] = [];
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();

  for (const part of parts) {
    let g = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    part.geo.dispose();

    // Strip mismatched attributes so mergeGeometries never fails
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    if (g.attributes.tangent) g.deleteAttribute('tangent');
    if (!g.attributes.normal) g.computeVertexNormals();

    pos.set(part.position?.[0] ?? 0, part.position?.[1] ?? 0, part.position?.[2] ?? 0);
    euler.set(part.rotation?.[0] ?? 0, part.rotation?.[1] ?? 0, part.rotation?.[2] ?? 0);
    quat.setFromEuler(euler);
    scale.set(part.scale?.[0] ?? 1, part.scale?.[1] ?? 1, part.scale?.[2] ?? 1);
    mat4.compose(pos, quat, scale);
    g.applyMatrix4(mat4);

    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    _tmpColor.set(part.color);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = _tmpColor.r;
      colors[i * 3 + 1] = _tmpColor.g;
      colors[i * 3 + 2] = _tmpColor.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    normalized.push(g);
  }

  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) {
    g.dispose();
  }
  return merged;
}

/**
 * Generates and caches a tiny soft radial contact shadow texture for fake blob shadows
 * used instead of expensive shadow maps on `"low"` quality.
 */
export function getBlobShadowTexture(): THREE.CanvasTexture | null {
  if (_blobShadowTex) {
    return _blobShadowTex;
  }
  if (typeof document === 'undefined') {
    return null;
  }
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(19, 27, 46, 0.58)');
    grad.addColorStop(0.55, 'rgba(19, 27, 46, 0.28)');
    grad.addColorStop(1, 'rgba(19, 27, 46, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  _blobShadowTex = new THREE.CanvasTexture(canvas);
  _blobShadowTex.colorSpace = THREE.SRGBColorSpace;
  _blobShadowTex.needsUpdate = true;
  return _blobShadowTex;
}

export function getBlobShadowResources(): {
  geometry: THREE.PlaneGeometry;
  material: THREE.MeshBasicMaterial;
} {
  if (!_blobShadowGeo) {
    _blobShadowGeo = new THREE.PlaneGeometry(1, 1);
  }
  if (!_blobShadowMat) {
    const map = getBlobShadowTexture();
    _blobShadowMat = new THREE.MeshBasicMaterial({
      map: map ?? undefined,
      color: map ? '#FFFFFF' : '#131B2E',
      transparent: true,
      opacity: map ? 0.92 : 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
  }
  return { geometry: _blobShadowGeo, material: _blobShadowMat };
}
