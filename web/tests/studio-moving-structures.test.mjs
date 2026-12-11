import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import Rapier from '@dimforge/rapier3d-compat/rapier.es.js';
import {DEFAULT_BRIDGE,PLAN,PLAN_WALK,bridgeHeight,bridgePlacementProblem,walkForbidden} from '../src/world/masterplanLayout.ts';
import {masterplanRampGeometry,createMasterplanStructurePhysics} from '../src/world/masterplanStructurePhysics.ts';
import {applyReleasedObjects} from '../src/world/studioReleaseClient.ts';
import {emptyRelease} from '../src/world/studioReleaseData.ts';
test('a translated crossing changes the deck, river passage and both end heights',()=>{
 const bridge={x:-20,z:24.65,deckTop:.44};assert.equal(bridgePlacementProblem(bridge),undefined);
 assert.equal(walkForbidden(bridge.x,bridge.z),true);
 assert.equal(walkForbidden(bridge.x,bridge.z,bridge),false);
 assert.equal(walkForbidden(DEFAULT_BRIDGE.x,DEFAULT_BRIDGE.z,bridge),true);
 assert.equal(bridgeHeight(bridge.x,bridge.z,bridge),.44);
 const g=masterplanRampGeometry(bridge,()=>.17),a=g.getAttribute('position');
 assert.ok(a.array.every(Number.isFinite));assert.equal(a.getX(0).toFixed(2),'-21.20');
 assert.equal(a.getY(0).toFixed(2),'0.17');assert.equal(a.getY(6).toFixed(2),'0.17');
 assert.match(bridgePlacementProblem({...bridge,z:15}),/melintasi/);
 assert.match(bridgePlacementProblem({...bridge,deckTop:4}),/curam/);
});
test('release moves the original house and bridge without a duplicate house box',()=>{
 const house=new THREE.Group(),bridge=new THREE.Group();
 house.position.set(-32,2,-8);bridge.position.set(-30,-.5,24.5);
 const slots=[{id:'house',label:'Rumah',anchor:house,height:6,essential:true},
  {id:'bridge',label:'Jembatan',anchor:bridge,height:2,fixedSpan:{x:2.4,z:6.4},essential:true,movableSpan:true}];
 const layout=emptyRelease();
 layout.objects.house={x:-24,z:-11,y:.3,yaw:35,scale:1};
 layout.objects.bridge={x:-20,z:24.65,y:.12,yaw:90,scale:2};
 const result=applyReleasedObjects(slots,()=>2,layout);
 assert.deepEqual(result,[]);
 assert.deepEqual(house.position.toArray(),[-24,2.3,-11]);assert.equal(house.rotation.y,THREE.MathUtils.degToRad(35));
 assert.deepEqual(bridge.position.toArray(),[-20,-.38,24.65]);assert.equal(bridge.rotation.y,0);assert.equal(bridge.scale.x,1);
});
test('Rapier replaces the deck, rails and actual house geometry at the new locations', async()=>{
 await Rapier.init();
 const world=new Rapier.World({x:0,y:-9.81,z:0}),fixed=world.createRigidBody(Rapier.RigidBodyDesc.fixed());
 const house=new THREE.Group();house.add(new THREE.Mesh(new THREE.BoxGeometry(4,3,4)));
 house.position.set(-32,3,-8);let p={...DEFAULT_BRIDGE};
 const ramp=masterplanRampGeometry(p);const layer=createMasterplanStructurePhysics(Rapier,world,fixed,house,ramp,()=>p);
 const hit=(x,z)=>world.castRay(new Rapier.Ray({x,y:10,z},{x:0,y:-1,z:0}),15,false);
 assert.equal(layer.refresh(),true);world.step();assert.ok(hit(-32,-8));assert.ok(hit(p.x,p.z));
 const original=p;house.position.x=-17;p={x:-20,z:24.65,deckTop:.55};ramp.copy(masterplanRampGeometry(p));
 assert.equal(layer.refresh(),true);world.step();
 assert.equal(hit(-32,-8),null);assert.equal(hit(original.x,original.z),null);
 assert.ok(Math.abs(hit(p.x,p.z).timeOfImpact-(10-.55))<.01);
 assert.ok(hit(p.x+PLAN.bridge.width/2,p.z).timeOfImpact<9);
 assert.ok(hit(-17,-8));assert.equal(layer.refresh(),false);world.free();
});
