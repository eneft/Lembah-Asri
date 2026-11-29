import * as THREE from 'three';

/**
 * PREPARATION ONLY — dedicated UV coordinates for the user-approved warm
 * hand-painted footpath albedo. Keep the current earth textures in production
 * until the footpath image is corrected for tileable edges and approved.
 *
 * Home grass is mapped by WORLD X/Z at eight metres per image tile. The dirt
 * path gets its own attribute, but exactly the SAME WORLD coordinate frame:
 * a vertex on either side of the gate receives the same (u,v), regardless of
 * which (overlapping) 3D patch contains it.
 *
 * UV0 = existing organic alpha feather (0..1 per patch), unchanged.
 * UV1 = existing 20 m legacy earth material repeat, unchanged.
 * pathUV = proposed 8 m repeated albedo for the entire connected route.
 */
export const HOME_FOOTPATH_UV = Object.freeze({
  tileMetres: 8,
  sourceTexture: 'painterly_ochre_dirt_path_texture.png',
  shaderAttribute: 'pathUV',
  revision: 'home-footpath-world-uv8-layout-v1',
  sourceIsPrevisualization: true,
  keepsExistingAlbedo: true
});

export function homeFootpathUV(worldX: number, worldZ: number): {u: number; v: number} {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
    throw new Error('Path UV requires finite world coordinates');
  }
  return {
    u: worldX / HOME_FOOTPATH_UV.tileMetres,
    v: worldZ / HOME_FOOTPATH_UV.tileMetres
  };
}

type FootpathMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

/**
 * Stamp the proposal onto the existing four-vertex patch, without moving
 * geometry or touching the active legacy UV, collision, alpha map or shader.
 * Plane local +Y becomes world -Z after rotation -PI/2 about X.
 */
export function mapHomeFootpathUV(mesh: FootpathMesh): FootpathMesh {
  if (mesh.userData.footpathUVRevision === HOME_FOOTPATH_UV.revision) return mesh;
  const local = mesh.geometry.getAttribute('position');
  const packed = new Float32Array(local.count * 2);
  for (let i = 0; i < local.count; i++) {
    const {u, v} = homeFootpathUV(
      mesh.position.x + local.getX(i),
      mesh.position.z - local.getY(i)
    );
    packed[i * 2] = u;
    packed[i * 2 + 1] = v;
  }
  mesh.geometry.setAttribute(HOME_FOOTPATH_UV.shaderAttribute,
    new THREE.BufferAttribute(packed, 2));
  mesh.userData.footpathUVRevision = HOME_FOOTPATH_UV.revision;
  mesh.userData.footpathUVTileMetres = HOME_FOOTPATH_UV.tileMetres;
  mesh.userData.footpathUVAlbedoStaged = true;
  mesh.userData.footpathUVBounds = {
    minX: mesh.position.x - mesh.geometry.parameters.width / 2,
    maxX: mesh.position.x + mesh.geometry.parameters.width / 2,
    minZ: mesh.position.z - mesh.geometry.parameters.height / 2,
    maxZ: mesh.position.z + mesh.geometry.parameters.height / 2
  };
  return mesh;
}
