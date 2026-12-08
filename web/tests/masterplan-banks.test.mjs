import test from 'node:test';
import assert from 'node:assert/strict';
import {createBanks,chunkBankVegetation} from '../src/world/masterplanBanks.ts';
import {bankSurfaceSampler,meadowRootSurface} from '../src/world/masterplanBankSurface.ts';
import {PLAN,bridgeHeight,riverAt,planHeight} from '../src/world/masterplanLayout.ts';
import {scatterMasterplanMeadow} from '../src/world/masterplanMeadowLayout.ts';
test('bank geometry stays finite, gravel and plants remain, crossing retains deck clearance',()=>{
 const [bank,plants,stones]=createBanks();assert.equal(stones.count,1245);assert.equal(stones.userData.originalStoneCount,3905);assert.equal(stones.userData.retainedLargeCount,45);
 for(const m of [bank,plants]){
  const p=m.geometry.attributes.position;assert.ok(p.count>1000&&p.array.every(Number.isFinite));
  assert.ok(m.geometry.index.array.every(i=>i<p.count));
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);if(Math.abs(x-PLAN.bridge.x)<PLAN.bridge.width/2&&Math.abs(z-PLAN.bridge.z)<PLAN.bridge.length/2)assert.ok(p.getY(i)<bridgeHeight(x,z),'no bank obstruction in deck');}
 }
 const chunks=chunkBankVegetation(plants);
 assert.ok(chunks.meshes.length>8);
 assert.equal(chunks.meshes.reduce((sum,m)=>sum+m.geometry.index.count,0),plants.geometry.index.count);
 assert.ok(chunks.meshes.every(m=>m.geometry.boundingSphere.radius<20&&m.geometry.attributes.bankFlex.array.every(v=>v>=0&&v<=1)));
});
test('actual bank triangle sampler lifts buried grass or rejects steep and wet faces',()=>{
 const [bank]=createBanks(),sample=bankSurfaceSampler(bank.geometry);let lifted=0,rejected=0;
 for(const p of scatterMasterplanMeadow()){
  const ground=planHeight(p.x,p.z),hit=sample(p.x,p.z),root=meadowRootSurface(p.x,p.z,ground,hit);
  if(root.kind==='crest'){lifted++;assert.ok(Math.abs(root.height-hit.height+.012)<1e-8);assert.ok(root.height>riverAt(p.x,p.z).water);}
  if(root.kind==='reject')rejected++;
  if(root.kind!=='reject'&&hit)assert.ok(root.height>=hit.height-.028);
 }
 assert.ok(lifted>0&&lifted+rejected>1000,JSON.stringify({lifted,rejected}));
});
