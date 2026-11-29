import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPaintedTerrainPlane } from '../src/world/terrainMaterials.ts';
import { applyMeadowAntiTileShader } from '../src/world/meadowAntiTile.ts';
import { applyWarmCourtyardGrass } from '../src/world/grassPalette.ts';
import { applyUnifiedExteriorGrass, applyUnifiedCourtyardGrass, HOME_UNIFIED_GRASS } from '../src/world/unifiedHomeGrass.ts';
import { applyRiversidePaint } from '../src/world/riversidePaint.ts';
import { HOME_FOOTPATH_PAINT, applyFootpathPaint } from '../src/world/homeFootpathPaint.ts';
import { scatterLowPolyGrass, isGrassAllowed, createInstancedGrass } from '../src/world/lowPolyGrass.ts';
import { scatterHomeGrass } from '../src/world/homeGroundDetails.ts';
import { inHomeArea, HOME_AREA, constrainHomePosition } from '../src/world/sceneAreas.ts';
import { homeLandscapeHeight } from '../src/world/homeLandscape.ts';

function shaderFor(material) {
  const shader = {
    vertexShader:'void main(){\n#include <begin_vertex>\n}',
    fragmentShader:'void main(){\n#include <map_fragment>\n#include <alphamap_fragment>\n}',
    uniforms:{}
  };
  material.onBeforeCompile(shader,{});
  return shader;
}

test('terrain reference: earthy ochre footpath, not a saturated orange rectangle',()=>{
  const texture=new THREE.DataTexture(new Uint8Array([199,138,92,255]),1,1);
  const path=createPaintedTerrainPlane('path',13,3.3,-13,9,.066,true);
  const map=path.material.map, alpha=path.material.alphaMap;
  const uv0=Array.from(path.geometry.getAttribute('uv').array);
  const uv1=Array.from(path.geometry.getAttribute('uv1').array);
  applyFootpathPaint(path.material,texture,false,'y');
  const shader=shaderFor(path.material);
  assert.equal(shader.uniforms.uHomeFootpathPaint.value,texture);
  assert.match(shader.fragmentShader,/homeDirtPigment=mix\(homeDirtPigment,vec3\(homeDirtValue\),\.25\)/);
  assert.match(shader.fragmentShader,/homeDirtPigment\*=vec3\(\.86,\.91,\.88\)/);
  assert.match(shader.fragmentShader,/homeTreadEdge=abs\(vHomeFootpathLocalUV\.y-\.5\)\*2\./);
  assert.match(shader.fragmentShader,/diffuseColor\.a\*=1\.-\.32\*smoothstep/);
  assert.match(shader.fragmentShader,/#include <alphamap_fragment>/);
  assert.equal(HOME_FOOTPATH_PAINT.pathIntensity,.73);
  assert.equal(HOME_FOOTPATH_PAINT.pathOpacity,.78);
  assert.equal(path.material.map,map);
  assert.equal(path.material.alphaMap,alpha);
  assert.deepEqual(Array.from(path.geometry.getAttribute('uv').array),uv0);
  assert.deepEqual(Array.from(path.geometry.getAttribute('uv1').array),uv1);
  assert.equal(path.geometry.getAttribute('position').count,4,'do not change geometry');
  const key=path.material.customProgramCacheKey();
  applyFootpathPaint(path.material,texture,false,'y');
  assert.equal(path.material.customProgramCacheKey(),key,'re-applying must not stack shader');
});

test('hills soften to olive only above the yard, while grass stays one 8m world UV everywhere',()=>{
  const shared=new THREE.DataTexture(new Uint8Array([146,176,101,255]),1,1);
  const outer=createPaintedTerrainPlane('grass',88,94,-35,-1,0);
  applyMeadowAntiTileShader(outer.material,true);
  applyRiversidePaint(outer.material,'meadow');
  applyUnifiedExteriorGrass(outer.material,shared);
  const inner=new THREE.MeshBasicMaterial({color:'#ffffff'});
  applyWarmCourtyardGrass(inner);
  applyRiversidePaint(inner,'meadow');
  applyUnifiedCourtyardGrass(inner,shared);
  const outerShader=shaderFor(outer.material),innerShader=shaderFor(inner);
  assert.equal(HOME_UNIFIED_GRASS.uvTileMetres,8);
  assert.equal(HOME_UNIFIED_GRASS.revision,'one-painterly-grass-world-uv-v2-soft-hills');
  for(const [mat,shader] of [[outer.material,outerShader],[inner,innerShader]]) {
    assert.equal(shader.uniforms.uUnifiedHomeGrass.value,shared);
    assert.match(shader.vertexShader,/vUnifiedGrassWorldXZ=\(modelMatrix\*vec4\(transformed,1\.0\)\)\.xz/);
    assert.match(shader.vertexShader,/vUnifiedGrassWorldY=\(modelMatrix\*vec4\(transformed,1\.0\)\)\.y/);
    assert.match(shader.fragmentShader,/homeGrassUV=homeGrassWorld\*\.125\+homeGrassWobble/);
    assert.match(shader.fragmentShader,/homeHillBlend=smoothstep\(\.35,2\.9,vUnifiedGrassWorldY\)/);
    assert.match(shader.fragmentShader,/homeGrassPaint=mix\(homeGrassPaint,homeHillOlive,homeHillBlend\*\.43\)/);
    assert.equal(mat.userData.homeHillOliveGlaze,'height-only-no-uv-remap');
    assert.equal(mat.userData.unifiedHomeGrassWorldUV,8);
  }
  assert.deepEqual(Array.from(outer.geometry.getAttribute('position').array).length,12,
    'painted terrain remains original plane');
});

test('grass clumps reach beyond fence toward hills but never alter gameplay bounds',()=>{
  assert.equal(HOME_AREA.grassPadding,8);
  assert.equal(HOME_AREA.scenicGrassPadding,13);
  assert.deepEqual(constrainHomePosition(-200,200),{
    x:HOME_AREA.minX+HOME_AREA.playerRadius,
    z:HOME_AREA.maxZ-HOME_AREA.playerRadius
  });
  const pts=scatterLowPolyGrass();
  assert.deepEqual(scatterLowPolyGrass(),pts,'same seed means identical layout');
  assert.ok(pts.length>200&&pts.length<1800,'mobile budget unchanged');
  assert.ok(pts.every(p=>isGrassAllowed(p.x,p.z)),'river, path, crops protected');
  // The east fence gate is intentionally free of tufts; inspect the broad
  // north-yard margin instead of insisting grass occupy a path exclusion.
  const nearFence=pts.filter(p=>p.x>-41&&p.x<-25&&p.z>13&&p.z<19);
  assert.ok(nearFence.length>0,'grass extends along the protected north fence verge');
  const old=createInstancedGrass(73137,(x,z)=>inHomeArea(x,z,HOME_AREA.grassPadding),homeLandscapeHeight);
  const now=createInstancedGrass(73137,(x,z)=>inHomeArea(x,z,HOME_AREA.scenicGrassPadding),homeLandscapeHeight);
  const count=group=>group.children.reduce((sum,mesh)=>sum+mesh.count,0);
  assert.ok(count(now)>count(old),'outer hill gets extra real 3D clumps');
  assert.ok(now.children.length<=2,'no extra draw calls');
  assert.ok(now.children.every(mesh=>mesh.userData.terrainHeightAligned===true));
  assert.ok(now.children.every(mesh=>mesh.userData.homeFenceVerge==='continuous-natural-clumps-v2'));
  const underTree=scatterHomeGrass().filter(p=>Math.hypot(p.x+19.5,p.z-10.8)<4.0);
  assert.ok(underTree.length>0,'restrained low plants by mature shade tree roots');
  assert.equal(isGrassAllowed(-10,9),false,'the walking road must remain grass-free');
});
