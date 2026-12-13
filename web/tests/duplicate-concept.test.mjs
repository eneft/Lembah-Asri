import test from 'node:test';
import assert from 'node:assert/strict';
import {classicPlacements,CONCEPT_BRIDGE_X,CONCEPT_SPAWN,CONCEPT_RIVER,CONCEPT_HOUSE,CONCEPT_MARKET} from '../src/world/duplicateConceptLayout.ts';
import {duplicateAssetNames,duplicatePlacements,DUPLICATE_SPAWN} from '../src/world/duplicateSceneLayout.ts';
test('concept map reuses all thirty GLBs without changing the original trial layout',()=>{
 assert.deepEqual([...new Set(classicPlacements.map(a=>a.asset))].sort(),duplicateAssetNames);
 assert.notDeepEqual(classicPlacements,duplicatePlacements);
 assert.ok(classicPlacements.every(p=>Number.isFinite(p.x+p.y+p.z+p.yaw)&&p.scale>0));
 const home=classicPlacements.find(p=>p.asset==='Rumah_Limasan');
 assert.deepEqual({x:home.x,z:home.z},CONCEPT_HOUSE);
 assert.ok(home.x<CONCEPT_BRIDGE_X);
 assert.equal(DUPLICATE_SPAWN.x,4);
});
test('bridge links the home and market banks with a clear crossing',()=>{
 const bridge=classicPlacements.find(p=>p.asset==='Jembatan_Bambu');
 assert.equal(bridge.x,CONCEPT_SPAWN.x);
 assert.equal(bridge.x,CONCEPT_BRIDGE_X);
 assert.equal(bridge.z,CONCEPT_RIVER.z);
 const near=CONCEPT_RIVER.z+CONCEPT_RIVER.half,far=CONCEPT_RIVER.z-CONCEPT_RIVER.half;
 assert.ok(CONCEPT_HOUSE.z>near && CONCEPT_SPAWN.z>near);
 assert.ok(CONCEPT_MARKET.every(p=>p.z<far));
 assert.ok(classicPlacements.filter(p=>p.asset==='Tebing_Tepian').every(p=>Math.abs(p.x-CONCEPT_BRIDGE_X)>=2.45));
 assert.ok(classicPlacements.filter(p=>p.asset==='Bedengan_Sayur').every(p=>p.z>CONCEPT_HOUSE.z+4));
});
