import assert from 'node:assert/strict';
import test from 'node:test';
import {islandZonedTrees,islandZonedPlacements,needsZonedTreeKit,islandTreeSite} from '../src/world/duplicateIslandTreeZones.ts';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {FISHING_PALMS} from '../src/world/duplicateFishingVillage.ts';
import {islandStudioObjectId} from '../src/world/duplicateIslandStudio.ts';

test('Randu become four landmarks while the yard, short stream, dry hill and fishing village use their own plants',()=>{
 assert.equal(islandZonedTrees.length,52);
 const speciesIn=zone=>new Set(islandZonedTrees.filter(t=>t.zone===zone).map(t=>t.species));
 assert.deepEqual([...speciesIn('sawah')],['randu']);
 assert.deepEqual([...speciesIn('pesisir')],['ketapang']);
 assert.equal(FISHING_PALMS.length,18);
 assert.deepEqual([...speciesIn('bantaran')],['elo','bambu']);
 assert.deepEqual([...speciesIn('telaga')],['elo']);
 assert.deepEqual([...speciesIn('bukit')],['randu','jati']);
 assert.deepEqual([...speciesIn('pekarangan')],['randu','mangga','nangka','pisang']);
 assert.equal(islandZonedTrees.filter(t=>t.species==='beringin').length,1);
 assert.equal(islandZonedTrees.filter(t=>t.species==='randu').length,4);
 assert.equal(islandZonedPlacements.filter(p=>p.asset==='Bedengan_Sayur').length,islandPlacements.filter(p=>p.asset==='Bedengan_Sayur').length);
 const seen=new Map(), ids=islandZonedPlacements.map(p=>islandStudioObjectId(p,seen));
 assert.equal(new Set(ids).size,ids.length);
 assert.ok(ids.includes('old:Pohon_Besar:-12.4000:9.1000:0'));
 assert.ok(ids.includes('old:Pohon_Besar:22.0000:-2.0000:0')); // old draft can still address the bridge-side tree
 assert.ok(islandZonedTrees.every(t=>needsZonedTreeKit(t.placement)===['pisang','randu'].includes(t.species)));
});
test('zoned trunks stay out of the trails, channels, rice bed interiors and jetty approach',()=>{
 for(const t of islandZonedTrees){
  const {x,z}=t.placement,{onLand,trail,water}=islandTreeSite(t);
  const where=t.species+' '+x+','+z;
  assert.ok(onLand,where);
  assert.ok(trail>.22,where+' trail '+trail);
  assert.ok(water>-.016,where+' water '+water);
  assert.ok(!(x>19.55&&x<27.4&&z>-25&&z<-11.5),where);
  assert.ok(!(Math.abs(x+30.4)<2&&z>46&&z<50),where);
 }
});
