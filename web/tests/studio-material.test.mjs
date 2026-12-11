import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {applyStudioMaterial} from '../src/world/studioMaterial.ts';
import {applyReleasedObjects} from '../src/world/studioReleaseClient.ts';
import {diffStudioDraft} from '../src/world/studioCompare.ts';
import {validateGameRelease,emptyRelease} from '../src/world/studioReleaseData.ts';

test('per-object material preserves textures, maps and cache; original can be restored',()=>{
 const g=new T.BoxGeometry(),map=new T.Texture(),normalMap=new T.Texture();
 const original=new T.MeshStandardMaterial({map,normalMap,metalness:0,roughness:.9,transparent:true});
 const bare=new T.MeshStandardMaterial(),one=new T.Mesh(g,[original,original,bare]),two=new T.Mesh(g,original);
 applyStudioMaterial(one,'hand-painted');
 const [painted,reuse,unchanged]=one.material;
 assert.notEqual(painted,original);assert.equal(painted,reuse);assert.equal(unchanged,bare);
 for(const key of ['map','normalMap','metalness','roughness','transparent'])assert.equal(painted[key],original[key]);
 assert.equal(original.toneMapped,true);assert.equal(painted.toneMapped,false);
 assert.equal(two.material,original);
 const shader={fragmentShader:'#include <opaque_fragment>'};painted.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/mix\(diffuseColor.rgb, outgoingLight, 0.38\)/);
 applyStudioMaterial(one,undefined);assert.equal(one.material[0],original);
 applyStudioMaterial(one,'hand-painted');assert.equal(one.material[0],painted);
});
test('public snapshot applies mode only to the selected copy and does not change collision',()=>{
 const material=new T.MeshStandardMaterial({map:new T.Texture()}),root=new T.Group();
 root.add(new T.Mesh(new T.BoxGeometry(1,2,1),material));
 const source={root,clips:[],bounds:new T.Box3().setFromObject(root)}, hash='a'.repeat(64);
 const scene=new T.Scene(),ids=['prop:0111111111111111','prop:0222222222222222'];
 const base={x:1,z:2,yaw:0,scale:1,height:2,model:hash};
 const orig={...emptyRelease(),objects:{[ids[0]]:base,[ids[1]]:{...base,x:4}}};
 const painted=validateGameRelease({...orig,objects:{...orig.objects,[ids[0]]:{...base,materialMode:'hand-painted'}}});
 assert.deepEqual(diffStudioDraft(painted,orig).objects.changed,[ids[0]]);
 const getSolids=(data,s)=>applyReleasedObjects([],()=>0,data,s,undefined,new Map([[hash,source]]));
 assert.deepEqual(getSolids(painted,scene),getSolids(orig,new T.Scene()));
 assert.equal(scene.children[0].children[0].children[0].children[0].material.customProgramCacheKey(),'studio-hand-painted-v1');
 assert.equal(scene.children[1].children[0].children[0].children[0].material,material);
 assert.equal(validateGameRelease({...orig,objects:{well:{...base,model:undefined,materialMode:'satin'}}}).objects.well.materialMode,'satin');
 assert.throws(()=>validateGameRelease({...orig,objects:{well:{...base,materialMode:'bright'}}}),/material/);
});

test('original house shaders and textures are restored; batch edits only affect the requested instance',async()=>{
 const {studioInstance,showStudioSlotMaterial,copyStudioSlot}=await import('../src/world/masterplanStudioSlots.ts');
 const mat=new T.MeshLambertMaterial({map:new T.Texture(),alphaTest:.35,side:T.DoubleSide});
 const g=new T.BoxGeometry(),house=new T.Group(),mesh=new T.Mesh(g,mat);
 house.add(mesh);
 const houseSlot={id:'well',anchor:house,label:'Sumur',height:2};
 const data={...emptyRelease(),objects:{well:{x:2,z:3,yaw:0,scale:1,materialMode:'glossy'}}};
 applyReleasedObjects([houseSlot],()=>0,validateGameRelease(data));
 assert.equal(mesh.material.roughness,.22);assert.equal(mesh.material.map,mat.map);assert.equal(mesh.material.alphaTest,.35);
 assert.equal(copyStudioSlot('copy:0123456789abcdef:well',houseSlot).anchor.children[0].material,mat);
 showStudioSlotMaterial(houseSlot,true,false);
 assert.equal(mesh.material,mat);

 const batch=new T.InstancedMesh(g,mat,2);
 batch.setMatrixAt(0,new T.Matrix4().makeTranslation(1,2,3));batch.setMatrixAt(1,new T.Matrix4().makeTranslation(4,5,6));
 const entry=studioInstance(batch,0,{id:'banana:0',label:'Pisang A',height:1});
 const matrix=new T.Matrix4();
 showStudioSlotMaterial(entry,true,false,'matte');
 assert.equal(entry.anchor.children.length,1);assert.equal(entry.anchor.children[0].material.roughness,1);
 batch.getMatrixAt(0,matrix);assert.equal(matrix.elements[13],-1000);
 batch.getMatrixAt(1,matrix);assert.deepEqual(matrix.elements.slice(12,15),[4,5,6]);assert.equal(batch.material,mat);
 showStudioSlotMaterial(entry,true,false);
 assert.equal(entry.anchor.children.length,0);batch.getMatrixAt(0,matrix);assert.deepEqual(matrix.elements.slice(12,15),[1,2,3]);
});
