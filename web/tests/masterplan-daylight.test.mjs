import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMasterplanShadowReceiver,masterplanShadowGround,MASTERPLAN_SUN_OFFSET,masterplanShadowMapSize,shouldRefreshMasterplanShadow} from '../src/world/masterplanDaylight.ts';
import {focusSunShadows,configureSunShadows} from '../src/world/sceneShadows.ts';
import {PLAN,PLAN_WALK,planHeight} from '../src/world/masterplanLayout.ts';
test('shadow receiver follows actual sculpted terrain without mutating its geometry',()=>{
 const geometry=new THREE.PlaneGeometry(2,2);geometry.rotateX(-Math.PI/2);
 const source=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());source.position.y=2;
 const receiver=createMasterplanShadowReceiver(source);
 assert.equal(receiver.geometry,geometry);assert.equal(source.position.y,2);assert.equal(receiver.position.y,2.008);
 assert.equal(receiver.receiveShadow,true);assert.equal(receiver.castShadow,false);assert.equal(receiver.material.depthWrite,false);assert.equal(receiver.userData.masterplanRuntimeOnly,true);
});
test('contact height follows sole bridge and terrain; sunlight stays above ground',()=>{
 assert.equal(masterplanShadowGround(PLAN.bridge.x,PLAN.bridge.z),PLAN_WALK.deckTop);
 assert.ok(Math.abs(masterplanShadowGround(PLAN.spawn.x,PLAN.spawn.z)-planHeight(PLAN.spawn.x,PLAN.spawn.z))<.04);
 assert.ok(MASTERPLAN_SUN_OFFSET.y>0);
});

test('moving character shadows refresh every render, including first and last visible frame',()=>{
 assert.equal(masterplanShadowMapSize(false),2048);
 assert.equal(masterplanShadowMapSize(true),1536);
 for(let i=0;i<120;i++)assert.equal(shouldRefreshMasterplanShadow(true,i>0,false),true);
 assert.equal(shouldRefreshMasterplanShadow(false,true,false),true);
 assert.equal(shouldRefreshMasterplanShadow(false,false,false),false);
 assert.equal(shouldRefreshMasterplanShadow(false,false,true),true);
});
test('shadow focus is aligned to light-space texels while keeping the sun direction',()=>{
 const sun=new THREE.DirectionalLight();configureSunShadows(sun,false);
 const offset=MASTERPLAN_SUN_OFFSET,dir=offset.clone().normalize();
 const right=new THREE.Vector3().crossVectors(sun.shadow.camera.up,dir).normalize();
 const up=new THREE.Vector3().crossVectors(dir,right).normalize();
 const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
 for(const [x,z] of [[-32.123,12.456],[-31.985,12.401],[2.123,-4.789]]){
  focusSunShadows(sun,x,z,offset);
  for(const axis of [right,up]){const q=sun.target.position.dot(axis)/texel;assert.ok(Math.abs(q-Math.round(q))<1e-8);}
  assert.ok(sun.position.clone().sub(sun.target.position).distanceTo(offset)<1e-8);
  assert.ok(sun.target.position.distanceTo(new THREE.Vector3(x,0,z))<=texel);
 }
});
