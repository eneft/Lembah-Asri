import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAN,RIVER,VILLAGE_PATH,HILL_PATH,futureFarm,riverAt,earthWeight,grassZone,planHeight,FENCE_RUNS,curve,nearest,guardWalk,walkForbidden,bridgeHeight} from '../src/world/masterplanLayout.ts';
test('reserve behind house is unplanted, flat and not crossed by routes',()=>{
 for(let x=-42;x<=-17;x+=2)for(let z=-39;z<=-17;z+=2){assert.ok(futureFarm(x,z));assert.equal(earthWeight(x,z),0);assert.equal(grassZone(x,z),'reserve');assert.ok(Math.abs(planHeight(x,z))<.15)}
});
test('one river crossing on the authored village route and no crossing on hill route',()=>{
 const b=PLAN.bridge;assert.ok(riverAt(b.x,b.z).distance<.2);
 assert.ok(riverAt(b.x,b.z-b.length/2).distance>riverAt(b.x,b.z-b.length/2).half);
 assert.ok(riverAt(b.x,b.z+b.length/2).distance>riverAt(b.x,b.z+b.length/2).half);
 for(const [x,z] of HILL_PATH)assert.ok(riverAt(x,z).distance>riverAt(x,z).half);
 assert.equal(VILLAGE_PATH.filter(([x,z])=>riverAt(x,z).distance<riverAt(x,z).half).length,1);
 assert.ok(riverAt(...RIVER[0]).water>riverAt(...RIVER.at(-1)).water);
});

test('hill trail clears all fence runs, including the revised east opening',()=>{
 for(const p of curve(HILL_PATH,30))for(const fence of FENCE_RUNS)assert.ok(nearest(...p,fence).distance>.60,JSON.stringify(p));
});
test('river guard allows only the deck and blocks swept crossings elsewhere',()=>{
 const b=PLAN.bridge;
 assert.deepEqual(guardWalk([b.x,b.z-4],[b.x,b.z+4]),[b.x,b.z+4]);
 const from=[-45,0],to=[-60,0];const hit=guardWalk(from,to);assert.ok(hit[0]>-52&&hit[0]<from[0]);
 assert.ok(walkForbidden(-52,0));assert.ok(!walkForbidden(b.x,b.z));
 assert.equal(bridgeHeight(b.x,b.z),.323);
 assert.ok(Math.abs(bridgeHeight(b.x,b.z+b.length/2+1.35)-planHeight(b.x,b.z+b.length/2+1.35))<1e-6);
});
