import {emptyRelease,studioCopySource,type GameRelease,type ReleaseObject,type ReleaseTerrainPaint} from './studioReleaseData.ts';

export type CompareObject=ReleaseObject&{asset?:File;model?:string;clip?:string;label?:string;height?:number};
export type CompareDraft=Omit<GameRelease,'objects'>&{objects:Record<string,CompareObject>;riverPaint?:ReleaseTerrainPaint|null};
export type StudioDiff={objects:{added:string[];removed:string[];changed:string[]};terrain:boolean;riverPaint:boolean;contour:boolean;clips:string[]};

export const isCustomStudioProp=(id:string)=>/^prop:[0-9a-f]{16}$/.test(id);

// Ignore defaults that the public schema writes explicitly and that Studio omits.
function layout(entry:CompareObject){
 const {x,y=0,z,yaw,scale,model='',clip='',label='',height,materialMode}=entry;
 return [x,y,z,yaw,scale,model,clip,label,height,materialMode];
}
function roundValues(values:number[]){return values.map(v=>Math.round(v*1e6)/1e6);}
function canonicalClip(clip:NonNullable<GameRelease['clips'][keyof GameRelease['clips']]>){
 return [clip.name,Math.round(clip.duration*1e6)/1e6,clip.tracks.map(t=>[t.name,roundValues(t.times),roundValues(t.values)]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))];
}
export function diffStudioDraft(draft:CompareDraft,live:CompareDraft=emptyRelease(),defaults:Record<string,CompareObject>={}):StudioDiff{
 const objects:StudioDiff['objects']={added:[],removed:[],changed:[]};
 for(const id of new Set([...Object.keys(draft.objects),...Object.keys(live.objects)])){
  if(id==='actor')continue;
  const fallback=(studioCopySource(id)||isCustomStudioProp(id))?undefined:defaults[id];
  const active=(p:CompareObject|undefined)=>p&&!p.deleted?p:undefined;
  const a=active(draft.objects[id]??fallback),b=active(live.objects[id]??fallback);
  if(a&&!b)objects.added.push(id);
  else if(!a&&b)objects.removed.push(id);
  else if(a&&b&&(a.asset||JSON.stringify(layout(a))!==JSON.stringify(layout(b))))objects.changed.push(id);
 }
 const mask=(p:GameRelease['terrain'])=>p==null?'':[p.x,p.z,p.w,p.h,p.pixels].join(':');
 const clips=Array.from(new Set([...Object.keys(draft.clips),...Object.keys(live.clips)])).filter(id=>{
  const k=id as keyof GameRelease['clips'],a=draft.clips[k],b=live.clips[k];
  return a&&b?JSON.stringify(canonicalClip(a))!==JSON.stringify(canonicalClip(b)):a!==b;
 });
 return {objects,terrain:mask(draft.terrain)!==mask(live.terrain),riverPaint:mask(draft.riverPaint)!==mask(live.riverPaint),contour:mask(draft.contour)!==mask(live.contour),clips};
}
