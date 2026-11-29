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
    fragmentShader:'void main(){\n#include <clipping_planes_fragment>\n#include <map_fragment>\n#include <color_fragment>\n#include <alphamap_fragment>\n}'};
  ground.material.onBeforeCompile(shader,{});
  assert.match(shader.vertexShader,/vTerrainWorld=\(modelMatrix\*vec4\(transformed,1\.0\)\)\.xyz/);
  assert.match(shader.fragmentShader,/vWorldTerrainUV=\(terrainXZ-uWorldDomain\.xy\)\/uWorldDomain\.zw/);
  assert.match(shader.fragmentShader,/texture2D\(uTerrainWeights,vWorldTerrainUV\)/);
  assert.match(shader.fragmentShader,/grassPaint\*weights.r\+dirtPaint\*weights.g/);
  assert.match(shader.fragmentShader,/discard/);
  assert.equal(shader.uniforms.uTerrainWeights.value.image.width,64);
  assert.equal(ground.material.userData.worldTerrainUV,'single-global-atlas');
  ground.geometry.dispose();ground.material.dispose();tex.dispose();
});

test('preview is explicit; story chapter and legacy scene cannot opt in',async()=>{
  const {isUnifiedTerrainPreview}=await import('../src/world/unifiedTerrainPreview.ts');
  assert.equal(isUnifiedTerrainPreview('?terrain=unified'),true);
  assert.equal(isUnifiedTerrainPreview(''),false);
  assert.equal(isUnifiedTerrainPreview('?terrain=unified&bab=pulang'),false);
  assert.equal(isUnifiedTerrainPreview('?terrain=unified&scene=legacy'),false);
});
test('ground, garden, shoulder and bank use one shared sampler and global coordinate frame',async()=>{
  const {createWorldTerrainPaint,bindWorldTerrainPaint,disposeWorldTerrainPaint}
    =await import('../src/world/worldTerrainMaterial.ts');
  const {GardenSurface}=await import('../src/world/gardenSurface.ts');
  const tex=new THREE.DataTexture(new Uint8Array([144,164,92,255]),1,1);
  const paint=createWorldTerrainPaint({grass:tex,dirt:tex},64);
  const farm=new GardenSurface();
  for(const kind of ['ground','garden','shoulder','bank']){
    const mat=new THREE.MeshBasicMaterial();
    if(kind==='garden')farm.bind(mat);
    bindWorldTerrainPaint(mat,paint,kind);
    const shader={uniforms:{},vertexShader:'void main(){\n#include <begin_vertex>\n}',
      fragmentShader:'void main(){\n#include <map_fragment>\n#include <color_fragment>\n#include <alphamap_fragment>\n}'};
    mat.onBeforeCompile(shader,{});
    assert.equal(shader.uniforms.uTerrainWeights.value,paint.mask);
    assert.equal(shader.uniforms.uWorldGrass.value,paint.grass);
    assert.equal(shader.uniforms.uWorldDirt.value,paint.dirt);
    assert.match(shader.fragmentShader,/vWorldTerrainUV=\(terrainXZ-uWorldDomain\.xy\)\/uWorldDomain\.zw/);
    if(kind==='garden'){
      assert.ok(shader.fragmentShader.indexOf('diffuseColor.rgb=worldPigment')<
        shader.fragmentShader.indexOf('vec3 earth = texture2D(uGardenPigment'));
      assert.match(shader.fragmentShader,/if\(vPlotPaint.z<=.00001\)discard/);
      assert.ok(shader.uniforms.uFarmSoil);
    }
    if(kind==='bank')assert.match(shader.fragmentShader,/smoothstep\(-.15,.055,vTerrainWorld.y\)/);
    mat.dispose();
  }
  disposeWorldTerrainPaint(paint);tex.dispose();
});

test('baked atlas resolution and secondary UV preserve authored local mask coordinates',async()=>{
  const {worldAtlasSize,stampWorldAtlasUV,worldAtlasMap,markWorldAtlas}=await import('../src/world/worldTerrainAtlas.ts');
  assert.equal(worldAtlasSize(8192,false),4096);
  assert.equal(worldAtlasSize(8192,true),2048);
  assert.equal(worldAtlasSize(1024,false),1024);
  const atlas=new THREE.DataTexture(new Uint8Array(4),1,1);
  const mat=new THREE.MeshBasicMaterial();
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(4,4),mat);
  mesh.position.set(-16.5,0,9);mesh.rotation.x=-Math.PI/2;
  const orig=Array.from(mesh.geometry.getAttribute('uv').array);
  stampWorldAtlasUV(mesh);
  assert.deepEqual(Array.from(mesh.geometry.getAttribute('uv').array),orig);
  const uv=mesh.geometry.getAttribute('uv1');
  const point=new THREE.Vector3().fromBufferAttribute(mesh.geometry.getAttribute('position'),0).applyMatrix4(mesh.matrixWorld);
  const expected=worldTerrainUV(point.x,point.z);
  assert.ok(Math.abs(uv.getX(0)-expected.u)<1e-6 && Math.abs(uv.getY(0)-expected.v)<1e-6);
  const secondary=worldAtlasMap(atlas,1);
  assert.equal(secondary.source,atlas.source);
  assert.equal(secondary.channel,1);assert.equal(atlas.channel,0);
  markWorldAtlas(mat,atlas,'shoulder');
  assert.equal(mat.userData.worldAtlasRevision,'world-albedo-baked-v1');
  secondary.dispose();atlas.dispose();mat.dispose();mesh.geometry.dispose();
});

test('inside and outside ground cover obey one baked terrain palette and path mask',async()=>{
  const {conformWorldGrass,UNIFIED_GRASS_PALETTE}=await import('../src/world/worldTerrainCover.ts');
  const atlas=new THREE.DataTexture(new Uint8Array([145,165,94,255]),1,1);
  const group=new THREE.Group();
  for(const name of ['Courtyard green grass clumps','Green grass tufts']){
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(.1,.1,.1),
      new THREE.MeshBasicMaterial({color:'#ffff00'}),2);
    mesh.name=name;
    mesh.setMatrixAt(0,new THREE.Matrix4().makeTranslation(-16.5,0,9));
    mesh.setMatrixAt(1,new THREE.Matrix4().makeTranslation(-12,0,15));
    group.add(mesh);
  }
  assert.deepEqual(conformWorldGrass(group,atlas),{count:2,removed:2});
  for(const mesh of group.children){
    assert.equal(mesh.count,1);
    assert.equal(mesh.material.color.getHexString(),UNIFIED_GRASS_PALETTE.green.slice(1));
    const matrix=new THREE.Matrix4();mesh.getMatrixAt(0,matrix);
    assert.equal(matrix.elements[12],-12);
    assert.equal(matrix.elements[14],15);
    assert.equal(mesh.userData.worldGrassPaint,'one-atlas-ground-cover-v1');
    mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
  atlas.dispose();
});

test('terrain pigment grades are consistent between live prototype and baked atlas',async()=>{
  const fs=await import('node:fs');
  const atlas=fs.readFileSync(new URL('../src/world/worldTerrainAtlas.ts',import.meta.url),'utf8');
  const material=fs.readFileSync(new URL('../src/world/worldTerrainMaterial.ts',import.meta.url),'utf8');
  const correction='vec3(.84,1.03,1.62)+vec3(0.,0.,.027)';
  assert.ok(atlas.includes(correction), 'baked world uses jade-olive linear pigment');
  assert.ok(material.includes(correction),'unbaked preview exactly shares grass grading');
  // Continue to derive all pigment from the global UV and same source art.
  assert.match(atlas,/vec2 xz=uDomain.xy\+vAtlasUV\*uDomain.zw/);
  assert.match(material,/vec2 terrainXZ=vTerrainWorld.xz/);
});
