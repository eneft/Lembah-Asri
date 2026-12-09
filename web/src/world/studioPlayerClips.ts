import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {CharacterMotion} from './characterAnimation.ts';
import type {FarmAction} from './farmPlots.ts';

export const PLAYER_CLIP_LABELS={
 idle:'Idle / Diam',walk:'Jalan',run:'Lari',jump:'Loncat',
 hoe:'Cangkul',water:'Siram (Watering)',sow:'Tanam',harvest:'Panen',
} as const;
export type PlayerClipSlot=CharacterMotion|FarmAction;
export type PlayerClips=Partial<Record<PlayerClipSlot,THREE.AnimationClip>>;
export type PlayerClipDraft=Partial<Record<PlayerClipSlot,{file:File;index:number}>>;
export const playerClipSlots=Object.keys(PLAYER_CLIP_LABELS) as PlayerClipSlot[];
export const playerMotionSlots=['idle','walk','run','jump'] as const;
export const boneKey=(s:string)=>s.replace(/^.*:/,'').replace(/^mixamorig\d*[_-]?/i,'').toLowerCase();

export async function readPlayerClips(file:File):Promise<THREE.AnimationClip[]>{
 if(file.size>32*1024*1024)throw Error('Batas file animasi 32 MB.');
 if(/\.json$/i.test(file.name)){
  const data=JSON.parse(await file.text());
  const clips=Array.isArray(data)?data:[data];
  if(!clips.length||clips.length>64)throw Error('File tidak berisi daftar klip yang valid.');
  return clips.map(c=>THREE.AnimationClip.parse(c));
 }
 const load=new THREE.LoadingManager();
 load.setURLModifier(url=>{if(!/^(blob:|data:)/i.test(url))throw Error('Pakai file dengan aset tertanam, bukan tautan eksternal.');return url;});
 const bytes=await file.arrayBuffer();
 if(/\.glb$/i.test(file.name))return (await new GLTFLoader(load).setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes,'')).animations;
 if(/\.fbx$/i.test(file.name))return new FBXLoader(load).parse(bytes,'').animations;
 throw Error('Pilih FBX, GLB, atau JSON AnimationClip.');
}

export function bindStudioPlayerClip(clip:THREE.AnimationClip,model:THREE.Object3D){
 if(!clip||!Number.isFinite(clip.duration)||clip.duration<.1||clip.duration>60||!clip.validate())throw Error('Klip tidak valid (durasi 0,1–60 detik).');
 const bones=new Map<string,THREE.Bone>();
 model.traverse(o=>{if(o instanceof THREE.Bone)bones.set(boneKey(o.name),o);});
 const tracks=new Map<string,THREE.KeyframeTrack>();
 let boneTracks=0;
 for(const track of clip.tracks){
  // Rotate only the bound bones. Root/mesh transforms, scales and baked
  // translations must never drive game physics or change the existing rig.
  const part=/(?:^|\.)bones\[([^\]]+)\]\.quaternion$/.exec(track.name)?.[1]??/^(.+)\.quaternion$/.exec(track.name)?.[1];
  if(!part||!(track instanceof THREE.QuaternionKeyframeTrack))continue;
  boneTracks++;
  const bone=bones.get(boneKey(part.split(/[\/|]/).at(-1)!));
  if(!bone)continue;
  const copy=track.clone();copy.name=bone.name+'.quaternion';tracks.set(copy.name,copy);
 }
 if(tracks.size<3||tracks.size/boneTracks<.65)throw Error('Rig klip tidak cocok. Ekspor dari rig karakter Lembah Asri yang sama.');
 return new THREE.AnimationClip(clip.name||'Klip Studio',clip.duration,[...tracks.values()]);
}
