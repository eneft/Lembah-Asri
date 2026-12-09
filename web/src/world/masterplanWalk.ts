import {createMasterplanGroundCollider} from './masterplanGroundCollider.ts';
import {createStudioColliderLayer,type StudioSolid} from './masterplanStudioCollision.ts';
import {BANK_NAME} from './masterplanBanks.ts';
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {loadCharacterModel,characterClipURL,hasNewCharacterSet,loadWateringClip} from './newCharacterAssets.ts';
import {characterBindBounds} from './nativeHoeHeight.ts';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {JUMP_LANDING_SECONDS,removeBakedHipTravel,resolveLocomotion,jumpPoseTime,jumpMayFinish,steerAirVelocity,type CharacterMotion} from './characterAnimation.ts';

import {activateCharacterMotion} from "./animationState.ts";
import {jumpSweep,MASTERPLAN_JUMP_SPEED} from './masterplanMotion.ts';
import {JumpVfx} from './jumpVfx.ts';
import {RunVfx} from './runVfx.ts';
import {HoeSwing} from './hoeSwing.ts';
import {loadPaintedHoe} from './paintedHoe.ts';
import {WateringCan} from './wateringCan.ts';
import {bindStudioPlayerClip,playerMotionSlots,type PlayerClips} from './studioPlayerClips.ts';
import {createStudioFarmPlayback} from './studioFarmPlayback.ts';
import type {FarmAction} from './farmPlots.ts';
import {loadNativeHoe} from './nativeHoe.ts';
import {makeHouseCollisionMesh} from './houseCollision.ts';
import {importedTreeRadius,type ImportedTreePlacement} from './importedTreeLayout.ts';
import {MASTERPLAN_BANANAS} from './masterplanMeadowLayout.ts';
import {PLAN,PLAN_WALK,FENCE_RUNS,TREES,planHeight,bridgeHeight,guardWalk,riverAt} from './masterplanLayout.ts';
import {masterplanFarmHeight} from './masterplanFarm.ts';
export function masterplanRampGeometry(){
 const b=PLAN.bridge,w=PLAN_WALK;
 const vertices:number[]=[],indices:number[]=[];
 for(const dz of [-b.length/2-w.ramp,-b.length/2,b.length/2,b.length/2+w.ramp]){
  for(const dx of [-b.width/2,b.width/2]){const x=b.x+dx,z=b.z+dz;vertices.push(x,bridgeHeight(x,z)!,z)}
 }
 for(let i=0;i<3;i++){const a=i*2,c=a+2;indices.push(a,c,a+1,a+1,c,c+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export async function createMasterplanWalk(scene:THREE.Scene,ground:THREE.BufferGeometry,garden:THREE.BufferGeometry,house:THREE.Object3D,ramp:THREE.BufferGeometry,anisotropy:number,importedTrees:readonly ImportedTreePlacement[]=[],rocks:readonly {x:number,z:number,size:number,base:number,height:number}[]=[],studioSolids?:readonly StudioSolid[],surfaceOffset:(x:number,z:number)=>number=()=>0){
 await RAPIER.init();
 const world=new RAPIER.World({x:0,y:-9.81,z:0});
 const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 const mesh=(g:THREE.BufferGeometry)=>world.createCollider(RAPIER.ColliderDesc.trimesh(
  new Float32Array(g.getAttribute('position').array),new Uint32Array(g.index!.array),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
 const terrain=createMasterplanGroundCollider(RAPIER,world,fixed,ground);mesh(garden);mesh(ramp);
 const bank=scene.getObjectByName(BANK_NAME);if(bank instanceof THREE.Mesh)mesh(bank.geometry);
 if(!studioSolids)for(const p of rocks)world.createCollider(RAPIER.ColliderDesc.cylinder(p.height/2,p.size*.39).setTranslation(p.x,p.base+p.height/2,p.z),fixed);
 const houseMesh=makeHouseCollisionMesh(house);
 world.createCollider(RAPIER.ColliderDesc.trimesh(houseMesh.vertices,houseMesh.indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
 function solid(x:number,z:number,halfX:number,halfZ:number,h:number,yaw=0){
  const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
  world.createCollider(RAPIER.ColliderDesc.cuboid(halfX,h/2,halfZ).setTranslation(x,planHeight(x,z)+h/2,z).setRotation(q),fixed);
 }
 if(!studioSolids)for(const run of FENCE_RUNS)for(let i=1;i<run.length;i++){
  const a=run[i-1],b=run[i],dx=b[0]-a[0],dz=b[1]-a[1];
  solid((a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(dx,dz)/2,.19,1.45,-Math.atan2(dz,dx));
 }
 const studioLayer=studioSolids?createStudioColliderLayer(world,RAPIER.ColliderDesc):undefined;
 if(!studioLayer){solid(PLAN.well.x,PLAN.well.z,.94,.94,2.6);solid(PLAN.shed.x,PLAN.shed.z,1.65,1.45,2.65);}
 if(!studioLayer)for(const [i,[x,z,h]] of TREES.entries()){const radius=i===1?1.1:h*.075;solid(x,z,radius,radius,2);}
 if(studioLayer&&studioSolids)studioLayer.replace(studioSolids);
 if(!studioLayer)for(const p of importedTrees)solid(p.x,p.z,importedTreeRadius(p.height),importedTreeRadius(p.height),2,p.yaw);
 if(!studioLayer)for(const p of MASTERPLAN_BANANAS)solid(p.x,p.z,.36*p.scale,.34*p.scale,1.4*p.scale,p.yaw);
 // Collision on the two rail sides, never across the walking surface.
 const b=PLAN.bridge;for(const side of [-1,1]){
  world.createCollider(RAPIER.ColliderDesc.cuboid(.11,.65,b.length/2).setTranslation(b.x+side*b.width/2,PLAN_WALK.deckTop+.65,b.z),fixed);
 }
 const height=PLAN_WALK.radius+PLAN_WALK.halfHeight;
 const p=PLAN.spawn;const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x,planHeight(p.x,p.z)+height+.02,p.z));
 const shape=world.createCollider(RAPIER.ColliderDesc.capsule(PLAN_WALK.halfHeight,PLAN_WALK.radius),body);
 const controller=world.createCharacterController(.012);controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);world.step();
 const clipLoader=new THREE.FileLoader();
 const [{model,atlas},raw,runRaw,jumpRaw]=await Promise.all([loadCharacterModel(),clipLoader.loadAsync(characterClipURL('Walking.json')),clipLoader.loadAsync(characterClipURL('Running.json')),clipLoader.loadAsync(characterClipURL('Jump.json'))]);
 const box=hasNewCharacterSet?characterBindBounds(model):new THREE.Box3().setFromObject(model),scale=1.68/Math.max(.001,box.max.y-box.min.y);
 const actor=new THREE.Group();actor.name='Masterplan existing player 1.68m';actor.userData.characterSource=hasNewCharacterSet?'uploaded-animation-set':'legacy';model.scale.setScalar(scale);model.position.y=-box.min.y*scale;actor.add(model);
 atlas.flipY=true;applyHandPaintedMaterials(model,anisotropy,atlas);model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
 // Three r171 updates skeletons during scene traversal, then increments its
 // frame counter before the intermittent shadow pass. That pass can tag the
 // palette with the NEXT frame number and skip its next visible update.
 const skeletons=new Set<THREE.Skeleton>();
 model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skeletons.add(o.skeleton)});
 const mixer=new THREE.AnimationMixer(model);
 const clips={idle:model.animations[0],walk:THREE.AnimationClip.parse(JSON.parse(String(raw))),run:THREE.AnimationClip.parse(JSON.parse(String(runRaw))),jump:THREE.AnimationClip.parse(JSON.parse(String(jumpRaw)))};
 const actions:Partial<Record<CharacterMotion,THREE.AnimationAction>>={};
 function bindMotion(name:CharacterMotion,clip:THREE.AnimationClip){
  const a=mixer.clipAction(clip);a.setLoop(name==='jump'?THREE.LoopOnce:THREE.LoopRepeat,name==='jump'?1:Infinity);
  a.clampWhenFinished=name==='jump';actions[name]=a;
 }
 for(const name of playerMotionSlots){const clip=clips[name];removeBakedHipTravel(clip,name);clip.name=name;bindMotion(name,clip);}

 let active=activateCharacterMotion(actions,undefined,'idle',0),landingPose=0;
 actor.visible=false;scene.add(actor);actor.updateMatrixWorld(true);
 const nativeHoe=await loadNativeHoe(actor,model,anisotropy,{mixer,resume:()=>{active=activateCharacterMotion(actions,undefined,'idle',0)}});
 if(nativeHoe)for(const skin of nativeHoe.skins)skeletons.add(skin.skeleton);
 actor.userData.nativeHoeAsset=!!nativeHoe;
 const hoe=new HoeSwing(actor,clips.jump,true,nativeHoe,await loadPaintedHoe(),model,(x,z)=>{const river=riverAt(x,z);return bridgeHeight(x,z)!==undefined||river.distance<river.half?undefined:masterplanFarmHeight(x,z)+surfaceOffset(x,z)}),jumpVfx=new JumpVfx(scene),runVfx=new RunVfx(scene);let equipped=false;
 let grounded=false,jumping=false,leftGround=false,requested=false,vy=0,vx=0,vz=0,airTime=0,landing=-1,takeoffY=0,jumpPeak=0,jumpCount=0;
 const farmMotion=createStudioFarmPlayback(mixer);
 const watering=await loadWateringClip();if(watering)removeBakedHipTravel(watering,'idle');
 actor.userData.defaultWateringDuration=watering?.duration??0;
 const wateringCan=new WateringCan(actor,model);if(watering)wateringCan.prepare(watering);
 let studioClips:PlayerClips={},pendingStudioClips:PlayerClips|undefined;
 const jumpClip=()=>studioClips.jump??clips.jump;
 const actionBusy=()=>hoe.active||!!farmMotion.slot;
 function equip(value:boolean){equipped=value;hoe.updateCarry(value,farmMotion.slot==='hoe')}
 function playStudioFarm(slot:FarmAction,effect?:()=>void){
  const clip=studioClips[slot]??(slot==='water'?watering:undefined);
  if(!clip||actionBusy()||jumping||!grounded)return false;
  if(!farmMotion.start(slot,clip,active?actions[active]:undefined,effect))return false;
  if(slot==='water')wateringCan.prepare(clip);
  active=undefined;return true;
 }
 function cancelStudioFarm(){
  if(!farmMotion.slot)return;farmMotion.cancel();wateringCan.update(undefined,0);mixer.stopAllAction();
  active=activateCharacterMotion(actions,undefined,'idle',0);hoe.updateCarry(equipped);
 }
 function installStudioClips(next:PlayerClips){
  for(const name of playerMotionSlots){
   if(next[name]===studioClips[name])continue;
   const old=studioClips[name];actions[name]?.stop();
   if(old)mixer.uncacheAction(old);
   if(active===name)active=undefined;
   bindMotion(name,next[name]??clips[name]);
   if(name==='idle')nativeHoe?.setRecoveryIdle(next.idle);
  }
  for(const name of ['hoe','water','sow','harvest'] as const){const old=studioClips[name];if(old&&old!==next[name])mixer.uncacheAction(old);}
  studioClips=next;
 }
 function swing(groundOffset:number,distance:number,contact:boolean,onImpact?:()=>void){
  if(actionBusy()||jumping||!grounded)return false;
  if(studioClips.hoe)return playStudioFarm('hoe',onImpact);
  hoe.start(THREE.MathUtils.clamp(groundOffset,-.18,.30),distance,contact,onImpact);return true;
 }
 function requestJump(){if(grounded&&!jumping&&!actionBusy())requested=true}

 // Match Game.ts: render between two completed 60 Hz physics samples.
 const step=1/60,previous=new THREE.Vector3(body.translation().x,body.translation().y,body.translation().z),current=previous.clone();
 let accumulator=0;
 function move(dx:number,dz:number,dt:number,animationDt=dt,sprint=false){
  if(pendingStudioClips&&!actionBusy()&&!jumping){installStudioClips(pendingStudioClips);pendingStudioClips=undefined;}
  if(actionBusy()){dx=0;dz=0}
  const old=body.translation(),length=Math.hypot(dx,dz);
  if(length>1){dx/=length;dz/=length}
  const loc=resolveLocomotion(dx,dz,sprint);
  const wantedX=loc.moving?dx*loc.speed:0,wantedZ=loc.moving?dz*loc.speed:0;
  if(requested&&grounded&&!jumping&&!actionBusy()){
   jumping=true;leftGround=false;airTime=0;landing=-1;vy=MASTERPLAN_JUMP_SPEED;vx=wantedX;vz=wantedZ;takeoffY=old.y-height;jumpPeak=0;jumpCount++;
   controller.disableSnapToGround();controller.disableAutostep();jumpVfx.start(actor.position);
   actions.jump!.time=0;
  }
  requested=false;
  accumulator+=Math.min(.25,Math.max(0,animationDt));
  while(accumulator+1e-10>=step){
   previous.copy(current);
   accumulator=Math.max(0,accumulator-step);
   const p=body.translation(),flight=jumping&&landing<0;
   let mx=wantedX*step,mz=wantedZ*step,my=-2.4*step;
   if(flight){
    const steering=steerAirVelocity(vx,vz,wantedX,wantedZ,step);vx=steering.x;vz=steering.z;
    const sweep=jumpSweep(vy,step);vy=sweep.vy;mx=vx*step;mz=vz*step;my=sweep.dy;airTime+=step;
   }
   controller.computeColliderMovement(shape,{x:mx,y:my,z:mz});
   const m=controller.computedMovement(),safe=guardWalk([p.x,p.z],[p.x+m.x,p.z+m.z]);
   body.setNextKinematicTranslation({x:safe[0],y:p.y+m.y,z:safe[1]});world.timestep=step;world.step();
   const n=body.translation();current.set(n.x,n.y,n.z);grounded=controller.computedGrounded();
   if(flight){
    jumpPeak=Math.max(jumpPeak,n.y-height-takeoffY);
    if(!grounded||n.y-height>takeoffY+.08)leftGround=true;
    if(my>0&&m.y<my-.005)vy=Math.min(vy,0);
    // Finish only on actual downward contact, not at the animation duration.
    if(leftGround&&vy<=0&&grounded){landingPose=jumpPoseTime(jumpClip().duration,airTime,-1);landing=0;vy=0;controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);jumpVfx.land({x:n.x,y:n.y-height,z:n.z})}
   }
  }
  actor.position.lerpVectors(previous,current,accumulator/step);
  actor.position.y-=height;
  const moved=loc.moving;
  if(moved){
   const angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-actor.rotation.y),Math.cos(angle-actor.rotation.y));actor.rotation.y+=delta*(1-Math.exp(-16*animationDt))}
  if(jumping){
   active=activateCharacterMotion(actions,active,'jump',.08);
   actions.jump!.setEffectiveTimeScale(0);
   // On early contact (stairs or a slope), continue from the actual air pose.
   actions.jump!.time=landing<0?jumpPoseTime(jumpClip().duration,airTime,-1):
    THREE.MathUtils.lerp(landingPose,jumpClip().duration,Math.min(1,landing/JUMP_LANDING_SECONDS));
   if(jumpMayFinish(leftGround,grounded,landing))jumping=false;
   if(landing>=0)landing+=animationDt;
  }
  const hoeOwnsMixer=!!nativeHoe?.sharedRig&&hoe.active;
  const customFarm=farmMotion.slot;
  if(!jumping&&!hoeOwnsMixer&&!customFarm)active=activateCharacterMotion(actions,active,loc.motion,active==='jump'?.12:.16);
  hoe.restore();if(!hoeOwnsMixer)mixer.update(animationDt);
  if(customFarm)farmMotion.advance(animationDt,(previous,duration)=>{
   active=activateCharacterMotion(actions,undefined,'idle',0);
   if(actions.idle)previous.crossFadeTo(actions.idle,duration,false);
  });
  hoe.update(animationDt);hoe.updateCarry(equipped,customFarm==='hoe');
  wateringCan.update(farmMotion.slot==='water'?farmMotion.clip:undefined,farmMotion.elapsed);
  // Publish the final pose and world translation together, including tool IK.
  actor.updateMatrixWorld(true);
  for(const skeleton of skeletons)skeleton.update();
  jumpVfx.update(animationDt,actor.position,airTime,jumping&&landing<0);
  runVfx.track(actor.position,moved&&sprint&&grounded&&!jumping&&!actionBusy(),animationDt);runVfx.update(animationDt);
 }

 move(0,0,1/60);
 return {actor,move,body,world,equip,swing,requestJump,playStudioFarm,cancelStudioFarm,
  bindStudioPlayerClip(clip:THREE.AnimationClip){return bindStudioPlayerClip(clip,model);},
  setStudioClips(clips:PlayerClips){pendingStudioClips=clips;},
  setStudioColliders(specs:readonly StudioSolid[]){studioLayer?.replace(specs)},
  refreshStudioTerrain(){
   // An editor may change the ground beneath the last player position. Re-seat
   // at the protected spawn before the next walk test instead of trapping them.
   const spawn={x:p.x,y:planHeight(p.x,p.z)+height+.02,z:p.z};
   body.setTranslation(spawn,true);body.setNextKinematicTranslation(spawn);
   current.set(spawn.x,spawn.y,spawn.z);previous.copy(current);
   actor.position.set(spawn.x,spawn.y-height,spawn.z);
   accumulator=0;grounded=jumping=leftGround=requested=false;vy=vx=vz=airTime=0;landing=-1;
   controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);terrain.refresh();
  },
  canPublishStudioSpawn(){return !studioLayer||!world.intersectionWithShape({x:p.x,y:planHeight(p.x,p.z)+height+.02,z:p.z},body.rotation(),shape.shape,undefined,undefined,shape,body,c=>studioLayer.has(c));},
  canStartStudioWalk(){return !studioLayer||!world.intersectionWithShape(body.translation(),body.rotation(),shape.shape,undefined,undefined,shape,body,c=>studioLayer.has(c))},get canWater(){return !!(studioClips.water??watering)},get swinging(){return actionBusy()},get grounded(){return grounded},get jumping(){return jumping},get motion(){return farmMotion.slot??active??'idle'},get studioActiveClip(){return (farmMotion.slot&&(studioClips[farmMotion.slot]??(farmMotion.slot==='water'?watering:undefined)))||(active&&studioClips[active])||undefined},get takeoffY(){return takeoffY},get jumpPeak(){return jumpPeak},get jumpCount(){return jumpCount}};
}
