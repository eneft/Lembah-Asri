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

import {MEADOW_ATLAS_LIFT,TERRAIN_UV_REVISION} from '../src/world/masterplanTerrain.ts';
test('sunlit meadow lift is bounded, warms the ground without modifying blade pigment',()=>{
 assert.equal(TERRAIN_UV_REVISION,'masterplan-global-uv-v2');
 const base=[.21,.40,.09],c=base.map((v,i)=>v+(1-v)*MEADOW_ATLAS_LIFT[i]);
 assert.ok(c[0]>base[0]&&c[1]>base[1]&&c[1]>c[0]&&c[0]>c[2]);
 assert.ok(c[1]-base[1]>.20&&c.every(v=>v>=0&&v<=1));
});
