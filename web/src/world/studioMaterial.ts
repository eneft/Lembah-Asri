import * as THREE from 'three';

export type StudioMaterialMode = 'hand-painted' | 'matte' | 'satin' | 'glossy';
type Material = THREE.Material | THREE.Material[];
type Surface = { original: Material; variants: Map<StudioMaterialMode,Material> };
const perMesh = new WeakMap<THREE.Mesh, Surface>();
const shared = new WeakMap<THREE.Material, Map<StudioMaterialMode,THREE.Material>>();

const originals = new WeakMap<THREE.Material,THREE.Material>();
type Editable = THREE.MeshStandardMaterial|THREE.MeshLambertMaterial|THREE.MeshBasicMaterial;
const compatible = (m:THREE.Material):m is Editable =>
 m instanceof THREE.MeshStandardMaterial||m instanceof THREE.MeshLambertMaterial||m instanceof THREE.MeshBasicMaterial;
export function restoreAuthoredStudioMaterials(root:THREE.Object3D){
 root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  const original=(m:THREE.Material)=>originals.get(m)??m;
  node.material=Array.isArray(node.material)?node.material.map(original):original(node.material);
 });
}
function withPbr(source:Editable):THREE.MeshStandardMaterial{
 if(source instanceof THREE.MeshStandardMaterial)return source.clone();
 const material=new THREE.MeshStandardMaterial();
 THREE.Material.prototype.copy.call(material,source);
 material.color.copy(source.color);material.map=source.map;material.alphaMap=source.alphaMap;
 material.aoMap=source.aoMap;material.aoMapIntensity=source.aoMapIntensity;
 material.lightMap=source.lightMap;material.lightMapIntensity=source.lightMapIntensity;
 material.envMap=source.envMap;material.wireframe=source.wireframe;
 if(source instanceof THREE.MeshLambertMaterial){
  material.emissive.copy(source.emissive);material.emissiveIntensity=source.emissiveIntensity;material.emissiveMap=source.emissiveMap;
  material.normalMap=source.normalMap;material.normalMapType=source.normalMapType;material.normalScale.copy(source.normalScale);
  material.bumpMap=source.bumpMap;material.bumpScale=source.bumpScale;
  material.displacementMap=source.displacementMap;material.displacementScale=source.displacementScale;material.displacementBias=source.displacementBias;
 }
 return material;
}
export function hasStudioMaterial(root:THREE.Object3D):boolean {
 let result=false;
 root.traverse(node=>{
  if(node instanceof THREE.Mesh&&(Array.isArray(node.material)?node.material.some(compatible):compatible(node.material)))result=true;
 });
 return result;
}

/** Keep maps/UVs and authored shaders. Only clone the materials on edited meshes. */
export function applyStudioMaterial(root: THREE.Object3D, mode?: StudioMaterialMode): void {
 function variant(source: THREE.Material, selected:StudioMaterialMode): THREE.Material {
  if (!compatible(source) || (selected==='hand-painted'&&(!source.map||source instanceof THREE.MeshBasicMaterial))) return source;
  let variants=shared.get(source);
  if(!variants){variants=new Map();shared.set(source,variants);}
  const cached=variants.get(selected);if(cached)return cached;
  const finished=selected==='hand-painted'?undefined:withPbr(source);
  const material=finished??source.clone(),sameShader=material.type===source.type;
  if(!finished)material.toneMapped=false;
  else{
   finished.roughness=selected==='matte'?1:selected==='satin'?.55:.22;
   finished.roughnessMap=null;finished.metalness=0;finished.metalnessMap=null;
  }
  material.onBeforeCompile= (shader,renderer)=>{
   if(sameShader)source.onBeforeCompile.call(material,shader,renderer);
   if(selected==='hand-painted')shader.fragmentShader=shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    'outgoingLight = mix(diffuseColor.rgb, outgoingLight, 0.38);\n#include <opaque_fragment>'
   );
  };
  material.customProgramCacheKey=()=>{
   const authored=source.customProgramCacheKey();
   return (!sameShader||source.onBeforeCompile===THREE.Material.prototype.onBeforeCompile&&source.customProgramCacheKey===THREE.Material.prototype.customProgramCacheKey?'':authored+':')+'studio-'+selected+'-v1';
  };
  originals.set(material,source);variants.set(selected,material);
  return material;
 }
 root.traverse(node=>{
  if (!(node instanceof THREE.Mesh)) return;
  const state=perMesh.get(node);
  if (!mode) {if(state)node.material=state.original;return;}
  const entry:Surface=state??{original:node.material,variants:new Map()};
  if(!entry.variants.has(mode))entry.variants.set(mode,Array.isArray(entry.original)?entry.original.map(m=>variant(m,mode)):variant(entry.original,mode));
  perMesh.set(node,entry);node.material=entry.variants.get(mode)!;
 });
}
