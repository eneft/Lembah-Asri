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

test('refined hulu banks meet the village reach at the full seven-vertex cross section',async()=>{
 const {islandFallRunoffBanksGeometry}=await import('../src/world/duplicateIslandRiverBanks.ts');
 const {hillHeight}=await import('../src/world/duplicateIslandLayout.ts');
 const upper=islandFallRunoffBanksGeometry(hillHeight,true,true),lower=islandRiverBanksGeometry(true,true);
 const a=upper.attributes.position,b=lower.attributes.position;
 const upperPerSide=a.count/2,lowerPerSide=b.count/2;
 for(const side of [0,1])for(let row=0;row<7;row++){
  const i=upperPerSide*(side+1)-7+row,j=lowerPerSide*side+row;
  assert.ok(Math.abs(a.getX(i)-b.getX(j))<.0001);
  assert.ok(Math.abs(a.getY(i)-b.getY(j))<.0001);
  assert.ok(Math.abs(a.getZ(i)-b.getZ(j))<.0001);
 }
});
test('river reach changes both shores before the bamboo bridge, never the crossing or mouth',()=>{
 const before=islandRiverBanksGeometry(true,false),after=islandRiverBanksGeometry(true,true);
 const a=before.attributes.position,b=after.attributes.position;
 assert.equal(before.index.count,after.index.count);
 const count=[0,0];
 for(let i=0;i<a.count;i++){
  assert.equal(b.getX(i),a.getX(i));
  const changed=b.getY(i)!==a.getY(i)||b.getZ(i)!==a.getZ(i);
  if(changed){
   assert.ok(a.getX(i)<CONCEPT_BRIDGE_X-1.33);
   assert.ok(Math.abs(b.getZ(i)-a.getZ(i))<.40);
   assert.ok(Math.abs(b.getY(i)-a.getY(i))<.05);
   count[i<a.count/2?0:1]++;
  }
 }
 assert.ok(count.every(n=>n>450));
});

test('clustered grass stays on land with one low-poly mesh and leaves bridge access clear',async()=>{
 const {islandFallRunoffBanksGeometry,riverReachPlants}=await import('../src/world/duplicateIslandRiverBanks.ts');
 const {islandLandContains,hillHeight}=await import('../src/world/duplicateIslandLayout.ts');
 const height=(x,z)=>Math.max(0,hillHeight(x,z));
 const g=riverReachPlants(islandFallRunoffBanksGeometry(height,true,true),islandRiverBanksGeometry(true,true),height);
 const p=g.geometry.getAttribute('position');
 assert.ok(p.count>200&&p.count<2200);
 for(let i=0;i<p.count;i+=3){
  const x=(p.getX(i)+p.getX(i+1))*.5,z=(p.getZ(i)+p.getZ(i+1))*.5;
  assert.ok(islandLandContains(x,z)&&Math.abs(x-CONCEPT_BRIDGE_X)>2);
  assert.ok(p.getY(i+2)-p.getY(i)<.32);
 }
});
