/// <reference types="vite/client" />
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {fitActionCharacter} from './nativeHoeHeight.ts';
import {isolateActorScene} from './actorSceneIsolation.ts';
import {newHoeURL,newCharacterPaintURL,hasNewCharacterSet} from './newCharacterAssets.ts';
import {calibrateNativeHoe,fitNativeHoeGrip,makeNativeHoeTransition,type HoePalmSample} from './nativeHoeGrip.ts';

// Assets are optional at build time so a missing upload cannot break the
// existing game. Vite copies an uploaded FBX without conversion.
const assets=import.meta.glob('./hoeAssets/*.{fbx,png}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const actionTexture=assets['./hoeAssets/shaded.png'];
export const hasNativeHoeAsset=!!assets['./hoeAssets/cangkul.fbx']&&!!actionTexture;
export const NATIVE_HOE_IMPACT=1.36;

/** Own mesh, own skin, own bones, own unedited FBX animation. No retarget,
 * optimize, track stripping, IK or root-motion correction. The visual
 * handover does not alter the authored poses. */
export async function loadNativeHoe(actor:THREE.Group,locomotion:THREE.Group,anisotropy:number){
 const url=newHoeURL()??assets['./hoeAssets/cangkul.fbx'];
 const textureURL=newCharacterPaintURL()??actionTexture;if(!url||!textureURL)return undefined;
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(path=>/shaded\.png(?:[?#].*)?$/i.test(path)?textureURL:path);
 const [model,paint]=await Promise.all([new FBXLoader(manager).loadAsync(url),new THREE.TextureLoader().loadAsync(textureURL)]);
 const isolated=isolateActorScene(model);
 const clip=model.animations[0];
 if(!clip||clip.duration<=0||!clip.tracks.length)throw Error('Original cangkul FBX has no animation');
 const skins:THREE.SkinnedMesh[]=[];
 model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skins.push(o)});
 if(!skins.length)throw Error('Original cangkul FBX has no skinned mesh');
 // Match standing height with a uniform parent transform. In particular,
 // do not squeeze a T-pose into the old model's arms-down width.
 const fit=fitActionCharacter(actor,locomotion,model);
 model.name='Original cangkul FBX skinned model';
 model.userData={nativeHoeAsset:true,animationSource:hasNewCharacterSet?'Hoeing.fbx':'cangkul.fbx',isolatedLights:isolated.lights,isolatedCameras:isolated.cameras,animationDuration:clip.duration,trackCount:clip.tracks.length,textureSource:'original-upload',referenceHeight:fit.height,fittedHeight:fit.fittedHeight,referenceFloor:fit.floor,fittedFloor:fit.fittedFloor,heightScale:fit.scale,referenceDimensions:fit.targetSize,authoredDimensions:fit.sourceSize,fittedDimensions:fit.fittedSize,proportionScale:fit.axisScale,proportionMode:'uniform-preserve-authored'};
 paint.flipY=true;applyHandPaintedMaterials(model,anisotropy,paint);
 model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
 model.visible=false;actor.updateMatrixWorld(true);
 const mixer=new THREE.AnimationMixer(model),action=mixer.clipAction(clip);
 action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;
 const get=(side:string)=>model.getObjectByName('mixamorig'+side+'Hand')??model.getObjectByName('mixamorig:'+side+'Hand');
 const right=get('Right'),left=get('Left');
 if(!right||!left)throw Error('Original cangkul FBX hands missing');
 const palm=(hand:THREE.Object3D,side:string)=>{
  const finger=model.getObjectByName('mixamorig'+side+'HandMiddle1')??model.getObjectByName('mixamorig:'+side+'HandMiddle1');
  return finger?hand.worldToLocal(finger.getWorldPosition(new THREE.Vector3())).multiplyScalar(.65):new THREE.Vector3();
 };
 const rp=palm(right,'Right'),lp=palm(left,'Left');
 let time=0,contactTime=NATIVE_HOE_IMPACT,direction:1|-1=1,lockedGrip=.42,reservedSpan=0,transitionWeight=0;
 const target=new THREE.Vector3(0,.018,.82),edge=new THREE.Vector3(0,1.14,.21);
 let previous:THREE.Quaternion|undefined;
 const transition=makeNativeHoeTransition(locomotion,model);
 const palms=()=>({p:actor.worldToLocal(right.localToWorld(rp.clone())),q:actor.worldToLocal(left.localToWorld(lp.clone()))});
 const play=()=>action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
 // Cache the authored full-cycle palm trajectory once (no pose changes).
 // Calibrating a new soil target subsequently requires no mixer re-sampling.
 const samples:HoePalmSample[]=[];
 const nominal=hasNewCharacterSet?clip.duration*.55:Math.min(NATIVE_HOE_IMPACT,clip.duration*.65);
 play();
 const sampleTimes=new Set<number>();
 for(let i=0;i<=Math.ceil(clip.duration*60);i++)sampleTimes.add(Math.min(i/60,clip.duration));
 for(let t=Math.max(0,nominal-.26);t<=Math.min(clip.duration,nominal+.26)+1e-6;t+=1/30)sampleTimes.add(t);
 for(const sampleTime of [...sampleTimes].sort((a,b)=>a-b)){
  action.time=sampleTime;mixer.update(0);actor.updateMatrixWorld(true);
  samples.push({time:sampleTime,...palms()});
 }
 action.stop();actor.updateMatrixWorld(true);
 return {model,clip,skins,
  get contactTime(){return contactTime;},
  get transitionWeight(){return transitionWeight;},
  start(ground:number,distance:number,cuttingEdge:THREE.Vector3){
   target.set(-.035,ground+.018,distance);edge.copy(cuttingEdge);
   const calibrated=calibrateNativeHoe(samples,target,edge,nominal);
   direction=calibrated.direction;contactTime=calibrated.contactTime;
   lockedGrip=calibrated.grip;reservedSpan=calibrated.reservedSpan;
   time=0;transitionWeight=0;previous=undefined;play();mixer.update(0);
   transition.set(0);actor.updateMatrixWorld(true);
  },
  update(dt:number){
   const step=Math.min(Math.max(0,dt),clip.duration-time);time+=step;mixer.update(step);
   const weight=THREE.MathUtils.smoothstep(time,0,.12)*(1-THREE.MathUtils.smoothstep(time,Math.max(0,clip.duration-.14),clip.duration));
   transitionWeight=weight;transition.set(weight);actor.updateMatrixWorld(true);return time;
  },
  placeTool(tool:THREE.Group){
   const {p,q}=palms();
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
  finish(){action.stop();transition.finish();}
 };
}

export type NativeHoe=NonNullable<Awaited<ReturnType<typeof loadNativeHoe>>>;
