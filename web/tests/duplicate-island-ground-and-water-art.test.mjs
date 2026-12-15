import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {islandMeadowClear,islandGrassFringe} from '../src/world/duplicateIslandMeadow.ts';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {CONCEPT_HOUSE} from '../src/world/duplicateConceptLayout.ts';
import {islandPaintedRiver,MAP_BARU_WATER_ART} from '../src/world/duplicateIslandRiverPaint.ts';
import {watershedGeometry,mountIslandWatershed} from '../src/world/duplicateIslandWater.ts';

test('long tufts grow on hill and yard without escaping footpath, house or water masks',()=>{
 const g=islandHillGeometry(),height=sampleIslandHill(g);
 const a=islandGrassFringe(height);
 assert.ok(a.length>=60&&a.length<=344);
 assert.ok(a.some(p=>p.height>=.52&&p.y>=1.2));
 assert.ok(a.some(p=>Math.hypot(p.x-CONCEPT_HOUSE.x,p.z-CONCEPT_HOUSE.z)<11&&p.y<.2));
 for(const p of a){
  assert.ok(islandMeadowClear(p.x,p.z));
  assert.ok(Math.abs(height(p.x,p.z)-p.y)<.06);
  assert.ok(p.height>=.23&&p.height<=.68);
 }
 assert.deepEqual(a,islandGrassFringe(height));
});

test('river layer uses the same Map Baru body, bed and foam assets without changing flow mesh',()=>{
 const source=fs.readFileSync(new URL('../src/world/masterplanPreview.ts',import.meta.url),'utf8');
 for(const tile of MAP_BARU_WATER_ART)assert.ok(source.includes(tile));
 const art={paint:new T.Texture(),bed:new T.Texture(),foam:new T.Texture()};
 const time={value:0},water=islandPaintedRiver(art,time),expected=watershedGeometry();
 assert.equal(water.uniforms.time,time);assert.equal(water.uniforms.foam.value,art.foam);
 assert.match(water.fragmentShader,/texture2D\(foam/);
 assert.match(water.fragmentShader,/plunge/);
 assert.match(water.fragmentShader,/1\.-estuary/);
 assert.doesNotMatch(water.fragmentShader,/wRidge|filaments/);
 assert.match(water.fragmentShader,/channelDepth/);
 assert.match(water.fragmentShader,/drift=s-time\*\.35/);
 assert.match(water.fragmentShader,/fall\*fallingFoam/);
 const old=islandPaintedRiver(art,time,false);
 assert.match(old.fragmentShader,/curtain,fall\*\.96/);
 assert.doesNotMatch(old.fragmentShader,/channelDepth/);
 const s=new T.Scene(),tick=mountIslandWatershed(s,true,art);
 const m=s.getObjectByName('Hulu, air terjun, sungai dan muara timur');
 assert.deepEqual(m.geometry.attributes.position.array,expected.attributes.position.array);
 assert.deepEqual(m.geometry.attributes.uv.array,expected.attributes.uv.array);
 assert.equal(m.material.depthWrite,false);
 tick(1.8);assert.equal(m.material.uniforms.time.value,1.8);
 const loam=fs.readFileSync(new URL('../public/textures/terrain/island_loam_albedo.webp',import.meta.url));
 assert.equal(loam.toString('ascii',8,12),'WEBP');
 assert.ok(loam.length<65000);
});

test('plain and wet old-map stones use the Map Baru 02 source without replacing UVs, positions or slots',async()=>{
 const {applyIslandRockArt,ISLAND_ROCK_ALBEDO}=await import('../src/world/duplicateIslandRockArt.ts');
 const map=new T.Texture(),normalMap=new T.Texture(),paint=new T.Texture();
 const m=new T.MeshStandardMaterial({map,normalMap}),geom=new T.DodecahedronGeometry(.62);
 const mesh=new T.Mesh(geom,m),pts=geom.getAttribute('position'),uv=geom.getAttribute('uv');
 applyIslandRockArt(m,paint,true);
 const key=m.customProgramCacheKey();
 applyIslandRockArt(m,paint,true);
 assert.equal(m.customProgramCacheKey(),key);
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>',uniforms:{}};
 m.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/vec3 originalStonePaint/);
 assert.equal(shader.uniforms.oldRockPaint.value,paint);
 assert.equal(m.userData.islandRockAlbedo,ISLAND_ROCK_ALBEDO);
 assert.equal(mesh.material,m);assert.equal(m.map,map);assert.equal(m.normalMap,normalMap);
 assert.equal(mesh.geometry.getAttribute('uv'),uv);assert.equal(mesh.geometry.getAttribute('position'),pts);
 const stone=fs.readFileSync(new URL('../public/textures/terrain/island_rock_map_baru_02.webp',import.meta.url));
 assert.equal(stone.toString('ascii',8,12),'WEBP');
 assert.ok(stone.length<65000);
});

test('village road uses flat textured soil, grassy shoulders and sparse shoulder chips',async()=>{
 const {ISLAND_VILLAGE_ROAD,villageRoadSpan,villageRoadCrown,villageRoadChips}=await import('../src/world/duplicateIslandRoadArt.ts');
 const {makeIslandSurfaceMaterial}=await import('../src/world/duplicateIslandSurfaceArt.ts');
 const tiles={grass:new T.Texture(),earth:new T.Texture()};
 const path=makeIslandSurfaceMaterial(tiles,'trail',true,true);
 const shader={fragmentShader:'#include <common>\n#include <map_fragment>',vertexShader:'#include <common>\n#include <begin_vertex>',uniforms:{}};
 path.onBeforeCompile(shader);
 assert.match(path.customProgramCacheKey(),new RegExp(ISLAND_VILLAGE_ROAD));
 assert.match(shader.vertexShader,/attribute float trailCross/);
 assert.match(shader.fragmentShader,/shoulderMask/);
 assert.match(shader.fragmentShader,/texture2D\(roadEarth/);
 assert.doesNotMatch(makeIslandSurfaceMaterial(tiles,'trail',true).customProgramCacheKey(),new RegExp(ISLAND_VILLAGE_ROAD));
 assert.equal(villageRoadCrown(0),0);
 assert.equal(villageRoadCrown(1),0);
 assert.ok(villageRoadSpan(6,8,1.38)<=1.58);
 const chips=villageRoadChips();
 assert.ok(chips.length>20&&chips.length<140);
 assert.ok(chips.every(p=>p.h<.08&&p.w<.18));
 assert.ok(!chips.some(p=>p.x>5.28&&p.x<8.72&&p.z>1.98&&p.z<9.12));
});
