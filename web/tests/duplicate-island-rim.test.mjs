import test from 'node:test';
import assert from 'node:assert/strict';
import {hillHeight,islandLandContains,ISLAND_LAKE_TRAIL} from '../src/world/duplicateIslandLayout.ts';
import {sampleIslandHill,islandHillGeometry} from '../src/world/duplicateIsland.ts';
import {ISLAND_LAKE,lakePoint} from '../src/world/duplicateIslandLake.ts';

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
