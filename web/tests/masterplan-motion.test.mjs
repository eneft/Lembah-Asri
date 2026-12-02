import test from 'node:test';
import assert from 'node:assert/strict';
import {jumpSweep,jumpSubsteps,MASTERPLAN_JUMP_SPEED} from '../src/world/masterplanMotion.ts';
import {JUMP_GRAVITY,JUMP_FLIGHT_SECONDS,jumpPoseTime,resolveLocomotion} from '../src/world/characterAnimation.ts';
test('bounded jump sweeps retain the original ballistic jump across low and high FPS',()=>{
 for(const frame of [1/120,1/60,1/20,.2]){
  let t=0,y=0,v=MASTERPLAN_JUMP_SPEED,peak=0;
  while(t<JUMP_FLIGHT_SECONDS-1e-10){
   const {count,dt}=jumpSubsteps(Math.min(frame,JUMP_FLIGHT_SECONDS-t));
   assert.ok(dt<=1/60+1e-9);
   for(let i=0;i<count;i++){const s=jumpSweep(v,dt);v=s.vy;y+=s.dy;peak=Math.max(peak,y);t+=dt}
  }
  assert.ok(Math.abs(y)<1e-8);assert.ok(Math.abs(peak-MASTERPLAN_JUMP_SPEED**2/(2*JUMP_GRAVITY))<.01);
 }
 assert.equal(jumpPoseTime(1,10,-1),.78);
 assert.ok(resolveLocomotion(1,0,true).speed>resolveLocomotion(1,0,false).speed);
});
