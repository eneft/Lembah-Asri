import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {configureIslandBazaarDaylight,ISLAND_BAZAAR_LOOK,islandBazaarLook,makeIslandBazaarGrade} from '../src/world/duplicateIslandBazaarLook.ts';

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
