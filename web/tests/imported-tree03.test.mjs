import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {IMPORTED_TREE_03,validImportedTree,importedTreeRadius} from '../src/world/importedTreeLayout.ts';
import {prepareImportedTree03,placeImportedTree03,TREE_03_MATERIAL,TREE_03_TEXTURE_STATUS,TREE_03_TRIANGLES} from '../src/world/importedTree03.ts';
test('the 912 stage 03 GLB is byte-identical to supplied asset and embeds its original alpha texture',()=>{
 const bytes=readFileSync(new URL('../public/models/environment/imported/tree_912_stage03.glb',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'bafe97232c70fecdd9fb82567b3c3c6b02995f2207c78e7f92ecf7bdcb1289e4');
 assert.equal(bytes.toString('ascii',0,4),'glTF');
 const jsonLength=bytes.readUInt32LE(12),j=JSON.parse(bytes.toString('utf8',20,20+jsonLength)),start=28+jsonLength;
 const p=j.meshes[0].primitives[0],m=j.materials[p.material];
 assert.equal(j.accessors[p.indices].count/3,TREE_03_TRIANGLES);
 assert.equal(m.name,TREE_03_MATERIAL);assert.equal(m.alphaMode,'MASK');assert.equal(m.alphaCutoff,.45);assert.equal(m.doubleSided,true);
 assert.ok(m.extensions.KHR_materials_unlit);assert.equal(j.accessors[p.attributes.TEXCOORD_0].count,j.accessors[p.attributes.POSITION].count);
 const img=j.images[j.textures[m.pbrMetallicRoughness.baseColorTexture.index].source],view=j.bufferViews[img.bufferView],off=start+(view.byteOffset??0);
 assert.equal(img.mimeType,'image/png');assert.equal(bytes.toString('ascii',off+1,off+4),'PNG');assert.equal(bytes.readUInt32BE(off+16),512);assert.equal(bytes.readUInt32BE(off+20),512);assert.equal(bytes[off+25],6);
 // Reconstruct the actual source buffers for deterministic geometry/placement testing without browser image decoding.
 const floats=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],n=a.type==='VEC3'?3:2;const startOffset=start+(v.byteOffset??0)+(a.byteOffset??0);return new Float32Array(bytes.buffer.slice(bytes.byteOffset+startOffset,bytes.byteOffset+startOffset+a.count*n*4))};
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(floats(p.attributes.POSITION),3));g.setAttribute('normal',new THREE.BufferAttribute(floats(p.attributes.NORMAL),3));g.setAttribute('uv',new THREE.BufferAttribute(floats(p.attributes.TEXCOORD_0),2));
 const a=j.accessors[p.indices],v=j.bufferViews[a.bufferView],indexStart=start+(v.byteOffset??0)+(a.byteOffset??0);g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes.buffer.slice(bytes.byteOffset+indexStart,bytes.byteOffset+indexStart+a.count*2)),1));
 const material=new THREE.MeshBasicMaterial({map:new THREE.Texture(),side:THREE.DoubleSide,alphaTest:.45});material.name=TREE_03_MATERIAL;
 const source=new THREE.Group();source.add(new THREE.Mesh(g,material));prepareImportedTree03(source);
 for(const [i,p] of IMPORTED_TREE_03.entries()){
  assert.ok(validImportedTree(p),JSON.stringify(p));
  const anchor=placeImportedTree03(source,p,i),box=new THREE.Box3().setFromObject(anchor);
  assert.ok(Math.abs(box.max.y-box.min.y-p.height)<.001);
  assert.ok(Math.abs(box.min.y-anchor.position.y)<.001);
  assert.equal(anchor.userData.materialStatus,TREE_03_TEXTURE_STATUS);
  assert.ok(importedTreeRadius(p.height)>.25);
 }
});
test('the earlier 907 OBJ remains archived without mismatched 912 texture',()=>{
 const bytes=readFileSync(new URL('../public/models/environment/imported/tree_03.obj',import.meta.url));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),'a40d6b69839c35fcc26cc5501795c3a36788ce4b');
});
