import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { AnimationClip, PropertyBinding } from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { relaxIdleArms } from './relax-idle-arms.mjs';

const source=new URL('../asset-sources/character-set.zip',import.meta.url);
const output=new URL('../src/world/characterSet/',import.meta.url);
const motionUpdate=new URL('../asset-sources/idle-watering-update.zip',import.meta.url);
const updateDigest='4ac9daaca2ee1410e174fa71c938817b710ad2552e21fe7c6f76dea4865ab066';
const digest=b=>createHash('sha256').update(b).digest('hex');
const names=['Idle','Walking','Running','Jump','Hoeing','Happy Idle'];
const expected='bb8c24ab19f7bd750e5c5cfc85dd23b180f3d6d1eaa5f7ba87f317a39e851a31';
function parse(bytes){return new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}

// A shared JPEG is stored once. Reconstruct every original FBX byte-for-byte
// and validate the entire set before publishing any generated asset.
export async function materializeCharacterSet(){
 if(!existsSync(source)){rmSync(output,{recursive:true,force:true});return;}
 const archive=readFileSync(source);
 if(digest(archive)!==expected)throw Error('Character set archive checksum mismatch');
 const entries=unzipSync(archive),manifest=JSON.parse(Buffer.from(entries['manifest.json']).toString('utf8')),texture=entries['albedo.jpg'];
 const models=new Map(),clips=new Map(),fbxs=new Map();
 for(const name of names){
  const rec=manifest[name],part=entries[name+'.part'];
  const bytes=Buffer.concat([part.subarray(0,rec.offset),texture,part.subarray(rec.offset)]);
  if(bytes.length!==rec.length||digest(bytes)!==rec.sha256)throw Error('Invalid original FBX: '+name);
  const model=parse(bytes),clip=model.animations[0];
  if(!clip?.tracks.length||!(clip.duration>0))throw Error('Invalid animation: '+name);
  models.set(name,model);clips.set(name,clip);fbxs.set(name,bytes);
 }
 const idle=models.get('Idle');
 let updated=false;
 if(existsSync(motionUpdate)){
  const bytes=readFileSync(motionUpdate);if(digest(bytes)!==updateDigest)throw Error('Idle/Watering update checksum mismatch');
  const update=unzipSync(bytes),manifest=JSON.parse(Buffer.from(update['manifest.json']).toString('utf8'));
  const expectedHashes={Idle:'6d0be966d8fa0844381b7f55bb3542d1cd2a98864b2dc6fe6944f320423166bc',Watering:'24e96b9290080545cd561a633a962cef8dbf664034d9e73c6340b3fca2ec4d30'};
  for(const name of ['Idle','Watering']){
   const rec=manifest[name],part=update[name+'.part'];
   const original=Buffer.concat([part.subarray(0,rec.offset),texture,part.subarray(rec.offset)]);
   if(original.length!==rec.length||digest(original)!==expectedHashes[name]||rec.sha256!==expectedHashes[name])throw Error('Invalid updated FBX: '+name);
   const model=parse(original),clip=model.animations[0];
   if(!clip?.tracks.length||!clip.validate()||Math.abs(clip.duration-(name==='Idle'?5.1:5.6))>.05)throw Error('Invalid updated clip: '+name);
   clips.set(name,clip);
  }
  updated=true;
 }
 for(const name of [...names,...(updated?['Watering']:[])])for(const track of clips.get(name).tracks){
  const binding=PropertyBinding.parseTrackName(track.name);
  if(!PropertyBinding.findNode(idle,binding.nodeName))throw Error('Missing shared-rig binding: '+name+' '+track.name);
 }
 // Two ordinary idle cycles, then Happy Idle, with brief authored-key
 // interpolation between actions. No retarget or geometry editing.
 const normal=updated?clips.get('Idle'):relaxIdleArms(idle,clips.get('Idle')),happy=clips.get('Happy Idle'),gap=.25;
 const schedule=[normal,normal,happy];
 let duration=0;for(const clip of schedule)duration+=clip.duration+gap;
 const tracks=normal.tracks.map(track=>{
  const times=[],values=[];let offset=0;
  for(const clip of schedule){
   const src=clip.tracks.find(t=>t.name===track.name)??track;
   const count=src.getValueSize();
   for(let i=0;i<src.times.length;i++){times.push(offset+src.times[i]);for(let k=0;k<count;k++)values.push(src.values[i*count+k]);}
   offset+=clip.duration+gap;
  }
  times.push(duration);
  for(let k=0;k<track.getValueSize();k++)values.push(track.values[k]);
  const result=track.clone();result.times=Float32Array.from(times);result.values=Float32Array.from(values);return result;
 });
 const idleCycle=new AnimationClip('Idle with Happy Idle',duration,tracks);
 rmSync(output,{recursive:true,force:true});mkdirSync(output,{recursive:true});
 for(const name of ['Idle','Hoeing'])writeFileSync(new URL(name+'.fbx',output),fbxs.get(name));
 writeFileSync(new URL('albedo.jpg',output),texture);
 for(const name of ['Walking','Running','Jump'])writeFileSync(new URL(name+'.json',output),JSON.stringify(AnimationClip.toJSON(clips.get(name))));
 writeFileSync(new URL('IdleCycle.json',output),JSON.stringify(AnimationClip.toJSON(idleCycle)));
 if(updated){writeFileSync(new URL('Watering.json',output),JSON.stringify(AnimationClip.toJSON(clips.get('Watering'))));console.log('Verified exact new Idle (5.1 s) and Watering (5.6 s), original mesh and atlas preserved');}
 console.log('Verified new character set',names.map(n=>n+': '+clips.get(n).duration.toFixed(3)+'s').join(', '));
}
