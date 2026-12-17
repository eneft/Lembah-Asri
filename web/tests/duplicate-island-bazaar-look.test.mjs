import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {makeIslandSurfaceMaterial,ISLAND_REFERENCE_SURFACE} from '../src/world/duplicateIslandSurfaceArt.ts';
import {applyIslandBananaBase,balanceIslandDaylight,islandBalancedDaylight,ISLAND_BANANA_BASE,configureIslandBazaarDaylight,ISLAND_BAZAAR_LOOK,ISLAND_SUN_SHADE_LOOK,islandBazaarLook,islandSunShadeLook,makeIslandBazaarGrade} from '../src/world/duplicateIslandBazaarLook.ts';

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


test('reference daylight strengthens shadow definition without changing water or banana Base Color',()=>{
 assert.equal(islandSunShadeLook(true,null),true);
 for(const mode of ['soft','classic'])assert.equal(islandSunShadeLook(true,mode),false);
 assert.equal(islandSunShadeLook(false,null),false);
 const scene=new T.Scene(),renderer={toneMappingExposure:1},hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 const originalMapSize=sun.shadow.mapSize.clone();
 configureIslandBazaarDaylight(scene,renderer,hemi,sun,true);
 assert.ok(sun.intensity>2.5&&hemi.intensity<1.35);assert.equal(sun.shadow.intensity,.96);
 assert.ok(sun.shadow.mapSize.equals(originalMapSize));
 const dry=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial());
 const water=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial());water.name='Danau Bukit';
 const hill=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial());hill.material.name='island-map-baru-surface-v1 turf';
 const banana=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({map:new T.Texture()}));
 applyIslandBananaBase(banana);
 const grade=makeIslandBazaarGrade(true);for(const mesh of [dry,water,hill,banana])grade(mesh);
 const compiled=mat=>{const s={fragmentShader:'#include <tonemapping_fragment>'};mat.onBeforeCompile(s);return s.fragmentShader;};
 assert.match(compiled(dry.material),/shadeDark/);assert.ok(dry.material.customProgramCacheKey().includes(ISLAND_SUN_SHADE_LOOK));
 assert.match(compiled(water.material),/tintWater/);assert.doesNotMatch(compiled(water.material),/shadeDark/);
 assert.doesNotMatch(compiled(banana.material),/shadeDark/);
 assert.match(compiled(hill.material),/asriSlopeShade/);
 assert.doesNotMatch(compiled(dry.material),/asriSlopeShade/);
 assert.match(hill.material.customProgramCacheKey(),/-slope$/);
});

test('reference terrain keeps existing atlases and blends the bright grass, dirt and cliff by surface',()=>{
 const tiles={grass:new T.Texture(),earth:new T.Texture()};
 const compile=(mode,reference)=>{
  const mat=makeIslandSurfaceMaterial(tiles,mode,reference);
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <tonemapping_fragment>',uniforms:{}};
  const mesh=new T.Mesh(new T.PlaneGeometry(),mat);
  makeIslandBazaarGrade(reference)(mesh);
  mat.onBeforeCompile(shader);
  assert.equal(shader.uniforms.grass.value,tiles.grass);assert.equal(shader.uniforms.earth.value,tiles.earth);
  return {key:mat.customProgramCacheKey(),code:shader.fragmentShader};
 };
 const turf=compile('turf',true),trail=compile('trail',true),before=compile('turf',false);
 assert.ok(turf.key.includes(ISLAND_REFERENCE_SURFACE));assert.match(turf.code,/cliffVeins/);assert.match(turf.code,/asriSlopeShade/);
 assert.match(trail.code,/diffuseColor\.a\*=smoothstep/);assert.doesNotMatch(trail.code,/cliffVeins|asriSlopeShade/);
 assert.doesNotMatch(before.code,/cliffVeins|asriSlopeShade/);
});

test('cliff texture drives lighting normals only on the modern Konsep Lama turf',()=>{
 const tiles={grass:new T.Texture(),earth:new T.Texture(),cliff:new T.Texture()};
 const compile=(mode,reference,input=tiles)=>{
  const material=makeIslandSurfaceMaterial(input,mode,reference);
  const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <map_fragment>\n#include <normal_fragment_maps>\n#include <tonemapping_fragment>',uniforms:{}};
  makeIslandBazaarGrade(true)(new T.Mesh(new T.PlaneGeometry(),material));
  material.onBeforeCompile(shader);
  return {shader,key:material.customProgramCacheKey()};
 };
 const relief=compile('turf',true);
 assert.equal(relief.shader.uniforms.cliffRelief.value,tiles.cliff);
 assert.match(relief.key,/konsep-lama-cliff-relief-v1/);
 assert.match(relief.shader.fragmentShader,/textureGrad\(cliffRelief/);
 assert.match(relief.shader.fragmentShader,/dFdx\(islandReliefHeight\)/);
 assert.match(relief.shader.fragmentShader,/asriSlopeShade/);
 assert.doesNotMatch(relief.shader.fragmentShader,/cliffVeins/);
 for(const variant of [compile('earth',true),compile('trail',true),compile('turf',false),compile('turf',true,{...tiles,cliff:undefined})]){
  assert.equal(variant.shader.uniforms.cliffRelief,undefined);
  assert.doesNotMatch(variant.key,/cliff-relief/);
  assert.doesNotMatch(variant.shader.fragmentShader,/islandReliefHeight/);
 }
});

test('the balanced daylight lifts shade only on modern Konsep Lama without more shadow passes',()=>{
 for(const look of [null,'classic','soft'])for(const lighting of [null,'sebelum']){
  assert.equal(islandBalancedDaylight(islandSunShadeLook(true,look),lighting),!look&&!lighting);
  assert.equal(islandBalancedDaylight(islandSunShadeLook(false,look),lighting),false);
 }
 const scene=new T.Scene(),renderer={toneMappingExposure:1},hemi=new T.HemisphereLight(),sun=new T.DirectionalLight();
 configureIslandBazaarDaylight(scene,renderer,hemi,sun,true);
 const size=sun.shadow.mapSize.clone(),bias=sun.shadow.normalBias;
 const key=sun.intensity, fill=hemi.intensity;
 balanceIslandDaylight(renderer,hemi,sun);
 assert.ok(hemi.intensity>fill&&sun.intensity<key&&sun.intensity>hemi.intensity);
 assert.equal(sun.shadow.intensity,.87);
 assert.ok(size.equals(sun.shadow.mapSize));
 assert.equal(sun.shadow.normalBias,bias);
});
