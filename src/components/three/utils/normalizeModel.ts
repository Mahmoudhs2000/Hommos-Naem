import * as THREE from 'three';

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

export interface NormalizeModelOptions {
  /** Convert PBR Standard/Physical materials into faster MeshLambertMaterial while preserving textures & colors */
  convertToLambert?: boolean;
  /** Optional collector for newly created materials so the caller can dispose them on unmount */
  createdMaterialsOut?: THREE.Material[];
}

function toLambertMaterial(source: THREE.Material): THREE.MeshLambertMaterial | null {
  if (!(source instanceof THREE.MeshStandardMaterial) && !(source instanceof THREE.MeshPhysicalMaterial)) {
    return null;
  }
  const lambert = new THREE.MeshLambertMaterial({
    color: source.color.clone(),
    map: source.map,
    emissive: source.emissive.clone(),
    emissiveMap: source.emissiveMap,
    emissiveIntensity: source.emissiveIntensity,
    alphaMap: source.alphaMap,
    alphaTest: source.alphaTest,
    transparent: source.transparent,
    opacity: source.opacity,
    side: source.side,
    vertexColors: source.vertexColors,
    depthWrite: source.depthWrite,
    depthTest: source.depthTest,
  });
  lambert.name = source.name;
  return lambert;
}

/**
 * Auto-scales a loaded GLTF object to fit `targetMaxSize`,
 * centers it on X and Z, and shifts its bottom flush onto `y = 0`.
 */
export function normalizeModel(
  root: THREE.Object3D,
  targetMaxSize: number,
  enableShadows: boolean,
  options?: NormalizeModelOptions,
): THREE.Object3D {
  root.updateMatrixWorld(true);
  _box.setFromObject(root);

  if (_box.isEmpty()) {
    return root;
  }

  _box.getSize(_size);
  const maxDimension = Math.max(_size.x, _size.y, _size.z, 0.001);
  const scale = targetMaxSize / maxDimension;
  root.scale.multiplyScalar(scale);

  root.updateMatrixWorld(true);
  _box.setFromObject(root);
  _box.getCenter(_center);

  root.position.x -= _center.x;
  root.position.z -= _center.z;
  root.position.y -= _box.min.y;

  const convertToLambert = options?.convertToLambert ?? false;
  const matCache = new Map<THREE.Material, THREE.Material>();

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;

      if (convertToLambert) {
        const swap = (m: THREE.Material): THREE.Material => {
          const cached = matCache.get(m);
          if (cached) return cached;
          const converted = toLambertMaterial(m);
          if (converted) {
            matCache.set(m, converted);
            options?.createdMaterialsOut?.push(converted);
            return converted;
          }
          return m;
        };
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map(swap)
          : swap(mesh.material);
      } else {
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        materials.forEach((mat) => {
          if (mat && 'envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.45;
          }
        });
      }
    }
  });

  return root;
}
