import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {JUMP_LANDING_SECONDS,removeBakedHipTravel,resolveLocomotion,jumpPoseTime,jumpMayFinish,steerAirVelocity,type CharacterMotion} from './characterAnimation.ts';

import {jumpSweep,jumpSubsteps,MASTERPLAN_JUMP_SPEED} from './masterplanMotion.ts';
import {JumpVfx} from './jumpVfx.ts';
import {RunVfx} from './runVfx.ts';
import {HoeSwing} from './hoeSwing.ts';
import {makeHouseCollisionMesh} from './houseCollision.ts';
import {importedTreeRadius,type ImportedTreePlacement} from './importedTreeLayout.ts';
import {MASTERPLAN_BANANAS} from './masterplanMeadowLayout.ts';
import {PLAN,PLAN_WALK,FENCE_RUNS,TREES,planHeight,bridgeHeight,guardWalk} from './masterplanLayout.ts';
// Filter once on the cyclic source samples. The last key duplicates frame zero.
// Keep vertical bounce and lateral sway while reducing fore/aft camera-relative jitter.
// Average neighboring orientations on the shortest arc across the loop seam.
// Work from immutable samples so the filter adds no directional phase lag.
function softenRotations(clip:THREE.AnimationClip){
 for(const track of clip.tracks){
  const n=track.times.length-1;
  if(!track.name.endsWith('.quaternion')||n<5||Math.abs(track.times[n]-clip.duration)>.001)continue;
  const src=track.values.slice();
  const sample=(i:number)=>new THREE.Quaternion().fromArray(src,4*((i+n)%n)).normalize();
  const strength=/Leg|Foot|Toe/.test(track.name)?.62:.44;
  for(let i=0;i<n;i++){
   const near=sample(i-1).slerp(sample(i+1),.5);
   const far=sample(i-2).slerp(sample(i+2),.5);
   sample(i).slerp(near.slerp(far,.18),strength).normalize().toArray(track.values,i*4);
  }
  track.values.set(track.values.subarray(0,4),4*n);
 }
}
function settleGait(clip:THREE.AnimationClip){
 softenRotations(clip);
 for(const track of clip.tracks){
  if(!/hips\.position$/i.test(track.name))continue;
  const n=track.times.length-1;
  if(n<5)continue;
  const src=track.values.slice();
  for(let axis=0;axis<3;axis++){
   let mean=0;
   for(let i=0;i<n;i++)mean+=src[3*i+axis]/n;
   const gain=[.85,1,.22][axis];
   for(let i=0;i<n;i++){
    const at=(k:number)=>src[3*((i+k+n)%n)+axis];
    const smooth=(at(-2)+4*at(-1)+6*at(0)+4*at(1)+at(2))/16;
    track.values[3*i+axis]=mean+(smooth-mean)*gain;
   }
   track.values[3*n+axis]=track.values[axis];
  }
 }
}
export function masterplanRampGeometry(){
 const b=PLAN.bridge,w=PLAN_WALK;
 const vertices:number[]=[],indices:number[]=[];
 for(const dz of [-b.length/2-w.ramp,-b.length/2,b.length/2,b.length/2+w.ramp]){
  for(const dx of [-b.width/2,b.width/2]){const x=b.x+dx,z=b.z+dz;vertices.push(x,bridgeHeight(x,z)!,z)}
 }
 for(let i=0;i<3;i++){const a=i*2,c=a+2;indices.push(a,c,a+1,a+1,c,c+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
export async function createMasterplanWalk(scene:THREE.Scene,ground:THREE.BufferGeometry,garden:THREE.BufferGeometry,house:THREE.Object3D,ramp:THREE.BufferGeometry,anisotropy:number,importedTrees:readonly ImportedTreePlacement[]=[],rocks:readonly {x:number,z:number,size:number,base:number,height:number}[]=[]){
 await RAPIER.init();
 const world=new RAPIER.World({x:0,y:-9.81,z:0});
 const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
 const mesh=(g:THREE.BufferGeometry)=>world.createCollider(RAPIER.ColliderDesc.trimesh(
  new Float32Array(g.getAttribute('position').array),new Uint32Array(g.index!.array),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
 mesh(ground);mesh(garden);mesh(ramp);
 for(const p of rocks)world.createCollider(RAPIER.ColliderDesc.cylinder(p.height/2,p.size*.39).setTranslation(p.x,p.base+p.height/2,p.z),fixed);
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
 for(const p of importedTrees)solid(p.x,p.z,importedTreeRadius(p.height),importedTreeRadius(p.height),2,p.yaw);
 for(const p of MASTERPLAN_BANANAS)solid(p.x,p.z,.36*p.scale,.34*p.scale,1.4*p.scale,p.yaw);
 // Collision on the two rail sides, never across the walking surface.
 const b=PLAN.bridge;for(const side of [-1,1]){
  world.createCollider(RAPIER.ColliderDesc.cuboid(.11,.65,b.length/2).setTranslation(b.x+side*b.width/2,PLAN_WALK.deckTop+.65,b.z),fixed);
 }
 const height=PLAN_WALK.radius+PLAN_WALK.halfHeight;
 const p=PLAN.spawn;const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x,planHeight(p.x,p.z)+height+.02,p.z));
 const shape=world.createCollider(RAPIER.ColliderDesc.capsule(PLAN_WALK.halfHeight,PLAN_WALK.radius),body);
 const controller=world.createCharacterController(.012);controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);world.step();
 const clipLoader=new THREE.FileLoader();
 const [model,atlas,raw,runRaw,jumpRaw]=await Promise.all([new FBXLoader().loadAsync('./models/character/Idle.fbx'),new THREE.TextureLoader().loadAsync('./models/character/shaded.png'),clipLoader.loadAsync('./models/character/clips/Walking.json'),clipLoader.loadAsync('./models/character/clips/Running.json'),clipLoader.loadAsync('./models/character/clips/Jump.json')]);
 const box=new THREE.Box3().setFromObject(model),scale=1.68/Math.max(.001,box.max.y-box.min.y);
 const actor=new THREE.Group();actor.name='Masterplan existing player 1.68m';model.scale.setScalar(scale);model.position.y=-box.min.y*scale;actor.add(model);
 atlas.flipY=true;applyHandPaintedMaterials(model,anisotropy,atlas);model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
 const mixer=new THREE.AnimationMixer(model);
 const clips={idle:model.animations[0],walk:THREE.AnimationClip.parse(JSON.parse(String(raw))),run:THREE.AnimationClip.parse(JSON.parse(String(runRaw))),jump:THREE.AnimationClip.parse(JSON.parse(String(jumpRaw)))};
 const actions:Partial<Record<CharacterMotion,THREE.AnimationAction>>={};
 for(const name of ['idle','walk','run','jump'] as const){const clip=clips[name];removeBakedHipTravel(clip,name);if(name==="walk"||name==="run")settleGait(clip);const a=mixer.clipAction(clip);a.setLoop(name==='jump'?THREE.LoopOnce:THREE.LoopRepeat,name==='jump'?1:Infinity);a.clampWhenFinished=name==='jump';actions[name]=a}
 // Keep the gait clocks phase-locked. Blend from current weights even if
 // another input interrupts a transition halfway through.
 const motions=['idle','walk','run','jump'] as const;
 let active:CharacterMotion='idle',phase=0,landingPose=0;
 for(const name of motions){
  const a=actions[name]!;
  a.play().setEffectiveWeight(name==='idle'?1:0);
  a.paused=name!=='idle';
  a.timeScale=1.25;
 }
 function blendMotion(target:CharacterMotion,seconds:number){
  active=target;
  const blend=1-Math.exp(-(target==='jump'?26:17)*seconds);
  for(const name of motions){
   const a=actions[name]!;
   a.setEffectiveWeight(THREE.MathUtils.lerp(a.weight,name===target?1:0,blend));
  }
  const w=actions.walk!.weight,r=actions.run!.weight;
  if(w+r>.01)phase=(phase+seconds*(w/clips.walk.duration+r/clips.run.duration)/(w+r))%1;
  actions.walk!.time=phase*clips.walk.duration;
  actions.run!.time=phase*clips.run.duration;
 }
 actor.visible=false;scene.add(actor);actor.updateMatrixWorld(true);
 const hoe=new HoeSwing(actor,clips.jump),jumpVfx=new JumpVfx(scene),runVfx=new RunVfx(scene);let equipped=false;
 let grounded=false,jumping=false,leftGround=false,requested=false,vy=0,vx=0,vz=0,airTime=0,landing=-1,takeoffY=0,jumpPeak=0,jumpCount=0;
 function equip(value:boolean){equipped=value;hoe.updateCarry(value)}
 function swing(groundOffset:number,distance:number,contact:boolean,onImpact?:()=>void){if(hoe.active||jumping||!grounded)return false;hoe.start(THREE.MathUtils.clamp(groundOffset,-.18,.30),distance,contact,onImpact);return true}
 function requestJump(){if(grounded&&!jumping&&!hoe.active)requested=true}
 let stillSeconds=0;
 let visualY:number|undefined;
 function move(dx:number,dz:number,dt:number,animationDt=dt,sprint=false){
  if(hoe.active){dx=0;dz=0}
  const old=body.translation(),length=Math.hypot(dx,dz);
  if(length>1){dx/=length;dz/=length}
  const loc=resolveLocomotion(dx,dz,sprint);
  const wantedX=loc.moving?dx*loc.speed:0,wantedZ=loc.moving?dz*loc.speed:0;
  if(requested&&grounded&&!jumping&&!hoe.active){
   jumping=true;leftGround=false;airTime=0;landing=-1;vy=MASTERPLAN_JUMP_SPEED;vx=wantedX;vz=wantedZ;takeoffY=old.y-height;jumpPeak=0;jumpCount++;
   controller.disableSnapToGround();controller.disableAutostep();jumpVfx.start(actor.position);
   actions.jump!.time=0;
  }
  requested=false;
  const steps=jumpSubsteps(animationDt);
  for(let i=0;i<steps.count;i++){
   const step=steps.dt;if(step<=0)continue;
   const p=body.translation(),flight=jumping&&landing<0;
   let mx=wantedX*step,mz=wantedZ*step,my=-2.4*step;
   if(flight){
    const steering=steerAirVelocity(vx,vz,wantedX,wantedZ,step);vx=steering.x;vz=steering.z;
    const sweep=jumpSweep(vy,step);vy=sweep.vy;mx=vx*step;mz=vz*step;my=sweep.dy;airTime+=step;
   }
   controller.computeColliderMovement(shape,{x:mx,y:my,z:mz});
   const m=controller.computedMovement(),safe=guardWalk([p.x,p.z],[p.x+m.x,p.z+m.z]);
   body.setNextKinematicTranslation({x:safe[0],y:p.y+m.y,z:safe[1]});world.timestep=step;world.step();
   const n=body.translation();grounded=controller.computedGrounded();
   if(flight){
    jumpPeak=Math.max(jumpPeak,n.y-height-takeoffY);
    if(!grounded||n.y-height>takeoffY+.08)leftGround=true;
    if(my>0&&m.y<my-.005)vy=Math.min(vy,0);
    // Finish only on actual downward contact, not at the animation duration.
    if(leftGround&&vy<=0&&grounded){landingPose=jumpPoseTime(clips.jump.duration,airTime,-1);landing=0;vy=0;controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);jumpVfx.land({x:n.x,y:n.y-height,z:n.z})}
   }
  }
  const now=body.translation(),floorY=now.y-height;
  // Suppress small capsule corrections without delaying jumps or large steps.
  if(visualY===undefined||jumping||!grounded||Math.abs(floorY-visualY)>.09)visualY=floorY;
  else visualY+=(floorY-visualY)*(1-Math.exp(-25*animationDt));
  actor.position.set(now.x,visualY,now.z);
  const moved=Math.hypot(now.x-old.x,now.z-old.z)>.001;
  if(moved&&(jumping||loc.moving)){
   const angle=jumping?Math.atan2(now.x-old.x,now.z-old.z):Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-actor.rotation.y),Math.cos(angle-actor.rotation.y));actor.rotation.y+=delta*(1-Math.exp(-16*animationDt))}
  if(jumping){
   // On early contact (stairs or a slope), continue from the actual air pose.
   actions.jump!.time=landing<0?jumpPoseTime(clips.jump.duration,airTime,-1):
    THREE.MathUtils.lerp(landingPose,clips.jump.duration,Math.min(1,landing/JUMP_LANDING_SECONDS));
   if(jumpMayFinish(leftGround,grounded,landing))jumping=false;
   if(landing>=0)landing+=animationDt;
  }
  // A single blocked sweep must not fade a moving gait into idle.
  stillSeconds=moved?0:stillSeconds+animationDt;
  const continuing=loc.moving&&stillSeconds<.075&&(active==='walk'||active==='run');
  blendMotion(jumping?'jump':(moved||continuing)?loc.motion:'idle',animationDt);
  hoe.restore();mixer.update(animationDt);hoe.update(animationDt);hoe.updateCarry(equipped);
  jumpVfx.update(animationDt,actor.position,airTime,jumping&&landing<0);
  runVfx.track(actor.position,moved&&sprint&&grounded&&!jumping&&!hoe.active,animationDt);runVfx.update(animationDt);
 }

 move(0,0,1/60);
 return {actor,move,body,world,equip,swing,requestJump,get swinging(){return hoe.active},get grounded(){return grounded},get jumping(){return jumping},get motion(){return active??'idle'},get takeoffY(){return takeoffY},get jumpPeak(){return jumpPeak},get jumpCount(){return jumpCount}};
}
