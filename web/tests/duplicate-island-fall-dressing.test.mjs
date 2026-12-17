import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {islandFallStoneShape,islandFallStoneSites} from '../src/world/duplicateIslandFallStones.ts';
import {islandGrassCrests,mountIslandHangingGrass} from '../src/world/duplicateIslandHangingGrass.ts';
import {islandMeadowClear} from '../src/world/duplicateIslandMeadow.ts';
import {watershedGeometry,mountIslandWatershed} from '../src/world/duplicateIslandWater.ts';
import {nearestHeadwater} from '../src/world/duplicateIslandWatershed.ts';
const g=islandHillGeometry(),sample=sampleIslandHill(g);
test('soft low-poly boulders sit on the sampled cliff and leave the cascade and plunge pool clear',()=>{
 const spots=islandFallStoneSites(sample);
 assert.ok(spots.length>=11&&spots.length<=15);
 assert.ok(spots.every(p=>p.z< -20.85||p.z> -19.42));
 const tris=islandFallStoneShape.reduce((sum,g)=>sum+g.getAttribute('position').count/3,0);
 assert.ok(tris/3*spots.length<45*36);
 for(const p of spots){
  const flow=nearestHeadwater(p.x,p.z);
  assert.ok(flow.distance-flow.width>=Math.max(p.w,p.d)*.38+.055);
  assert.ok(p.y<sample(p.x,p.z));
  assert.ok(sample(p.x,p.z)-p.y<p.h*.66);
 }
 const scene=new T.Scene(),old=watershedGeometry();
 mountIslandWatershed(scene,true,undefined,undefined,sample);
 const live=scene.getObjectByName('Hulu, air terjun, sungai dan muara timur').geometry;
 assert.deepEqual(live.attributes.position.array,old.attributes.position.array);
 assert.deepEqual(live.attributes.uv.array,old.attributes.uv.array);
});
test('cliff fringe follows the banks around the falls without entering the waterfall',()=>{
 const crests=islandGrassCrests(sample);
 assert.ok(crests.filter(p=>Math.hypot(p.x+22.4,p.z+21.4)<10).length>=65);
 assert.ok(crests.every(p=>p.drop>=.61));
 const scene=new T.Scene();
 assert.ok(mountIslandHangingGrass(scene,sample)>300);
 const xyz=scene.children[0].geometry.attributes.position;
 for(let k=0;k<xyz.count;k+=7){
  const x=xyz.getX(k+6),z=xyz.getZ(k+6);
  assert.ok(islandMeadowClear(x,z));
  if(x< -16&&z> -35.2&&z<.1){
   const flow=nearestHeadwater(x,z);
   assert.ok(flow.distance>=flow.width+.7599);
  }
 }
});
