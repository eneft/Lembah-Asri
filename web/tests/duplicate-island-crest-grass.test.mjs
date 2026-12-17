import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {islandMeadowClear} from '../src/world/duplicateIslandMeadow.ts';
import {MAP_BARU_CLIFF_GRASS_ALBEDO,islandGrassCrests,islandCliffRim,mountIslandHangingGrass} from '../src/world/duplicateIslandHangingGrass.ts';

test('a green fringe follows real steep crests with close enough spacing to read as one edge',()=>{
 const h=sampleIslandHill(islandHillGeometry()),crests=islandGrassCrests(h);
 assert.ok(crests.length>300);
 assert.ok(crests.every(p=>p.drop>=.61&&p.y===h(p.x,p.z)));
 const cliff=crests.filter(p=>p.x>-27&&p.x<-26&&p.z>-26&&p.z<-24).sort((a,b)=>a.z-b.z);
 assert.ok(cliff.length>=6);
 for(let i=1;i<cliff.length;i++)assert.ok(cliff[i].z-cliff[i-1].z<.36);
 assert.equal(islandGrassCrests(()=>7).length,0);
});

test('roots are buried, tips curve over the cliff without dangling, and the rim uses one mesh',()=>{
 const h=sampleIslandHill(islandHillGeometry()), result=islandCliffRim(h);
 const xyz=result.geometry.getAttribute('position');
 assert.ok(result.sites>300&&result.blades>850);
 assert.equal(xyz.count,result.blades*7);
 assert.ok(result.geometry.index.count/3<=14000);
 for(let k=0;k<xyz.count;k+=7){
  for(let root=k;root<=k+1;root++){
   const x=xyz.getX(root),z=xyz.getZ(root);
   assert.ok(Math.abs(h(x,z)-xyz.getY(root)-.015)<.0001);
  }
  assert.ok(islandMeadowClear(xyz.getX(k+6),xyz.getZ(k+6)));
  const tip=xyz.getY(k+6),crest=xyz.getY(k+2);
  assert.ok(crest-tip>=.0849&&crest-tip<.371);
  assert.ok(tip-h(xyz.getX(k+6),xyz.getZ(k+6))>.0179);
 }
 const scene=new T.Scene();
 assert.equal(mountIslandHangingGrass(scene,h),result.sites);
 assert.equal(scene.children.length,1);
 assert.equal(scene.children[0].castShadow,false);
 assert.equal(scene.children[0].receiveShadow,true);
});

test('the 3D rim uses the exact Map Baru albedo without changing its geometry',()=>{
 const h=sampleIslandHill(islandHillGeometry()),a=new T.Scene(),b=new T.Scene(), grass=new T.Texture();
 assert.equal(MAP_BARU_CLIFF_GRASS_ALBEDO,'./textures/terrain/spring_meadow_ground.webp');
 assert.equal(mountIslandHangingGrass(a,h),mountIslandHangingGrass(b,h,grass));
 const [flat]=a.children,[textured]=b.children,uv=textured.geometry.getAttribute('uv');
 assert.equal(textured.material.map,grass);
 assert.deepEqual(textured.geometry.attributes.position.array,flat.geometry.attributes.position.array);
 assert.deepEqual(textured.geometry.index.array,flat.geometry.index.array);
 assert.ok([...uv.array].every(Number.isFinite));
 assert.equal(uv.count,textured.geometry.attributes.position.count);
 const shader={fragmentShader:'#include <map_fragment>\n#include <color_fragment>'};
 textured.material.onBeforeCompile(shader);
 assert.match(shader.fragmentShader,/#include <map_fragment>/);
 assert.match(shader.fragmentShader,/vColor.g/);
});
