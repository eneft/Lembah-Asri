import assert from 'node:assert/strict';
import test from 'node:test';
import RAPIER from '@dimforge/rapier3d-compat/rapier.es.js';
import {createStudioColliderLayer,studioSolid} from '../src/world/masterplanStudioCollision.ts';

await RAPIER.init();
const at=(x,z,yaw=0,scale=1)=>({x,y:0,z,yaw,scale});
test('moving the well changes Rapier hits and the character no longer stops at the old spot',()=>{
 const world=new RAPIER.World({x:0,y:0,z:0}),layer=createStudioColliderLayer(world,RAPIER.ColliderDesc);
 try{
  const probe=(x,z)=>world.castRay(new RAPIER.Ray({x,y:5,z},{x:0,y:-1,z:0}),7,true);
  layer.replace([studioSolid('well',at(0,0))]);assert.ok(probe(0,0));
  layer.replace([studioSolid('well',at(8,0))]);assert.equal(probe(0,0),null);assert.ok(probe(8,0));
  const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(4,1,0));
  const shape=world.createCollider(RAPIER.ColliderDesc.capsule(.4,.24),body);
  const controller=world.createCharacterController(.012);world.step();
  controller.computeColliderMovement(shape,{x:6,y:0,z:0});assert.ok(controller.computedMovement().x<3.1,'character must stop before relocated well');
  controller.computeColliderMovement(shape,{x:-6,y:0,z:0});assert.ok(controller.computedMovement().x< -5.9,'old collider must be gone');
  layer.replace([]);assert.equal(probe(8,0),null);
  controller.computeColliderMovement(shape,{x:6,y:0,z:0});assert.ok(controller.computedMovement().x>5.9,'removal also updates movement queries');
 }finally{world.free()}
});
test('replacement shed collision respects fitted footprint, rotation, scale and reset',()=>{
 const world=new RAPIER.World({x:0,y:0,z:0}),layer=createStudioColliderLayer(world,RAPIER.ColliderDesc);
 try{
  const probe=(x,z)=>world.castRay(new RAPIER.Ray({x,y:5,z},{x:0,y:-1,z:0}),7,true);
  const fit={halfX:2,halfY:.8,halfZ:.4};
  const s=studioSolid('shed',at(1,3,Math.PI/2,1.5),fit);
  assert.equal(s.halfX,3);assert.ok(Math.abs(s.y-1.2)<1e-9);layer.replace([s]);
  assert.ok(probe(1,5.5),'long side rotated to Z');assert.equal(probe(3.5,3),null,'short side rotated to X');
  layer.replace([studioSolid('shed',at(1,3))]);
  assert.equal(probe(1,5.5),null,'original box restored on reset');assert.ok(probe(2.4,3));
 }finally{world.free()}
});
test('tree keeps trunk collision; animation stage is not solid',()=>{
 const s=studioSolid('front-tree',at(2,4,.2,2),{halfX:8,halfY:10,halfZ:9});
 assert.equal(s.halfX,2.2);assert.equal(s.halfZ,2.2);assert.equal(s.halfY,2);
 assert.equal(studioSolid('actor',at(0,0)),undefined);
});

test('editable rock retains its cylinder and no phantom physics after delete',()=>{
 const world=new RAPIER.World({x:0,y:0,z:0}),layer=createStudioColliderLayer(world,RAPIER.ColliderDesc);
 try{
  const hit=(x,z)=>world.castRay(new RAPIER.Ray({x,y:8,z},{x:0,y:-1,z:0}),12,true);
  const rock=(x,z)=>studioSolid('rock:1:2',at(x,z),undefined,{halfX:.8,halfY:.55,halfZ:.8,cylinder:true});
  layer.replace([rock(1,2)]);assert.ok(hit(1,2));assert.equal(hit(1.7,2.7),null,'round corners stay clear');
  layer.replace([rock(6,7)]);assert.equal(hit(1,2),null);assert.ok(hit(6,7));
  layer.replace([]);assert.equal(hit(6,7),null);
  layer.replace([rock(6,7)]);assert.ok(hit(6,7),'undo restores the edited rock');
 }finally{world.free()}
});
