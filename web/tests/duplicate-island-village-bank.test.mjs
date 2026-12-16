import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CONCEPT_BRIDGE_X,classicPlacements,usesNaturalVillageBank} from '../src/world/duplicateConceptLayout.ts';
import {BRIDGE_SHORE_COBBLES,BRIDGE_SHORE_ROCKS,bridgeShorePlants} from '../src/world/duplicateIslandBridgeShore.ts';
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
 assert.match(src,/new T\.InstancedMesh\(geometry,material,villageBankDeposits\.length\+BRIDGE_SHORE_ROCKS\.length\+BRIDGE_SHORE_COBBLES\.length\)/);
});

test('bridge plants cover both banks, avoid the bridge approach and fit a single lightweight mesh',()=>{
 const plant=bridgeShorePlants(),a=plant.geometry.attributes.position;
 assert.equal(a.count,plant.geometry.attributes.color.count);
 assert.ok(a.count/3<4000);
 let north=0,south=0;
 for(let i=0;i<a.count;i++){
  assert.ok(Math.abs(a.getX(i)-CONCEPT_BRIDGE_X)>1.33);
  if(a.getZ(i)<2.85)north++;
  if(a.getZ(i)>8.2)south++;
 }
 assert.ok(north>500&&south>500);
 assert.ok(BRIDGE_SHORE_COBBLES.every(([,z,,h])=>z>3.65&&z<7.25&&-.756+h<-.53));
 assert.deepEqual(BRIDGE_SHORE_ROCKS.map(r=>r[1]<5.5),[true,true,false,false]);
 assert.ok(BRIDGE_SHORE_ROCKS.every(([x,z,w])=>Math.abs(x-CONCEPT_BRIDGE_X)-w*.5>1.33&&z>2.5&&z<8.5));
});
