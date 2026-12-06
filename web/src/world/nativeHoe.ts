/// <reference types="vite/client" />
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {fitActionCharacter} from './nativeHoeHeight.ts';
import {isolateActorScene} from './actorSceneIsolation.ts';

// Assets are optional at build time so a missing upload cannot break the
// existing game. Vite copies an uploaded FBX without conversion.
const assets=import.meta.glob('./hoeAssets/*.{fbx,png}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
const actionTexture=assets['./hoeAssets/shaded.png'];
export const hasNativeHoeAsset=!!assets['./hoeAssets/cangkul.fbx']&&!!actionTexture;
export const NATIVE_HOE_IMPACT=1.36;

/** Own mesh, own skin, own bones, own unedited FBX animation. No retarget,
 * optimize, track stripping, IK, root-motion correction, or pose blending. */
export async function loadNativeHoe(actor:THREE.Group,locomotion:THREE.Group,anisotropy:number){
 const url=assets['./hoeAssets/cangkul.fbx'];if(!url||!actionTexture)return undefined;
 // Only the matching uploaded texture may be used with this mesh.
 const textureURL=actionTexture;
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
 model.userData={nativeHoeAsset:true,isolatedLights:isolated.lights,isolatedCameras:isolated.cameras,animationDuration:clip.duration,trackCount:clip.tracks.length,textureSource:'original-upload',referenceHeight:fit.height,fittedHeight:fit.fittedHeight,referenceFloor:fit.floor,fittedFloor:fit.fittedFloor,heightScale:fit.scale,referenceDimensions:fit.targetSize,authoredDimensions:fit.sourceSize,fittedDimensions:fit.fittedSize,proportionScale:fit.axisScale,proportionMode:'uniform-preserve-authored'};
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
 let time=0;
 return {model,clip,skins,
  start(){time=0;locomotion.visible=false;model.visible=true;action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();mixer.update(0);},
  update(dt:number){const step=Math.min(Math.max(0,dt),clip.duration-time);time+=step;mixer.update(step);actor.updateMatrixWorld(true);return time;},
  /** Fit only the existing prop to the animated palms. Do not alter pose. */
  placeTool(tool:THREE.Group){
   const p=actor.worldToLocal(right.localToWorld(rp.clone())),q=actor.worldToLocal(left.localToWorld(lp.clone()));
   const axis=p.clone().sub(q);if(axis.lengthSq()<1e-8)axis.set(0,1,0);
   tool.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize());
   tool.position.copy(p).sub(new THREE.Vector3(0,.34,0).applyQuaternion(tool.quaternion));
  },
  finish(){action.stop();model.visible=false;locomotion.visible=true;}
 };
}
export type NativeHoe=NonNullable<Awaited<ReturnType<typeof loadNativeHoe>>>;
