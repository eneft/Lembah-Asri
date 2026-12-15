import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {islandMaterialProfile,islandMaterialTile,makeIslandMaterialArt,ISLAND_MATERIAL_ART} from '../src/world/duplicateIslandMaterialArt.ts';
import {applyIslandBananaBase,makeIslandBazaarGrade} from '../src/world/duplicateIslandBazaarLook.ts';

test('Konsep Lama resolves separate material families and shares one mipmapped pigment tile',()=>{
 const add=(name,parent)=>{
  const x=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial());
  x.name=name;parent?.add(x);return x;
 };
 const root=new T.Group();root.name='Rumah_Limasan';
 for(const [name,family] of Object.entries({Jembatan_Bambu:'bamboo',Batu_Sungai:'masonry',Pot_Tanaman:'vessel',Cangkul:'metal',Semak:'plant',Bedengan_Sayur:'soil','Rumah panggung nelayan 1':'structure'}))
  assert.equal(islandMaterialProfile(add(name)),family);
 assert.equal(islandMaterialProfile(add('Unlabelled GLB child',root)),'structure');
 assert.equal(islandMaterialProfile(add('Hulu, air terjun, sungai dan muara')),undefined);
 const tile=islandMaterialTile();
 assert.equal(tile,islandMaterialTile());
 assert.equal(tile.image.data.length,65536);
 assert.ok(tile.generateMipmaps&&tile.colorSpace===T.NoColorSpace);
});

test('pigment hooks preserve Studio slots, authored maps, cutout, and original banana color',()=>{
 const map=new T.Texture(),normalMap=new T.Texture();
 const untouched=new T.MeshStandardMaterial({map});
 const mat=new T.MeshStandardMaterial({map,normalMap,alphaTest:.35,side:T.DoubleSide});
 const geom=new T.BoxGeometry(),uv=geom.getAttribute('uv');
 const mesh=new T.Mesh(geom,[mat,untouched]);
 mesh.name='Pagar_Bambu';
 const banana=new T.Mesh(geom,new T.MeshStandardMaterial({map}));banana.name='Rumpun Pisang Pekarangan';
 applyIslandBananaBase(banana);
 const art=makeIslandMaterialArt();
 assert.equal(art(mesh),2);assert.equal(art(mesh),0);assert.equal(art(banana),0);
 makeIslandBazaarGrade(true)(mesh);
 const shader={vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <tonemapping_fragment>',uniforms:{}};
 mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.islandPigmentTile.value,islandMaterialTile());
 assert.match(shader.fragmentShader,/float fiber=/);
 assert.match(shader.fragmentShader,/shadeDark/);
 assert.match(mat.customProgramCacheKey(),new RegExp(ISLAND_MATERIAL_ART));
 assert.equal(mesh.material[0],mat);assert.equal(mesh.material[1],untouched);assert.equal(mat.map,map);
 assert.equal(mat.normalMap,normalMap);assert.equal(mat.alphaTest,.35);assert.equal(mat.side,T.DoubleSide);
 assert.equal(geom.getAttribute('uv'),uv);
 assert.equal(banana.material.map,map);
});

test('painted material slots retain their maps and share one island atlas',async()=>{
 const {makePaintedIslandProps}=await import('../src/world/duplicateIslandPropPaint.ts');
 const atlas=new T.Texture(),paint=makePaintedIslandProps(atlas),map=new T.Texture();
 const parts=[new T.MeshStandardMaterial({map}),new T.MeshStandardMaterial({alphaTest:.4})];
 const mesh=new T.Mesh(new T.BoxGeometry(),parts);mesh.name='Rumah_Limasan';
 assert.equal(paint(mesh),2);assert.equal(paint(mesh),0);
 for(const material of parts){
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
  material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.islandWorkshop.value,atlas);
 }
 assert.equal(mesh.material,parts);assert.equal(parts[0].map,map);assert.equal(parts[1].alphaTest,.4);
});
