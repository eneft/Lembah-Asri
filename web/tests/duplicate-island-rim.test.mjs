import test from 'node:test';
import assert from 'node:assert/strict';
import {hillHeight,islandLandContains,ISLAND_LAKE_TRAIL} from '../src/world/duplicateIslandLayout.ts';
import {sampleIslandHill,islandHillGeometry} from '../src/world/duplicateIsland.ts';
import {ISLAND_LAKE,lakePoint} from '../src/world/duplicateIslandLake.ts';
import {nearestHeadwater} from '../src/world/duplicateIslandWatershed.ts';

test('east lake rim has dry shoulder beyond the footpath',()=>{
 const g=islandHillGeometry(),sample=sampleIslandHill(g);
 assert.ok(islandLandContains(-8.5,-40));
 assert.ok(!islandLandContains(-5.5,-40));
 for(const x of [-15.75,-14.5,-13.5,-12.5]){
  assert.ok(sample(x,-39.5)>ISLAND_LAKE.y+.78);
  assert.ok(Math.abs(sample(x,-39.5)-sample(x-.25,-39.5))<.51);
 }
 assert.ok(sample(-12.45,-39.5)-sample(-9,-39.5)>2.0);
 assert.ok(hillHeight(7,12.8)===0);
 for(const [x,z] of ISLAND_LAKE_TRAIL)assert.ok(islandLandContains(x,z));
 for(const i of [0,1,2,3,4,5,6,7]){
  const [x,z]=lakePoint(i*.28,.86);
  assert.ok(sample(x,z)<ISLAND_LAKE.y);
 }
 g.dispose();
});

test('lake has a broad dry shoulder in all directions except its protected spillway',()=>{
 const g=islandHillGeometry(),sample=sampleIslandHill(g);
 let checked=0,outlet=0;
 for(let i=0;i<72;i++){
  const a=i*Math.PI/36;
  for(const radius of [1.13,1.185,1.235]){
   const [x,z]=lakePoint(a,radius),channel=nearestHeadwater(x,z);
   if(channel.distance<channel.width+1.55){outlet++;continue;}
   assert.ok(islandLandContains(x,z),`missing dry land at ${i*5}°`);
   assert.ok(sample(x,z)>ISLAND_LAKE.y+.50,`narrow shore at ${i*5}°, r=${radius}`);
   checked++;
  }
 }
 assert.ok(checked>198&&outlet>0);
 // Stepped-out coast stays dry around the widened western/northern arc. The
 // terrain collision surface descends gradually before meeting the sea.
 for(const d of [145,165,180,200,225,245,270,290,310]){
  const a=d*Math.PI/180;
  assert.ok(islandLandContains(...lakePoint(a,1.68)));
  for(let r=1.26;r<1.66;r+=.025){
   const A=lakePoint(a,r),B=lakePoint(a,r+.025),rise=Math.abs(sample(...A)-sample(...B));
   assert.ok(rise/Math.hypot(A[0]-B[0],A[1]-B[1])<1.92,`cliff at ${d}°`);
  }
 }
 g.dispose();
});
