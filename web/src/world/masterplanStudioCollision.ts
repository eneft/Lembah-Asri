import {studioCopySource} from './studioReleaseData.ts';
import type RAPIER from '@dimforge/rapier3d-compat';
import type {StudioFootprint as Footprint} from './masterplanStudioSlots.ts';

export type StudioSolid={id:string;x:number;y:number;z:number;yaw:number;halfX:number;halfY:number;halfZ:number;cylinder?:boolean;rotation?:[number,number,number,number]};
const builtIn:Record<string,Footprint>={
 well:{halfX:.94,halfY:1.3,halfZ:.94},
 shed:{halfX:1.65,halfY:1.325,halfZ:1.45},
 'front-tree':{halfX:1.1,halfY:1,halfZ:1.1},
};

export function studioSolid(id:string,pose:{x:number;y:number;z:number;yaw:number;scale:number},fitted?:Footprint,custom?:Footprint,trunk=false):StudioSolid|undefined{
 const baseId=studioCopySource(id)??id;
 const base=custom??builtIn[baseId];
 if(baseId==='bridge'||baseId==='house'||(!base&&!fitted))return;
 // Trees collide at the trunk, not the canopy. Fitted replacements for
 // structures use a simple box rather than a costly arbitrary triangle mesh.
 const shape=trunk||baseId==='front-tree'?(base??fitted!):(fitted??base!);
 const halfX=shape.halfX*pose.scale,halfY=shape.halfY*pose.scale,halfZ=shape.halfZ*pose.scale;
 return {id,x:pose.x,y:pose.y+halfY,z:pose.z,yaw:pose.yaw,halfX,halfY,halfZ,...(shape.cylinder?{cylinder:true}:{})};
}

export function createStudioColliderLayer(world:RAPIER.World,ColliderDesc:typeof RAPIER.ColliderDesc){
 let layer=new Map<string,{signature:string;collider:RAPIER.Collider}>();
 return {has(collider:RAPIER.Collider){return Array.from(layer.values()).some(entry=>entry.collider.handle===collider.handle)},replace(specs:readonly StudioSolid[]){
  const next=new Map<string,{signature:string;collider:RAPIER.Collider}>();
  let changed=false;
  for(const s of specs){
   const signature=JSON.stringify(s),old=layer.get(s.id);
   if(old?.signature===signature){next.set(s.id,old);continue;}
   if(old)world.removeCollider(old.collider,true);
   const desc=s.cylinder?ColliderDesc.cylinder(s.halfY,s.halfX):ColliderDesc.cuboid(s.halfX,s.halfY,s.halfZ);
   const [x,y,z,w]=s.rotation??[0,Math.sin(s.yaw/2),0,Math.cos(s.yaw/2)];
   const collider=world.createCollider(desc.setTranslation(s.x,s.y,s.z).setRotation({x,y,z,w}));
   next.set(s.id,{signature,collider});changed=true;
  }
  for(const [id,old] of layer)if(!next.has(id)){world.removeCollider(old.collider,true);changed=true;}
  layer=next;
  // Refresh the character controller's spatial queries immediately after editing.
  if(changed)world.step();
 }};
}
