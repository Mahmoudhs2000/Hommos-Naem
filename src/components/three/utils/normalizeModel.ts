import * as THREE from 'three';

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();

/**
 * Auto-scales a loaded GLTF object to fit `targetMaxSize`,
 * centers it on X and Z, and shifts its bottom flush onto `y = 0`.
 */
export function normalizeModel(
  root: THREE.Object3D,
  targetMaxSize: number,
  enableShadows: boolean,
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

  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
      const materials = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      materials.forEach((mat) => {
        if (mat && 'envMapIntensity' in mat) {
          (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.45;
        }
      });
    }
  });

  return root;
}
