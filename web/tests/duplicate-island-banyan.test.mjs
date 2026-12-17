import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {ISLAND_PLAZA} from '../src/world/duplicateIslandPlazaLayout.ts';
import {banyanLeafPose,ISLAND_BANYAN_FILE,mountIslandBanyan} from '../src/world/duplicateIslandBanyan.ts';
test('published asset is the authored leafy GLB with opaque wood and 6,352 tris',()=>{
 const glb=readFileSync(new URL('../public/'+ISLAND_BANYAN_FILE.slice(2),import.meta.url));
 assert.equal(glb.toString('ascii',0,4),'glTF');
 const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 const ps=doc.meshes[0].primitives;
 assert.equal(ps.reduce((n,p)=>n+doc.accessors[p.indices].count/3,0),6352);
 assert.equal(doc.materials[ps[0].material].alphaMode,undefined);
 assert.equal(doc.materials[ps[1].material].alphaMode,'MASK');
});
test('centered tree animates only nearby foliage; reduced motion leaves the whole tree static',()=>{
 function make(reduced=false){
  const scene=new T.Scene(),group=new T.Group(),geo=new T.PlaneGeometry();
  const bark=new T.Mesh(geo,new T.MeshStandardMaterial());
  const leaves=new T.Mesh(geo,new T.MeshStandardMaterial({map:new T.Texture(),alphaTest:.45}));
  group.add(bark,leaves);
  return {scene,bark,leaves,...mountIslandBanyan(scene,group,{reduced,small:true})};
 }
 const a=make(),camera=new T.PerspectiveCamera();
 assert.equal(a.anchor.position.x,ISLAND_PLAZA.x);
 assert.equal(a.anchor.position.z,ISLAND_PLAZA.z);
 camera.position.set(ISLAND_PLAZA.x,5,ISLAND_PLAZA.z+10);
 const before=Array.from(a.leaves.geometry.attributes.position.array);
 const wood=Array.from(a.bark.geometry.attributes.position.array);
 assert.equal(a.update(2,camera),true);
 assert.notDeepEqual(Array.from(a.leaves.geometry.attributes.position.array),before);
 assert.deepEqual(Array.from(a.bark.geometry.attributes.position.array),wood);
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
