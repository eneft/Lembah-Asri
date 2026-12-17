import * as T from 'three';
import {RELEASE_ORIGIN} from './studioReleaseClient.ts';
import {studioPublishedModels,createStudioPropSlot,fitStudioModel,type ModelKit} from './studioModelKit.ts';
import {copyStudioSlot,showStudioSlotMaterial,type StudioSlot} from './masterplanStudioSlots.ts';
import {studioSolid,type StudioSolid} from './masterplanStudioCollision.ts';
import {islandStudioCopySource} from './studioMaps.ts';
import {STUDIO_GLB_SCALE_LIMIT,STUDIO_HASH,STUDIO_SCALE_LIMIT,studioPropId} from './studioAssetData.ts';
import {isStudioMaterialMode,validateTerrainPaint,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import type {StudioMaterialMode} from './studioMaterial.ts';

export const ISLAND_PUBLIC_RELEASE='konsep-lama-published-draft-v1';
export type IslandPublicObject={x:number;y?:number;z:number;yaw:number;scale:number;deleted?:boolean;label?:string;model?:string;height?:number;clip?:string;materialMode?:StudioMaterialMode};
export type IslandPublicRelease={version:string;changedAt?:string|null;data:{schema:1;terrain?:ReleaseTerrainPaint|null;grass3d?:ReleaseTerrainPaint|null;palette?:ReleaseTerrainPaint|null;riverPaint?:ReleaseTerrainPaint|null;objects:Record<string,IslandPublicObject>}};
const getModel=studioPublishedModels(RELEASE_ORIGIN,'/api/konsep-lama-live/model/');
export async function getIslandPublicRelease():Promise<IslandPublicRelease|undefined>{
 try{
  const r=await fetch(RELEASE_ORIGIN+'/api/konsep-lama-live',{credentials:'omit',mode:'cors',cache:'no-store',signal:AbortSignal.timeout(3200)});
  if(!r.ok)return undefined;
  const result=await r.json() as IslandPublicRelease;
  if(!/^[0-9a-f-]{36}$/.test(result.version)||result.data?.schema!==1||!result.data.objects||Array.isArray(result.data.objects))return undefined;
  if(result.data.terrain!=null)result.data.terrain=validateTerrainPaint(result.data.terrain);
  if(result.data.grass3d!=null){try{result.data.grass3d=validateTerrainPaint(result.data.grass3d);}catch{delete result.data.grass3d;}}
  for(const key of ['palette','riverPaint'] as const)if(result.data[key]!=null){
   try{result.data[key]=validateTerrainPaint(result.data[key]);}catch{delete result.data[key];}
  }
  return result;
 }catch{return undefined;}
}
type Decoded=Awaited<ReturnType<typeof getModel>>;
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
export async function applyIslandPublicRelease(scene:T.Scene,slots:readonly StudioSlot[],objects:Record<string,IslandPublicObject>,surface:(x:number,z:number)=>number,bounds:Bounds,loadModel:(hash:string)=>Promise<Decoded>=getModel){
 const base=new Map(slots.map(s=>[s.id,s]));
 const extra:StudioSlot[]=[],kits=new Map<string,ModelKit>(),changed=new Set<string>(),mixers:T.AnimationMixer[]=[];
 let skipped=0;
 // Copy every source from the authored pose before applying the live edits.
 const plans=await Promise.all(Object.entries(objects).map(async ([id,p])=>{
  if(!p||![p.x,p.y??0,p.z,p.yaw,p.scale].every(Number.isFinite))return undefined;
  let s=base.get(id);
  const src=islandStudioCopySource(id),original=src?base.get(src):undefined;
  if(!s&&p.deleted)return null;
  if(!s&&original)s=copyStudioSlot(id,original);
  if(!s&&studioPropId(id)&&p.model)s=createStudioPropSlot(id,p.height??1,p.label);
  if(!s)return undefined;
  if(s.essential&&p.deleted||s.fixedSpan&&!s.movableSpan)return null;
  try{
   const mode=isStudioMaterialMode(p.materialMode)?p.materialMode:undefined;
   const kit=p.model&&!p.deleted&&STUDIO_HASH.test(p.model)?fitStudioModel(await loadModel(p.model),s,mode):undefined;
   if(p.model&&!p.deleted&&!kit)return undefined;
   return {s,p,kit,mode,offset:original?original.anchor.position.y-surface(original.anchor.position.x,original.anchor.position.z):
    base.has(id)?s.anchor.position.y-surface(s.anchor.position.x,s.anchor.position.z):0};
  }catch{return undefined;}
 }));
 for(const plan of plans){
  if(!plan){if(plan===undefined)skipped++;continue;}
  const {s,p,kit,mode,offset}=plan;
  const a=s.anchor,id=s.id;
  if(!base.has(id)){extra.push(s);scene.add(a);}
  if(p.deleted){a.visible=false;s.preview?.(false);changed.add(id);continue;}
  const x=T.MathUtils.clamp(p.x,bounds.minX,bounds.maxX),z=T.MathUtils.clamp(p.z,bounds.minZ,bounds.maxZ);
  a.position.set(x,surface(x,z)+offset+T.MathUtils.clamp(p.y??0,-30,30),z);
  a.rotation.y=T.MathUtils.degToRad(p.yaw);a.scale.setScalar(T.MathUtils.clamp(p.scale,.1,kit?STUDIO_GLB_SCALE_LIMIT:STUDIO_SCALE_LIMIT));
  if(p.label)a.name=p.label;
  if(kit){
   a.clear();a.add(kit.pivot);kits.set(id,kit);
   const clip=kit.clips.find(c=>c.name===p.clip);
   if(clip){const mixer=new T.AnimationMixer(kit.root);mixer.clipAction(clip).play();mixers.push(mixer);}
  }
  showStudioSlotMaterial(s,true,!!kit,mode);
  changed.add(id);
 }
 const solids:StudioSolid[]=[];
 for(const s of [...slots,...extra]){
  const a=s.anchor;if(!a.visible)continue;
  const kit=kits.get(s.id);
  if(s.authoredSolids&&!kit)solids.push(...s.authoredSolids(s.id,a));
  else{
   const solid=studioSolid(s.id,{x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.rotation.y,scale:a.scale.x},kit?.footprint,s.footprint,s.trunk);
   if(solid)solids.push(solid);
  }
 }
 return {changed:changed.size,skipped,solids,update:(dt:number)=>{for(const m of mixers)m.update(dt);}};
}
