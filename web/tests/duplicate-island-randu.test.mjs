import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {isIslandCourtyardTree} from '../src/world/duplicateIslandFeatureTree.ts';
import {islandStudioObjectId} from '../src/world/duplicateIslandStudio.ts';
import {prepareIslandRandu,createIslandRanduBatch,ISLAND_RANDU_NEAR,ISLAND_RANDU_FAR} from '../src/world/duplicateIslandRandu.ts';

test('actual compressed Randu decodes, shares existing atlas, and keeps source LOD triangle counts',async()=>{
 const raw=await readFile(new URL('../public/models/environment/randu_v3_shared_atlas_lods.glb',import.meta.url));
 assert.ok(raw.length<600_000,raw.length);
 const l=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+l));
 assert.equal(doc.images,undefined);
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 const atlas=new T.Texture();
 prepareIslandRandu(scene,atlas);
 for(const [n,expected] of [[ISLAND_RANDU_NEAR,11417],[ISLAND_RANDU_FAR,4547]]){
  let triangles=0,leaves=0,flowers=0;
  const level=scene.getObjectByName(n);
  level.traverse(o=>{if(o instanceof T.Mesh){
   triangles+=o.geometry.getIndex().count/3;
   if(o.material.name==='RanduLeaves'){leaves++;assert.equal(o.material.map,atlas);assert.equal(o.material.side,T.DoubleSide);assert.ok(o.geometry.getAttribute('color'));}
   else if(o.material.name==='RanduFlowers'){flowers++;assert.equal(o.material.map,null);assert.ok(o.geometry.getAttribute('color'));}
   else assert.equal(o.material.map,atlas);
  }});
  assert.equal(triangles,expected);assert.equal(leaves,1);assert.equal(flowers,1);
 }
});
test('the island keeps 36 authored big-tree slots, unchanged stable IDs and separate species',()=>{
 const entries=islandPlacements.filter(isIslandCourtyardTree),seen=new Map();
 assert.equal(entries.length,36);
 const ids=entries.map(p=>islandStudioObjectId(p,seen));
 assert.equal(new Set(ids).size,36);
 assert.ok(ids.includes('old:Pohon_Besar:22.0000:-2.0000:0'));
 assert.ok(islandPlacements.some(p=>p.asset==='Pohon_Pisang_Tanpa_Buah'&&!isIslandCourtyardTree(p)));
});
test('distance switching is capped and uses hysteresis without moving the tree',()=>{
 const group=new T.Group(),batch=createIslandRanduBatch(2),cam=new T.PerspectiveCamera(),near=[];
 for(const x of [0,2,3,5,40]){
  const tree=new T.Group();tree.position.x=x;group.add(tree);
  const a=new T.Object3D(),b=new T.Object3D();a.name=ISLAND_RANDU_NEAR;b.name=ISLAND_RANDU_FAR;tree.add(a,b);near.push(a);
  assert.ok(batch.add(tree));
 }
 assert.equal(batch.update(cam),2);assert.ok(near[0].visible&&near[1].visible&&!near[2].visible);
 cam.position.x=38;assert.equal(batch.update(cam),1);assert.ok(near[4].visible&&!near[0].visible);
 assert.deepEqual(group.children.map(o=>o.position.x),[0,2,3,5,40]);
 const one=createIslandRanduBatch(1);one.add(group.children[0]);
 cam.position.x=28;assert.equal(one.update(cam),1);
 cam.position.x=31;assert.equal(one.update(cam),1);
 cam.position.x=34;assert.equal(one.update(cam),0);
});
