import * as THREE from 'three';

import type {StudioMaterialMode,StudioMaterialSlots} from './studioMaterialSlotsData.ts';
export type {StudioMaterialMode,StudioMaterialSlots} from './studioMaterialSlotsData.ts';
type Material = THREE.Material | THREE.Material[];
const perMesh = new WeakMap<THREE.Mesh,Material>();
const importedMaterialIds=new WeakMap<THREE.Material,string>();
const shared = new WeakMap<THREE.Material, Map<StudioMaterialMode,THREE.Material>>();

const originals = new WeakMap<THREE.Material,THREE.Material>();
type Editable = THREE.MeshStandardMaterial|THREE.MeshLambertMaterial|THREE.MeshBasicMaterial;
const compatible = (m:THREE.Material):m is Editable =>
 m instanceof THREE.MeshStandardMaterial||m instanceof THREE.MeshLambertMaterial||m instanceof THREE.MeshBasicMaterial;
function originalMaterial(m:THREE.Material){return originals.get(m)??m;}
function forMaterial(root:THREE.Object3D,visit:(m:THREE.Material)=>void){
 root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  const material=perMesh.get(node)??node.material;
  if(Array.isArray(material))material.forEach(m=>visit(originalMaterial(m)));
  else visit(originalMaterial(material));
 });
}
export function indexStudioGlbMaterials(root:THREE.Object3D,index:(m:THREE.Material)=>number|undefined){
 let fallback=0;
 forMaterial(root,m=>{
  if(importedMaterialIds.has(m))return;
  const n=index(m);
  importedMaterialIds.set(m,n===undefined?'u'+fallback++:'m'+n);
 });
}
export function copyStudioGlbMaterialIndex(from:THREE.Material,to:THREE.Material){
 const id=importedMaterialIds.get(originalMaterial(from));
 if(id)importedMaterialIds.set(to,id);
}
export function listStudioGlbMaterials(root:THREE.Object3D){
 const byId=new Map<string,{id:string;name:string;editable:boolean}>();
 forMaterial(root,m=>{
  const id=importedMaterialIds.get(m);
  if(!id||byId.has(id))return;
  byId.set(id,{id,name:m.name.trim()||(id[0]==='m'?'Material '+(Number(id.slice(1))+1):'Material bawaan'),editable:compatible(m)});
 });
 const items=[...byId.values()].sort((a,b)=>a.id.localeCompare(b.id,'en',{numeric:true}));
 return items.map(item=>items.some(other=>other!==item&&other.name===item.name)?{...item,name:item.name+' · '+(item.id[0]==='m'?Number(item.id.slice(1))+1:item.id)}:item);
}
export function restoreAuthoredStudioMaterials(root:THREE.Object3D){
 root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  node.material=Array.isArray(node.material)?node.material.map(originalMaterial):originalMaterial(node.material);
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
export function applyStudioMaterial(root: THREE.Object3D, mode?: StudioMaterialMode,slots?:StudioMaterialSlots): void {
 function variant(source: THREE.Material, selected:StudioMaterialMode,explicit=false): THREE.Material {
  if (!compatible(source) || (selected==='hand-painted'&&(source instanceof THREE.MeshBasicMaterial||!source.map&&!explicit))) return source;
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
 const hasOverrides=!!slots&&Object.keys(slots).length>0;
 const choose=(m:THREE.Material)=>{
  const source=originalMaterial(m),id=importedMaterialIds.get(source);
  const selected=(id&&slots?.[id])||mode;
  return !selected||selected==='original'?source:variant(source,selected,!!id&&!!slots?.[id]);
 };
 root.traverse(node=>{
  if (!(node instanceof THREE.Mesh)) return;
  const original=perMesh.get(node);
  if(!mode&&!hasOverrides){if(original)node.material=original;return;}
  const source=original??node.material;
  if(!original)perMesh.set(node,source);
  node.material=Array.isArray(source)?source.map(choose):choose(source);
 });
}
