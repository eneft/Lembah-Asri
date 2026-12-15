import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {applyIslandBananaBase,ISLAND_BANANA_BASE,configureIslandBazaarDaylight,ISLAND_BAZAAR_LOOK,islandBazaarLook,makeIslandBazaarGrade} from '../src/world/duplicateIslandBazaarLook.ts';

test('only full Konsep Lama gets the new look; classic is a stable comparison path',()=>{
 assert.equal(islandBazaarLook(true,null),true);
 assert.equal(islandBazaarLook(true,'classic'),false);
 assert.equal(islandBazaarLook(false,null),false);
 const scene=new T.Scene(), renderer={toneMappingExposure:1}, hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 configureIslandBazaarDaylight(scene,renderer,hemi,sun);
 assert.equal(sun.shadow.intensity,.82);
 assert.equal(hemi.color.getHexString(),'edf8ff');
 assert.equal(scene.fog.color.getHexString(),'bddfe7');
 assert.equal(renderer.toneMappingExposure,1.03);
});
test('the color transform preserves custom hooks, alpha and water/foam shader logic',()=>{
 const mat=new T.MeshStandardMaterial({transparent:true,opacity:.81,alphaTest:.03});
 mat.onBeforeCompile=(s)=>{s.uniforms.wave={value:4};s.fragmentShader='// original water motion\n'+s.fragmentShader;};
 mat.customProgramCacheKey=()=> 'wave-v1';
 const water=new T.Mesh(new T.PlaneGeometry(),mat);water.name='Danau Bukit Pandang';
 const grass=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
 const grade=makeIslandBazaarGrade();grade(water);grade(water);grade(grass);
 let s={uniforms:{},fragmentShader:'#include <tonemapping_fragment>'};
 mat.onBeforeCompile(s);assert.equal(s.uniforms.wave.value,4);assert.match(s.fragmentShader,/original water motion/);
 assert.equal(s.fragmentShader.match(/vec3 asriWater/g).length,1);assert.ok(!s.fragmentShader.includes('gl_FragColor.a'));
 assert.equal(mat.alphaTest,.03);assert.equal(mat.opacity,.81);
 assert.equal(mat.customProgramCacheKey(),'wave-v1|'+ISLAND_BAZAAR_LOOK+'-water');
 s={uniforms:{},fragmentShader:'#include <tonemapping_fragment>'};grass.material.onBeforeCompile(s);assert.match(s.fragmentShader,/vec3 asriDay/);
});


test('banana keeps the original color atlas, UVs and leaf faces, without the scene tint or surface maps',()=>{
 const map=new T.Texture();map.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshStandardMaterial({map,color:0x77a922,metalness:.5,roughness:.3,normalMap:new T.Texture(),roughnessMap:new T.Texture(),emissive:0x223300,side:T.DoubleSide,alphaTest:.4});
 const geo=new T.PlaneGeometry(),uv=geo.getAttribute('uv'),mesh=new T.Mesh(geo,mat);
 mesh.castShadow=mesh.receiveShadow=true;
 const root=new T.Group();root.add(mesh);
 assert.equal(applyIslandBananaBase(root),1);
 const grade=makeIslandBazaarGrade(),hook=mat.onBeforeCompile;
 grade(root);
 assert.equal(mat.onBeforeCompile,hook);
 assert.equal(mat.userData.islandBaseColor,ISLAND_BANANA_BASE);
 assert.equal(mat.map,map);assert.equal(mat.map.colorSpace,T.SRGBColorSpace);assert.equal(mesh.geometry.getAttribute('uv'),uv);
 assert.equal(mat.color.getHex(),0xffffff);assert.equal(mat.roughness,1);assert.equal(mat.metalness,0);
 assert.equal(mat.normalMap,null);assert.equal(mat.roughnessMap,null);assert.equal(mat.emissive.getHex(),0);
 assert.equal(mat.side,T.DoubleSide);assert.equal(mat.alphaTest,.4);assert.ok(mesh.castShadow&&mesh.receiveShadow);
});
