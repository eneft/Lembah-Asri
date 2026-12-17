import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {STUDIO_SURFACES,stampStudioSurface} from '../src/world/studioSurfacePalette.ts';
import {emptyTerrainMask,packTerrainMask,readTerrainMask} from '../src/world/studioTerrainMask.ts';
import {islandRiverBanksGeometry,islandFallRunoffBanksGeometry} from '../src/world/duplicateIslandRiverBanks.ts';
test('all 16 palette presets use different existing tiles',()=>{
 assert.deepEqual(['Rumput','Tanah','Tebing','Tepian'].map(group=>STUDIO_SURFACES.filter(v=>v[0]===group).length),[6,5,3,2]);
 assert.equal(new Set(STUDIO_SURFACES.map(v=>v[2])).size,16);
 for(const tile of STUDIO_SURFACES)assert.ok(existsSync(new URL('../public/textures/'+tile[2],import.meta.url)));
});
test('stroke, soft replacement, erase and cropped persistence retain real atlas IDs',()=>{
 const n=emptyTerrainMask(), ext={minX:-30,maxX:30,minZ:-30,maxZ:30};
 const brush={radius:3,strength:1,hardness:.45,material:15};
 assert.equal(stampStudioSurface(n,ext,0,0,brush,n.slice()),true);
 assert.ok(n.includes(255));
 assert.equal(stampStudioSurface(n,ext,0,0,{...brush,material:0},n.slice()),true);
 assert.ok(n.includes(15));
 assert.deepEqual(readTerrainMask(packTerrainMask(n)),n);
 assert.equal(stampStudioSurface(n,ext,0,0,{...brush,material:-1,hardness:.95},n.slice()),true);
 assert.equal(n[128*256+128],128);
});
test('bank outer shoulders intersect both main land and hill, and meet the same bend vertices',()=>{
 const lower=islandRiverBanksGeometry(true,true,true),upper=islandFallRunoffBanksGeometry(()=>.16,true,true,true);
 const b=lower.attributes.position,u=upper.attributes.position;
 for(let i=0;i<b.count;i+=7){
  assert.ok(b.getY(i+5)>-.019&&b.getY(i+6)<-.019);
 }
 for(const [end,start] of [[u.count/2-7,0],[u.count-7,b.count/2]]){
  for(let j=0;j<7;j++){
   assert.ok(Math.hypot(b.getX(start+j)-u.getX(end+j),b.getY(start+j)-u.getY(end+j),b.getZ(start+j)-u.getZ(end+j))<1e-5);
  }
 }
 assert.equal(lower.index.count,islandRiverBanksGeometry(true,true).index.count);
 assert.equal(upper.index.count,islandFallRunoffBanksGeometry(()=>.16,true,true).index.count);
});
