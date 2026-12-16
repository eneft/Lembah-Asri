import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONCEPT_BRIDGE_X,classicPlacements,usesNaturalVillageBank} from '../src/world/duplicateConceptLayout.ts';
import {islandRiverBanksGeometry} from '../src/world/duplicateIslandRiverBanks.ts';

test('natural village bank replaces only the highlighted west approach, not the bridge or opposite bank',()=>{
 const replaced=classicPlacements.filter(p=>p.asset==='Tebing_Tepian'&&usesNaturalVillageBank(p.x,p.z));
 assert.deepEqual(replaced.map(p=>p.x),[-17,-13,-9,-5,-1,3]);
 assert.ok(!usesNaturalVillageBank(CONCEPT_BRIDGE_X,2.55));
 assert.ok(!usesNaturalVillageBank(3,8.45));
 assert.ok(!usesNaturalVillageBank(11,2.55));
});
test('north bank extends gently into the water with no change in mesh budget or bridge geometry',()=>{
 const before=islandRiverBanksGeometry(false), after=islandRiverBanksGeometry();
 const a=before.attributes.position,b=after.attributes.position;
 assert.equal(after.index.count,before.index.count);
 let changed=0;
 for(let i=0;i<b.count;i++){
  assert.equal(b.getX(i),a.getX(i));
  if(b.getZ(i)===a.getZ(i)&&b.getY(i)===a.getY(i))continue;
  changed++;
  assert.ok(usesNaturalVillageBank(b.getX(i),2.5));
  assert.ok(b.getZ(i)<4.5);
  assert.ok(b.getY(i)<=.001);
 }
 assert.ok(changed>300);
});
