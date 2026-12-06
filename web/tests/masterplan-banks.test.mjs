import test from 'node:test';
import assert from 'node:assert/strict';
import {createBanks} from '../src/world/masterplanBanks.ts';
import {PLAN,riverAt} from '../src/world/masterplanLayout.ts';
test('bank geometry is finite, has gravel and trailing plants, and stays below the bridge',()=>{
 const [bank,plants,stones]=createBanks();
 assert.ok(stones.count>1000);
 for(const m of [bank,plants]){
  const p=m.geometry.attributes.position;
  assert.ok(p.count>1000&&p.array.every(Number.isFinite));
  assert.ok(m.geometry.index.array.every(i=>i<p.count));
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i);
   if(Math.abs(x-PLAN.bridge.x)<1.25&&Math.abs(z-PLAN.bridge.z)<4.5)
    assert.ok(p.getY(i)<riverAt(x,z).water);
  }
 }
});
