import * as THREE from 'three';
import {clone as cloneSkeleton} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {applyStudioMaterial,hasStudioMaterial,restoreAuthoredStudioMaterials,type StudioMaterialMode} from './studioMaterial.ts';
import {studioCopySource} from './studioReleaseData.ts';

import {islandStudioCopySource} from './studioMaps.ts';
import type {StudioSolid} from './masterplanStudioCollision.ts';

export type StudioFootprint={halfX:number;halfY:number;halfZ:number;cylinder?:boolean};
export type StudioSlot={
 id:string;label:string;group?:string;anchor:THREE.Group;height:number;footprint?:StudioFootprint;trunk?:boolean;
 essential?:boolean;movableSpan?:boolean;appearanceOnly?:boolean;
 fixedSpan?:{x:number;z:number};instance?:{mesh:THREE.InstancedMesh;index:number};
 preview?:(visible:boolean)=>void;
 settle?:()=>void;
 authoredSolids?:(id:string,anchor:THREE.Group)=>StudioSolid[];
 copyVisual?:()=>THREE.Object3D;
};

const individualVisual = new WeakMap<StudioSlot,THREE.Object3D>();
export function canEditStudioSlotMaterial(s:StudioSlot){
 return hasStudioMaterial(s.instance?.mesh??s.anchor);
}
export function showStudioSlotMaterial(s:StudioSlot,visible:boolean,replaced:boolean,mode?:StudioMaterialMode){
 if(!s.instance){
  if(!replaced)applyStudioMaterial(s.anchor,mode);
  s.preview?.(visible&&!replaced);
  return;
 }
 let visual=individualVisual.get(s);
 if(!replaced&&visible&&mode&&s.copyVisual){
  if(!visual){visual=s.copyVisual();individualVisual.set(s,visual);}
  if(visual.parent!==s.anchor)s.anchor.add(visual);
  applyStudioMaterial(visual,mode);
  s.preview?.(false);
 }else{
  visual?.removeFromParent();
  s.preview?.(visible&&!replaced);
 }
}

// Keep the original mesh batched. An invisible editor anchor holds the editable
// transform while preserving each instance's authored pitch, roll and nonuniform scale.
export function studioInstance(mesh:THREE.InstancedMesh,index:number,info:Omit<StudioSlot,'anchor'|'instance'|'preview'>):StudioSlot{
 const original=new THREE.Matrix4();mesh.getMatrixAt(index,original);
 const anchor=new THREE.Group(),residual=original.clone(),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
 original.decompose(p,q,scale);
 anchor.position.copy(p);anchor.rotation.y=new THREE.Euler().setFromQuaternion(q,'YXZ').y;anchor.updateMatrix();
 residual.premultiply(anchor.matrix.clone().invert());
 anchor.name='Studio instance '+info.id;anchor.userData.masterplanRuntimeOnly=true;
 // Preserve the original per-instance transform and any authored shader inputs.
 const instanceColor=mesh.instanceColor?new THREE.Color().fromArray(mesh.instanceColor.array,index*3):undefined;
 return {...info,anchor,instance:{mesh,index},copyVisual(){
  let geometry=mesh.geometry;
  const attrs=Object.entries(geometry.attributes).filter((entry):entry is [string,THREE.InstancedBufferAttribute]=>entry[1] instanceof THREE.InstancedBufferAttribute);
  if(attrs.length){
   geometry=new THREE.BufferGeometry();
   geometry.setIndex(mesh.geometry.index);
   for(const [name,attr] of Object.entries(mesh.geometry.attributes))geometry.setAttribute(name,attr);
   for(const [name,attr] of attrs){
    const start=Math.floor(index/attr.meshPerAttribute)*attr.itemSize;
    geometry.setAttribute(name,new THREE.InstancedBufferAttribute(attr.array.slice(start,start+attr.itemSize),attr.itemSize,attr.normalized));
   }
  }
  const visual=new THREE.InstancedMesh(geometry,mesh.material,1);
  visual.setMatrixAt(0,residual);
  if(instanceColor)visual.setColorAt(0,instanceColor);
  visual.castShadow=mesh.castShadow;visual.receiveShadow=mesh.receiveShadow;
  return visual;
 },preview(visible){
  anchor.updateMatrix();
  // A nonsingular off-map matrix keeps instanced raycasting well-defined.
  if(visible)matrix.multiplyMatrices(anchor.matrix,residual);
  else matrix.makeTranslation(0,-1000,0);
  mesh.setMatrixAt(index,matrix);mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;
 }};
}

/** Copy the authored model, never the mutable editor anchor or its batch slot. */
export function copyStudioSlot(id:string,source:StudioSlot,original:THREE.Object3D[]=source.anchor.children):StudioSlot{
 if((studioCopySource(id)??islandStudioCopySource(id))!==source.id)throw Error('Objek sumber duplikat tidak valid.');
 const label=source.label+' (salinan '+id.slice(5,9)+')';
 const anchor=new THREE.Group();anchor.name=label;anchor.position.copy(source.anchor.position);
 const visual=source.copyVisual;
 if(visual)anchor.add(visual());else{
  // Clone the entire authored group in one pass so skinned meshes share the right copied skeleton.
  const owned=original.length===source.anchor.children.length&&original.every((child,i)=>child===source.anchor.children[i]);
  if(owned)anchor.add(...[...cloneSkeleton(source.anchor).children]);
  else anchor.add(...original.map(child=>cloneSkeleton(child)));
 }
 restoreAuthoredStudioMaterials(anchor);
 return {id,label,group:'Duplikat',height:source.height,anchor,footprint:source.footprint,trunk:source.trunk,authoredSolids:source.authoredSolids};
}
