import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {ISLAND_BRIDGE_TREE,ISLAND_TREE_TRUNK,isIslandBridgeTree,mountIslandBridgeTreeVisual} from '../src/world/duplicateIslandFeatureTree.ts';
import {islandStudioObjectId} from '../src/world/duplicateIslandStudio.ts';
import {FRONT_TREE_FILE,FRONT_TREE_SINK} from '../src/world/frontTreeCanopy.ts';

test('only the hand-picked big tree beyond the bamboo bridge changes, keeping its pose and draft key',()=>{
 const matches=islandPlacements.filter(isIslandBridgeTree);
 assert.equal(matches.length,1);
 const [p]=matches;
 assert.deepEqual({x:p.x,z:p.z},ISLAND_BRIDGE_TREE);
 assert.equal(p.scale,.87);assert.equal(p.y,0);assert.equal(p.yaw,1.9);
 assert.equal(islandStudioObjectId(p,new Map()),'old:Pohon_Besar:22.0000:-2.0000:0');
 assert.equal(FRONT_TREE_FILE,'pohon_besar_depan_rumah.glb');
});
test('the home-tree copy stays rooted and fits the original envelope without expanding the collider',()=>{
 const mesh=(x,y,z)=>{
  const g=new T.Group(),body=new T.Mesh(new T.BoxGeometry(x,y,z));
  body.position.y=y/2;g.add(body);return g;
 };
 const old=mesh(5.7,5.2,4.8),source=mesh(1.04,1.05,.73),scale=.87;
 const orig=new T.Box3().setFromObject(source),copy=mountIslandBridgeTreeVisual(source,old,scale);
 const box=new T.Box3().setFromObject(copy),expected=.25/scale;
 assert.equal(FRONT_TREE_SINK,.25);
 assert.ok(Math.abs(box.min.y+expected)<1e-6);
 assert.ok(box.max.y<=5.2);
 assert.deepEqual(ISLAND_TREE_TRUNK,{center:[.1125,1.3685,.0358],radius:.51,height:2.42});
 assert.deepEqual(new T.Box3().setFromObject(source),orig);
 assert.equal(copy.children[0].children[0].geometry,source.children[0].geometry);
});

test('all and only the same authored big-tree type is picked, with existing Studio IDs',async()=>{
 const {isIslandCourtyardTree}=await import('../src/world/duplicateIslandFeatureTree.ts');
 const selected=islandPlacements.filter(isIslandCourtyardTree);
 assert.ok(selected.length>20,selected.length);assert.ok(selected.every(p=>p.asset==='Pohon_Besar'));
 assert.ok(islandPlacements.some(p=>p.asset==='Pohon_Pisang_Tanpa_Buah'&&!isIslandCourtyardTree(p)));
 assert.ok(islandPlacements.some(p=>p.asset==='Kelompok_Pohon_Jauh'&&!isIslandCourtyardTree(p)));
 const seen=new Map(),ids=selected.map(p=>islandStudioObjectId(p,seen));
 assert.equal(new Set(ids).size,selected.length);
 assert.ok(ids.includes('old:Pohon_Besar:22.0000:-2.0000:0'));
 console.log('Same-type trees:',selected.length);
});
test('from below, one-sided opaque leaves miss; two-sided rendering hits the exact same mesh',async()=>{
 const {renderFrontTreeFromBelow}=await import('../src/world/frontTreeCanopy.ts');
 const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
 const material=new T.MeshBasicMaterial({color:0x758d4e});
 const mesh=new T.Mesh(g,material),r=new T.Raycaster(new T.Vector3(0,-1,0),new T.Vector3(0,1,0));
 mesh.updateMatrixWorld();
 assert.equal(r.intersectObject(mesh).length,0);
 renderFrontTreeFromBelow(mesh);assert.equal(material.side,T.DoubleSide);
 assert.equal(material.transparent,false);assert.equal(material.opacity,1);assert.equal(material.shadowSide,T.BackSide);
 assert.equal(mesh.geometry,g);assert.ok(r.intersectObject(mesh).length>0);
});
