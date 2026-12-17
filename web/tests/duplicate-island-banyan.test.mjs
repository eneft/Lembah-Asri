import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {ISLAND_PLAZA} from '../src/world/duplicateIslandPlazaLayout.ts';
import {banyanLeafPose,ISLAND_BANYAN_FILE,mountIslandBanyan} from '../src/world/duplicateIslandBanyan.ts';
test('published banyan has textured opaque wood, alpha-cutout leaves and static vines (6,539 tris)',()=>{
 const glb=readFileSync(new URL('../public/'+ISLAND_BANYAN_FILE.slice(2),import.meta.url));
 assert.equal(glb.toString('ascii',0,4),'glTF');
 const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 const ps=doc.meshes[0].primitives;
 assert.equal(ps.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0),6539);
 assert.equal(doc.materials[ps[0].material].alphaMode,undefined);
 assert.equal(doc.materials[ps[1].material].alphaMode,'MASK');
 const bark=doc.materials[ps[0].material];
 const tex=doc.textures[bark.pbrMetallicRoughness.baseColorTexture.index];
 assert.equal(bark.pbrMetallicRoughness.baseColorTexture.texCoord??0,0);
 assert.ok(ps[0].attributes.TEXCOORD_0>=0);
 const jpeg=doc.bufferViews[doc.images[tex.source].bufferView];
 assert.ok(jpeg.byteLength>100000);
 assert.equal(glb.readUInt16BE(28+glb.readUInt32LE(12)+jpeg.byteOffset),0xffd8);
 const vine=doc.materials[ps[2].material];
 assert.equal(vine.alphaMode,'MASK');
 assert.equal(vine.extras.staticClimbingPlant,true);

});
test('centered tree animates only nearby foliage; reduced motion leaves the whole tree static',()=>{
 function make(reduced=false){
  const scene=new T.Scene(),group=new T.Group(),geo=new T.PlaneGeometry();
  const bark=new T.Mesh(geo,new T.MeshStandardMaterial());
  const leaves=new T.Mesh(geo,new T.MeshStandardMaterial({map:new T.Texture(),alphaTest:.45}));
  const vine=new T.Mesh(geo.clone(),new T.MeshStandardMaterial({map:new T.Texture(),alphaTest:.42}));
  vine.material.userData.staticClimbingPlant=true;
  group.add(bark,leaves,vine);
  return {scene,bark,leaves,vine,...mountIslandBanyan(scene,group,{reduced,small:true})};
 }
 const a=make(),camera=new T.PerspectiveCamera();
 assert.equal(a.anchor.position.x,ISLAND_PLAZA.x);
 assert.equal(a.anchor.position.z,ISLAND_PLAZA.z);
 camera.position.set(ISLAND_PLAZA.x,5,ISLAND_PLAZA.z+10);
 const before=Array.from(a.leaves.geometry.attributes.position.array);
 const wood=Array.from(a.bark.geometry.attributes.position.array);
 const vineGeo=a.vine.geometry;
 const vineRest=Array.from(vineGeo.attributes.position.array);
 assert.equal(a.update(2,camera),true);
 assert.notDeepEqual(Array.from(a.leaves.geometry.attributes.position.array),before);
 assert.deepEqual(Array.from(a.bark.geometry.attributes.position.array),wood);
 assert.equal(a.vine.geometry,vineGeo);
 assert.deepEqual(Array.from(a.vine.geometry.attributes.position.array),vineRest);
 assert.equal(a.vine.castShadow,true);
 assert.equal(a.leafCount,8);
 assert.equal(a.scene.getObjectByName('Daun gugur beringin').visible,true);
 camera.position.set(-19,48,62);
 assert.equal(a.update(3,camera),false);
 assert.equal(a.scene.getObjectByName('Daun gugur beringin').visible,false);
 const b=make(true);
 assert.equal(b.leafCount,0);assert.equal(b.update(2,camera),false);
 assert.equal(b.scene.getObjectByName('Daun gugur beringin'),undefined);
});
test('falling leaf positions are finite and terminate at the plaza ground',()=>{
 let floor=0,air=0;
 for(let t=0;t<30;t+=.1)for(let i=0;i<13;i++){
  const p=banyanLeafPose(i,t,13);
  assert.ok(Object.values(p).every(Number.isFinite));
  assert.ok(p.y>=.043&&p.y<=4.78&&p.size>=0);
  if(p.y===.043)floor++;if(p.y>1)air++;
 }
 assert.ok(floor>300&&air>300);
});

test('woody trunk, buttress roots and hanging roots share one edge-connected mesh',()=>{
 const raw=readFileSync(new URL('../public/'+ISLAND_BANYAN_FILE.slice(2),import.meta.url));
 const len=raw.readUInt32LE(12),start=28+len,d=JSON.parse(raw.toString('utf8',20,20+len));
 const wood=d.meshes[0].primitives[0], p=d.accessors[wood.attributes.POSITION], ix=d.accessors[wood.indices];
 assert.equal(ix.componentType,5123);
 const po=start+d.bufferViews[p.bufferView].byteOffset+(p.byteOffset??0), io=start+d.bufferViews[ix.bufferView].byteOffset+(ix.byteOffset??0);
 const key=i=>[0,4,8].map(v=>Math.round(raw.readFloatLE(po+i*12+v)*1e5)).join(',');
 const pos=Array.from({length:p.count},(_,i)=>key(i));
 const count=ix.count/3, neighbors=Array.from({length:count},()=>[]), edgeOwner=new Map(), edgeTally=new Map();
 for(let f=0;f<count;f++){
  const corners=[0,2,4].map(v=>pos[raw.readUInt16LE(io+f*6+v)]);
  assert.equal(new Set(corners).size,3);
  for(let i=0;i<3;i++){
   const edge=[corners[i],corners[(i+1)%3]].sort().join('|');
   edgeTally.set(edge,(edgeTally.get(edge)??0)+1);
   const other=edgeOwner.get(edge);
   if(other!==undefined){neighbors[f].push(other);neighbors[other].push(f);}
   else edgeOwner.set(edge,f);
  }
 }
 for(const [edge,n] of edgeTally)
  if(edge.split('|').every(p=>Number(p.split(',')[1])>12000))assert.notEqual(n,1,'open edge on above-ground branch: '+edge);
 const seen=new Set([0]), todo=[0];
 while(todo.length)for(const n of neighbors[todo.pop()])if(!seen.has(n)){seen.add(n);todo.push(n);}
 assert.equal(seen.size,count);
});


test('soft local fill preserves painted textures, alpha and shadows without a new scene light',()=>{
 const scene=new T.Scene(), group=new T.Group(), geo=new T.PlaneGeometry(), tex=new T.Texture();
 const woodMat=new T.MeshStandardMaterial({map:tex,roughness:.9});
 const leafMat=new T.MeshStandardMaterial({map:tex,alphaTest:.49,side:T.DoubleSide});
 const wood=new T.Mesh(geo,woodMat), leaves=new T.Mesh(geo,leafMat);
 group.add(wood,leaves);
 mountIslandBanyan(scene,group,{reduced:true});
 assert.equal(scene.children.length,1);
 for(const [mesh,original] of [[wood,woodMat],[leaves,leafMat]]){
  assert.notEqual(mesh.material,original);
  assert.equal(mesh.material.map,tex);
  assert.equal(mesh.material.emissiveMap,tex);
  assert.ok(mesh.material.emissiveIntensity>0 && mesh.material.emissiveIntensity<.3);
  assert.equal(mesh.material.alphaTest,original.alphaTest);
  assert.equal(mesh.material.side,original.side);
  assert.equal(mesh.castShadow,true);
  assert.equal(mesh.receiveShadow,true);
  assert.equal(original.emissiveMap,null);
 }
});
