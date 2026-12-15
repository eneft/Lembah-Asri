import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {duplicateAssetNames,duplicatePlacements,DUPLICATE_RIVER,DUPLICATE_SPAWN} from '../src/world/duplicateSceneLayout.ts';
test('the isolated scene uses every bundled GLB and new vegetation',()=>{
 const p=new URL('../public/models/duplicate-scene/',import.meta.url);
 assert.equal(duplicateAssetNames.length,30);
 assert.deepEqual(fs.readdirSync(p).sort(),[...duplicateAssetNames,'Pohon_Pisang_Pekarangan'].map(n=>n+'.glb').sort());
 assert.ok(duplicatePlacements.every(p=>Number.isFinite(p.x+p.y+p.z+p.yaw)&&p.scale>0));
 const bridge=duplicatePlacements.find(p=>p.asset==='Jembatan_Bambu');
 assert.equal(bridge.x,DUPLICATE_SPAWN.x);assert.equal(bridge.z,DUPLICATE_RIVER.z);
});
