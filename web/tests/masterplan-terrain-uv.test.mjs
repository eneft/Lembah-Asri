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

import {TERRAIN_UV_REVISION} from '../src/world/masterplanTerrain.ts';
import {MEADOW_STYLE,sampleMeadowStyle,meadowBladeProfile} from '../src/world/masterplanMeadowStyle.ts';
import {TREES} from '../src/world/masterplanLayout.ts';
import {IMPORTED_TREE_03} from '../src/world/importedTreeLayout.ts';
test('soft meadow palette stays green, continuous and bounded',()=>{
 assert.equal(TERRAIN_UV_REVISION,'masterplan-global-uv-v3');
 for(const c of [MEADOW_STYLE.low,MEADOW_STYLE.high])assert.ok(c[1]>c[0]&&c[0]>c[2]&&c.every(v=>v>=0&&v<=1));
 assert.ok(MEADOW_STYLE.high[1]>MEADOW_STYLE.low[1]);
 for(const [x,z] of [[-47,1],[-7,2],[-32,20],[-30,-16],[-5,-30]]){
  const a=sampleMeadowStyle(x-.01,z),b=sampleMeadowStyle(x+.01,z);
  assert.ok(Math.abs(a.patch-b.patch)<.012&&Math.abs(a.shelter-b.shelter)<.03);
 }
});
test('tree bases clear, shelter fades and nearby grass blades grow more organically',()=>{
 for(const [x,z] of [...TREES,...IMPORTED_TREE_03.map(p=>[p.x,p.z])]){
  const root=sampleMeadowStyle(x,z),ring=meadowBladeProfile(x+1.15,z);
  assert.equal(root.clear,false);assert.equal(root.shelter,1);
  assert.ok(ring.clear&&ring.fringe>.5&&ring.height>.85,JSON.stringify({x,z,ring}));
  assert.ok(ring.tint<=1&&ring.tint>=.87);
 }
});
