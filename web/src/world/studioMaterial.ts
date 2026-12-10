import * as THREE from 'three';

export type StudioMaterialMode = 'hand-painted';
type Material = THREE.Material | THREE.Material[];
type Surface = { original: Material; painted?: Material };
const perMesh = new WeakMap<THREE.Mesh, Surface>();

/** Keep the original maps and shading but reduce their dependence on world lighting.
 * Each fitted model has its own meshes; loader-cached materials are never edited. */
export function applyStudioMaterial(root: THREE.Object3D, mode?: StudioMaterialMode): void {
 const materials = new Map<THREE.Material,THREE.Material>();
 function painted(source: THREE.Material): THREE.Material {
  if (!(source instanceof THREE.MeshStandardMaterial) || !source.map) return source;
  const cached=materials.get(source);if(cached)return cached;
  const material=source.clone();
  material.toneMapped=false;
  material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'outgoingLight = mix(diffuseColor.rgb, outgoingLight, 0.38);\n#include <opaque_fragment>'
   );
  };
  material.customProgramCacheKey=()=>'studio-hand-painted-v1';
  materials.set(source,material);
  return material;
 }
 root.traverse(node=>{
  if (!(node instanceof THREE.Mesh)) return;
  const state=perMesh.get(node);
  if (!mode) {if(state)node.material=state.original;return;}
  const entry:Surface=state??{original:node.material};
  entry.painted??=Array.isArray(entry.original)?entry.original.map(painted):painted(entry.original);
  perMesh.set(node,entry);node.material=entry.painted;
 });
}
