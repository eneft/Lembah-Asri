import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {removeBakedHipTravel} from './characterAnimation.ts';
import {HoeSwing} from './hoeSwing.ts';
import {makeHouseCollisionMesh} from './houseCollision.ts';
import {PLAN,PLAN_WALK,FENCE_RUNS,TREES,planHeight,bridgeHeight,guardWalk} from './masterplanLayout.ts';
export function masterplanRampGeometry(){
 const b=PLAN.bridge,w=PLAN_WALK;
 const vertices:number[]=[],indices:number[]=[];
 for(const dz of [-b.length/2-w.ramp,-b.length/2,b.length/2,b.length/2+w.ramp]){
  for(const dx of [-b.width/2,b.width/2]){const x=b.x+dx,z=b.z+dz;vertices.push(x,bridgeHeight(x,z)!,z)}
 }
 for(let i=0;i<3;i++){const a=i*2,c=a+2;indices.push(a,c,a+1,a+1,c,c+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export async function createMasterplanWalk(scene:THREE.Scene,ground:THREE.BufferGeometry,garden:THREE.BufferGeometry,house:THREE.Object3D,ramp:THREE.BufferGeometry,anisotropy:number){
 await RAPIER.init();
 const world=new RAPIER.World({x:0,y:-9.81,z:0});
 const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 const mesh=(g:THREE.BufferGeometry)=>world.createCollider(RAPIER.ColliderDesc.trimesh(
  new Float32Array(g.getAttribute('position').array),new Uint32Array(g.index!.array),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
 mesh(ground);mesh(garden);mesh(ramp);
 const houseMesh=makeHouseCollisionMesh(house);
 world.createCollider(RAPIER.ColliderDesc.trimesh(houseMesh.vertices,houseMesh.indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
 function solid(x:number,z:number,halfX:number,halfZ:number,h:number,yaw=0){
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
  world.createCollider(RAPIER.ColliderDesc.cuboid(halfX,h/2,halfZ).setTranslation(x,planHeight(x,z)+h/2,z).setRotation(q),fixed);
 }
 for(const run of FENCE_RUNS)for(let i=1;i<run.length;i++){
  const a=run[i-1],b=run[i],dx=b[0]-a[0],dz=b[1]-a[1];
  solid((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(dx,dz)/2,.19,1.45,-Math.atan2(dz,dx));
 }
 solid(PLAN.well.x,PLAN.well.z,.94,.94,2.6);solid(PLAN.shed.x,PLAN.shed.z,1.65,1.45,2.65);
 for(const [x,z,h] of TREES)solid(x,z,h*.075,h*.075,2);
 // Collision on the two rail sides, never across the walking surface.
 const b=PLAN.bridge;for(const side of [-1,1]){
  world.createCollider(RAPIER.ColliderDesc.cuboid(.11,.65,b.length/2).setTranslation(b.x+side*b.width/2,PLAN_WALK.deckTop+.65,b.z),fixed);
 }
 const height=PLAN_WALK.radius+PLAN_WALK.halfHeight;
 const p=PLAN.spawn;const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x,planHeight(p.x,p.z)+height+.02,p.z));
 const shape=world.createCollider(RAPIER.ColliderDesc.capsule(PLAN_WALK.halfHeight,PLAN_WALK.radius),body);
 const controller=world.createCharacterController(.012);controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);world.step();
 const [model,atlas,raw]=await Promise.all([new FBXLoader().loadAsync('./models/character/Idle.fbx'),new THREE.TextureLoader().loadAsync('./models/character/shaded.png'),new THREE.FileLoader().loadAsync('./models/character/clips/Walking.json')]);
 const box=new THREE.Box3().setFromObject(model),scale=1.68/Math.max(.001,box.max.y-box.min.y);
 const actor=new THREE.Group();actor.name='Masterplan existing player 1.68m';model.scale.setScalar(scale);model.position.y=-box.min.y*scale;actor.add(model);
 atlas.flipY=true;applyHandPaintedMaterials(model,anisotropy,atlas);model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
 const mixer=new THREE.AnimationMixer(model);const idle=model.animations[0],walking=THREE.AnimationClip.parse(JSON.parse(String(raw)));
 removeBakedHipTravel(idle,'idle');removeBakedHipTravel(walking,'walk');const a=mixer.clipAction(idle),w=mixer.clipAction(walking);a.play();let active=a;
 actor.visible=false;scene.add(actor);actor.updateMatrixWorld(true);
 const hoe=new HoeSwing(actor);let equipped=false;
 function equip(value:boolean){equipped=value;hoe.updateCarry(value)}
 function swing(groundOffset:number,distance:number,contact:boolean){if(hoe.active)return false;hoe.start(THREE.MathUtils.clamp(groundOffset,-.18,.30),distance,contact);return true}
 function move(dx:number,dz:number,dt:number,animationDt=dt){
  if(hoe.active){dx=0;dz=0}
  const old=body.translation(),length=Math.hypot(dx,dz),amount=Math.min(dt,.05)*3.3;
  if(length>1){dx/=length;dz/=length}
  controller.computeColliderMovement(shape,{x:dx*amount,y:-.18,z:dz*amount});
  const m=controller.computedMovement(),safe=guardWalk([old.x,old.z],[old.x+m.x,old.z+m.z]);
  body.setNextKinematicTranslation({x:safe[0],y:old.y+m.y,z:safe[1]});world.timestep=Math.max(.001,Math.min(dt,.05));world.step();
  const now=body.translation();actor.position.set(now.x,now.y-height,now.z);
  const moved=Math.hypot(now.x-old.x,now.z-old.z)>.001;const next=moved?w:a;
  if(active!==next){next.reset().play().crossFadeFrom(active,.15,false);active=next}
  if(moved)actor.rotation.y=Math.atan2(now.x-old.x,now.z-old.z);
  hoe.restore();mixer.update(animationDt);hoe.update(animationDt);hoe.updateCarry(equipped);
 }
 move(0,0,1/60);
 return {actor,move,body,world,equip,swing,get swinging(){return hoe.active}};
}
