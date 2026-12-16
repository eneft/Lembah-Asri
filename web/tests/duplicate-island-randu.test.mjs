import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'meshoptimizer';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {isIslandCourtyardTree} from '../src/world/duplicateIslandFeatureTree.ts';
import {islandStudioObjectId} from '../src/world/duplicateIslandStudio.ts';
import {applyIslandRanduBend,islandRanduBendWeights,prepareIslandRandu,createIslandRanduBatch,ISLAND_RANDU_NEAR,ISLAND_RANDU_FAR} from '../src/world/duplicateIslandRandu.ts';

test('actual compressed Randu decodes, shares existing atlas, and keeps source LOD triangle counts',async()=>{
 const raw=await readFile(new URL('../public/models/environment/randu_v3_shared_atlas_lods.glb',import.meta.url));
 assert.ok(raw.length<600_000,raw.length);
 const l=raw.readUInt32LE(12),doc=JSON.parse(raw.subarray(20,20+l));
 assert.equal(doc.images,undefined);
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 const atlas=new T.Texture();
 const originals=new Map();
 scene.traverse(o=>{if(o.isMesh)originals.set(o,o.geometry.attributes.position.clone());});
 prepareIslandRandu(scene,atlas);
 for(const [n,expected] of [[ISLAND_RANDU_NEAR,11417],[ISLAND_RANDU_FAR,4547]]){
  let triangles=0,leaves=0,flowers=0;
  const level=scene.getObjectByName(n);
  level.traverse(o=>{if(o instanceof T.Mesh){
   const indices=o.geometry.getIndex(),points=o.geometry.attributes.position,original=originals.get(o);
   triangles+=indices.count/3;
   if(o.material.name==='RanduLeaves'){
    const a=new T.Vector3(),b=new T.Vector3();
    for(let j=0;j<indices.count;j+=3){
     const u=indices.getX(j),v=indices.getX(j+1);
     const before=a.fromBufferAttribute(original,u).distanceTo(b.fromBufferAttribute(original,v));
     const after=a.fromBufferAttribute(points,u).distanceTo(b.fromBufferAttribute(points,v));
     assert.ok(Math.abs(after-before*1.32)<3e-7);
    }
   }else assert.deepEqual(points.array,original.array);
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

test('each placed tree bends differently above its roots, across both LODs with shared buffers',async()=>{
 const raw=await readFile(new URL('../public/models/environment/randu_v3_shared_atlas_lods.glb',import.meta.url));
 const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 prepareIslandRandu(scene,new T.Texture());
 const place=islandPlacements.filter(isIslandCourtyardTree);
 const profiles=new Set(),trunkSilhouettes=new Set();
 for(const pos of place){
  const tree=scene.clone(true);
  const weights=applyIslandRanduBend(tree,pos.x,pos.z);
  assert.deepEqual(islandRanduBendWeights(pos.x,pos.z),weights);
  profiles.add(weights.map(w=>w.toFixed(3)).join(','));
  let articulation=0;
  for(const level of [ISLAND_RANDU_NEAR,ISLAND_RANDU_FAR]){
   const trunk=tree.getObjectByName(level).children.find(o=>o.material.name==='RanduBark');
   const source=scene.getObjectByName(level).children.find(o=>o.material.name==='RanduBark');
   assert.equal(trunk.geometry,source.geometry);
   assert.deepEqual(source.morphTargetInfluences,[0,0,0,0]);
   const p=trunk.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    const point=trunk.getVertexPosition(i,new T.Vector3());
    assert.ok(trunk.geometry.boundingBox.containsPoint(point));
    assert.ok(trunk.geometry.boundingSphere.containsPoint(point));
    assert.equal(point.y,p.getY(i));
    const drift=Math.hypot(point.x-p.getX(i),point.z-p.getZ(i));
    if(point.y<=.18)assert.equal(drift,0);
    if(point.y>.28&&point.y<.57)articulation=Math.max(articulation,drift);
    if(level===ISLAND_RANDU_NEAR&&i===0)assert.deepEqual(trunk.morphTargetInfluences,weights);
   }
   tree.getObjectByName(level).traverse(o=>{if(o.isMesh)assert.deepEqual(o.morphTargetInfluences,weights);});
  }
  assert.ok(articulation>.025,articulation);
  const level=tree.getObjectByName(ISLAND_RANDU_NEAR);
  const bark=level.children.find(o=>o.material.name==='RanduBark'),p=bark.geometry.attributes.position;
  const sample=Array.from({length:p.count},(_,i)=>i).filter(i=>p.getY(i)>.3&&p.getY(i)<.6).slice(0,30);
  trunkSilhouettes.add(sample.map(i=>bark.getVertexPosition(i,new T.Vector3()).toArray().map(v=>v.toFixed(3)).join(',')).join('|'));
 }
 assert.equal(profiles.size,36);
 assert.equal(trunkSilhouettes.size,36);
});
