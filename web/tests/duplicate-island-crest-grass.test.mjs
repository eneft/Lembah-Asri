import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {islandMeadowClear} from '../src/world/duplicateIslandMeadow.ts';
import {islandGrassCrests,islandShortCrestTufts,mountIslandHangingGrass} from '../src/world/duplicateIslandHangingGrass.ts';

test('cliff grass grows upward from the shoulder, leaving the waterfall clear',()=>{
 const surface=sampleIslandHill(islandHillGeometry());
 const crests=new Map(islandGrassCrests(surface).map(r=>[r.seed,r]));
 const tufts=islandShortCrestTufts(surface);
 assert.ok(tufts.length>0&&tufts.length<=132);
 assert.ok(tufts.every(r=>r.y===surface(r.x,r.z)&&islandMeadowClear(r.x,r.z)));
 assert.ok(tufts.every(r=>{const c=crests.get(r.seed);return (r.x-c.x)*c.dx+(r.z-c.z)*c.dz<-.20;}));
 const scene=new T.Scene();assert.equal(mountIslandHangingGrass(scene,surface),tufts.length);
 const pos=scene.children[0].geometry.getAttribute('position');
 assert.ok(pos.count>0&&pos.count%12===0);
 for(let k=0;k<pos.count;k+=12){
  const h=pos.getY(k+10)-pos.getY(k+1);
  assert.ok(h>.10&&h<.28);
  assert.ok(Math.hypot(pos.getX(k+10)-pos.getX(k+1),pos.getZ(k+10)-pos.getZ(k+1))<.15);
 }
});
