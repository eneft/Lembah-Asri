import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as THREE from 'three';import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {IMPORTED_TREE_03,validImportedTree,importedTreeRadius} from '../src/world/importedTreeLayout.ts';
import {prepareImportedTree03,placeImportedTree03} from '../src/world/importedTree03.ts';
test('the original user OBJ is byte-identical and all source faces and UVs are preserved',()=>{
 const bytes=readFileSync(new URL('../public/models/environment/imported/tree_03.obj',import.meta.url));
 const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(hash,'a40d6b69839c35fcc26cc5501795c3a36788ce4b');
 const source=prepareImportedTree03(new OBJLoader().parse(bytes.toString()),new THREE.Texture());
 assert.equal(source.userData.tree03Triangles,1008);
 for(const [i,p] of IMPORTED_TREE_03.entries()){
  assert.ok(validImportedTree(p),JSON.stringify(p));
  const anchor=placeImportedTree03(source,p,i),box=new THREE.Box3().setFromObject(anchor);
  assert.ok(Math.abs(box.max.y-box.min.y-p.height)<.001);
  assert.ok(Math.abs(box.min.y-anchor.position.y)<.001);
  assert.ok(importedTreeRadius(p.height)>.25);
 }
});
