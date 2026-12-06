import test from 'node:test';
import assert from 'node:assert/strict';
import {rockSites} from '../src/world/masterplanRocks.ts';
import {PLAN,planHeight,riverAt,futureFarm} from '../src/world/masterplanLayout.ts';

test('stable original rock groups emerge above water and leave the crossing and farm clear',()=>{
 const sites=rockSites();
 assert.deepEqual(sites,rockSites());
 assert.ok(sites.some(p=>p.wet&&p.size>1&&p.base+p.height>riverAt(p.x,p.z).water));
 assert.ok(sites.some(p=>p.wet&&p.base+p.height<riverAt(p.x,p.z).water),'preserve actual submerged stones');
 assert.ok(sites.some(p=>!p.wet&&Math.hypot(p.x-PLAN.well.x,p.z-PLAN.well.z)<4));
 for(const p of sites){
  assert.ok(p.base<planHeight(p.x,p.z));
  if(p.wet)assert.ok(Number.isFinite(p.base+p.height));
  assert.ok(Math.abs(p.x-PLAN.bridge.x)>1.2+p.size/2||Math.abs(p.z-PLAN.bridge.z)>5);
  assert.equal(futureFarm(p.x,p.z),false);
 }
});

import * as THREE from 'three';
import {largestPaintSquare,projectRockExportUV} from '../src/world/masterplanRockPaint.ts';
test('paint crop never samples UV padding',()=>{const mask=new Uint8Array(64);for(let y=2;y<6;y++)for(let x=1;x<5;x++)mask[y*8+x]=1;assert.deepEqual(largestPaintSquare(mask,8),{x:1,y:2,size:4});});
test('paint UV projection leaves original geometry untouched',()=>{const g=new THREE.BoxGeometry(2,3,4);const p=g.attributes.position.array.slice(),ix=g.index.array.slice();projectRockExportUV(g);assert.deepEqual(g.attributes.position.array,p);assert.deepEqual(g.index.array,ix);assert.equal(g.attributes.uv.count,g.attributes.position.count);});
