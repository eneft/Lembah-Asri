import test from 'node:test';
import assert from 'node:assert/strict';
import {ISLAND_SKY_PROJECTION,ISLAND_RIDGE_STYLES,islandDistantRidge} from '../src/world/duplicateIslandBackdrop.ts';
test('the sky panorama samples the same color and gradient on both sides of the seam',()=>{
 const mirrored=u=>1-Math.abs((((u%2)+2)%2)-1);
 const f=u=>mirrored(u*ISLAND_SKY_PROJECTION.repeat+ISLAND_SKY_PROJECTION.offset);
 for(const u of [-.001,0,.001])assert.ok(Math.abs(f(u)-f(u+1))<1e-9);
 assert.equal(ISLAND_SKY_PROJECTION.repeat,2);
});
test('near and far 3D ridges close without a gap and stay lightweight',()=>{
 assert.ok(ISLAND_RIDGE_STYLES[1].radius>ISLAND_RIDGE_STYLES[0].radius+50);
 for(let layer=0;layer<ISLAND_RIDGE_STYLES.length;layer++){
  const g=islandDistantRidge(layer),p=g.attributes.position,c=g.attributes.color;
  assert.ok(g.index.count/3<1200);
  for(let i=0;i<5;i++)for(const key of ['getX','getY','getZ']){
   assert.ok(Math.abs(p[key](i)-p[key](p.count-5+i))<1e-6);
   assert.ok(Math.abs(c[key](i)-c[key](c.count-5+i))<1e-6);
  }
 }
});
