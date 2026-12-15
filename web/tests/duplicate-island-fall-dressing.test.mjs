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
test('cliff grass has anchored roots and true downward blades in a single bounded batch',()=>{
 const crests=islandGrassCrests(sample);
 assert.ok(crests.length>=25&&crests.length<=132);
 assert.ok(crests.filter(p=>Math.hypot(p.x+22.4,p.z+21.4)<10).length>=6);
 assert.ok(crests.every(p=>islandMeadowClear(p.x,p.z)&&p.drop>=.70));
 const scene=new T.Scene();
 assert.equal(mountIslandHangingGrass(scene,sample),crests.length);
 assert.equal(scene.children.length,1);
 const geo=scene.children[0].geometry,p=geo.getAttribute('position');
 let hanging=0;
 for(let i=0;i<p.count;i+=12)if(p.getY(i+1)-p.getY(i+10)>.20)hanging++;
 assert.ok(hanging>30);
 assert.ok(geo.index.count/3<=7920);
});
