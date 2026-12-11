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
  assert.ok(highest>.057);
 }
});

test('the actual 26-bone cat rig follows four phases with measured stance hold and hind lift',async()=>{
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
 const feet=[['rearFoot.R_01',0,true],['frontLeg.R_03',.22,false],['rearFoot.L_01',.50,true],['frontLeg.L_03',.72,false]]
   .map(([name,offset,rear])=>({bone:bones.find(b=>b.name===name),offset,rear,lift:0,maxSlip:0}));
 feet.forEach(f=>{f.rest=f.bone.getWorldPosition(new THREE.Vector3());});
 const gait=createCatGait(model);assert.ok(gait);
 for(let i=0;i<=150;i++){
  const d=CAT_STEP_CYCLE*i/150;
  mover.position.set(d*Math.sin(.73),0,d*Math.cos(.73));gait.update(d,1,()=>0);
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
 assert.ok(peak>=.37&&peak<=.38);
 assert.ok(travelled>=1.5-1e-7&&travelled<=1.5);
 assert.ok(beforeArrival<.17,'slows before the waypoint');
});
