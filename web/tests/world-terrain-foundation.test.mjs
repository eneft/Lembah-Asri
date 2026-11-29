import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WORLD_TERRAIN,worldTerrainUV,worldTerrainXZ,HOME_TO_VILLAGE,sampleWorldTerrain,makeWorldTerrainMask } from '../src/world/worldTerrainMasks.ts';
import {createUnifiedWorldTerrain,worldTerrainGrassAllowed} from '../src/world/worldTerrain.ts';
import {homeLandscapeHeight} from '../src/world/homeLandscape.ts';

test('one 88x94m global UV domain, without resets at house or fence',()=>{
  assert.deepEqual(worldTerrainUV(-79,-48),{u:0,v:0});
  assert.deepEqual(worldTerrainUV(9,46),{u:1,v:1});
  for(const [x,z] of HOME_TO_VILLAGE){
    const {u,v}=worldTerrainUV(x,z);
    const p=worldTerrainXZ(u,v);
    assert.ok(Math.abs(p.x-x)<1e-8 && Math.abs(p.z-z)<1e-8);
    assert.ok(sampleWorldTerrain(x,z).dirt>.99,'route must remain continuous');
    assert.equal(worldTerrainGrassAllowed(x,z),false);
  }
  for(let x=-22.5;x<-11;x+=.1)
    assert.ok(sampleWorldTerrain(x,9).dirt>.99,'unbroken gate approach');
  assert.ok(sampleWorldTerrain(-12,15).grass>.65);
});
test('RGBA control map is deterministic, finite and normalized',()=>{
  const bytes=makeWorldTerrainMask(64);
  assert.deepEqual(bytes,makeWorldTerrainMask(64));
  assert.equal(bytes.length,64*64*4);
  for(let i=0;i<bytes.length;i+=4)
    assert.equal(bytes[i]+bytes[i+1]+bytes[i+2]+bytes[i+3],255);
  assert.throws(()=>makeWorldTerrainMask(0));
  for(let x=-79;x<=9;x+=2)for(let z=-48;z<=46;z+=2){
    const w=Object.values(sampleWorldTerrain(x,z));
    assert.ok(w.every(a=>Number.isFinite(a)&&a>=0&&a<=1));
    assert.ok(Math.abs(w.reduce((a,b)=>a+b,0)-1)<1e-10);
  }
});
test('draft is real continuous 3D terrain, original elevation and creek cutout retained',()=>{
  const tex=new THREE.DataTexture(new Uint8Array([150,166,94,255]),1,1);
  const ground=createUnifiedWorldTerrain({grass:tex,dirt:tex},64);
  const pos=ground.geometry.getAttribute('position'),uv=ground.geometry.getAttribute('uv');
  assert.equal(pos.count,89*95);
  assert.equal(uv.count,pos.count);
  for(let i=0;i<pos.count;i+=31){
    const x=ground.position.x+pos.getX(i),z=ground.position.z-pos.getY(i);
    const p=worldTerrainUV(x,z);
    assert.ok(Math.abs(uv.getX(i)-p.u)<1e-6);
    assert.ok(Math.abs(uv.getY(i)-p.v)<1e-6);
    assert.ok(Math.abs(pos.getZ(i)-homeLandscapeHeight(x,z))<1e-5);
  }
  assert.equal(ground.material.transparent,false);
  assert.equal(ground.material.depthWrite,true);
  assert.ok(ground.userData.creekVisualCutout);
  const shader={uniforms:{},vertexShader:'void main(){\n#include <begin_vertex>\n}',
    fragmentShader:'void main(){\n#include <clipping_planes_fragment>\n#include <map_fragment>\n}'};
  ground.material.onBeforeCompile(shader,{});
  assert.match(shader.vertexShader,/vWorldTerrainUV=uv/);
  assert.match(shader.fragmentShader,/texture2D\(uTerrainWeights,vWorldTerrainUV\)/);
  assert.match(shader.fragmentShader,/grassPaint\*weights.r\+dirtPaint\*weights.g/);
  assert.match(shader.fragmentShader,/discard/);
  assert.equal(shader.uniforms.uTerrainWeights.value.image.width,64);
  assert.equal(ground.material.userData.worldTerrainUV,'single-global-atlas');
  ground.geometry.dispose();ground.material.dispose();tex.dispose();
});
