import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {createIslandRootGrass,islandGrassClear,createIslandCrown,islandCrownProfile} from '../src/world/duplicateIslandVegetation.ts';

test('root grass is deterministic, low, and kept away from paths, water and yards',()=>{
 const grass=createIslandRootGrass(islandPlacements);
 assert.deepEqual(grass,createIslandRootGrass(islandPlacements));
 assert.ok(grass.length>=60&&grass.length<=220,grass.length);
 assert.ok(grass.every(p=>p.asset==='Rumpun_Rumput'&&p.scale*p.sy*.375<.65&&islandGrassClear(p.x,p.z)));
 assert.ok(grass.some(p=>Math.hypot(p.x+8,p.z-27)<2.5));
 assert.ok(!islandGrassClear(7,26)); // dock path
 assert.ok(!islandGrassClear(-7.5,11)); // house
 assert.ok(!islandGrassClear(11,14)); // pen
 assert.ok(!islandGrassClear(0,6)); // river
});
test('crown variants share textures, preserve exact trunk base and move wood and leaves together',()=>{
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute([1,0,0,1,2.45,0,1,5,0],3));
 geo.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));
 const bark=new T.MeshStandardMaterial(),leaf=new T.MeshStandardMaterial({map:new T.Texture(),alphaTest:.5,side:T.DoubleSide});
 const tree=new T.Group();tree.add(new T.Mesh(geo,bark),new T.Mesh(geo,leaf));
 const crowns=[0,1,2].map(i=>createIslandCrown(tree,i));
 const values=o=>Array.from(o.geometry.getAttribute('position').array);
 const source=values(tree.children[0]);
 for(const crown of crowns){
  const [a,b]=crown.children;
  assert.deepEqual(values(a).slice(0,6),source.slice(0,6));
  assert.deepEqual(values(a),values(b));
  assert.notDeepEqual(values(a),source);
  assert.equal(a.material,bark);
  assert.equal(b.material.map,leaf.map);
  assert.equal(b.material.alphaTest,leaf.alphaTest);
  assert.equal(b.material.side,leaf.side);
 }
 assert.deepEqual(values(tree.children[0]),source);
 assert.ok(values(crowns[0].children[0])[7]<values(crowns[1].children[0])[7]);
 assert.equal(new Set([-15,-12,-8].map(x=>islandCrownProfile({x,z:27}))).size,3);
});
