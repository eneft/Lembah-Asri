import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bindStudioPlayerClip,PLAYER_CLIP_LABELS,readPlayerClips} from '../src/world/studioPlayerClips.ts';
import {createStudioFarmPlayback} from '../src/world/studioFarmPlayback.ts';
const model=new THREE.Group();
for(const name of ['Hips','Spine','LeftArm']){const b=new THREE.Bone();b.name='mixamorig'+name;model.add(b);}
const quat=(name)=>new THREE.QuaternionKeyframeTrack(name+'.quaternion',[0,1],[0,0,0,1,0,0,.707,.707]);
const animation=new THREE.AnimationClip('Siram Uji',1,[
 quat('mixamorig:Hips'),quat('mixamorig:Spine'),quat('mixamorig:LeftArm'),
 new THREE.VectorKeyframeTrack('mixamorig:Hips.position',[0,1],[0,0,0,5,2,0])
]);
test('farming actions have separate slots and same rig rotations can bind without root motion',async()=>{
 assert.deepEqual(Object.keys(PLAYER_CLIP_LABELS),['idle','walk','run','jump','hoe','water','sow','harvest']);
 const json=await readPlayerClips(new File([JSON.stringify(animation.toJSON())],'siram.json'));
 const bound=bindStudioPlayerClip(json[0],model);
 assert.equal(bound.name,'Siram Uji');
 assert.deepEqual(bound.tracks.map(t=>t.name),['mixamorigHips.quaternion','mixamorigSpine.quaternion','mixamorigLeftArm.quaternion']);
 assert.throws(()=>bindStudioPlayerClip(new THREE.AnimationClip('Wrong rig',1,[quat('Other')]),model),/Rig klip tidak cocok/);
 assert.throws(()=>bindStudioPlayerClip(new THREE.AnimationClip('Broken',NaN,[quat('Spine')]),model),/Klip tidak valid/);
});
test('one-shot previews play on the player rig, hit once, blend and release',()=>{
 const mix=new THREE.AnimationMixer(model),testClip=bindStudioPlayerClip(animation,model);
 const playback=createStudioFarmPlayback(mix);
 let hit=0,recover=0;
 assert.equal(playback.start('water',testClip,undefined,()=>hit++),true);
 assert.equal(playback.start('sow',testClip),false);
 mix.update(.29);playback.advance(.29,()=>recover++);
 assert.notEqual(model.getObjectByName('mixamorigLeftArm').quaternion.z,0);
 playback.advance(.30,()=>recover++);
 assert.deepEqual([hit,recover],[1,0]);playback.advance(.35,()=>recover++);playback.advance(.30,()=>recover++);
 assert.deepEqual([hit,recover,playback.slot],[1,1,undefined]);
 playback.start('hoe',testClip,undefined,()=>hit++);playback.cancel();playback.advance(5,()=>recover++);
 assert.equal(hit,1);
});
