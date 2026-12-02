import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createMasterplanShadowReceiver,masterplanShadowGround,MASTERPLAN_SUN_OFFSET,MASTERPLAN_SHADOW_INTERVAL} from '../src/world/masterplanDaylight.ts';
import {PLAN,PLAN_WALK,planHeight} from '../src/world/masterplanLayout.ts';
test('shadow receiver follows actual sculpted terrain without mutating its geometry',()=>{
 const geometry=new THREE.PlaneGeometry(2,2);geometry.rotateX(-Math.PI/2);
 const source=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial());source.position.y=2;
 const receiver=createMasterplanShadowReceiver(source);
 assert.equal(receiver.geometry,geometry);assert.equal(source.position.y,2);assert.equal(receiver.position.y,2.008);
 assert.equal(receiver.receiveShadow,true);assert.equal(receiver.castShadow,false);assert.equal(receiver.material.depthWrite,false);assert.equal(receiver.userData.masterplanRuntimeOnly,true);
});
test('contact height follows sole bridge and terrain; sunlight stays above ground with bounded refresh',()=>{
 assert.equal(masterplanShadowGround(PLAN.bridge.x,PLAN.bridge.z),PLAN_WALK.deckTop);
 assert.ok(Math.abs(masterplanShadowGround(PLAN.spawn.x,PLAN.spawn.z)-planHeight(PLAN.spawn.x,PLAN.spawn.z))<.04);
 assert.ok(MASTERPLAN_SUN_OFFSET.y>0&&MASTERPLAN_SHADOW_INTERVAL>=.1);
});
