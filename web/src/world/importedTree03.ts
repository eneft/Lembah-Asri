import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {type ImportedTreePlacement} from './importedTreeLayout.ts';
import {planHeight} from './masterplanLayout.ts';

export const TREE_03_SOURCE='./models/environment/imported/tree_912_stage03.glb';
export const TREE_03_MATERIAL='mat_crp_frt_912_02_01';
export const TREE_03_TRIANGLES=1036;
export const TREE_03_TEXTURE_STATUS='original-912';
/** The supplied 912 model is matched to its own embedded PNG, not the
 * earlier 907 OBJ. Preserve its UVs, cutout alpha and original pigments. */
export function prepareImportedTree03(source:THREE.Group){
 let triangles=0;
 source.traverse(o=>{if(o instanceof THREE.Mesh){
  const g=o.geometry,m=o.material;
  if(!g.getAttribute('uv'))throw Error('Tree 912 missing original UV');
  if(!(m instanceof THREE.MeshBasicMaterial)||m.name!==TREE_03_MATERIAL||!m.map||m.alphaTest<.4||m.side!==THREE.DoubleSide||m.transparent)throw Error('Tree 912 original cutout material missing');
  m.toneMapped=false;m.map.anisotropy=4;
  triangles+=(g.index?.count??g.getAttribute('position').count)/3;
 }});
 if(triangles!==TREE_03_TRIANGLES)throw Error('Tree 912 source triangle mismatch: '+triangles);
 const box=new THREE.Box3().setFromObject(source),height=box.max.y-box.min.y;
 if(!Number.isFinite(height)||height<=0)throw Error('Tree 912 invalid bounds');
 source.userData.tree03Triangles=triangles;source.userData.tree03SourceHeight=height;source.userData.tree03MinY=box.min.y;
 return source;
}
export async function loadImportedTree03(){
 const {scene}=await new GLTFLoader().loadAsync(TREE_03_SOURCE);
 return prepareImportedTree03(scene);
}
export function placeImportedTree03(source:THREE.Group,p:ImportedTreePlacement,index:number){
 const model=source.clone(true),scale=p.height/Number(source.userData.tree03SourceHeight);
 model.scale.setScalar(scale);model.position.y=-Number(source.userData.tree03MinY)*scale;
 const anchor=new THREE.Group();anchor.name='Imported tree 03 — '+(index+1);anchor.position.set(p.x,planHeight(p.x,p.z),p.z);anchor.rotation.y=p.yaw;
 anchor.userData={importedTree03:true,sourceAsset:'crp_frt_912_02_tree_03',sourceTriangles:TREE_03_TRIANGLES,materialStatus:TREE_03_TEXTURE_STATUS,height:p.height};anchor.add(model);return anchor;
}
