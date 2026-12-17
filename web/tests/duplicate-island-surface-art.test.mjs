import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {islandMeadowClear,islandMeadowRoots} from '../src/world/duplicateIslandMeadow.ts';
import {fitIslandTreeVisual,makeIslandSurfaceMaterial} from '../src/world/duplicateIslandSurfaceArt.ts';
import {masterplanGroundPaint} from '../src/world/masterplanGroundPaint.ts';

test('Konsep Lama follows the same Map Baru texture code with separate world masks and no geometry changes',()=>{
 const tiles={grass:new T.Texture(),earth:new T.Texture()};
 for(const mode of ['turf','earth','trail']){
  const m=makeIslandSurfaceMaterial(tiles,mode);
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
  m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.grass.value,tiles.grass);assert.equal(shader.uniforms.earth.value,tiles.earth);
  assert.ok(shader.fragmentShader.includes(masterplanGroundPaint));
  assert.equal(m.transparent,mode==='trail');
  assert.match(shader.vertexShader,/islandWorld=\(modelMatrix/);
  assert.equal(shader.fragmentShader.includes('vTrailWeight'),mode==='trail');
 }
});

test('ground cover stays stable, follows the island mesh and leaves terrain routes and water clear',()=>{
 const terrain=islandHillGeometry(),surface=sampleIslandHill(terrain);
 const positions=Array.from(terrain.getAttribute('position').array);
 const a=islandMeadowRoots(surface,[]),b=islandMeadowRoots(surface,[]);
 assert.ok(a.length>4000&&a.length<8500,a.length);
 assert.deepEqual(a,b);
 assert.deepEqual(Array.from(terrain.getAttribute('position').array),positions);
 assert.ok(a.every(p=>Math.abs(p.y-surface(p.x,p.z))<=.021&&p.height<=.52&&islandMeadowClear(p.x,p.z)));
 for(const [x,z] of [[-30.4,47],[0,5.5],[7,26],[-16.2,-37.25],[18.7,-18],[-34,-39]])assert.equal(islandMeadowClear(x,z),false);
 assert.ok(a.some(p=>p.y>6));assert.ok(a.some(p=>p.z>24&&p.y<.1));
});

test('shared painted tree variants fit the authored canopy and base without moving root or collision',()=>{
 const src=new T.Group(),dst=new T.Group();
 const mesh=new T.Mesh(new T.BoxGeometry(4,6,5));mesh.position.set(1,2,-4);src.add(mesh);
 const old=new T.Mesh(new T.BoxGeometry(3,5,4));old.position.set(.75,2.5,-.55);dst.add(old);
 const oldBox=new T.Box3().setFromObject(dst),srcBox=new T.Box3().setFromObject(src);
 const fitted=new T.Box3().setFromObject(fitIslandTreeVisual(src,dst));
 assert.ok(Math.abs(fitted.min.y-oldBox.min.y)<1e-6);assert.ok(Math.abs(fitted.max.y-oldBox.max.y)<1e-6);
 assert.ok(fitted.min.x>=oldBox.min.x-.001&&fitted.max.x<=oldBox.max.x+.001);
 assert.ok(fitted.min.z>=oldBox.min.z-.001&&fitted.max.z<=oldBox.max.z+.001);
 assert.deepEqual(new T.Box3().setFromObject(src),srcBox);
});

test('spring turf, exposed earth and road shoulders share world coordinates across the island',()=>{
 const tiles={grass:new T.Texture(),earth:new T.Texture(),spring:true};
 for(const mode of ['turf','earth','trail']){
  const m=makeIslandSurfaceMaterial(tiles,mode,true,mode==='trail');
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>'};
  m.onBeforeCompile(shader);
  assert.equal(shader.uniforms.grass.value,tiles.grass);
  assert.equal(shader.uniforms.earth.value,tiles.earth);
  assert.match(shader.fragmentShader,/springGrass\(grass,xz\)/);
  assert.match(shader.fragmentShader,/springEarth\(earth,xz\)/);
  assert.doesNotMatch(shader.fragmentShader,/yardEdge|plazaEdge/);
 }
});

test('reference cliff pigment is isolated from trail and legacy turf shaders',()=>{
 const tiles={grass:new T.Texture(),earth:new T.Texture(),outcrop:new T.Texture(),edge:new T.Texture(),spring:true};
 const shader=()=>({uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>'});
 const a=makeIslandSurfaceMaterial(tiles,'turf',true);
 const b=makeIslandSurfaceMaterial({...tiles,referenceCliff:true},'turf',true);
 const sa=shader(),sb=shader(),sc=shader();
 a.onBeforeCompile(sa); b.onBeforeCompile(sb);
 makeIslandSurfaceMaterial({...tiles,referenceCliff:true},'trail',true).onBeforeCompile(sc);
 assert.equal(sa.uniforms.outcrop.value,sb.uniforms.outcrop.value);
 assert.doesNotMatch(sa.fragmentShader,/float damp /);
 assert.match(sb.fragmentShader,/rockPigment/);
 assert.match(sb.fragmentShader,/dFdx\(rockHeight\)/);
 assert.doesNotMatch(sc.fragmentShader,/rockPigment/);
 assert.notEqual(a.customProgramCacheKey(),b.customProgramCacheKey());
});
