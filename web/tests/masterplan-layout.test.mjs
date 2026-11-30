import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAN,RIVER,VILLAGE_PATH,HILL_PATH,futureFarm,riverAt,earthWeight,grassZone,planHeight} from '../src/world/masterplanLayout.ts';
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
