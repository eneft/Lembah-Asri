/// <reference types="vite/client" />
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';

// Assets are optional at build time so a missing upload cannot break the
// existing game. Vite copies an uploaded FBX without conversion.
const assets=import.meta.glob('./hoeAssets/*.{fbx,png}',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
export const hasNativeHoeAsset=!!assets['./hoeAssets/cangkul.fbx'];
const actionTexture=assets['./hoeAssets/shaded.png'];
export const NATIVE_HOE_IMPACT=1.36;

/** Own mesh, own skin, own bones, own unedited FBX animation. No retarget,
 * optimize, track stripping, IK, root-motion correction, or pose blending. */
export async function loadNativeHoe(actor:THREE.Group,locomotion:THREE.Group,atlas:THREE.Texture,anisotropy:number){
 const url=assets['./hoeAssets/cangkul.fbx'];if(!url)return undefined;
 // The FBX references an external shaded.png. Redirect that request to the
 // supplied matching atlas when present, otherwise provisionally use the
 // game's existing atlas (never change UVs to force it to fit).
 const textureURL=actionTexture??new URL('./models/character/shaded.png',document.baseURI).href;
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(path=>/shaded\.png(?:[?#].*)?$/i.test(path)?textureURL:path);
 const [model,paint]=await Promise.all([new FBXLoader(manager).loadAsync(url),actionTexture?new THREE.TextureLoader().loadAsync(actionTexture):Promise.resolve(atlas)]);
 const clip=model.animations[0];
 if(!clip||clip.duration<=0||!clip.tracks.length)throw Error('Original cangkul FBX has no animation');
 const skins:THREE.SkinnedMesh[]=[];
 model.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skins.push(o)});
 if(!skins.length)throw Error('Original cangkul FBX has no skinned mesh');
 // Align only the visual model's world units and initial floor placement.
 // The original FBX keyframes, local bone transforms and proportions remain.
 const box=new THREE.Box3().setFromObject(model,true);
 const h=box.max.y-box.min.y;
 if(!Number.isFinite(h)||h<=.001)throw Error('Invalid cangkul FBX bounds');
 const scale=1.68/h;model.scale.multiplyScalar(scale);model.position.y-=box.min.y*scale;
 model.name='Original cangkul FBX skinned model';
 model.userData={nativeHoeAsset:true,animationDuration:clip.duration,trackCount:clip.tracks.length,textureSource:actionTexture?'original-upload':'existing-atlas-unverified'};
 paint.flipY=true;applyHandPaintedMaterials(model,anisotropy,paint);
 model.traverse(o=>{if(o instanceof THREE.Mesh)o.frustumCulled=false});
 model.visible=false;actor.add(model);actor.updateMatrixWorld(true);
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
