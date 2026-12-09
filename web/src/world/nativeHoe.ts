/// <reference types="vite/client" />
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {fitActionCharacter,characterBindBounds} from './nativeHoeHeight.ts';
import {isolateActorScene} from './actorSceneIsolation.ts';
import {newHoeURL,newCharacterPaintURL,hasNewCharacterSet} from './newCharacterAssets.ts';
import {captureCharacterPose,createHoeRecoveryClip,HOE_RECOVERY_SECONDS} from './hoeRecovery.ts';
import {bakeSharedHoeTool,calibrateNativeHoe,fitNativeHoeGrip,makeNativeHoeTransition,type HoePalmSample} from './nativeHoeGrip.ts';

// Assets are optional at build time so a missing upload cannot break the
// existing game. Vite copies an uploaded FBX without conversion.
const assets=import.meta.glob('./hoeAssets/*.{fbx,png}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const actionTexture=assets['./hoeAssets/shaded.png'];
export const hasNativeHoeAsset=!!assets['./hoeAssets/cangkul.fbx']&&!!actionTexture;
export const NATIVE_HOE_IMPACT=1.36;

/** Own mesh, own skin, own bones, own unedited FBX animation. No retarget,
 * optimize, track stripping, IK or root-motion correction. The visual
 * handover does not alter the authored poses. */
export async function loadNativeHoe(actor:THREE.Group,locomotion:THREE.Group,anisotropy:number,shared?:{mixer:THREE.AnimationMixer,resume:()=>void}){
 const sharedRig=hasNewCharacterSet;
 if(sharedRig&&!shared)throw Error('Uploaded Hoeing requires the existing character mixer');
 const url=newHoeURL()??assets['./hoeAssets/cangkul.fbx'];
 const textureURL=newCharacterPaintURL()??actionTexture;if(!url||!textureURL)return undefined;
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(path=>/shaded\.png(?:[?#].*)?$/i.test(path)?textureURL:path);
 const [source,paint]=await Promise.all([new FBXLoader(manager).loadAsync(url),sharedRig?Promise.resolve(undefined):new THREE.TextureLoader().loadAsync(textureURL)]);
 const isolated=isolateActorScene(source);
 const clip=source.animations[0];
 // The verified new FBXs share one rig. Extract the authored clip only;
 // never attach the Hoeing FBX's duplicate mesh to the active actor.
 const model=sharedRig?locomotion:source;
 if(!clip||clip.duration<=0||!clip.tracks.length)throw Error('Original cangkul FBX has no animation');
 const skins:THREE.SkinnedMesh[]=[];
 model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skins.push(o)});
 if(!skins.length)throw Error('Original cangkul FBX has no skinned mesh');
 // Match standing height with a uniform parent transform. In particular,
 // do not squeeze a T-pose into the old model's arms-down width.
 if(sharedRig){
  const box=characterBindBounds(model,actor),height=box.max.y-box.min.y;
  Object.assign(model.userData,{nativeHoeAsset:true,animationSource:'Hoeing.fbx',animationDuration:clip.duration,trackCount:clip.tracks.length,textureSource:'original-upload',referenceHeight:height,fittedHeight:height,referenceFloor:box.min.y,fittedFloor:box.min.y,proportionMode:'shared-rig-no-handover'});
  actor.userData.hoeRigMode='shared';
  // Source geometry is never rendered. The animation clip is independent.
  source.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 }else{
  const fit=fitActionCharacter(actor,locomotion,model);
  model.name='Original cangkul FBX skinned model';
  model.userData={nativeHoeAsset:true,animationSource:'cangkul.fbx',isolatedLights:isolated.lights,isolatedCameras:isolated.cameras,animationDuration:clip.duration,trackCount:clip.tracks.length,textureSource:'original-upload',referenceHeight:fit.height,fittedHeight:fit.fittedHeight,referenceFloor:fit.floor,fittedFloor:fit.fittedFloor,heightScale:fit.scale,referenceDimensions:fit.targetSize,authoredDimensions:fit.sourceSize,fittedDimensions:fit.fittedSize,proportionScale:fit.axisScale,proportionMode:'uniform-preserve-authored'};
  paint!.flipY=true;applyHandPaintedMaterials(model,anisotropy,paint);
  model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
  model.visible=false;
 }
 actor.updateMatrixWorld(true);
 const mixer=sharedRig?shared!.mixer:new THREE.AnimationMixer(model);
 let action=mixer.clipAction(clip);
 let baked:ReturnType<typeof bakeSharedHoeTool>|undefined;
 action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;
 const get=(side:string)=>model.getObjectByName('mixamorig'+side+'Hand')??model.getObjectByName('mixamorig:'+side+'Hand');
 const right=get('Right'),left=get('Left');
 if(!right||!left)throw Error('Original cangkul FBX hands missing');
 const palm=(hand:THREE.Object3D,side:string)=>{
  const finger=model.getObjectByName('mixamorig'+side+'HandMiddle1')??model.getObjectByName('mixamorig:'+side+'HandMiddle1')??(sharedRig?(model.getObjectByName('mixamorig'+side+'HandIndex1')??model.getObjectByName('mixamorig:'+side+'HandIndex1')):undefined);
  return finger?hand.worldToLocal(finger.getWorldPosition(new THREE.Vector3())).multiplyScalar(.65):new THREE.Vector3();
 };
 const rp=palm(right,'Right'),lp=palm(left,'Left');
 let time=0,contactTime=NATIVE_HOE_IMPACT,direction:1|-1=1,lockedGrip=.42,reservedSpan=0,transitionWeight=0;
 const target=new THREE.Vector3(0,.018,.82),edge=new THREE.Vector3(0,1.14,.21);
 let previous:THREE.Quaternion|undefined;
 const transition=sharedRig?undefined:makeNativeHoeTransition(locomotion,model);
 const palms=()=>({p:actor.worldToLocal(right.localToWorld(rp.clone())),q:actor.worldToLocal(left.localToWorld(lp.clone()))});
 const play=()=>{if(sharedRig)mixer.stopAllAction();return action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play()};
 let recoveryAction:THREE.AnimationAction|undefined,recoveryTime=0,recovering=false;
 const resume=()=>{recoveryAction?.stop();recovering=false;action.stop();if(sharedRig){shared!.resume();mixer.update(0);}else transition!.finish();actor.updateMatrixWorld(true);};
 // Cache the authored full-cycle palm trajectory once (no pose changes).
 // Calibrating a new soil target subsequently requires no mixer re-sampling.
 const samples:HoePalmSample[]=[];
 const nominal=hasNewCharacterSet?clip.duration*.55:Math.min(NATIVE_HOE_IMPACT,clip.duration*.65);
 play();
 const sampleTimes=new Set<number>();
 const hz=sharedRig?240:60;
 for(let i=0;i<=Math.ceil(clip.duration*hz);i++)sampleTimes.add(Math.min(i/hz,clip.duration));
 if(!sharedRig)for(let t=Math.max(0,nominal-.26);t<=Math.min(clip.duration,nominal+.26)+1e-6;t+=1/30)sampleTimes.add(t);
 for(const sampleTime of [...sampleTimes].sort((a,b)=>a-b)){
  action.time=sampleTime;mixer.update(0);actor.updateMatrixWorld(true);
  samples.push({time:sampleTime,...palms()});
 }
 const endingPose=sharedRig?captureCharacterPose(model):undefined;
 resume();
 const idlePose=endingPose?captureCharacterPose(model):undefined;
 function setRecoveryIdle(override?:THREE.AnimationClip){
  if(!endingPose||!idlePose||recovering)return;
  const targetPose=new Map(idlePose);
  if(override)for(const track of override.tracks){
   const bone=model.getObjectByName(track.name.replace(/\.quaternion$/,''));
   const joint=bone&&targetPose.get(bone.uuid);
   if(joint&&track instanceof THREE.QuaternionKeyframeTrack){
    const values=track.createInterpolant().evaluate(0);
    targetPose.set(bone.uuid,{...joint,quaternion:new THREE.Quaternion().fromArray(values).normalize()});
   }
  }
  if(recoveryAction){recoveryAction.stop();mixer.uncacheAction(recoveryAction.getClip(),actor);}
  const recoveryClip=createHoeRecoveryClip(endingPose,targetPose);
  recoveryAction=mixer.clipAction(recoveryClip,actor);
  recoveryAction.setLoop(THREE.LoopOnce,1);recoveryAction.clampWhenFinished=true;
 }
 setRecoveryIdle();
 return {model,clip,skins,sharedRig,setRecoveryIdle,
  get recovering(){return recovering;},
  get recoveryTime(){return recoveryTime;},
  recoveryDuration:sharedRig?HOE_RECOVERY_SECONDS:0,
  beginRecovery(){
   if(!recoveryAction)return false;
   action.stop();recoveryTime=0;recovering=true;
   recoveryAction.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();mixer.update(0);actor.updateMatrixWorld(true);
   return true;
  },
  updateRecovery(dt:number){
   if(!recovering)return true;
   const step=Math.min(Math.max(0,dt),HOE_RECOVERY_SECONDS-recoveryTime);recoveryTime+=step;mixer.update(step);actor.updateMatrixWorld(true);
   if(recoveryTime>=HOE_RECOVERY_SECONDS-1e-8){resume();return true;}
   return false;
  },
  bindTool(tool:THREE.Group,cuttingEdge:THREE.Vector3){
   if(!sharedRig)return;
   if(tool.parent!==actor||tool.name!=='Cangkul')throw Error('Hoe animation requires the actor-local tool node');
   baked=bakeSharedHoeTool(samples,cuttingEdge,nominal);
   // The same action drives original FBX bones plus the rigid prop tracks.
   // The mixer binds to the common actor root so tool coordinates are metres.
   const combined=new THREE.AnimationClip('Hoeing + Cangkul',clip.duration,[...clip.tracks,...baked.tracks]);
   mixer.uncacheAction(clip);
   action=mixer.clipAction(combined,actor);action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;
   tool.userData.hoePropMotion='baked-in-hoeing-clip';
   tool.userData.hoePropKeyCount=baked.tracks[0].times.length;
   tool.userData.hoeCombinedTrackCount=combined.tracks.length;
  },
  get contactTime(){return contactTime;},
  get transitionWeight(){return transitionWeight;},
  start(ground:number,distance:number,cuttingEdge:THREE.Vector3){
   target.set(-.035,ground+.018,distance);edge.copy(cuttingEdge);
   if(sharedRig&&!baked)throw Error('Hoe prop animation not bound');
   const calibrated=baked??calibrateNativeHoe(samples,target,edge,nominal);
   direction=calibrated.direction;contactTime=calibrated.contactTime;
   lockedGrip=calibrated.grip;reservedSpan=calibrated.reservedSpan;
   time=0;transitionWeight=sharedRig?1:0;previous=undefined;play();mixer.update(0);
   transition?.set(0);actor.updateMatrixWorld(true);
  },
  update(dt:number){
   const step=Math.min(Math.max(0,dt),clip.duration-time);time+=step;mixer.update(step);
   const weight=sharedRig?1:THREE.MathUtils.smoothstep(time,0,.12)*(1-THREE.MathUtils.smoothstep(time,Math.max(0,clip.duration-.14),clip.duration));
   transitionWeight=weight;transition?.set(weight);actor.updateMatrixWorld(true);return time;
  },
  placeTool(tool:THREE.Group){
   const {p,q}=palms();
   if(sharedRig&&baked){
    const shaft=new THREE.Vector3(0,1,0).applyQuaternion(tool.quaternion);
    const leftGrip=lockedGrip,rightGrip=leftGrip+p.distanceTo(q);
    const primary=tool.position.clone().addScaledVector(shaft,rightGrip);
    const secondary=tool.position.clone().addScaledVector(shaft,leftGrip);
    const blade=edge.clone().applyQuaternion(tool.quaternion).add(tool.position);
    tool.userData.hoeGrip=[leftGrip,rightGrip];tool.userData.hoeLockedGrip=leftGrip;
    tool.userData.hoeGripDrift=Math.abs(q.clone().sub(tool.position).dot(shaft)-leftGrip);
    tool.userData.hoePalmErrors=[secondary.distanceTo(q),primary.distanceTo(p)];
    tool.userData.hoeButtHand='Left';tool.userData.hoeBladeDirection=new THREE.Vector3(0,0,1).applyQuaternion(tool.quaternion).toArray();
    tool.userData.hoeTargetError=blade.distanceTo(target);tool.userData.hoeBlade=blade.toArray();
    return blade;
   }
   const planting=THREE.MathUtils.smoothstep(time,Math.max(0,contactTime-.40),contactTime)*
    (1-THREE.MathUtils.smoothstep(time,contactTime+.10,contactTime+.44));
   const fit=fitNativeHoeGrip(p,q,target,edge,direction,Math.max(.10,planting),previous,lockedGrip,reservedSpan);
   previous=fit.quaternion.clone();tool.quaternion.copy(fit.quaternion);tool.position.copy(fit.position);
   tool.userData.hoeGrip=[fit.leftGrip,fit.rightGrip];
   tool.userData.hoeLockedGrip=lockedGrip;
   tool.userData.hoeGripDrift=Math.abs(fit.rightGrip-lockedGrip);
   tool.userData.hoePalmErrors=[fit.secondaryError,0];
   tool.userData.hoeTargetError=fit.targetError;
   tool.userData.hoeBlade=fit.blade.toArray();
   return fit.blade;
  },
  finish(){resume();}
 };
}

export type NativeHoe=NonNullable<Awaited<ReturnType<typeof loadNativeHoe>>>;
