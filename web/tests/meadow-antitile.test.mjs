import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import { MEADOW_ANTI_TILE, applyMeadowAntiTileShader,
  HOME_GRASS_CONTINUITY, applyHomeCourtyardContinuity
} from '../src/world/meadowAntiTile.ts';
import {createPaintedTerrainPlane} from '../src/world/terrainMaterials.ts';
import {carveVisualCreek} from '../src/world/homeCreek.ts';
import {createSculptedCreekMeadow} from '../src/world/homeTerrain3D.ts';
import {createHomeStage} from '../src/world/homeStage.ts';
import { applyUnifiedExteriorGrass, applyUnifiedCourtyardGrass, HOME_UNIFIED_GRASS } from '../src/world/unifiedHomeGrass.ts';
import { applyWarmCourtyardGrass } from '../src/world/grassPalette.ts';
import { applyRiversidePaint } from '../src/world/riversidePaint.ts';

function shaderFor(material){
  const shader={
    vertexShader:'void main(){\n#include <begin_vertex>\n}',
    fragmentShader:'void main(){\n#include <clipping_planes_fragment>\n#include <map_fragment>\n#include <color_fragment>\n}',
    uniforms:{}
  };
  material.onBeforeCompile(shader,{});
  return shader;
}

test('global village grass uses 2-sample warped UV, no repeated 3.5m aligned grid',()=>{
  assert.equal(MEADOW_ANTI_TILE.imageSamples,2);
  assert.equal(MEADOW_ANTI_TILE.worldTileMetres,3.5);
  const ground=createPaintedTerrainPlane('grass',160,160,0,0,0);
  assert.equal(ground.material.userData.worldUV,true);
  carveVisualCreek(ground);
  applyMeadowAntiTileShader(ground.material);
  assert.equal(ground.material.userData.meadowAntiTile,true);
  assert.equal(applyMeadowAntiTileShader(ground.material),ground.material);
  const shader=shaderFor(ground.material);
  assert.match(shader.vertexShader,/vMeadowWorldXZ/);
  assert.match(shader.vertexShader,/vCreekWorldXZ/);
  assert.match(shader.fragmentShader,/vMeadowWorldXZ/);
  assert.match(shader.fragmentShader,/waveMeadow/);
  assert.match(shader.fragmentShader,/uvFine/);
  assert.match(shader.fragmentShader,/uvWide/);
  assert.match(shader.fragmentShader,/grassBroad/);
  assert.match(shader.fragmentShader,/paintedMeadow=mix\(grassFine,grassBroad,\.41\)/);
  assert.match(shader.fragmentShader,/discard/);
  assert.equal((shader.fragmentShader.match(/texture2D\(/g)||[]).length,2);
  assert.match(ground.material.customProgramCacheKey(),/meadow-broken-tiling-v3/);
  assert.equal(ground.material.transparent,false);
  assert.equal(ground.material.depthWrite,true);
});

test('sculpted river meadow now shares UV sample coordinates with large village meadow',()=>{
  const ground=createPaintedTerrainPlane('grass',160,160,0,0,0);
  applyMeadowAntiTileShader(ground.material);
  const grassShader=shaderFor(ground.material);
  const shoulder=createSculptedCreekMeadow().children[0];
  const shoreShader=shaderFor(shoulder.material);
  for(const code of [
    'uvFine=vMapUv+waveMeadow',
    'uvFine.x*.52-uvFine.y*.27+1.23',
    'paintedGrass=mix(grassFine,grassBroad,.41)',
    'colorWash=sin(pMeadow.x*.044+pMeadow.y*.031)'
  ]){
    assert.ok(shoreShader.fragmentShader.includes(code),'missing shoulder '+code);
    const mainCode=code.replace('paintedGrass=mix','paintedMeadow=mix');
    assert.ok(grassShader.fragmentShader.includes(mainCode),'missing main '+mainCode);
  }
  assert.equal(shoulder.material.userData.riverbankPainterlyStyle,'grassy-shoulder');
  assert.ok(shoulder.geometry.getAttribute('uv1'));
  assert.ok(shoulder.material.alphaMap,'retain organic terrain fade');
  assert.equal(shoulder.material.userData.worldUV,true);
});

test('tiled-grass workaround does not introduce dark decals or rewrite PBR objects',()=>{
  const stage=createHomeStage(false);
  assert.equal(stage.root.getObjectByName('Feathered organic courtyard soil 0'),undefined);
  assert.ok(stage.root.getObjectByName('Meandering shallow creek and earthen banks'));
  assert.ok(stage.root.getObjectByName('Sculpted 3D banks blending into village terrain'));
  assert.ok(stage.root.getObjectByName('Bamboo UV PBR — North rear fence'));
  assert.ok(stage.root.getObjectByName('West wooden bridge walkway'));
  assert.ok(stage.root.getObjectByName('Painted foam breaking against mossy river boulders'));
  assert.ok(stage.solids.some(s=>s.label==='Childhood home walls'));
  const gameSource=readFileSync(new URL('../src/world/Game.ts',import.meta.url),'utf8');
  assert.match(gameSource,/applyMeadowAntiTileShader\(ground\.material, isolated\)/);
  const textureSource=readFileSync(new URL('../src/world/terrainMaterials.ts',import.meta.url),'utf8');
  assert.match(textureSource,/binding\.surface === 'grass' && binding\.worldUV/);
  assert.match(textureSource,/MirroredRepeatWrapping/);
  const unpainted=new THREE.MeshBasicMaterial({color:'#fff'});
  assert.throws(()=>applyMeadowAntiTileShader(unpainted));
});

test('home exterior matches courtyard brush scale, without changing geometry or legacy sampling',()=>{
  const home=createPaintedTerrainPlane('grass',88,94,-35,-1,0);
  const uv=Array.from(home.geometry.getAttribute('uv1').array);
  applyMeadowAntiTileShader(home.material,true);
  const shader=shaderFor(home.material);
  assert.deepEqual(home.material.userData.homeCourtyardUVMetres,[26.25,23.79]);
  assert.match(shader.fragmentShader,/vMapUv\*vec2\(\.133333,\.14709\)/);
  assert.match(shader.fragmentShader,/paintedMeadow\*vec3\(1\.10,1\.0,\.84\)/);
  assert.equal((shader.fragmentShader.match(/texture2D\(/g)||[]).length,2);
  assert.deepEqual(Array.from(home.geometry.getAttribute('uv1').array),uv);
  const legacy=createPaintedTerrainPlane('grass',160,160,0,0,0);
  applyMeadowAntiTileShader(legacy.material);
  assert.equal(legacy.material.userData.homeCourtyardUVMetres,undefined);
  assert.notEqual(home.material.customProgramCacheKey(),legacy.material.customProgramCacheKey());
});


test('HOME grass inherits exact courtyard albedo with a world-space 8m soft seam',()=>{
  const material=createPaintedTerrainPlane('grass',88,94,-35,-1,0).material;
  applyMeadowAntiTileShader(material,true);
  const sharedTexture=new THREE.DataTexture(new Uint8Array([146,176,101,255]),1,1);
  sharedTexture.colorSpace=THREE.SRGBColorSpace;
  const earlierUV=material.userData.homeCourtyardUVMetres;
  applyHomeCourtyardContinuity(material,sharedTexture);
  const key=material.customProgramCacheKey();
  const shader=shaderFor(material);
  assert.equal(shader.uniforms.uHomeCourtyardAlbedo.value,sharedTexture,
    'must share the already-loaded courtyard map, no new asset or generated texture');
  assert.equal(shader.uniforms.uHomeCourtyardRect.value.x,-29);
  assert.equal(shader.uniforms.uHomeCourtyardRect.value.y,.4);
  assert.equal(shader.uniforms.uHomeCourtyardRect.value.z,32);
  assert.equal(shader.uniforms.uHomeCourtyardRect.value.w,29);
  assert.equal(HOME_GRASS_CONTINUITY.featherMetres,8);
  assert.match(shader.fragmentShader,/homeOutsideMetres=length\(homeWorldDelta\)/);
  assert.match(shader.fragmentShader,/smoothstep\(0\.,8\.,homeOutsideMetres\)/);
  assert.match(shader.fragmentShader,/homeContinuity\*grassOnly\*\.92/);
  assert.match(shader.fragmentShader,/uHomeCourtyardAlbedo/);
  assert.match(shader.fragmentShader,/homeGreen=lembahWarmGrass\(homePigment\)/);
  assert.match(shader.fragmentShader,/diffuseColor\.rgb\*=unifiedMeadow/);
  assert.equal(material.userData.homeGrassTextureShared,true);
  assert.equal(material.userData.homeCourtyardUVMetres,earlierUV);
  assert.equal(material.toneMapped,false);
  assert.equal(material.transparent,false);
  assert.equal(material.depthWrite,true);
  assert.equal((shader.fragmentShader.match(/vec3 lembahWarmGrass\(/g)||[]).length,1,
    'green grade must be defined only once across shader hooks');
  assert.equal(applyHomeCourtyardContinuity(material,sharedTexture),material);
  assert.equal(material.customProgramCacheKey(),key,'idempotent compilation');
  assert.throws(()=>applyHomeCourtyardContinuity(
    createPaintedTerrainPlane('grass',88,94,-35,-1,0).material,sharedTexture
  ),/isolated home/,'never overwrite legacy meadow');
});

test('courtyard boundary sampling aligns in world metres, and protected gate path continues outside',async()=>{
  const { createHomeStage,HOME }=await import('../src/world/homeStage.ts');
  const stage=createHomeStage(false,false,true);
  assert.equal(await stage.courtyardAlbedo,undefined,'no network load during unit tests');
  const path=stage.root.getObjectByName('Path from the house gate to the village');
  assert.ok(path);
  assert.ok(path.geometry.parameters.width>=13,'no sudden cutoff at the world border');
  assert.ok(path.material.alphaMap,'soil fades into meadow, not a hard rectangle');
  assert.equal(path.material.userData.terrainSurface,'path','protect painted earth color');
  assert.ok(path.position.x+path.geometry.parameters.width*.5 > -8,
    'visible continuation past the local gameplay x=-12 edge');
  const {centerX,centerZ,width,depth}=HOME_GRASS_CONTINUITY;
  // The exact world-to-courtyard UV projection in the shader must match
  // the authored 32x29m garden patch, not guess repeating/independent UVs.
  const uv=(x,z)=>[.5+(x-centerX)/width,.5-(z-centerZ)/depth];
  assert.deepEqual(uv(-29,.4),[.5,.5]);
  assert.ok(Math.abs(uv(HOME.gate.x,HOME.gate.z)[0]-.890625)<1e-8);
  assert.ok(uv(-16.5,HOME.gate.z)[1]>.20);
});


test('new hand-painted WebP texture is committed as ONE actual grass source',()=>{
  const bytes=readFileSync(new URL('../public/textures/terrain/home_unified_meadow.webp',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');
  assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.length>4000 && bytes.length<24000,'lightweight game-ready image');
  assert.equal(HOME_UNIFIED_GRASS.url,'./textures/terrain/home_unified_meadow.webp');
  assert.equal(HOME_UNIFIED_GRASS.uvTileMetres,8);
  assert.equal(HOME_UNIFIED_GRASS.originalCourtyardSoilProtected,true);
});

test('the SAME painted grass texture and world-UV shader powers inside and outside',()=>{
  const sharedTexture=new THREE.DataTexture(new Uint8Array([160,179,97,255]),1,1);
  sharedTexture.colorSpace=THREE.SRGBColorSpace;
  const outer=createPaintedTerrainPlane('grass',88,94,-35,-1,0).material;
  applyMeadowAntiTileShader(outer,true);
  applyRiversidePaint(outer,'meadow');
  applyUnifiedExteriorGrass(outer,sharedTexture);
  assert.equal(outer.userData.unifiedHomeGrass,true);
  assert.equal(outer.userData.unifiedHomeGrassSurface,'exterior');
  const outerShader=shaderFor(outer);

  const inner=new THREE.MeshBasicMaterial({color:'#fff'});
  applyWarmCourtyardGrass(inner);
  applyRiversidePaint(inner,'meadow');
  applyUnifiedCourtyardGrass(inner,sharedTexture);
  assert.equal(inner.userData.unifiedHomeGrassSurface,'courtyard');
  const innerShader=shaderFor(inner);

  for(const shader of [outerShader,innerShader]){
    assert.equal(shader.uniforms.uUnifiedHomeGrass.value,sharedTexture,
      'both sides sample one identical Three.js texture instance');
    assert.match(shader.vertexShader,/vUnifiedGrassWorldXZ=\(modelMatrix\*vec4\(transformed,1\.0\)\)\.xz/);
    assert.match(shader.fragmentShader,/homeGrassUV=homeGrassWorld\*\.125\+homeGrassWobble/);
    assert.match(shader.fragmentShader,/homeGrassPaint=lembahWarmGrass\(mix\(homeGrassFine,homeGrassBroad,\.19\)\)/);
    assert.equal((shader.fragmentShader.match(/uniform sampler2D uUnifiedHomeGrass;/g)||[]).length,1);
    assert.equal((shader.fragmentShader.match(/vec3 lembahWarmGrass\(/g)||[]).length,1);
  }
  const commonLast='vec3 homeGrassPaint=lembahWarmGrass(mix(homeGrassFine,homeGrassBroad,.19));';
  const common=(shader)=>shader.fragmentShader.slice(
    shader.fragmentShader.indexOf('vec2 homeGrassWorld='),
    shader.fragmentShader.indexOf(commonLast)+commonLast.length
  );
  assert.equal(common(outerShader),common(innerShader),'no fence seam: identical world UV and samples');
  assert.match(innerShader.fragmentShader,/homeGrassMask=/);
  assert.match(innerShader.fragmentShader,/diffuseColor\.rgb=mix\(diffuseColor\.rgb,homeGrassPaint,homeGrassMask\)/,
    'original brown soil and garden detail remain visible');
  assert.doesNotMatch(outerShader.fragmentShader,/uHomeCourtyardAlbedo/,
    '8m material transition has been replaced by a single grass source');
  const shaderKey=outer.customProgramCacheKey();
  applyUnifiedExteriorGrass(outer,sharedTexture);
  assert.equal(outer.customProgramCacheKey(),shaderKey);
  assert.ok(outerShader.fragmentShader.includes('lawn=lembahWarmGrass(lawn)'),
    'wet-bank and worn path shaders remain installed after common grass');
});
