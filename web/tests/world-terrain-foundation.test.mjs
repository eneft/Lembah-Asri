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
  assert.match(shader.fragmentShader,/worldTerrainPigment\(terrainXZ,weights\)/);
  assert.match(shader.fragmentShader,/discard/);
  assert.equal(shader.uniforms.uTerrainWeights.value.image.width,64);
  assert.equal(ground.material.userData.worldTerrainUV,'single-global-atlas');
  ground.geometry.dispose();ground.material.dispose();tex.dispose();
});

test('unified terrain is default; explicit legacy terrain and other scenes are excluded',async()=>{
  const {isUnifiedTerrainPreview}=await import('../src/world/unifiedTerrainPreview.ts');
  assert.equal(isUnifiedTerrainPreview('?terrain=unified'),true);
  assert.equal(isUnifiedTerrainPreview(''),true);
  assert.equal(isUnifiedTerrainPreview('?view=sungai'),true);
  assert.equal(isUnifiedTerrainPreview('?terrain=legacy'),false);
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
    assert.equal(mat.userData.worldReferenceLivePaint,'coordinate-painted-spring-v5-garden-earth');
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
  assert.equal(mat.userData.worldAtlasRevision,'world-albedo-v9-garden-earth');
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

test('live paint and the baked atlas use the same authored pigment function', async () => {
  const {readFileSync} = await import('node:fs');
  const {WORLD_PIGMENT_GLSL, WORLD_ALBEDO_FILES, HOME_REFERENCE_TERRAIN} = await import('../src/world/worldTerrainMaterial.ts');
  const atlas = readFileSync(new URL('../src/world/worldTerrainAtlas.ts', import.meta.url), 'utf8');
  assert.match(atlas, /WORLD_PIGMENT_GLSL,\s*'vec3 encodeSRGB/);
  assert.match(atlas, /worldTerrainPigment\(xz,w\)/);
  const tex = new THREE.DataTexture(new Uint8Array([128, 142, 78, 255]), 1, 1);
  const ground = createUnifiedWorldTerrain({grass: tex, dirt: tex}, 16);
  const shader = {uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <map_fragment>'};
  ground.material.onBeforeCompile(shader, {});
  assert.ok(shader.fragmentShader.includes(WORLD_PIGMENT_GLSL));
  assert.equal(WORLD_ALBEDO_FILES.grass,'./textures/terrain/spring_meadow_ground.webp');
  assert.equal(WORLD_ALBEDO_FILES.dirt,'./textures/terrain/garden_footway_33ae152.webp');
  assert.equal(HOME_REFERENCE_TERRAIN.grassTileMetres,4);
  assert.equal(HOME_REFERENCE_TERRAIN.dirtTileMetres,2.5);
  assert.match(WORLD_PIGMENT_GLSL,/xz \* \.25/);
  assert.match(WORLD_PIGMENT_GLSL,/mix\(meadowA,meadowB,\.36\)/);
  assert.match(WORLD_PIGMENT_GLSL,/vec2 worldGrassPhase\(vec2 xz\)/);
  assert.match(WORLD_PIGMENT_GLSL,/cellUV=mat2\(\.965,-\.262,\.262,\.965\)\*\(xz\/23\.0\)/);
  assert.match(WORLD_PIGMENT_GLSL,/f=f\*f\*\(3\.0-2\.0\*f\)/);
  assert.match(WORLD_PIGMENT_GLSL,/grassUV = xz \* \.25 \+ warp \+ \.82 \* worldGrassPhase\(xz\)/);
  assert.equal((WORLD_PIGMENT_GLSL.match(/texture2D\(uWorldGrass/g)??[]).length,2,
    'macro de-tiling must retain the original mobile two-grass-sampler budget');
  assert.equal(HOME_REFERENCE_TERRAIN.macroPhaseMetres,23);
  assert.equal(HOME_REFERENCE_TERRAIN.macroPhaseAmplitude,.82);
  for (const path of Object.values(WORLD_ALBEDO_FILES)) {
    const bytes = readFileSync(new URL('../public/' + path, import.meta.url));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    assert.ok(bytes.length < 128 * 1024, 'each painted tile fits the mobile download budget');
  }
  ground.geometry.dispose();
  ground.material.dispose();
  tex.dispose();
});

test('verge colonies populate both sides of the gate and use the existing grass and leaf batches', async () => {
  const {scatterVillageVerge} = await import('../src/world/villageVerge.ts');
  const {createInstancedGrass} = await import('../src/world/lowPolyGrass.ts');
  const {createHomeArtPass, scatterHomeUndergrowth} = await import('../src/world/homeArtPass.ts');
  const {isWorkedGarden} = await import('../src/world/gardenLayout.ts');
  const {creekCenterX, creekWidth} = await import('../src/world/creekCourse.ts');
  const {createHomeCreekVegetation} = await import('../src/world/homeCreek.ts');
  const verge = scatterVillageVerge();
  assert.deepEqual(verge, scatterVillageVerge());
  assert.ok(verge.grass.length >= 300 && verge.grass.length < 1200);
  assert.ok(verge.leaves.length >= 60 && verge.leaves.length < 170);
  assert.ok(verge.flowers.length >= 60 && verge.flowers.length < 300);
  for (const plants of [verge.grass, verge.leaves, verge.flowers]) {
    assert.ok(plants.some(p => p.x < -16.8 && p.z > 11 && p.z < 15), 'tree and inner fence');
    assert.ok(plants.some(p => p.x > -16.8 && p.x < -12 && p.z > 11), 'outside the gate');
    assert.ok(plants.some(p => p.x > 0 && p.z < 18), 'scenic road');
    for (const {x, z} of plants) {
      assert.ok(worldTerrainGrassAllowed(x, z));
      assert.ok(!isWorkedGarden(x, z));
      assert.ok(Math.abs(x - creekCenterX(z)) - creekWidth(z) / 2 >= 4.3);
      assert.ok(!(x < -40 && x > -54 && Math.abs(z - 8.6) < 2.6), 'clear bridge landing');
    }
  }
  const cover = createInstancedGrass(73137, () => false, homeLandscapeHeight, verge.grass);
  assert.equal(cover.children.length, 2);
  assert.equal(cover.children.reduce((sum, mesh) => sum + mesh.count, 0), verge.grass.length);
  const art = createHomeArtPass(verge.leaves);
  const understory = art.getObjectByName('Natural varied understory meadow');
  const originalCount = scatterHomeUndergrowth().length;
  assert.equal(understory.count, originalCount + verge.leaves.length);
  const matrix = new THREE.Matrix4();
  const creek = createHomeCreekVegetation(verge.flowers);
  const flowers = creek.getObjectByName('White wildflowers along the grassy creek');
  assert.equal(creek.children.length, createHomeCreekVegetation().children.length);
  assert.equal(flowers.count, creek.userData.flowerInstances + verge.flowers.length);
  const color = new THREE.Color();
  verge.flowers.forEach((p, i) => {
    const index = creek.userData.flowerInstances + i;
    flowers.getMatrixAt(index, matrix);
    flowers.getColorAt(index, color);
    assert.ok(Math.abs(matrix.elements[13] - homeLandscapeHeight(p.x, p.z)) < 1e-5);
    assert.equal(color.getHex(), p.golden ? 0xffdc69 : 0xffffff);
  });
  verge.leaves.forEach((p, i) => {
    understory.getMatrixAt(originalCount + i, matrix);
    assert.ok(Math.abs(matrix.elements[13] - (homeLandscapeHeight(p.x, p.z) - .025)) < 1e-5);
  });
});

test('spring meadow uses dense real curved blades across the shared terrain',async()=>{
  const {SPRING_MEADOW,scatterSpringMeadow,springGrassAllowed,springGroundHeight,
    makeSpringGrassGeometry,createSpringMeadow,updateSpringMeadow,disposeSpringMeadow}=await import('../src/world/springMeadow.ts');
  const {isWorkedGarden}=await import('../src/world/gardenLayout.ts');
  const {creekCenterX,creekWidth}=await import('../src/world/creekCourse.ts');
  const mobile=scatterSpringMeadow(true),desktop=scatterSpringMeadow(false);
  assert.deepEqual(mobile,scatterSpringMeadow(true));
  assert.ok(mobile.length>9000&&mobile.length<25000,'mobile density budget '+mobile.length);
  assert.ok(desktop.length>mobile.length&&desktop.length<40000,'desktop density budget '+desktop.length);
  for(const p of mobile){
    assert.ok(springGrassAllowed(p.x,p.z));
    assert.ok(!isWorkedGarden(p.x,p.z));
    assert.ok(Math.abs(p.x-creekCenterX(p.z))>=creekWidth(p.z)/2+4.3);
    assert.ok(sampleWorldTerrain(p.x,p.z).dirt<.30);
    assert.ok(Number.isFinite(springGroundHeight(p.x,p.z)));
  }
  for(const [x,z] of HOME_TO_VILLAGE)assert.equal(springGrassAllowed(x,z),false);
  for(const [name,filter] of [
    ['courtyard',p=>p.x>-41&&p.x<-18&&p.z>-14&&p.z<14],
    ['gate exterior',p=>p.x>-16&&p.x<0&&p.z>10&&p.z<20],
    ['far hills',p=>p.x<-60||p.z>32||p.z<-32]
  ])assert.ok(mobile.filter(filter).length>100,name+' must have actual grass coverage');
  for(let v=0;v<SPRING_MEADOW.variants;v++){
    for(const lod of [0,1,2]){
      const g=makeSpringGrassGeometry(v,lod),n=g.userData.blades;
      assert.equal(g.getAttribute('position').count,n*7);
      assert.equal(g.index.count,n*15);
      assert.equal(g.getAttribute('color').count,n*7);
      assert.ok(g.getAttribute('position').array.some(y=>y>.14));
      g.dispose();
    }
  }
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  const group=createSpringMeadow(true);scene.add(group);
  assert.equal(group.userData.instances,mobile.length);
  assert.ok(group.children.length>=20&&group.children.length<=36);
  const chunk=group.children[0];
  const initial=chunk.count;
  camera.position.copy(chunk.position);updateSpringMeadow(scene,camera,1);
  assert.equal(chunk.geometry.userData.lod,0);
  assert.equal(chunk.count,initial);
  camera.position.x+=45;updateSpringMeadow(scene,camera,2);
  assert.equal(chunk.geometry.userData.lod,2);
  assert.ok(chunk.count<initial&&chunk.visible);
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};
  chunk.material.onBeforeCompile(shader,{});
  assert.ok(shader.vertexShader.includes('meadowSway'));
  assert.equal(shader.uniforms.uSpringWind.value,2);
  disposeSpringMeadow(scene);
  assert.equal(scene.children.length,0);
});


test('coordinate-authored courtyard stays clear and the garden stays independent',async()=>{
  const {springGrassAllowed}=await import('../src/world/springMeadow.ts');
  const {isWorkedGarden}=await import('../src/world/gardenLayout.ts');
  const {WORLD_PIGMENT_GLSL,ORIGINAL_WORLD_ALBEDO_FILES}=await import('../src/world/worldTerrainMaterial.ts');
  for(const [x,z] of [[-32.5,-1],[-34,5],[-29.5,7.4],[-16.5,9],[-39,4],[-43.4,8.6]]){
    assert.ok(sampleWorldTerrain(x,z).dirt>.65,'bare walking area '+x+','+z);
    assert.equal(springGrassAllowed(x,z),false);
  }
  assert.ok(isWorkedGarden(-22.05,-.58));
  assert.ok(sampleWorldTerrain(-22.05,-.58).dirt<.1);
  assert.ok(sampleWorldTerrain(-60,20).grass>.65);
  assert.ok(!WORLD_PIGMENT_GLSL.includes('uWorldCustom'));
  assert.equal(ORIGINAL_WORLD_ALBEDO_FILES.grass,'./textures/terrain/creek_meadow.webp');
});

test('spring wildflowers are small instanced geometry and respect shared exclusions',async()=>{
  const {createSpringWildflowers}=await import('../src/world/springWildflowers.ts');
  const {springGrassAllowed}=await import('../src/world/springMeadow.ts');
  const group=createSpringWildflowers(true,(x,z)=>x<-10);
  assert.equal(group.children.length,4);
  const m=new THREE.Matrix4(),p=new THREE.Vector3();
  let count=0;
  for(const mesh of group.children){
    assert.ok(mesh.isInstancedMesh);
    mesh.geometry.computeBoundingBox();
    assert.ok(mesh.geometry.boundingBox.max.y<.20);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);p.setFromMatrixPosition(m);
      assert.ok(p.x<-10&&springGrassAllowed(p.x,p.z));
    }
    count+=mesh.count;mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
  assert.ok(count>100&&count<1500);
});

test('environment depth uses surveyed trees and no changes to ground coordinates',async()=>{
  const {sampleMeadowShade,makeMeadowDepthMap}=await import('../src/world/meadowDepth.ts');
  const {homeBoundaryTrees,boundaryTreeProfile}=await import('../src/world/homeLandscape.ts');
  const {meadowTuftProfile,springGrassAllowed}=await import('../src/world/springMeadow.ts');
  const {scatterSpringUnderstory,createSpringUnderstory}=await import('../src/world/springUnderstory.ts');
  const tree=homeBoundaryTrees()[0];
  assert.ok(sampleMeadowShade(tree.x,tree.z)<.75);
  assert.ok(sampleMeadowShade(-29,6)>.95);
  const shade=makeMeadowDepthMap(64);
  assert.equal(shade.image.data.length,64*64*4);shade.dispose();
  assert.ok(boundaryTreeProfile(1800).x>boundaryTreeProfile(1801).x);
  assert.ok(boundaryTreeProfile(1801).y>boundaryTreeProfile(1800).y);
  assert.deepEqual([.1,.6,.95].map(x=>meadowTuftProfile(x).tier),[0,1,2]);
  const points=scatterSpringUnderstory(true);
  assert.ok(points.length>60&&points.length<600);
  assert.ok(points.every(p=>springGrassAllowed(p.x,p.z)));
  const group=createSpringUnderstory(true);
  assert.equal(group.children.length,2);
  assert.equal(group.children.reduce((n,m)=>n+m.count,0),points.length);
});

test('defined earth has a clean core, narrow organic fringe and shared grass cutoff',async()=>{
  const {definedEarthCoverage,meadowFringeWeight,MEADOW_EDGE}=await import('../src/world/worldTerrainMasks.ts');
  const {scatterSpringMeadow}=await import('../src/world/springMeadow.ts');
  assert.equal(definedEarthCoverage(.12),0);
  assert.equal(definedEarthCoverage(.88),1);
  assert.ok(definedEarthCoverage(.7)>.9);
  assert.equal(meadowFringeWeight(0),0);
  assert.equal(meadowFringeWeight(.12),1);
  assert.equal(meadowFringeWeight(.5),0);
  for(const [x,z] of HOME_TO_VILLAGE)assert.equal(sampleWorldTerrain(x,z).dirt,1);
  const points=scatterSpringMeadow(true);
  assert.ok(points.every(p=>sampleWorldTerrain(p.x,p.z).dirt<MEADOW_EDGE.grassDirtLimit));
  assert.ok(points.some(p=>meadowFringeWeight(sampleWorldTerrain(p.x,p.z).dirt)>.2),
    'real grass clumps populate the transition, not the path core');
});

test('world earth uses garden flat-footway pigment without cream grading',async()=>{
  const {WORLD_PIGMENT_GLSL,HOME_REFERENCE_TERRAIN}=await import('../src/world/worldTerrainMaterial.ts');
  assert.equal(HOME_REFERENCE_TERRAIN.revision,'coordinate-painted-spring-v5-garden-earth');
  assert.match(WORLD_PIGMENT_GLSL,/vec3 earth = mix\(earthA,earthB,.32\)/);
  assert.doesNotMatch(WORLD_PIGMENT_GLSL,/vec3\(1\.28,1\.37,1\.43\)/);
});
