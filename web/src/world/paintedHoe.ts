/// <reference types="vite/client" />
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

export type HoeProp=THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
// Keep original GLB bytes, geometry and UVs; the asset uses +Y for the shaft
// and +Z for the blade. The original animation and palm socket stay intact.
export const PAINTED_HOE_EDGE=new THREE.Vector3(0,.929,.303);

export async function loadPaintedHoe():Promise<HoeProp|undefined>{
 let url:string|undefined;
 try {
  const assets=import.meta.glob('./hoeAssets/cangkul.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
  url=assets['./hoeAssets/cangkul.glb'];
 }catch{return undefined;} // Node tests and non-Vite builds
 if(!url)return undefined;
 try {
  const gltf=await new GLTFLoader().loadAsync(url);
  const meshes:THREE.Mesh[]=[];
  gltf.scene.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o)});
  if(meshes.length!==1)throw Error('Expected the single painted cangkul mesh');
  const src=meshes[0];
  const mat=Array.isArray(src.material)?src.material[0]:src.material;
  const map=(mat as THREE.MeshStandardMaterial).map;
  if(!map||!src.geometry.getAttribute('uv'))throw Error('Cangkul UV or texture missing');
  gltf.scene.updateMatrixWorld(true);
  const geometry=src.geometry.clone().applyMatrix4(src.matrixWorld);
  const result=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map,toneMapped:false}));
  result.name='Painted cangkul GLB';
  return result;
 }catch(error){console.warn('[LembahAsri] Keeping fallback hoe',error);return undefined;}
}
