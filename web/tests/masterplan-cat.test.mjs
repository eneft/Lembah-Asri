import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {Box3,Vector3} from 'three';
import {CAT_PATROL,catCanStep} from '../src/world/masterplanCat.ts';
import {PLAN,planHeight} from '../src/world/masterplanLayout.ts';

test('bundled cat is a skinned, textured GLB with two closed animation loops',async()=>{
 const file=await readFile(new URL('../public/models/environment/kucing_npc.glb',import.meta.url));
 assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
 const size=file.readUInt32LE(12),d=JSON.parse(file.toString('utf8',20,20+size)),base=28+size;
 assert.equal(d.meshes.length,1);assert.equal(d.skins[0].joints.length,28);
 assert.notEqual(d.images[0].bufferView,undefined);
 const p=d.meshes[0].primitives[0];assert.equal(d.accessors[p.indices].count/3,5687);
 const data=(a)=>{const ac=d.accessors[a],v=d.bufferViews[ac.bufferView];return file.subarray(base+v.byteOffset,base+v.byteOffset+v.byteLength);};
 const weights=data(p.attributes.WEIGHTS_0);
 for(let i=0;i<weights.length;i+=16){
  let sum=0;
  for(let j=0;j<4;j++){const w=weights.readFloatLE(i+4*j);assert.ok(w>=0&&w<=1);sum+=w;}
  assert.ok(Math.abs(sum-1)<1e-6);
 }
 assert.deepEqual(d.animations.map(c=>c.name),['Cat_Idle','Cat_Trot']);
 for(const a of d.animations)for(const s of a.samplers){
  const output=data(s.output),stride=d.accessors[s.output].type==='VEC4'?16:12;
  assert.deepEqual(output.subarray(0,stride),output.subarray(-stride));
 }
});

test('the patrol starts on dry courtyard terrain without blocking the spawn',()=>{
 const house=new Box3(new Vector3(PLAN.house.x-7,-1,PLAN.house.z-7),new Vector3(PLAN.house.x+7,8,PLAN.house.z+7));
 for(const [x,z] of CAT_PATROL){
  assert.ok(Math.hypot(x-PLAN.spawn.x,z-PLAN.spawn.z)>2);
  assert.ok(catCanStep(x,z,planHeight(x,z),[],house));
  const ob={id:'fence',x,z,y:planHeight(x,z)+.5,yaw:Math.PI/3,halfX:.10,halfY:.8,halfZ:.95};
  assert.equal(catCanStep(x,z,planHeight(x,z),[ob],house),false);
 }
 assert.equal(catCanStep(PLAN.house.x,PLAN.house.z,0,[],house),false);
});

test('an older Studio paint keeps its albedo without replacing the new skeleton',async()=>{
 const {paintCatRig}=await import('../src/world/masterplanCat.ts');
 const {SkinnedMesh,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial,Texture,Bone,Skeleton}=await import('three');
 const make=()=>new SkinnedMesh(new BufferGeometry()
  .setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3))
  .setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1],2)),new MeshStandardMaterial());
 const rig=make(),source=make(),bone=new Bone();bone.name='rearSoleR_01';rig.add(bone);rig.bind(new Skeleton([bone]));
 source.material.map=new Texture();const original=rig.material;
 assert.equal(paintCatRig(rig,source),true);
 assert.equal(rig.material.map,source.material.map);
 assert.equal(original.map,null);
 assert.equal(rig.skeleton.bones[0],bone);
 source.geometry.attributes.uv.setX(0,.2);
 assert.equal(paintCatRig(rig,source),false);
});
