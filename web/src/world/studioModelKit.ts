import * as THREE from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {inspectStudioGlb,STUDIO_HASH} from './studioAssetData.ts';
import type {StudioSlot,StudioFootprint} from './masterplanStudioSlots.ts';

import {applyStudioMaterial,indexStudioGlbMaterials,listStudioGlbMaterials,type StudioMaterialMode,type StudioMaterialSlots} from './studioMaterial.ts';

import {studioGlbMaterialSlots} from './studioMaterialSlotsData.ts';

export type StudioModel={root:THREE.Object3D;clips:THREE.AnimationClip[];bounds:THREE.Box3;embeddedMaterialSlots?:StudioMaterialSlots};
export type ModelKit={root:THREE.Object3D;pivot:THREE.Group;clips:THREE.AnimationClip[];footprint:StudioFootprint;embeddedMaterialSlots?:StudioMaterialSlots;materials:ReturnType<typeof listStudioGlbMaterials>};
const manager=new THREE.LoadingManager();
manager.setURLModifier(url=>{if(!/^(blob:|data:)/i.test(url))throw Error('Tekstur harus tertanam di dalam file.');return url});
const loader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
export async function readStudioModel(buffer:ArrayBuffer,name:string,publishable=true):Promise<StudioModel>{
 let root:THREE.Object3D,clips:THREE.AnimationClip[],embeddedMaterialSlots:StudioMaterialSlots|undefined;
 if(/\.glb$/i.test(name)){if(publishable)inspectStudioGlb(buffer);
  const glb=await loader.parseAsync(buffer,'');root=glb.scene;clips=glb.animations;
  indexStudioGlbMaterials(root,material=>glb.parser.associations.get(material)?.materials);
  embeddedMaterialSlots=studioGlbMaterialSlots(glb.parser.json);
 }else if(!publishable&&/\.fbx$/i.test(name)){root=new FBXLoader(manager).parse(buffer,'');clips=root.animations;}
 else throw Error('Gunakan file GLB mandiri. FBX hanya untuk draf lokal.');
 const bounds=new THREE.Box3().setFromObject(root),size=bounds.getSize(new THREE.Vector3());
 if(![size.x,size.y,size.z].every(Number.isFinite)||size.y<1e-4)throw Error('Model tidak memiliki ukuran yang valid.');
 return {root,clips,bounds,embeddedMaterialSlots};
}
/** Rendering flags live on Three.js meshes, not in an imported GLB.
 * Leave glass and other alpha-blended surfaces out of the shadow map; MASK
 * foliage casts through the material's original alphaTest, map and shadow side.
 */
function prepareStudioModelShadows(root:THREE.Object3D){
 root.traverse(node=>{
  if(!(node instanceof THREE.Mesh))return;
  const materials=Array.isArray(node.material)?node.material:[node.material];
  node.castShadow=materials.some(m=>m.visible&&(!m.transparent||m.alphaTest>0));
  node.receiveShadow=materials.some(m=>m.visible&&(
   m instanceof THREE.MeshStandardMaterial||m instanceof THREE.MeshLambertMaterial||
   m instanceof THREE.MeshPhongMaterial||m instanceof THREE.MeshToonMaterial));
 });
}
export function fitStudioModel(model:StudioModel,slot:StudioSlot,materialMode?:StudioMaterialMode,materialSlots?:StudioMaterialSlots):ModelKit{
 const root=clone(model.root),size=model.bounds.getSize(new THREE.Vector3()),center=model.bounds.getCenter(new THREE.Vector3()),h=slot.height/size.y;
 const x=slot.fixedSpan?slot.fixedSpan.x/Math.max(size.x,.01):h,z=slot.fixedSpan?slot.fixedSpan.z/Math.max(size.z,.01):h;
 const pivot=new THREE.Group();pivot.scale.set(x,h,z);pivot.position.set(-center.x*x,-model.bounds.min.y*h,-center.z*z);pivot.add(root);applyStudioMaterial(root,materialMode,materialSlots??model.embeddedMaterialSlots);prepareStudioModelShadows(root);
 return {root,pivot,clips:model.clips,embeddedMaterialSlots:model.embeddedMaterialSlots,materials:listStudioGlbMaterials(root),footprint:{halfX:Math.max(.03,size.x*x/2),halfY:slot.height/2,halfZ:Math.max(.03,size.z*z/2)}};
}
export function studioPublishedModels(origin:string,modelPath='/api/model/'){
 const cache=new Map<string,Promise<StudioModel>>();
 return (id:string)=>{
  if(!STUDIO_HASH.test(id))throw Error('Identitas GLB tidak valid.');
  if(!cache.has(id))cache.set(id,(async()=>{
   const response=await fetch(origin+modelPath+id,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error('GLB publik belum tersedia.');
   return readStudioModel(await response.arrayBuffer(),'model.glb');
  })().catch(e=>{cache.delete(id);throw e}));
  return cache.get(id)!;
 };
}
export function createStudioPropSlot(id:string,height:number,label?:string):StudioSlot{
 const anchor=new THREE.Group();const name=label||'Objek GLB '+id.slice(5,9);anchor.name=name;anchor.userData.masterplanRuntimeOnly=true;
 return {id,anchor,height,label:name,group:'Aset GLB'};
}
