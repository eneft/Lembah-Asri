import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONCEPT_BRIDGE_X,classicPlacements,usesNaturalVillageBank} from '../src/world/duplicateConceptLayout.ts';
import {islandRiverBanksGeometry} from '../src/world/duplicateIslandRiverBanks.ts';

test('natural village bank replaces only the inland retaining walls on both sides of the crossing',()=>{
 const replaced=classicPlacements.filter(p=>p.asset==='Tebing_Tepian'&&usesNaturalVillageBank(p.x,p.z));
 assert.deepEqual(replaced.map(p=>p.x),[-17,-17,-13,-13,-9,-9,-5,-5,-1,-1,3,3,11,11,15,15,19,19,23,23]);
 assert.ok(!usesNaturalVillageBank(CONCEPT_BRIDGE_X,2.55));
 assert.ok(usesNaturalVillageBank(3,8.45));
 assert.ok(!usesNaturalVillageBank(CONCEPT_BRIDGE_X,8.45));
 assert.ok(usesNaturalVillageBank(11,2.55));
 assert.ok(usesNaturalVillageBank(23,8.45));
 assert.ok(!usesNaturalVillageBank(27,8.45));
});
test('both banks extend gently into the water with no change in mesh budget or bridge geometry',()=>{
 const before=islandRiverBanksGeometry(false), after=islandRiverBanksGeometry();
 const a=before.attributes.position,b=after.attributes.position;
 assert.equal(after.index.count,before.index.count);
 let changed=0,east=0;
 for(let i=0;i<b.count;i++){
  assert.equal(b.getX(i),a.getX(i));
  if(b.getZ(i)===a.getZ(i)&&b.getY(i)===a.getY(i))continue;
  changed++; if(b.getX(i)>CONCEPT_BRIDGE_X)east++;
  const shore=a.getZ(i)<5.5?2.5:8.5;
  assert.ok(usesNaturalVillageBank(b.getX(i),shore));
  assert.ok(Math.abs(b.getZ(i)-shore)<2);
  assert.ok(b.getY(i)<=.001);
 }
 assert.ok(changed>1000);
 assert.ok(east>400);
});

test('the island reuses the actual Map Baru river mesh and its original paint',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../src/world/duplicateIslandRiverBanks.ts',import.meta.url),'utf8');
 assert.match(src,/findCuratedRockVariant\(source,0\)\.geometry\.clone\(\)/);
 assert.match(src,/loadPlainRockPaint\(\)/);
 assert.match(src,/projectRockExportUV\(geometry\)/);
 assert.match(src,/new T\.InstancedMesh\(geometry,material,villageBankDeposits\.length\)/);
});
