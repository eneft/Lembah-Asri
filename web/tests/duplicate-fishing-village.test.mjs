import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {CONCEPT_HOUSE} from '../src/world/duplicateConceptLayout.ts';
import {FISHING_TRAILS,FISHING_VILLAGE,islandLandContains,islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {FISHING_HOUSES,FISHING_PALMS,mountFishingVillage} from '../src/world/duplicateFishingVillage.ts';

test('fishing hamlet occupies new coast, separated from home by meadow and a continuous path',()=>{
 assert.deepEqual(islandPlacements.filter(p=>p.asset==='Rumah_Limasan').map(({x,z})=>({x,z})),[CONCEPT_HOUSE]);
 assert.ok(islandLandContains(-7.5,36),'old coast near the home has become land');
 assert.ok(FISHING_HOUSES.every(p=>islandLandContains(p.x,p.z)&&Math.hypot(p.x-CONCEPT_HOUSE.x,p.z-CONCEPT_HOUSE.z)>28));
 for(const path of FISHING_TRAILS)for(let i=1;i<path.points.length;i++){
  const [ax,az]=path.points[i-1],[bx,bz]=path.points[i];
  for(let j=0;j<20;j++){
   const t=j/20;assert.ok(islandLandContains(ax+(bx-ax)*t,az+(bz-az)*t),`broken connecting path ${i}/${j}`);
  }
 }
 assert.ok(!islandLandContains(FISHING_VILLAGE.x,FISHING_VILLAGE.endZ));
});
test('palm-lined hamlet has working-shore props and a consistent pier collider',()=>{
 const scene=new T.Scene(),hits=mountFishingVillage(scene),village=scene.getObjectByName('Kampung Nelayan Pesisir Barat');
 assert.ok(village);
 assert.equal(village.children.filter(x=>x.name.startsWith('Perahu cadik kampung')).length,2);
 assert.ok(village.getObjectByName('Jaring jemur'));
 assert.ok(village.getObjectByName('Daun kelapa kampung pesisir').geometry.getAttribute('position').count>5000);
 assert.ok(FISHING_PALMS.length>=16);
 assert.ok(FISHING_PALMS.every(([x,z])=>islandLandContains(x,z)));
 assert.equal(village.children.reduce((n,x)=>n+Number(x.children.some(y=>y.name.startsWith('Rumah panggung nelayan'))),0),4);
 const pier=hits.find(h=>h.x===FISHING_VILLAGE.x&&h.hz>3);
 assert.ok(pier&&pier.z+pier.hz>=FISHING_VILLAGE.endZ-.02);
});
