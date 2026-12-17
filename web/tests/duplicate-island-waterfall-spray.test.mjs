import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ISLAND_WATER_PATH} from '../src/world/duplicateIslandWatershed.ts';
import {mountIslandWatershed,watershedGeometry} from '../src/world/duplicateIslandWater.ts';
import {waterfallSprayGeometry} from '../src/world/duplicateIslandWaterfallSpray.ts';

test('mobile reduces the fixed particle count and takes the two origins from the real water path',()=>{
 for(const [small,count] of [[false,420],[true,245]]){
  const g=waterfallSprayGeometry(small),p=g.attributes.position,s=g.attributes.spraySeed;
  assert.equal(p.count,count);
  for(let i=0;i<count;i++){
   const at=ISLAND_WATER_PATH[s.getW(i)===0?16:12];
   for(const [o,a] of [[p.getX(i),at.x],[p.getY(i),at.y],[p.getZ(i),at.z]])assert.ok(Math.abs(o-a)<1e-5);
  }
 }
});
test('whitewater is opt-in, animates with the stream, and preserves the freshwater channel geometry',()=>{
 const scene=new T.Scene(), tex=new T.Texture(), art={paint:tex,bed:tex,foam:tex};
 const tick=mountIslandWatershed(scene,true,art,undefined,undefined,false,true,false,{enabled:true});
 const water=scene.getObjectByName('Hulu, air terjun, sungai dan muara timur');
 assert.deepEqual(water.geometry.attributes.position.array,watershedGeometry().attributes.position.array);
 assert.match(water.material.fragmentShader,/roundedLip/);
 assert.match(water.material.fragmentShader,/surfaceFroth/);
 const spray=scene.getObjectByName('Percikan air terjun dan kabut tipis dari kolam');
 assert.equal(spray.material.depthWrite,false);
 assert.equal(spray.userData.masterplanRuntimeOnly,true);
 assert.equal(spray.material.uniforms.time,water.material.uniforms.time);
 tick(3.2);assert.equal(spray.material.uniforms.time.value,3.2);
 const baseline=new T.Scene();mountIslandWatershed(baseline,true,art);
 assert.equal(baseline.getObjectByName(spray.name),undefined);
 assert.doesNotMatch(baseline.getObjectByName(water.name).material.fragmentShader,/roundedLip/);
});
