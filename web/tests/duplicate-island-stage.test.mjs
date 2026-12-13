import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import R from "../node_modules/@dimforge/rapier3d-compat/rapier.es.js";
import {classicPlacements,CONCEPT_SPAWN,CONCEPT_WORLD,CONCEPT_RIVER,CONCEPT_MOSQUE,CONCEPT_MARKET,CONCEPT_VILLAGE_HOMES} from '../src/world/duplicateConceptLayout.ts';
import {mountDuplicateConceptDressing} from '../src/world/duplicateConceptDressing.ts';

test('island areas 2–4: yard, bridge, and village routes remain walkable with the rendered colliders',async()=>{
 await R.init();
 const scene=new THREE.Scene();
 const dressing=mountDuplicateConceptDressing(scene);
 assert.equal(scene.children.filter(o=>o.name.startsWith('Los pasar')).length,4);
 assert.ok(scene.getObjectByName('Masjid kampung'));
 assert.equal(CONCEPT_MARKET.length,4);
 assert.equal(CONCEPT_VILLAGE_HOMES.length,6);
 const world=new R.World({x:0,y:-9.81,z:0});
 try{
 const catalog=JSON.parse(readFileSync(new URL('../src/world/duplicateSceneColliders.json',import.meta.url))).assets;
 world.timestep=1/60;
 const fixed=world.createRigidBody(R.RigidBodyDesc.fixed());
 const box=(x,y,z,hx,hy,hz,yaw=0)=>world.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}),fixed);
 const near=CONCEPT_RIVER.z+CONCEPT_RIVER.half,far=CONCEPT_RIVER.z-CONCEPT_RIVER.half;
 for(const [a,b] of [[CONCEPT_WORLD.minZ,far],[near,CONCEPT_WORLD.maxZ]])box(0,-.35,(a+b)/2,CONCEPT_WORLD.halfX,.35,(b-a)/2);
 for(const hit of dressing)box(hit.x,hit.y,hit.z,hit.hx,hit.hy,hit.hz,hit.yaw);
 Object.assign(catalog,{
  Pohon_Besar:[{type:'cylinder',center:[.1125,1.3685,.0358],radius:.51,height:2.42}],
  Pohon_Pisang_Tanpa_Buah:[{type:'cylinder',center:[.064,.7117,.1552],radius:.24,height:1.4}],
  Bedengan_Sayur:[{type:'box',center:[0,.07,0],halfExtents:[1.66,.12,1.33]}],
  Bangku_Kayu:[{type:'box',center:[0,.41,0],halfExtents:[.56,.41,.24]}],
 });
 const axis=new THREE.Vector3(0,1,0);
 for(const p of classicPlacements){
  const q=new THREE.Quaternion().setFromAxisAngle(axis,p.yaw);
  for(const c of catalog[p.asset]??[]){
   const v=new THREE.Vector3(c.center[0]*p.scale*p.sx,c.center[1]*p.scale,c.center[2]*p.scale*p.sz).applyQuaternion(q);
   const r=c.rotation?q.clone().multiply(new THREE.Quaternion(...c.rotation)):q;
   const d=c.type==='box'?R.ColliderDesc.cuboid(c.halfExtents[0]*p.scale*p.sx,c.halfExtents[1]*p.scale,c.halfExtents[2]*p.scale*p.sz):R.ColliderDesc.cylinder(c.height*p.scale/2,c.radius*p.scale);
   world.createCollider(d.setTranslation(p.x+v.x,p.y+v.y,p.z+v.z).setRotation(r),fixed);
  }
 }
 const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(CONCEPT_SPAWN.x,.87,CONCEPT_SPAWN.z));
 const capsule=world.createCollider(R.ColliderDesc.capsule(.56,.28),body);
 const controller=world.createCharacterController(.012);
 controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);
 world.step();let vy=0,ground=false;
 function walk(x,z,label){
  for(let i=0;i<600;i++){
   const p=body.translation(), dx=x-p.x,dz=z-p.z,l=Math.hypot(dx,dz);
   if(l<.07)return p;
   vy=Math.max(-11,vy-9.81/60);
   controller.computeColliderMovement(capsule,{x:dx/l*3.15/60,y:(ground?Math.min(vy,-1.85):vy)/60,z:dz/l*3.15/60});
   const m=controller.computedMovement();ground=controller.computedGrounded();if(ground&&vy<0)vy=0;
   body.setNextKinematicTranslation({x:p.x+m.x,y:p.y+m.y,z:p.z+m.z});world.step();
  }
  assert.fail(label+' blocked at '+JSON.stringify(body.translation()));
 }
 assert.ok(walk(7,5.5,'Bamboo bridge').y>1.12);
 assert.ok(walk(7,-2.38,'Market aisle').y<1.01);
 assert.ok(walk(7,CONCEPT_MOSQUE.z+3.18,'Village forecourt').y<1.04);
 walk(7,12.8,'Return across bridge');walk(7,14.38,'Pen approach');walk(10.4,14.38,'Open pen gate');
 walk(7,14.38,'Leave pen');walk(7,15.35,'Yard path');walk(-7.5,15.35,'House lane');
 assert.ok(walk(-7.5,13.31,'House porch').y>1.27);
 }finally{world.free();}
});
