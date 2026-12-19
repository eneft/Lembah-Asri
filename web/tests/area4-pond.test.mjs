import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lilySites,pondPlants} from '../src/world/konsepLimaAreaPond.ts';
import {LAKE_Y,terrainHeight,riverX,riverWidth} from '../src/world/konsepLimaAreaLayout.ts';

test('pads stay over water and outside the spillway, including their edges',()=>{
 const pads=lilySites();
 assert.ok(pads.filter(p=>p.flower).length>=6);
 for(const {x,z,r} of pads){
  for(let i=0;i<48;i++){
   const a=i*Math.PI/24,px=x+1.05*r*Math.cos(a),pz=z+1.05*r*Math.sin(a);
   assert.ok(terrainHeight(px,pz)<LAKE_Y);
   if(pz> -25)assert.ok(Math.abs(px-riverX(pz))>riverWidth(pz)+.5);
  }
 }
});

test('pond vegetation is batched and includes rooted reeds and raised blooms',()=>{
 const {geometry:g}=pondPlants(),p=g.attributes.position;
 assert.equal(p.count,g.attributes.color.count);
 for(const i of g.index.array)assert.ok(i<p.count);
 g.computeBoundingBox();
 assert.ok(g.boundingBox.min.y<LAKE_Y&&g.boundingBox.max.y>LAKE_Y+.45);
});
