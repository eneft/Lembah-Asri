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
 assert.throws(()=>validateGameRelease({...orig,objects:{well:{...base,model:undefined,materialMode:'hand-painted'}}}),/material/);
 assert.throws(()=>validateGameRelease({...orig,objects:{well:{...base,materialMode:'bright'}}}),/material/);
});
