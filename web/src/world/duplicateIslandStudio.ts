import {ISLAND_CLINIC,ISLAND_HEAD_HOUSE} from './duplicateIslandPlazaLayout.ts';
import * as T from 'three';
import type {StudioSlot} from './masterplanStudioSlots.ts';
import type {StudioSolid} from './masterplanStudioCollision.ts';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import type {HitBox} from './duplicateConceptDressing.ts';

export type IslandShape={type:string;center:number[];halfExtents?:number[];radius?:number;height?:number;rotation?:number[]};

export function islandSlotName(p:DuplicatePlacement){
 return {Rumah_Limasan:'Rumah utama',Jembatan_Bambu:'Jembatan bambu',Jalan_Tanah:'Jalan tanah'}[p.asset]??p.asset.replaceAll('_',' ');
}

// The authored raw shapes and holder share the same local scale and pivot,
// including the tilted surfaces used by the house stairs and bridge.
export function islandSlotSolids(id:string,anchor:T.Group,scale:readonly [number,number,number],shapes:readonly IslandShape[]):StudioSolid[]{
 const q=anchor.quaternion,point=new T.Vector3(),shapeQ=new T.Quaternion();
 const sx=scale[0]*anchor.scale.x,sy=scale[1]*anchor.scale.y,sz=scale[2]*anchor.scale.z;
 return shapes.map((shape,i)=>{
  point.set(shape.center[0]*sx,shape.center[1]*sy,shape.center[2]*sz).applyQuaternion(q).add(anchor.position);
  const b=shape.halfExtents,cylinder=shape.type==='cylinder';
  const halfX=cylinder?shape.radius!*sx:b![0]*sx,halfY=cylinder?shape.height!*sy/2:b![1]*sy,halfZ=cylinder?halfX:b![2]*sz;
  shapeQ.copy(q);if(shape.rotation)shapeQ.multiply(new T.Quaternion().fromArray(shape.rotation));
  return {id:id+'#'+i,x:point.x,y:point.y,z:point.z,yaw:anchor.rotation.y,halfX,halfY,halfZ,cylinder,rotation:shapeQ.toArray()};
 });
}

function makeAnchor(visual:T.Object3D){
 const anchor=new T.Group(),parent=visual.parent;
 anchor.name='Studio '+visual.name;anchor.position.copy(visual.position);anchor.rotation.y=visual.rotation.y;
 visual.position.set(0,0,0);visual.rotation.y=0;
 parent?.add(anchor);anchor.add(visual);
 return anchor;
}

export function createIslandPlacementSlot(visual:T.Group,p:DuplicatePlacement,id:string,shapes:readonly IslandShape[]):StudioSlot{
 const span=p.asset==='Jembatan_Bambu',house=p.asset==='Rumah_Limasan';
 const scale=[p.scale*p.sx,p.scale,p.scale*p.sz] as const;
 const anchor=makeAnchor(visual),box=new T.Box3().setFromObject(anchor),height=Math.max(.1,box.max.y-box.min.y);
 const group=span||house?'Struktur utama':/Pohon/.test(p.asset)?'Pohon & tanaman':/Rumah|Pagar|Gudang/.test(p.asset)?'Bangunan & pagar':'Properti';
 const label=islandSlotName(p);
 return {id,label,group,anchor,height,essential:span||house,...(span?{fixedSpan:{x:p.x,z:p.z}}:{}),authoredSolids:(key,holder)=>islandSlotSolids(key,holder,scale,shapes)};
}

export function createFishingHouseSlot(visual:T.Group,hit:HitBox,i:number):StudioSlot{
 const anchor=makeAnchor(visual),box=new T.Box3().setFromObject(anchor);
 const shape={type:'box',center:[0,hit.y,0],halfExtents:[hit.hx,hit.hy,hit.hz]};
 return {id:'old:nelayan:'+i,label:'Rumah nelayan '+(i+1),group:'Kampung Nelayan',anchor,height:box.max.y-box.min.y,
  authoredSolids:(key,holder)=>islandSlotSolids(key,holder,[1,1,1],[shape])};
}

export function createVillageHeadHouseSlot(visual:T.Group,hits:readonly HitBox[]):StudioSlot{
 const {x,z}=ISLAND_HEAD_HOUSE;
 const anchor=makeAnchor(visual),box=new T.Box3().setFromObject(anchor);
 const shapes: IslandShape[]=hits.map(h=>({type:'box',center:[h.x-x,h.y,h.z-z],halfExtents:[h.hx,h.hy,h.hz]}));
 const id='old:Rumah_Kepala_Desa:'+x.toFixed(4)+':'+z.toFixed(4)+':0';
 return {id,label:'Rumah kepala desa',group:'Pusat Kampung',anchor,height:box.max.y-box.min.y,
  authoredSolids:(key,holder)=>islandSlotSolids(key,holder,[1,1,1],shapes)};
}

export function islandStudioObjectId(p:DuplicatePlacement,seen:Map<string,number>){
 const base='old:'+p.asset+':'+p.x.toFixed(4)+':'+p.z.toFixed(4);
 const count=seen.get(base)??0;seen.set(base,count+1);
 return base+':'+count;
}

export function createVillageClinicSlot(visual:T.Group,hits:readonly HitBox[]):StudioSlot{
 const {x,z}=ISLAND_CLINIC;
 const anchor=makeAnchor(visual),box=new T.Box3().setFromObject(anchor);
 const shapes: IslandShape[]=hits.map(h=>({type:'box',center:[h.x-x,h.y,h.z-z],halfExtents:[h.hx,h.hy,h.hz]}));
 const id='old:Puskesmas_Desa:'+x.toFixed(4)+':'+z.toFixed(4)+':0';
 return {id,label:'Puskesmas Desa',group:'Pusat Kampung',anchor,height:box.max.y-box.min.y,
  authoredSolids:(key,holder)=>islandSlotSolids(key,holder,[1,1,1],shapes)};
}

export function createVillageBanyanSlot(anchor:T.Group,trunk:{type:string;center:readonly number[];radius:number;height:number}):StudioSlot{
 const id='old:Beringin_Alun_Alun:4.8000:-31.0000:0';
 const shape={...trunk,center:[...trunk.center]};
 const bounds=new T.Box3().setFromObject(anchor);
 return {id,label:'Beringin Alun-alun',group:'Pohon & tanaman',anchor,height:bounds.max.y-bounds.min.y,
  authoredSolids:(key,holder)=>islandSlotSolids(key,holder,[1,1,1],[shape])};
}
