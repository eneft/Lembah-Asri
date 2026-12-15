import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {roundedIslandStone,roundedIslandKitGeometry} from '../src/world/duplicateIslandRoundedStones.ts';
import {islandFallStoneShape} from '../src/world/duplicateIslandFallStones.ts';
import {mountIslandWatershed} from '../src/world/duplicateIslandWater.ts';
import {mountDuplicateConceptDressing} from '../src/world/duplicateConceptDressing.ts';

test('same stone as the waterfall, with cheaper 20-triangle shapes in dense banks',()=>{
 for(let i=0;i<3;i++){
  assert.equal(roundedIslandStone(i),islandFallStoneShape[i]);
  assert.equal(roundedIslandStone(i,true).attributes.position.count/3,20);
 }
});
test('individual GLB rocks have original ground contact, sizes and fewer triangles',()=>{
 const river=roundedIslandKitGeometry('Batu_Sungai'),dry=roundedIslandKitGeometry('Batu_Darat');
 for(const [g,count,min,max] of [[river,160,-1.062,1.026],[dry,80,-.773,.791]]){
  g.computeBoundingBox();
  assert.equal(g.attributes.position.count/3,count);
  assert.ok(Math.abs(g.boundingBox.min.y)<1e-6);
  assert.ok(Math.abs(g.boundingBox.min.x-min)<1e-6&&Math.abs(g.boundingBox.max.x-max)<1e-6);
 }
});
test('lake and river banks soften without changing positions of collision boxes or waterfall geometry',()=>{
 const legacy=new T.Scene(),next=new T.Scene(),tile=new T.Texture(),ground=()=>5;
 mountIslandWatershed(legacy,true,undefined,tile,ground,false);
 mountIslandWatershed(next,true,undefined,tile,ground,true);
 const bath='Batu tepian danau dan saluran limpasan';
 assert.ok(next.getObjectByName(bath).material.customProgramCacheKey().endsWith('-soft-falls'));
 for(const m of legacy.children.filter(m=>m.name!==bath&&m.name!=='Batu di samping aliran hulu')){
  assert.deepEqual(next.getObjectByName(m.name).geometry.attributes.position.array,m.geometry.attributes.position.array,m.name);
 }
 const baseHits=mountDuplicateConceptDressing(new T.Scene(),true,false,tile);
 const geomScene=new T.Scene(),newHits=mountDuplicateConceptDressing(geomScene,true,true,tile);
 assert.deepEqual(newHits,baseHits);
 assert.ok(geomScene.getObjectByName('Batu bantaran dan jembatan Konsep Lama'));
});
