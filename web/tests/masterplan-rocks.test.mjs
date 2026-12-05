import test from 'node:test';
import assert from 'node:assert/strict';
import {rockSites} from '../src/world/masterplanRocks.ts';
import {PLAN,planHeight,riverAt,futureFarm} from '../src/world/masterplanLayout.ts';

test('stable original rock groups emerge above water and leave the crossing and farm clear',()=>{
 const sites=rockSites();
 assert.deepEqual(sites,rockSites());
 assert.ok(sites.some(p=>p.wet&&p.size>1));
 assert.ok(sites.some(p=>!p.wet&&Math.hypot(p.x-PLAN.well.x,p.z-PLAN.well.z)<4));
 for(const p of sites){
  assert.ok(p.base<planHeight(p.x,p.z));
  if(p.wet)assert.ok(p.base+p.height>riverAt(p.x,p.z).water);
  assert.ok(Math.abs(p.x-PLAN.bridge.x)>1.2+p.size/2||Math.abs(p.z-PLAN.bridge.z)>5);
  assert.equal(futureFarm(p.x,p.z),false);
 }
});
