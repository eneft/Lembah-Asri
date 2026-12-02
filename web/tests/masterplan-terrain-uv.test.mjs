import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAN,earthWeight,grassZone,curve,HILL_PATH,VILLAGE_PATH,riverAt} from '../src/world/masterplanLayout.ts';
import {masterplanExportUV} from '../src/world/masterplanExport.ts';
test('one global UV is affine across all fence boundaries, not a separate yard atlas',()=>{
 const b=PLAN.bounds;
 for(const [x,z] of [[-47,1],[-7,2],[-32,20],[-30,-16],[-5,-30]]){
  const a=masterplanExportUV(x-.01,z,b),c=masterplanExportUV(x+.01,z,b);
  assert.ok(Math.abs(c[0]-a[0]-.02/(b.maxX-b.minX))<1e-10);
  assert.equal(a[1],c[1]);
 }
});
test('earth and grass masks keep the same continuous trail and reserve throughout the new world',()=>{
 for(const [x,z] of curve(HILL_PATH,20)){
  assert.ok(earthWeight(x,z)>.94,JSON.stringify([x,z]));assert.equal(grassZone(x,z),'none');
 }
 for(const [x,z] of curve(VILLAGE_PATH,20)){
  const river=riverAt(x,z);if(river.distance>river.half+.6){assert.ok(earthWeight(x,z)>.94,JSON.stringify([x,z]));assert.equal(grassZone(x,z),'none')}
 }
 for(const [x,z] of [[-30,-25],[-23,-32],[-40,-30]]){assert.equal(earthWeight(x,z),0);assert.equal(grassZone(x,z),'reserve')}
});
