import * as T from 'three';
import {MeshoptSimplifier} from 'meshoptimizer';
import {renderFrontTreeFromBelow,thickenFrontTreeCanopy} from './frontTreeCanopy.ts';
type Indices={near:T.BufferAttribute;far:T.BufferAttribute;originalCount:number};

export async function prepareIslandCourtyardTree(source:T.Group){
 renderFrontTreeFromBelow(source);
 let base:T.Mesh|undefined;
 source.traverse(o=>{if(o instanceof T.Mesh&&!base)base=o;});
 if(!base)return;
 const geo=base.geometry as T.BufferGeometry;
 const position=geo.getAttribute('position'),uv=geo.getAttribute('uv'),index=geo.getIndex();
 let reduced:Indices|undefined;
 if(position?.array instanceof Float32Array&&uv?.array instanceof Float32Array&&index&&MeshoptSimplifier.supported){
  try{
   await MeshoptSimplifier.ready;
   const sourceIndices=Uint32Array.from(index.array);
   const make=(ratio:number)=>{
    // Optimize texture coordinates too; both LODs still use the user's original UV atlas.
    const [indices]=MeshoptSimplifier.simplifyWithAttributes(sourceIndices,position.array as Float32Array,3,uv.array as Float32Array,2,[.2,.2],null,
     Math.floor(sourceIndices.length*ratio/3)*3,.035,['Prune']);
    return position.count<65536?new T.BufferAttribute(Uint16Array.from(indices),1):new T.BufferAttribute(indices,1);
   };
   reduced={near:make(.45),far:make(.21),originalCount:index.count};
  }catch(e){console.warn('Penyederhanaan pohon tidak tersedia; pakai geometri asli.',e);}
 }
 // Bake the same layered crown as Map Baru once; only the nearest trees show it.
 if(typeof document!=='undefined')thickenFrontTreeCanopy(source);
 source.traverse(o=>{if(o.userData.frontTreeFoliageLayer){o.visible=false;o.castShadow=false;}});
 return reduced;
}
type Entry={root:T.Object3D;layers:T.Object3D[];meshes:{mesh:T.Mesh;full:T.BufferGeometry;near:T.BufferGeometry;far:T.BufferGeometry}[];distance:number;lod:number};
export function createIslandCourtyardBatch(reduced?:Indices){
 const entries:Entry[]=[],cache=new WeakMap<T.BufferGeometry,{near:T.BufferGeometry;far:T.BufferGeometry}>();
 const position=new T.Vector3();
 function variants(g:T.BufferGeometry){
  if(!reduced||g.getIndex()?.count!==reduced.originalCount)return {near:g,far:g};
  const cached=cache.get(g);if(cached)return cached;
  const clone=(index:T.BufferAttribute)=>{
   // Use the same vertices and normals, even where lake roots were fitted to the slope.
   const out=new T.BufferGeometry();
   for(const [k,v] of Object.entries(g.attributes))out.setAttribute(k,v);
   out.setIndex(index);out.boundingBox=g.boundingBox?.clone()??null;out.boundingSphere=g.boundingSphere?.clone()??null;
   return out;
  };
  const result={near:clone(reduced.near),far:clone(reduced.far)};cache.set(g,result);return result;
 }
 return {add(root:T.Object3D){
   const e:Entry={root,layers:[],meshes:[],distance:Infinity,lod:-1};
   root.traverse(o=>{if(!(o instanceof T.Mesh))return;
    if(o.userData.frontTreeFoliageLayer){e.layers.push(o);o.visible=false;o.castShadow=false;}
    else{const full=o.geometry as T.BufferGeometry;e.meshes.push({mesh:o,full,...variants(full)});}
   });
   entries.push(e);
  },
  get count(){return entries.length;},
  update(camera:T.Camera){
   for(const e of entries)e.distance=e.root.getWorldPosition(position).distanceToSquared(camera.position);
   const nearest=entries.filter(e=>e.root.parent&&e.root.visible&&e.root.parent.visible&&e.distance<22**2).sort((a,b)=>a.distance-b.distance).slice(0,2);
   for(const e of entries){
    const lod=nearest.includes(e)?0:e.distance<(e.lod===1?39:35)**2?1:2;
    if(lod===e.lod)continue;
    e.lod=lod;
    for(const m of e.meshes)m.mesh.geometry=lod===0?m.full:lod===1?m.near:m.far;
    for(const layer of e.layers)layer.visible=lod===0;
   }
  }};
}
