import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {readFile} from 'node:fs/promises';
import {CAT_STEP_CYCLE,catStep,createCatGait} from '../src/world/masterplanCatGait.ts';

test('each rear-paw stride holds its position on the ground, lifts and recovers in the air',()=>{
 for(const offset of [0,.5]){
  let prev,highest=0;
  for(let i=0;i<=120;i++){
   const travel=i/120*CAT_STEP_CYCLE;
   const step=catStep(travel,offset,true),z=travel+step.offset;
   if(step.planted&&prev?.planted&&Math.abs(z-prev.z)<.20)assert.ok(Math.abs(z-prev.z)<1e-9);
   highest=Math.max(highest,step.lift);
   prev={planted:step.planted,z};
  }
  assert.ok(highest>.073);
 }
});

test('the actual 28-bone cat rig follows four phases with measured stance hold and hind lift',async()=>{
 const glb=await readFile(new URL('../public/models/environment/kucing_npc.glb',import.meta.url));
 const parsed=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 const mover=new THREE.Group(),model=new THREE.Group(),bones=parsed.nodes.map(n=>{
  const b=new THREE.Bone();b.name=n.name??'';
  if(n.translation)b.position.fromArray(n.translation);
  if(n.rotation)b.quaternion.fromArray(n.rotation);
  if(n.scale)b.scale.fromArray(n.scale);
  return b;
 });
 parsed.nodes.forEach((n,i)=>n.children?.forEach(child=>bones[i].add(bones[child])));
 model.add(bones[parsed.skins[0].skeleton]);mover.add(model);model.scale.setScalar(.74);
 mover.rotation.y=.73;mover.updateMatrixWorld(true);
 const feet=[['rearSole.R_01',0,true],['frontLeg.R_03',.25,false],['rearSole.L_01',.50,true],['frontLeg.L_03',.75,false]]
   .map(([name,offset,rear])=>({bone:bones.find(b=>b.name===name),offset,rear,lift:0,maxSlip:0}));
 feet.forEach(f=>{f.rest=f.bone.getWorldPosition(new THREE.Vector3());});
 const gait=createCatGait(model);assert.ok(gait);
 const hips=bones.filter(b=>/^rearLeg\.[RL]_01$/.test(b.name));assert.equal(hips.length,2);
 const hipY=hips.map(h=>h.getWorldPosition(new THREE.Vector3()).y);
 assert.ok(catStep(0,0,true).offset-catStep(CAT_STEP_CYCLE*.649,0,true).offset>.175,
  'hind step should reach at least 17.5 cm through stance');
 for(let i=0;i<=150;i++){
  const d=CAT_STEP_CYCLE*i/150;
  mover.position.set(d*Math.sin(.73),0,d*Math.cos(.73));gait.update(d,1,()=>0);
  hips.forEach((h,k)=>assert.ok(h.getWorldPosition(new THREE.Vector3()).y>=hipY[k]-.018,
   'hindquarters stay near rest height through the cycle'));
  for(const f of feet){
   const at=f.bone.getWorldPosition(new THREE.Vector3()),step=catStep(d,f.offset,f.rear);
   assert.ok(at.toArray().every(Number.isFinite));
   if(f.last&&step.planted&&f.last.planted)f.maxSlip=Math.max(f.maxSlip,Math.abs(at.x-f.last.x),Math.abs(at.z-f.last.z));
   if(step.planted)assert.ok(Math.abs(at.y-f.rest.y)<.014);
   else f.lift=Math.max(f.lift,at.y-f.rest.y);
   f.last={x:at.x,z:at.z,planted:step.planted};
  }
 }
 for(const f of feet){
  assert.ok(f.lift>(f.rear?.052:.042),f.bone.name+' lift '+f.lift);
  assert.ok(f.maxSlip<.0025,f.bone.name+' slip '+f.maxSlip);
 }
 gait.update(0,0,()=>0);assert.ok(Math.abs(model.position.y)<1e-8);
});

test('relaxed patrol accelerates gently, slows before arrival, and waits for a tight turn',async()=>{
 const {CAT_WALK_SPEED,catPatrolMotion}=await import('../src/world/masterplanCatGait.ts');
 assert.ok(CAT_WALK_SPEED/CAT_STEP_CYCLE<1.4,'less than 1.4 gait cycles per second');
 const dt=1/60;
 const turn=catPatrolMotion(0,1,Math.PI/2,dt);
 assert.ok(turn.yaw>0&&turn.yaw<.046);
 assert.equal(turn.stride,0);
 let travelled=0,speed=0,peak=0,beforeArrival;
 for(let i=0;i<600&&travelled<1.5-1e-7;i++){
  const gap=1.5-travelled,motion=catPatrolMotion(speed,gap,0,dt);
  assert.ok(motion.speed-speed<=.58*dt+1e-9,'no sudden acceleration');
  assert.ok(speed-motion.speed<=.76*dt+1e-9,'no abrupt braking');
  travelled+=motion.stride;speed=motion.speed;peak=Math.max(speed,peak);
  beforeArrival=speed;
 }
 assert.ok(peak>=.31&&peak<=.315);
 assert.ok(travelled>=1.5-1e-7&&travelled<=1.5);
 assert.ok(beforeArrival<.17,'slows before the waypoint');
});

test('rendered hind pads hold on a slope and actually clear the ground',async()=>{
 // Load the shipped skin in Three.js. Omit image loading in the Node-only fixture;
 // do not substitute a generic skeleton or measure only joint pivots.
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const file=await readFile(new URL('../public/models/environment/kucing_npc.glb',import.meta.url));
 const size=file.readUInt32LE(12),j=JSON.parse(file.toString('utf8',20,20+size));
 delete j.images;delete j.textures;delete j.samplers;delete j.materials;
 for(const m of j.meshes)for(const p of m.primitives)delete p.material;
 let json=Buffer.from(JSON.stringify(j));json=Buffer.concat([json,Buffer.from(' '.repeat((4-json.length%4)%4))]);
 const header=Buffer.from(file.subarray(0,20));header.writeUInt32LE(json.length,12);
 const bin=file.subarray(20+size);header.writeUInt32LE(20+json.length+bin.length,8);
 const raw=Buffer.concat([header,json,bin]);
 const {scene:model,animations}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 const mover=new THREE.Group();mover.add(model);model.scale.setScalar(.74);mover.rotation.y=.73;
 let mesh;model.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});assert.ok(mesh);
 const skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;
 const pads=[['R',0],['L',.5]].map(([side,phase])=>{
  const index=mesh.skeleton.bones.findIndex(b=>b.name==='rearSole'+side+'_01');assert.ok(index>=0);
  const vertices=[];
  for(let i=0;i<skinIndex.count;i++)if(skinIndex.getX(i)===index&&skinWeight.getX(i)>.9999)vertices.push(i);
  assert.ok(vertices.length>200);
  return {side,phase,vertices,clearance:0,slip:0,lowest:Infinity,stanceHighest:0};
 });
 const height=(x,z)=>.038*x+.062*z;
 const idle=new THREE.AnimationMixer(model);idle.clipAction(animations.find(a=>a.name==='Cat_Idle')).play();
 const gait=createCatGait(model);assert.ok(gait);
 const v=new THREE.Vector3(),mid=new THREE.Vector3();
 for(let frame=0;frame<=180;frame++){
  const d=2*CAT_STEP_CYCLE*frame/180,x=d*Math.sin(.73),z=d*Math.cos(.73);
  mover.position.set(x,height(x,z),z);
  idle.update(1/60);gait.update(d,1,height);mover.updateMatrixWorld(true);
  for(const paw of pads){
   const step=catStep(d,paw.phase,true);let low=Infinity;mid.set(0,0,0);
   for(const i of paw.vertices){mesh.localToWorld(mesh.getVertexPosition(i,v));low=Math.min(low,v.y-height(v.x,v.z));mid.add(v);}
   mid.divideScalar(paw.vertices.length);
   if(step.planted){
    paw.lowest=Math.min(paw.lowest,low);paw.stanceHighest=Math.max(paw.stanceHighest,low);
    if(paw.last)paw.slip=Math.max(paw.slip,Math.hypot(mid.x-paw.last[0],mid.z-paw.last[1]));
    paw.last=[mid.x,mid.z];
   }else{paw.clearance=Math.max(paw.clearance,low);paw.last=undefined;}
  }
 }
 for(const {side,clearance,slip,lowest,stanceHighest} of pads){
  const metrics=JSON.stringify({side,clearance,slip,lowest,stanceHighest});
  assert.ok(clearance>.063,metrics);
  assert.ok(lowest>-.008&&stanceHighest<.014,metrics);
  assert.ok(slip<.002,metrics);
 }
 console.log('Hind pad metrics',pads.map(({side,clearance,slip,lowest,stanceHighest})=>({side,clearance,slip,lowest,stanceHighest})));
});
