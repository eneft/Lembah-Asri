import * as THREE from 'three';
import {validateGameRelease,studioCopySource,type GameRelease,type ReleaseClip} from './studioReleaseData.ts';
import {copyStudioSlot,type StudioSlot} from './masterplanStudioSlots.ts';
import {studioSolid} from './masterplanStudioCollision.ts';

// Public reads require no sign-in. Writes happen only in the separate owner portal.
export const RELEASE_ORIGIN='https://lembah-asri-rilis.nutty-mint-8593.chatgpt.site';
export type ActiveRelease={version:string;data:GameRelease};
export async function getPublishedRelease():Promise<ActiveRelease|undefined>{
 try{
  const res=await fetch(RELEASE_ORIGIN+'/api/live',{mode:'cors',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(2400)});
  if(!res.ok)return;
  const json=await res.json();
  if(typeof json.version!=='string')return;
  return {version:json.version,data:validateGameRelease(json.data)};
 }catch{return;}
}
export function readReleaseClip(clip:ReleaseClip){return new THREE.AnimationClip(clip.name,clip.duration,clip.tracks.map(t=>new THREE.QuaternionKeyframeTrack(t.name,t.times,t.values)));}
export function serializeReleaseClip(clip:THREE.AnimationClip):ReleaseClip{
 const round=(x:number)=>Math.round(x*1e6)/1e6;
 return {name:clip.name.slice(0,100),duration:round(clip.duration),tracks:clip.tracks.map(track=>{
  const count=track.times.length;
  if(track.values.length===count*4)return {name:track.name,type:'quaternion',times:Array.from(track.times,round),values:Array.from(track.values,round)};
  // Cubic spline buffers cannot travel as plain quaternion JSON.
  const sample=track.createInterpolant(),n=Math.min(1200,Math.ceil(clip.duration*30)),times:number[]=[],values:number[]=[];
  for(let i=0;i<=n;i++){const t=i*clip.duration/n;times.push(round(t));values.push(...Array.from(sample.evaluate(t),round));}
  return {name:track.name,type:'quaternion',times,values};
 })};
}
export function applyReleasedObjects(slots:StudioSlot[],surface:(x:number,z:number)=>number,data:GameRelease,scene?:THREE.Scene,markCaster?:(root:THREE.Object3D)=>void){
 const sourceById=new Map(slots.map(s=>[s.id,s]));
 const copies=scene?Object.entries(data.objects).flatMap(([id,entry])=>{
  const key=studioCopySource(id),source=key&&sourceById.get(key);
  if(!source||entry.deleted)return [];
  const copy=copyStudioSlot(id,source);scene.add(copy.anchor);markCaster?.(copy.anchor);return [copy];
 }):[];
 const settles=new Set<()=>void>();
 const specs=[...slots,...copies].flatMap(slot=>{
  const a=slot.anchor,p=data.objects[slot.id];
  if(p){
   const offset=a.position.y-surface(a.position.x,a.position.z);
   a.position.set(p.x,surface(p.x,p.z)+offset+(p.y??0),p.z);a.rotation.y=THREE.MathUtils.degToRad(p.yaw);a.scale.setScalar(p.scale);
   a.visible=!p.deleted;slot.preview?.(a.visible);
   if(slot.settle)settles.add(slot.settle);
  }
  if(!a.visible)return [];
  const spec=studioSolid(slot.id,{x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.rotation.y,scale:a.scale.x},undefined,slot.footprint,slot.trunk);
  return spec?[spec]:[];
 });
 for(const f of settles)f();
 return specs;
}
export function openReleasePortal(data:GameRelease,version:string|undefined,onStatus:(note:string,version?:string)=>void){
 const payload=validateGameRelease(data);
 const tab=window.open(RELEASE_ORIGIN+'/studio-release','lembahAsriRelease');
 if(!tab)throw Error('Izinkan pop-up untuk membuka konfirmasi rilis.');
 const cancel=()=>{window.removeEventListener('message',listen);window.clearTimeout(timer);};
 const listen=(e:MessageEvent)=>{
  if(e.origin!==RELEASE_ORIGIN||e.source!==tab)return;
  if(e.data?.type==='la-ready')tab.postMessage({type:'la-draft',data:payload,version:version??'base'},RELEASE_ORIGIN);
  if(e.data?.type==='la-published'&&typeof e.data.version==='string'){cancel();onStatus('Rilis terbit. Buka ulang game utama untuk memuat versi baru.',e.data.version);}
 };
 const timer=window.setTimeout(cancel,5*60*1000);
 window.addEventListener('message',listen);
 onStatus('Konfirmasi rilis dibuka. Kalau baru login, klik Publish dari Studio sekali lagi.');
}
