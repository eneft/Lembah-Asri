import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';

export const ISLAND_RANDU_REVISION='konsep-lama-randu-v4-rimbun';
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
   if(leaves)fattenRanduLeafClusters(geom);
   prepareRanduBendMesh(o);
  });
  if(tris!==EXPECTED[i])throw Error('Geometri Randu tidak sesuai manifest.');
 });
 levels[0]!.visible=false;levels[1]!.visible=true;
 return source;
}

// Grow the existing leaf sprays around their own centers, not the whole tree.
// Weld coincident vertices for grouping only, so UV and normal seams stay intact.
function fattenRanduLeafClusters(g:T.BufferGeometry){
 const p=g.getAttribute('position'),index=g.getIndex();
 if(!index)return;
 const parent=Int32Array.from({length:p.count},(_,i)=>i);
 function find(i:number){
  while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
  return i;
 }
 function join(a:number,b:number){parent[find(a)]=find(b);}
 const seam=new Map<string,number>();
 for(let i=0;i<p.count;i++){
  const key=p.getX(i)+':'+p.getY(i)+':'+p.getZ(i),previous=seam.get(key);
  if(previous===undefined)seam.set(key,i);
  else join(i,previous);
 }
 for(let i=0;i<index.count;i+=3){
  join(index.getX(i),index.getX(i+1));join(index.getX(i),index.getX(i+2));
 }
 const boxes=new Map<number,T.Box3>(),point=new T.Vector3();
 for(let i=0;i<p.count;i++){
  const id=find(i);
  let box=boxes.get(id);
  if(!box){box=new T.Box3();boxes.set(id,box);}
  box.expandByPoint(point.fromBufferAttribute(p,i));
 }
 const centers=new Map<number,T.Vector3>();
 for(const [id,box] of boxes)centers.set(id,box.getCenter(new T.Vector3()));
 for(let i=0;i<p.count;i++){
  const c=centers.get(find(i))!;
  point.fromBufferAttribute(p,i).sub(c).multiplyScalar(1.32).add(c);
  p.setXYZ(i,point.x,point.y,point.z);
 }
 p.needsUpdate=true;g.boundingBox=null;g.boundingSphere=null;
}

// Height in the normalized GLB. Keep the root flare planted; shear the connected
// bark, leaves, and flowers together rather than tilting the whole object.
function smooth(y:number,low:number,high:number){
 const t=T.MathUtils.clamp((y-low)/(high-low),0,1);
 return [t*t*(3-2*t),6*t*(1-t)/(high-low)] as const;
}
function bendSections(y:number){
 const [lean,dyLean]=smooth(y,.18,.93);
 const [elbow,dyElbow]=smooth(y,.19,.57);
 const [crown,dyCrown]=smooth(y,.57,1.03);
 return [[.235*lean,.235*dyLean],[.195*elbow-.20*crown,.195*dyElbow-.20*dyCrown]] as const;
}
function prepareRanduBendMesh(mesh:T.Mesh){
 const g=mesh.geometry as T.BufferGeometry;
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 g.morphTargetsRelative=true;
 for(const [section,axis] of [[0,0],[0,2],[1,0],[1,2]] as const){
  const offsets=new Float32Array(p.count*3),normals=n?new Float32Array(p.count*3):undefined;
  for(let i=0;i<p.count;i++){
   const [offset,slope]=bendSections(p.getY(i))[section];
   offsets[i*3+axis]=offset;
   // Inverse-transpose of the horizontal shear. The renderer normalizes the sum.
   if(normals)normals[i*3+1]=-slope*(axis===0?n.getX(i):n.getZ(i));
  }
  (g.morphAttributes.position??=[]).push(new T.BufferAttribute(offsets,3));
  if(normals)(g.morphAttributes.normal??=[]).push(new T.BufferAttribute(normals,3));
 }
 mesh.updateMorphTargets();
}

function seedRanduBend(x:number,z:number){
 const str=x.toFixed(4)+':'+z.toFixed(4);
 let h=2166136261;
 for(let i=0;i<str.length;i++)h=Math.imul(h^str.charCodeAt(i),16777619);
 return h>>>0;
}
// Location seed makes the individual shape stable across reloads, LODs and edits.
export function islandRanduBendWeights(x:number,z:number){
 let seed=seedRanduBend(x,z);
 const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/0x100000000;};
 const turn=next()*2*Math.PI;
 const kinkTurn=turn+(next()<.5?-1:1)*(.38+next()*2.1);
 const lean=.36+next()*.64,kink=.46+next()*.54;
 return [Math.cos(turn)*lean,Math.sin(turn)*lean,Math.cos(kinkTurn)*kink,Math.sin(kinkTurn)*kink];
}
const bendBounds=new WeakSet<T.BufferGeometry>();
export function applyIslandRanduBend(root:T.Object3D,x:number,z:number){
 const weights=islandRanduBendWeights(x,z);
 root.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.morphTargetInfluences?.length!==4)return;
  const g=o.geometry as T.BufferGeometry;
  if(!bendBounds.has(g)){
   // Three's default bounds don't account for negative morph weights.
   // Use the base mesh (including any lake root fitting) plus the worst shear.
   const box=new T.Box3().setFromBufferAttribute(g.getAttribute('position') as T.BufferAttribute);
   box.min.x-=.431;box.min.z-=.431;box.max.x+=.431;box.max.z+=.431;
   g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new T.Sphere());
   bendBounds.add(g);
  }
  for(let i=0;i<4;i++)o.morphTargetInfluences[i]=weights[i];
 });
 return weights;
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
