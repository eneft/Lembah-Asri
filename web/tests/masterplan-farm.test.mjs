import test from 'node:test';
import assert from 'node:assert/strict';
import {GARDEN,plantingPlaces,gardenUV,gardenHeightAt} from '../src/world/gardenLayout.ts';
import {PLAN,futureFarm,planHeight} from '../src/world/masterplanLayout.ts';
import {masterplanPlots,legacyFarmPosition,FARM_OFFSET,masterplanFarmHeight} from '../src/world/masterplanFarm.ts';
import {FarmPlots,reachablePlot,reachablePreferredPlot,cropStage,GROW_TIME} from '../src/world/farmPlots.ts';
test('all 24 relocated plots retain IDs, UV, terrain and reachability',()=>{
 assert.equal(masterplanPlots.length,24);
 for(const p of masterplanPlots){
  const old=plantingPlaces[p.id],q=legacyFarmPosition(p.x,p.height,p.z),uv=gardenUV(q.x,q.z);
  assert.ok(Math.abs(q.x-old.x)<1e-8&&Math.abs(q.z-old.z)<1e-8);
  assert.ok(Math.abs(q.y-old.height)<1e-8);
  assert.ok(Math.abs(uv.u-p.u)<1e-8&&Math.abs(1-uv.t-p.v)<1e-8);
  // Existing reach scores favor a point ahead of the actor, not the nearest centre.
  for(const facing of [0,Math.PI/2,Math.PI, -Math.PI/2]){
   assert.equal(reachablePlot(q.x,q.z,facing),reachablePlot(old.x,old.z,facing));
   assert.equal(reachablePlot(q.x-.58*Math.sin(facing),q.z-.58*Math.cos(facing),facing),p.id);
  }
  assert.ok(Math.abs(masterplanFarmHeight(p.x,p.z)-p.height)<1e-8);
  assert.ok(!futureFarm(p.x,p.z));assert.ok(Math.abs(planHeight(p.x,p.z))<1e-8);
 }
 assert.equal(reachablePlot(...[-29,-28].map((v,i)=>v-(i?FARM_OFFSET.z:FARM_OFFSET.x)),0),-1);
});
test('existing saves remain readable at same plot ID and farming rules unchanged',()=>{
 const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v)};
 const old=new FarmPlots(storage),id=masterplanPlots[8].id,t=1000000;
 assert.ok(old.act(id,'hoe',t));const relocated=new FarmPlots(storage);
 assert.ok(relocated.plots[id].tilled);assert.ok(relocated.act(id,'sow',t+10));assert.ok(relocated.act(id,'water',t+20));
 assert.equal(cropStage(relocated.plots[id],t+20+GROW_TIME),'ripe');
 assert.ok(relocated.act(id,'harvest',t+20+GROW_TIME));assert.equal(new FarmPlots(storage).plots[id].harvests,1);
 assert.equal(new FarmPlots(storage).plots[id+1].tilled,false);
 assert.deepEqual([...bytes.keys()],['lembah-asri:home-garden:v1:'+id]);
});

test('worked target stays selected through facing changes, but cannot act outside reach',()=>{
 for(const p of plantingPlaces){
  for(const facing of [0,Math.PI/2,Math.PI,-Math.PI/2]){
   assert.equal(reachablePreferredPlot(p.x,p.z,facing,p.id),p.id);
   assert.equal(reachablePreferredPlot(p.x,p.z,facing),reachablePlot(p.x,p.z,facing));
  }
  assert.equal(reachablePreferredPlot(p.x+20,p.z,0,p.id),-1);
 }
});
