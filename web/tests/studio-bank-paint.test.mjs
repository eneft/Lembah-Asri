import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createBanks} from '../src/world/masterplanBanks.ts';
import {studioPaintHit} from '../src/world/studioTerrainBrushHit.ts';
import {createStudioTerrainLayer} from '../src/world/studioTerrainLayer.ts';
import {PLAN,riverAt} from '../src/world/masterplanLayout.ts';
import {emptyRelease,validateGameRelease} from '../src/world/studioReleaseData.ts';

function platform(x,y,z){
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
 mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);mesh.updateMatrixWorld(true);return mesh;
}
function down(x,z){return new THREE.Raycaster(new THREE.Vector3(x,8,z),new THREE.Vector3(0,-1,0))}
test('texture brush hits the exposed bank over ground, while normal terrain still paints',()=>{
 const x=-30,z=25,r=riverAt(x,z),ground=platform(x,r.water-.8,z),bank=platform(x,r.water+.40,z);
 assert.ok(Math.abs(studioPaintHit(down(x,z),ground,bank)?.y-(r.water+.4))<1e-6);
 bank.position.y=r.water-.2;bank.updateMatrixWorld(true);
 assert.equal(studioPaintHit(down(x,z),ground,bank),undefined,'do not target the submerged bed');
 const meadow=platform(-21,0,-24);
 assert.ok(Math.abs(studioPaintHit(down(-21,-24),meadow,bank)?.y)<1e-7);
 assert.equal(studioPaintHit(down(-21,-24),meadow,bank,true),undefined,'bank-only materials do not target the meadow');
});
test('authored bank appearance is unchanged without paint; paint only blends above the waterline',()=>{
 const t=new THREE.Texture(),textures={soil:t,grass:t,gravel:t};
 const studio=createStudioTerrainLayer(PLAN.bounds);
 const [original]=createBanks(textures),[edited]=createBanks(textures,studio);
 const src=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#define BASIC\n#include <color_fragment>'});
 const normal=src(),withPaint=src();
 original.material.onBeforeCompile(normal);edited.material.onBeforeCompile(withPaint);
 assert.equal(normal.fragmentShader.includes('bankCoverage'),false);
 assert.ok(withPaint.fragmentShader.includes('smoothstep(.015,.14,oldBankUV.z)'));
 assert.equal(withPaint.uniforms.studioTerrainMask,studio.uniforms.studioTerrainMask);
 assert.deepEqual(edited.geometry.attributes.position.array,original.geometry.attributes.position.array);
 assert.deepEqual(edited.geometry.index.array,original.geometry.index.array);
 const before=studio.snapshot();
 assert.equal(studio.stamp(-33,23,{layer:'grass',radius:3,strength:1,hardness:.45},before),true);
 const encoded=studio.encode(),restored=createStudioTerrainLayer(PLAN.bounds,encoded);
 assert.deepEqual(restored.snapshot(),studio.snapshot());
});

test('new materials have a separate, backward-compatible release mask',()=>{
 const studio=createStudioTerrainLayer(PLAN.bounds);
 const old=studio.snapshot();
 assert.equal(studio.stamp(-33,23,{layer:'grass',radius:3,strength:1,hardness:.45},old),true);
 const base=studio.encode(),baseBytes=studio.snapshot();
 const brush={radius:3,strength:1,hardness:.45};
 for(const [layer,x] of [['wet-earth',-33],['gravel',-25]])
  assert.equal(studio.stampRiver(x,23,{...brush,layer},studio.riverSnapshot()),true);
 const riverPaint=studio.encodeRiver();
 assert.ok(studio.riverSnapshot().includes(1));assert.ok(studio.riverSnapshot().includes(255));
 assert.deepEqual(studio.snapshot(),baseBytes,'river brushes do not alter legacy terrain paint');
 const release=validateGameRelease({...emptyRelease(),terrain:base,riverPaint});
 const restored=createStudioTerrainLayer(PLAN.bounds,release.terrain,release.riverPaint);
 assert.deepEqual(restored.snapshot(),baseBytes);
 assert.deepEqual(restored.riverSnapshot(),studio.riverSnapshot());
 assert.equal(createStudioTerrainLayer(PLAN.bounds,base).encodeRiver(),null);
 assert.equal(validateGameRelease({...emptyRelease(),riverPaint:null}).riverPaint,null);
 assert.throws(()=>validateGameRelease({...emptyRelease(),riverPaint:{...riverPaint,pixels:'AAAA'}}));
});
