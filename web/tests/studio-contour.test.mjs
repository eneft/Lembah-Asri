import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat/rapier.es.js';
import {TERRAIN_SCULPT_SIZE,emptyRelease,validateGameRelease} from '../src/world/studioReleaseData.ts';
import {emptyTerrainMask,packTerrainMask,readTerrainMask} from '../src/world/studioTerrainMask.ts';
import {contourWeight,stampContour,sampleContourRaw} from '../src/world/studioContourData.ts';
import {createStudioContourLayer} from '../src/world/studioContourLayer.ts';
import {createMasterplanGroundCollider} from '../src/world/masterplanGroundCollider.ts';
import {PLAN} from '../src/world/masterplanLayout.ts';

const x=-29,z=-28;
const protectedPoints=[PLAN.house,PLAN.garden,PLAN.spawn,PLAN.bridge,{x:-55,z:-26},{x:-80,z:-65}];
test('raise, lower and restore are feathered and preserve paint compatibility',()=>{
 const bits=emptyTerrainMask(TERRAIN_SCULPT_SIZE),raw=bits.slice();
 assert.ok(contourWeight(x,z)>.99);
 for(const p of protectedPoints.slice(0,4))assert.equal(contourWeight(p.x,p.z),0);
 assert.equal(stampContour(bits,raw,x,z,5,1.5,'raise'),true);
 assert.equal(stampContour(bits,raw,x,z,5,1.5,'raise'),false,'stationary overlaps do not stack in the same stroke');
 assert.ok(sampleContourRaw(bits,x,z)>25);assert.ok(sampleContourRaw(bits,x+3,z)<sampleContourRaw(bits,x,z));
 const patch=packTerrainMask(bits,TERRAIN_SCULPT_SIZE),legacy=emptyRelease();
 assert.equal(validateGameRelease(legacy).contour,undefined);
 assert.deepEqual(readTerrainMask(validateGameRelease({...legacy,contour:patch}).contour,TERRAIN_SCULPT_SIZE),bits);
 assert.equal(validateGameRelease({...legacy,contour:null}).contour,null);
 assert.throws(()=>validateGameRelease({...legacy,contour:{...patch,x:128}}));
 stampContour(bits,bits.slice(),x,z,5,1.5,'lower');assert.ok(Math.abs(sampleContourRaw(bits,x,z))<2);
 stampContour(bits,bits.slice(),x,z,5,1.5,'lower');assert.ok(sampleContourRaw(bits,x,z)<-25);
 stampContour(bits,bits.slice(),x,z,5,1,'erase');assert.ok(Math.abs(sampleContourRaw(bits,x,z))<2);
});

test('Rapier shape refresh follows both raised and lowered terrain, even over successive changes',async()=>{
 globalThis.requestAnimationFrame=()=>1;globalThis.cancelAnimationFrame=()=>{};
 await RAPIER.init();
 const {minX,maxX,minZ,maxZ}=PLAN.bounds,w=maxX-minX,h=maxZ-minZ;
 const g=new THREE.PlaneGeometry(w,h,w*2,h*2);g.rotateX(-Math.PI/2);g.translate((minX+maxX)/2,0,(minZ+maxZ)/2);
 const contour=createStudioContourLayer(g),world=new RAPIER.World({x:0,y:-9.81,z:0});
 try{
  const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed()),terrain=createMasterplanGroundCollider(RAPIER,world,fixed,g);
  world.step();
  const hit=(x,z)=>6-world.castRay(new RAPIER.Ray({x,y:6,z},{x:0,y:-1,z:0}),12,true).timeOfImpact;
  assert.ok(Math.abs(hit(x,z))<1e-5);
  const shape=(op,n)=>{for(let i=0;i<n;i++)contour.stamp(contour.snapshot(),x,z,5,1.5,op);contour.flush();terrain.refresh();};
  shape('raise',1);assert.ok(hit(x,z)>1.3);assert.ok(Math.abs(hit(x,z)-contour.deltaAt(x,z))<1e-5);
  shape('lower',2);assert.ok(hit(x,z)<-1.3);assert.ok(Math.abs(hit(x,z)-contour.deltaAt(x,z))<1e-5);
  for(let i=0;i<3;i++)contour.stamp(contour.snapshot(),x,z,2,1.5,'raise');
  contour.flush();terrain.refresh();
  const beforeSmooth=hit(x,z);
  shape('smooth',1);
  assert.ok(hit(x,z)<beforeSmooth);
  assert.ok(Math.abs(hit(x,z)-contour.deltaAt(x,z))<1e-5);
  const forced=emptyTerrainMask(TERRAIN_SCULPT_SIZE).fill(255);
  contour.replace(forced);contour.flush();terrain.refresh();
  assert.equal(hit(x,z),3);for(const p of protectedPoints.slice(0,4))assert.ok(Math.abs(hit(p.x,p.z))<1e-5);
 }finally{world.free();delete globalThis.requestAnimationFrame;delete globalThis.cancelAnimationFrame;}
});

test('smooth relaxes steep changes once per stroke and preserves protected cells',()=>{
 const bits=emptyTerrainMask(TERRAIN_SCULPT_SIZE);
 stampContour(bits,bits.slice(),x,z,2,1.5,'raise');
 stampContour(bits,bits.slice(),x,z,2,1.5,'raise');
 const peak=sampleContourRaw(bits,x,z),before=bits.slice();
 assert.ok(peak>50);
 assert.equal(stampContour(bits,before,x,z,6,1.5,'smooth'),true);
 assert.equal(stampContour(bits,before,x,z,6,1.5,'smooth'),false);
 const smoothPeak=sampleContourRaw(bits,x,z);
 assert.ok(smoothPeak<peak&&smoothPeak>0);
 assert.ok(sampleContourRaw(bits,x+2,z)>sampleContourRaw(before,x+2,z),'nearby dips gain elevation');
 for(const p of protectedPoints.slice(0,4)){
  stampContour(bits,bits.slice(),p.x,p.z,9,1.5,'smooth');
  assert.equal(sampleContourRaw(bits,p.x,p.z),0);
 }
});
