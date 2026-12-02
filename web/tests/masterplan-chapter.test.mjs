import test from 'node:test';
import assert from 'node:assert/strict';
import {MASTERPLAN_STATIONS,masterplanStation} from '../src/world/masterplanChapter.ts';
import {PLAN,planHeight,walkForbidden,guardWalk} from '../src/world/masterplanLayout.ts';
import {newChapter,readChapter,visit,workBed,chapterActions,chapterKey} from '../src/world/homeChapter.ts';
test('relocated story stations are on accessible land and delivery is beyond the sole bridge',()=>{
 for(const s of Object.values(MASTERPLAN_STATIONS)){
  assert.equal(walkForbidden(s.x,s.z),false);
  assert.equal(masterplanStation(s.x,planHeight(s.x,s.z),s.z),s.label);
  assert.equal(masterplanStation(s.x,planHeight(s.x,s.z)+2,s.z),'');
 }
 const d=MASTERPLAN_STATIONS.delivery;assert.ok(d.z>PLAN.bridge.z+PLAN.bridge.length/2+1.35);
 assert.equal(masterplanStation(PLAN.bridge.x,.323,PLAN.bridge.z),'');
 const start=[PLAN.bridge.x,PLAN.bridge.z-4.8];assert.deepEqual(guardWalk(start,[d.x,d.z]),[d.x,d.z]);
});
test('unchanged chapter save and day-based farm rules complete entire Pulang cycle',()=>{
 const s=newChapter(24);assert.deepEqual(chapterActions(s,0),[]);
 assert.ok(visit(s,'kit'));assert.ok(!visit(s,'kit'));assert.ok(visit(s,'refill'));
 assert.ok(workBed(s,0,'hoe'));assert.ok(workBed(s,0,'sow'));assert.ok(workBed(s,0,'water'));
 assert.ok(visit(s,'sleep'));assert.equal(s.day,2);assert.ok(workBed(s,0,'water'));assert.ok(visit(s,'sleep'));
 assert.ok(workBed(s,0,'harvest'));assert.ok(visit(s,'deliver'));assert.ok(s.delivered);assert.equal(s.seeds,7);
 assert.deepEqual(readChapter(JSON.stringify(s),24),s);assert.equal(chapterKey,'lembah-asri:bab-pulang:v1');
});
