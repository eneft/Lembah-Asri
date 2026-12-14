import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';

export const ISLAND_RANDU_REVISION='konsep-lama-randu-v3-shared-lod-v1';
export const ISLAND_RANDU_URL='./models/environment/randu_v3_shared_atlas_lods.glb';
export const ISLAND_RANDU_NEAR='RanduNear',ISLAND_RANDU_FAR='RanduFar';
const EXPECTED=[11417,4547] as const;

export async function loadIslandRandu(){
 // Geometry only. No extra multi-megabyte texture request for either distance level.
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 return (await loader.loadAsync(ISLAND_RANDU_URL)).scene;
}
export function frontTreeAlbedo(source:T.Object3D){
 let atlas:T.Texture|undefined;
 source.traverse(o=>{if(!atlas&&o instanceof T.Mesh)for(const m of Array.isArray(o.material)?o.material:[o.material]){
  if(m instanceof T.MeshBasicMaterial&&m.map){atlas=m.map;break;}
 }});
 return atlas;
}
export function prepareIslandRandu(source:T.Group,atlas:T.Texture){
 const levels=[source.getObjectByName(ISLAND_RANDU_NEAR),source.getObjectByName(ISLAND_RANDU_FAR)];
 if(levels.some(x=>!x))throw Error('Tingkat detail Randu tidak lengkap.');
 const mats=new Map<string,T.MeshBasicMaterial>();
 levels.forEach((group,i)=>{
  let tris=0;group!.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   const geom=o.geometry as T.BufferGeometry;
   tris+=(geom.getIndex()?.count??geom.getAttribute('position').count)/3;
   const name=(o.material as T.Material).name,flowers=name==='RanduFlowers',leaves=name==='RanduLeaves';
   if(!flowers&&!leaves&&name!=='RanduBark')throw Error('Material Randu tidak dikenal.');
   let m=mats.get(name);
   if(!m){m=new T.MeshBasicMaterial({map:flowers?null:atlas,vertexColors:flowers||leaves,side:flowers||leaves?T.DoubleSide:T.FrontSide,toneMapped:false});m.name=name;mats.set(name,m);}
   o.material=m;o.castShadow=true;o.receiveShadow=false;
  });
  if(tris!==EXPECTED[i])throw Error('Geometri Randu tidak sesuai manifest.');
 });
 levels[0]!.visible=false;levels[1]!.visible=true;
 return source;
}

/** Hysteresis and a budget keep a close grove from drawing dozens of hero trees.
 * Nearest camera members win; near and far share their atlas. */
export function createIslandRanduBatch(maxNear=5){
 const entries:{root:T.Object3D;near:T.Object3D;far:T.Object3D;nearActive:boolean;d:number}[]=[];
 const point=new T.Vector3();
 return {
  add(root:T.Object3D){
   const near=root.getObjectByName(ISLAND_RANDU_NEAR),far=root.getObjectByName(ISLAND_RANDU_FAR);
   if(!near||!far)return false;
   near.visible=false;far.visible=true;entries.push({root,near,far,nearActive:false,d:Infinity});return true;
  },
  get count(){return entries.length;},
  update(camera:T.Camera){
   const eligible=entries.filter(e=>e.root.parent&&e.root.visible&&e.root.parent.visible);
   for(const e of eligible)e.d=e.root.getWorldPosition(point).distanceToSquared(camera.position);
   const nearest=eligible.filter(e=>e.d<(e.nearActive?33:29)**2).sort((a,b)=>a.d-b.d).slice(0,maxNear);
   for(const e of entries){
    const on=nearest.includes(e);
    if(on===e.nearActive)continue;
    e.nearActive=on;e.near.visible=on;e.far.visible=!on;
   }
   return nearest.length;
  }
 };
}
