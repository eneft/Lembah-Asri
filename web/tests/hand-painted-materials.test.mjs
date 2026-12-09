import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyHandPaintedMaterials } from '../src/world/handPaintedMaterials.ts';

const makeMesh = material => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);

test('GLB trees and FBX player share the same unlit hand-painted material profile', () => {
  const treeMap = new THREE.Texture();
  treeMap.flipY = false;
  const characterAtlas = new THREE.Texture();
  characterAtlas.flipY = true;

  const tree = makeMesh(new THREE.MeshStandardMaterial({
    map: treeMap,
    transparent: true,
    opacity: 0.95,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    vertexColors: true
  }));
  const player = makeMesh(new THREE.MeshPhongMaterial({
    transparent: true,
    opacity: 0.95,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
  }));
  applyHandPaintedMaterials(tree, 8);
  applyHandPaintedMaterials(player, 8, characterAtlas);

  for (const mesh of [tree, player]) {
    assert.ok(mesh.material instanceof THREE.MeshBasicMaterial);
    const mat = mesh.material;
    assert.equal(mat.color.getHex(), 0xffffff);
    assert.equal(mat.transparent, true);
    assert.equal(mat.opacity, 0.95);
    assert.equal(mat.alphaTest, 0.15);
    assert.equal(mat.side, THREE.DoubleSide);
    assert.equal(mat.toneMapped, false);
    assert.equal(mesh.castShadow, true);
    assert.equal(mesh.receiveShadow, false);
    assert.equal(mat.map?.colorSpace, THREE.SRGBColorSpace);
    assert.equal(mat.map?.anisotropy, 8);
  }
  assert.equal(tree.material.map, treeMap, 'tree uses imported diffuse');
  assert.equal(player.material.map, characterAtlas, 'player uses original shaded atlas');
  assert.equal(treeMap.flipY, false, 'do not change GLB atlas orientation');
  assert.equal(characterAtlas.flipY, true, 'do not undo FBX atlas correction');
});

test('keeps imported alpha mask, depth settings, and vertex colors', () => {
  const alphaMap = new THREE.Texture();
  const input = new THREE.MeshStandardMaterial({
    map: new THREE.Texture(),
    alphaMap,
    transparent: true,
    alphaTest: 0.4,
    depthWrite: false,
    depthTest: false,
    vertexColors: true
  });
  const mesh = makeMesh(input);
  applyHandPaintedMaterials(mesh, 4);
  assert.equal(mesh.material.alphaMap, alphaMap);
  assert.equal(mesh.material.alphaTest, 0.4);
  assert.equal(mesh.material.depthWrite, false);
  assert.equal(mesh.material.depthTest, false);
  assert.equal(mesh.material.vertexColors, true);
});

test('retains specialized GLB shaders when no atlas override is supplied', () => {
  const specialized = new THREE.ShaderMaterial();
  const mesh = makeMesh(specialized);
  applyHandPaintedMaterials(mesh, 8);
  assert.equal(mesh.material, specialized);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, false);
});

test('supports multi-material meshes and applies only the shared paint preset', () => {
  const sharedAtlas = new THREE.Texture();
  const mesh = makeMesh([
    new THREE.MeshPhongMaterial(),
    new THREE.MeshStandardMaterial()
  ]);
  applyHandPaintedMaterials(mesh, 4, sharedAtlas);
  assert.equal(mesh.material.length, 2);
  assert.ok(mesh.material.every(mat => mat instanceof THREE.MeshBasicMaterial));
  assert.ok(mesh.material.every(mat => mat.map === sharedAtlas));
});

test('new character arm atlas protection preserves source mesh, rig, UVs and non-arm texture sampling',()=>{
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute([.1,.2,.3,.4,.5,.6],2));
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute([0,0,0,0,1,0,0,0,1,0,0,0],4));
 geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute([1,0,0,0,1,0,0,0,.5,.5,0,0],4));
 const spine=new THREE.Bone();spine.name='mixamorigSpine';
 const arm=new THREE.Bone();arm.name='mixamorig:LeftForeArm';spine.add(arm);
 const player=new THREE.SkinnedMesh(geometry,new THREE.MeshPhongMaterial());player.add(spine);player.bind(new THREE.Skeleton([spine,arm]));
 const uv=geometry.getAttribute('uv').array.slice(),pos=geometry.getAttribute('position').array.slice(),weights=geometry.getAttribute('skinWeight').array.slice();
 const atlas=new THREE.Texture();atlas.userData.characterArmAtlas=true;
 applyHandPaintedMaterials(player,8,atlas);
 assert.equal(player.material.map,atlas);
 assert.deepEqual(geometry.getAttribute('uv').array,uv);assert.deepEqual(geometry.getAttribute('position').array,pos);assert.deepEqual(geometry.getAttribute('skinWeight').array,weights);
 const mask=geometry.getAttribute('armAtlasProtection');assert.equal(mask.getX(0),0);assert.equal(mask.getX(1),1);assert.ok(mask.getX(2)>0&&mask.getX(2)<1);
 const shader={vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader,uniforms:{}};
 player.material.onBeforeCompile(shader,{});
 assert.match(shader.fragmentShader,/textureGrad\(map,vMapUv/);assert.match(shader.fragmentShader,/vArmAtlasProtection/);assert.match(shader.fragmentShader,/vPaintLocal/);
 assert.match(player.material.customProgramCacheKey(),/character-arm-atlas-v1/);
 const tree=makeMesh(new THREE.MeshStandardMaterial({map:atlas}));applyHandPaintedMaterials(tree,8);
 assert.equal(tree.geometry.getAttribute('armAtlasProtection'),undefined);
 assert.doesNotMatch(tree.material.customProgramCacheKey(),/character-arm-atlas-v1/);
});

test('arm seam repair welds colors across duplicated UV corners without touching the source geometry',async()=>{
 const {bakeArmSeamColors,applyArmSeamRepair}=await import('../src/world/characterArmAtlas.ts');
 const g=new THREE.BufferGeometry();
 // Two skin triangles with duplicated edge vertices but different atlas islands.
 // Two remote bounding vertices give the authored half-width of one metre.
 g.setAttribute('position',new THREE.Float32BufferAttribute([.6,0,0,.7,0,0,.6,.1,0,.6,0,0,.6,.1,0,.7,.1,0,-1,0,0,1,0,0,0,1,0],3));
 g.setAttribute('uv',new THREE.Float32BufferAttribute([.1,.1,.2,.1,.1,.2,.7,.7,.7,.8,.8,.8,0,0,0,0,0,0],2));
 g.setAttribute('armAtlasProtection',new THREE.Float32BufferAttribute([1,1,1,1,1,1,0,0,0],1));
 const mesh=new THREE.SkinnedMesh(g,new THREE.MeshBasicMaterial()),before=g.getAttribute('uv').array.slice();
 assert.equal(bakeArmSeamColors(mesh,points=>points.map(p=>p.u<.5?[240,150,90]:[190,100,55])),true);
 const c=g.getAttribute('armSeamColor'),m=g.getAttribute('armSeamMask');
 assert.equal(m.getX(0),1);assert.equal(m.getX(3),1);assert.equal(m.getX(8),0);
 assert.deepEqual([c.getX(0),c.getY(0),c.getZ(0)],[c.getX(3),c.getY(3),c.getZ(3)]);
 assert.deepEqual([c.getX(2),c.getY(2),c.getZ(2)],[c.getX(4),c.getY(4),c.getZ(4)]);
 assert.deepEqual(g.getAttribute('uv').array,before);
 const mat=applyArmSeamRepair(new THREE.MeshBasicMaterial());
 const shader={vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader,uniforms:{}};
 mat.onBeforeCompile(shader,{});
 assert.match(shader.fragmentShader,/mix\(diffuseColor.rgb,vArmSeamColor,vArmSeamMask\)/);
 assert.match(mat.customProgramCacheKey(),/character-arm-seam-v2/);
});
