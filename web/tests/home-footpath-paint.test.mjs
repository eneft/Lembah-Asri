import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {createHomeStage} from '../src/world/homeStage.ts';
import {HOME_FOOTPATH_UV} from '../src/world/homePathUV.ts';
import {
  HOME_FOOTPATH_PAINT, applyFootpathPaint, paintHomeWalkingEarth
} from '../src/world/homeFootpathPaint.ts';

function testShader(material) {
  const shader={
    vertexShader: 'void main(){\n#include <begin_vertex>\n}',
    fragmentShader: 'void main(){\n#include <map_fragment>\n#include <alphamap_fragment>\n}',
    uniforms:{}
  };
  material.onBeforeCompile(shader,{});
  return shader;
}

test('the authored top-down handpainted dirt is a real, compact WebP in the game',()=>{
  const data=readFileSync(new URL('../public/textures/terrain/home_dirt_path_painterly.webp',import.meta.url));
  assert.equal(data.toString('ascii',0,4),'RIFF');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  assert.ok(data.length>4000 && data.length<10_000,'320px budget fits web/mobile');
  assert.equal(HOME_FOOTPATH_PAINT.url,'./textures/terrain/home_dirt_path_painterly.webp');
  assert.equal(HOME_FOOTPATH_UV.tileMetres,HOME_FOOTPATH_PAINT.tileMetres);
  assert.equal(HOME_FOOTPATH_UV.sourceTexture,'home_dirt_path_painterly.webp');
  assert.equal(HOME_FOOTPATH_UV.sourceIsPrevisualization,false);
});

test('real terrain shader samples the distinct 8m pathUV, keeping legacy 20m UV1 and alpha UV0',()=>{
  const stage=createHomeStage(false,false,true);
  const image=new THREE.DataTexture(new Uint8Array([193,139,87,255]),1,1);
  image.colorSpace=THREE.SRGBColorSpace;
  const names=[
    'House entrance footpath','Worn central courtyard',
    'Path from the house gate to the village',
    HOME_FOOTPATH_PAINT.connectorName
  ];
  const shaders=[];
  for(const name of names){
    const mesh=stage.root.getObjectByName(name);
    assert.ok(mesh instanceof THREE.Mesh,name);
    const oldMap=mesh.material.map,oldAlpha=mesh.material.alphaMap;
    const uv0=Array.from(mesh.geometry.getAttribute('uv').array);
    const uv1=Array.from(mesh.geometry.getAttribute('uv1').array);
    const path=Array.from(mesh.geometry.getAttribute('pathUV').array);
    const soil=name==='Worn central courtyard';
    applyFootpathPaint(mesh.material,image,soil);
    const shader=testShader(mesh.material);
    shaders.push(shader);
    assert.equal(shader.uniforms.uHomeFootpathPaint.value,image);
    assert.match(shader.vertexShader,/attribute vec2 pathUV/);
    assert.match(shader.vertexShader,/vHomeFootpathUV=pathUV/);
    assert.match(shader.fragmentShader,/texture2D\(uHomeFootpathPaint,vHomeFootpathUV\)/);
    assert.match(shader.fragmentShader,/diffuseColor\.rgb=mix\(diffuseColor\.rgb,homeDirtPigment/);
    assert.match(shader.fragmentShader,/#include <alphamap_fragment>/);
    assert.equal(mesh.material.map,oldMap,'legacy base albedo untouched');
    assert.equal(mesh.material.alphaMap,oldAlpha,'original feathered soil/grass blend untouched');
    assert.deepEqual(Array.from(mesh.geometry.getAttribute('uv').array),uv0);
    assert.deepEqual(Array.from(mesh.geometry.getAttribute('uv1').array),uv1);
    assert.deepEqual(Array.from(mesh.geometry.getAttribute('pathUV').array),path);
    assert.equal(mesh.material.userData.homeFootpathWorldUV,8);
    assert.equal(mesh.material.transparent,true);
    assert.equal(mesh.material.depthWrite,false);
    const cache=mesh.material.customProgramCacheKey();
    applyFootpathPaint(mesh.material,image,soil);
    assert.equal(mesh.material.customProgramCacheKey(),cache,'cannot double wrap shader');
  }
  // Both sides of bamboo gate reference the *same* texture/uniform image.
  assert.ok(shaders.every(s=>s.uniforms.uHomeFootpathPaint.value===image));
  assert.match(shaders[1].fragmentShader,/homeDirtPigment,0\.33/);
  assert.match(shaders[2].fragmentShader,/homeDirtPigment,0\.73/);
  assert.match(shaders[2].fragmentShader,/homeDirtValue/);
  assert.match(shaders[2].fragmentShader,/vec3\(\.86,\.91,\.88\)/,
    'warm orange must be muted to earthy olive-brown');
  assert.match(shaders[2].fragmentShader,/homeTreadEdge/);
  assert.equal(HOME_FOOTPATH_PAINT.pathOpacity,.78);
  assert.equal(HOME_FOOTPATH_PAINT.revision,'worn-dirt-olive-transition-v2');
});

test('successful load reveals only walked earth and soft connector, never paints garden or bridge',()=>{
  const stage=createHomeStage(false,false,true);
  const image=new THREE.DataTexture(new Uint8Array([193,139,87,255]),1,1);
  const before=stage.solids.map(s=>JSON.stringify(s));
  const crops=stage.garden.crops;
  const clearing=stage.root.getObjectByName('Childhood courtyard - earth clearing');
  const connector=stage.root.getObjectByName(HOME_FOOTPATH_PAINT.connectorName);
  assert.equal(connector.visible,false,'connector is hidden until the WebP loads');
  assert.equal(paintHomeWalkingEarth(stage.root,image),4);
  assert.equal(connector.visible,true);
  assert.equal(connector.material.opacity,.76);
  assert.equal(connector.renderOrder,4);
  const worn=stage.root.getObjectByName('Worn central courtyard');
  const entrance=stage.root.getObjectByName('House entrance footpath');
  assert.equal(worn.material.opacity,.16,'light worn earth overlay over approved courtyard');
  assert.equal(entrance.material.opacity,.68,'path readable but feathered');
  assert.equal(clearing.material.userData.homeFootpathPaint,undefined);
  assert.equal(clearing.geometry.getAttribute('pathUV'),undefined);
  assert.equal(stage.garden.crops,crops,'crop geometry unchanged');
  assert.deepEqual(stage.solids.map(s=>JSON.stringify(s)),before,'no new Rapier collision solids');
  assert.ok(stage.root.getObjectByName('West wooden bridge walkway'));
  const road=stage.root.getObjectByName('Path from the house gate to the village');
  assert.equal(road.material.opacity,.78,'far path is a worn tread, not a solid orange slab');
  assert.equal(road.material.userData.homeFootpathTreadAxis,'y');
  assert.equal(entrance.material.userData.homeFootpathTreadAxis,'x');
  assert.equal(paintHomeWalkingEarth(stage.root,image),4,'reloading is safe and deterministic');
});

test('no dirt shader can be accidentally painted onto grass, rock or bridge material',()=>{
  const rogue=new THREE.MeshBasicMaterial();
  rogue.userData.terrainSurface='grass';
  const tex=new THREE.DataTexture(new Uint8Array(4),1,1);
  assert.throws(()=>applyFootpathPaint(rogue,tex,false),/incorrect terrain surface/);
  assert.equal(rogue.userData.homeFootpathPaint,undefined);
});
