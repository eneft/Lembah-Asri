import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyRelease,validateGameRelease,TERRAIN_PAINT_SIZE as N} from '../src/world/studioReleaseData.ts';
import {emptyTerrainMask,packTerrainMask,readTerrainMask,stampTerrain} from '../src/world/studioTerrainMask.ts';
const bounds={minX:-80,maxX:40,minZ:-65,maxZ:45};
const x=i=>bounds.minX+(i+.5)*(bounds.maxX-bounds.minX)/N,z=j=>bounds.minZ+(j+.5)*(bounds.maxZ-bounds.minZ)/N;
const strong=(layer)=>({layer,radius:2,strength:1,hardness:.5});
const at=(i,j)=>j*N+i;
test('world aligned, localized paint, both layers and exact cropped release round-trip',()=>{
 const mask=emptyTerrainMask();
 assert.equal(packTerrainMask(mask),null);
 assert.equal(stampTerrain(mask,bounds,x(100),z(80),strong('earth')),true);
 stampTerrain(mask,bounds,x(130),z(110),strong('grass'));
 assert.equal(mask[at(100,80)],255);assert.equal(mask[at(130,110)],1);assert.equal(mask[0],128);
 const terrain=packTerrainMask(mask);assert.ok(terrain.w<50&&terrain.h<50);
 const draft=validateGameRelease({...emptyRelease(),terrain});assert.deepEqual(readTerrainMask(draft.terrain),mask);
 stampTerrain(mask,bounds,x(100),z(80),strong('erase'));
 assert.equal(mask[at(100,80)],128);assert.equal(mask[at(130,110)],1);
});
test('soft strength is stable across repeated stamps in the same stroke',()=>{
 const mask=emptyTerrainMask(),baseline=mask.slice(),brush={...strong('earth'),strength:.5};
 stampTerrain(mask,bounds,x(100),z(80),brush,baseline);const saved=mask.slice();
 for(let i=0;i<10;i++)assert.equal(stampTerrain(mask,bounds,x(100),z(80),brush,baseline),false);
 assert.deepEqual(mask,saved);assert.equal(mask[at(100,80)],192);
 assert.ok(mask[at(104,80)]<192&&mask[at(104,80)]>=128);
 stampTerrain(mask,bounds,x(100),z(80),brush);assert.ok(mask[at(100,80)]>192);
});
test('bounded coordinates and base64, no paint remains backward compatible',()=>{
 const base=emptyRelease();
 assert.equal(validateGameRelease(base).terrain,undefined);
 assert.equal(validateGameRelease({...base,terrain:null}).terrain,null);
 for(const bad of [{x:255,z:0,w:2,h:1,pixels:'AA=='},{x:0,z:0,w:1,h:1,pixels:'AAAA'},
 {x:0,z:0,w:1,h:1,pixels:'A*$='},{x:.5,z:0,w:1,h:1,pixels:'AA=='}])
  assert.throws(()=>validateGameRelease({...base,terrain:bad}),/terrain/);
 const full=emptyTerrainMask().fill(255);
 assert.equal(packTerrainMask(full).pixels.length,4*Math.ceil(N*N/3));
 assert.deepEqual(readTerrainMask(validateGameRelease({...base,terrain:packTerrainMask(full)}).terrain),full);
});
