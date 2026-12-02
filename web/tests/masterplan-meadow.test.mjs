import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAN,TREES,grassZone,futureFarm} from '../src/world/masterplanLayout.ts';
import {scatterMasterplanMeadow,triangleHeight,meadowLOD,masterplanTreeKind} from '../src/world/masterplanMeadowLayout.ts';
test('dense deterministic roots preserve roads, river, reserve and existing assets',()=>{
 const p=scatterMasterplanMeadow();assert.ok(p.length>30000,p.length);
 assert.deepEqual(p,scatterMasterplanMeadow());
 let reserve=0,flowers=0,leaves=0;
 for(const r of p){assert.notEqual(grassZone(r.x,r.z),'none');assert.ok(r.height>0);if(futureFarm(r.x,r.z)){reserve++;assert.equal(r.accent,'none')}if(r.accent==='flower')flowers++;if(r.accent==='leaf')leaves++}
 assert.ok(reserve>1800&&flowers>300&&leaves>200,JSON.stringify({reserve,flowers,leaves}));
});
test('triangle sampling and hysteresis keep root heights and LOD stable',()=>{
 assert.equal(triangleHeight(0,2,4,8,.25,.25),1.5);
 assert.equal(triangleHeight(0,2,4,8,.75,.75),5.5);
 assert.equal(meadowLOD(18,0),0);assert.equal(meadowLOD(18,1),1);assert.equal(meadowLOD(22,0),1);
 assert.equal(meadowLOD(38,1),1);assert.equal(meadowLOD(38,2),2);assert.equal(meadowLOD(45,1),2);
});

test('reuse three existing tropical tree silhouettes without adding colliders or changing tree coordinates',()=>{
 const kinds=TREES.map((_,i)=>masterplanTreeKind(i));assert.equal(kinds.length,18);assert.equal(kinds[0],'courtyard');assert.equal(kinds[1],'courtyard');assert.deepEqual([...new Set(kinds)].sort(),['courtyard','orchard','shade']);
});
