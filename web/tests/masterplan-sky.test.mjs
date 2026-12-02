import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {resolveSkyMood,skyMoodURL,createMasterplanSky,createNightPigmentPass,MOON_OFFSET} from '../src/world/masterplanSky.ts';
test('night preview is opt-in and keeps chapter, developer and world route',()=>{
 assert.equal(resolveSkyMood(''),'morning');assert.equal(resolveSkyMood('?waktu=malam'),'night');
 assert.equal(skyMoodURL('?masterplan=1&bab=pulang&dev=1','night'),'?masterplan=1&bab=pulang&dev=1&waktu=malam');
 assert.equal(skyMoodURL('?masterplan=1&bab=pulang&waktu=malam','morning'),'?masterplan=1&bab=pulang');
});
test('sky dome is a runtime helper with separate sun and moon directions',()=>{
 const a=createMasterplanSky('morning',new THREE.Vector3(-24,36,18)),b=createMasterplanSky('night',new THREE.Vector3(-24,36,18));
 assert.equal(a.userData.celestial,'sun');assert.equal(b.userData.celestial,'moon');
 assert.equal(b.material.uniforms.night.value,1);assert.deepEqual(b.material.uniforms.body.value.toArray(),MOON_OFFSET.clone().normalize().toArray());
 assert.equal(b.material.depthWrite,false);assert.equal(b.userData.masterplanRuntimeOnly,true);
});
test('night grade chains existing material shader without changing albedo or geometry',()=>{
 const map=new THREE.Texture(),material=new THREE.MeshBasicMaterial({map}),geo=new THREE.BoxGeometry();let called=0;
 material.onBeforeCompile=()=>{called++};const root=new THREE.Mesh(geo,material),grade=createNightPigmentPass();
 grade(root);const wrapped=material.onBeforeCompile;grade(root);assert.equal(material.onBeforeCompile,wrapped);
 const shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'};wrapped(shader,{});
 assert.equal(called,1);assert.match(shader.fragmentShader,/outgoingLight \*= masterplanNightPigment/);assert.equal(material.map,map);assert.equal(root.geometry,geo);
});
