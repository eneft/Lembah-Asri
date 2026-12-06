import * as THREE from 'three';
import {HOE_ROTATIONS,HOE_HIP_DELTA,UPLOADED_HOE_DURATION,UPLOADED_HOE_IMPACT,UPLOADED_HOE_SOURCE} from './uploadedHoeData.ts';
export {UPLOADED_HOE_DURATION,UPLOADED_HOE_IMPACT,UPLOADED_HOE_SOURCE};
const signed=(v:number)=>v>127?v-256:v;
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
type Key={frame:number,q:THREE.Quaternion};
export function decodeHoeTracks(){
 return Object.entries(HOE_ROTATIONS).map(([name,packed])=>{
  const b=bytes(packed),keys:Key[]=[];
  if(b.length!==1+b[0]*5)throw Error('Malformed cangkul track '+name);
  for(let i=1;i<b.length;i+=5)keys.push({frame:b[i],q:new THREE.Quaternion(signed(b[i+1])/127,signed(b[i+2])/127,signed(b[i+3])/127,signed(b[i+4])/127).normalize()});
  return {name,keys};
 });
}
function sample(keys:Key[],frame:number,out:THREE.Quaternion){
 let i=0;while(i+1<keys.length&&keys[i+1].frame<frame)i++;
 const a=keys[i],b=keys[Math.min(i+1,keys.length-1)];
 return out.copy(a.q).slerp(b.q,b===a?0:THREE.MathUtils.clamp((frame-a.frame)/(b.frame-a.frame),0,1));
}
export function uploadedHoeHipDelta(t:number,out=new THREE.Vector3()){
 const b=bytes(HOE_HIP_DELTA),frame=THREE.MathUtils.clamp(t*15,0,41),a=Math.floor(frame),c=Math.min(41,a+1),f=frame-a;
 return out.set(...[0,1,2].map(i=>THREE.MathUtils.lerp(signed(b[a*3+i]),signed(b[c*3+i]),f)*.5) as [number,number,number]);
}
/** Rest-space retarget: source rotation relative to source bind orientation
 * is mapped into the existing model's bind orientation. No bone lengths,
 * inverse binds, vertex weights or mesh are replaced. */
export function createUploadedHoeMotion(root:THREE.Group){
 root.updateMatrixWorld(true);
 const rest=new Map<THREE.Bone,THREE.Quaternion>();
 root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)o.skeleton.bones.forEach((bone,i)=>{
  if(!rest.has(bone)){const q=new THREE.Quaternion();o.skeleton.boneInverses[i].clone().invert().decompose(new THREE.Vector3(),q,new THREE.Vector3());rest.set(bone,q.normalize());}
 })});
 const get=(name:string)=>{const b=root.getObjectByName('mixamorig'+name);return b instanceof THREE.Bone?b:undefined};
 const tracks=decodeHoeTracks().flatMap(({name,keys})=>{
  const bone=get(name);if(!bone||!rest.has(bone))return [];
  const parent=bone.parent;
  const parentRest=parent instanceof THREE.Bone&&rest.has(parent)?rest.get(parent)!.clone():root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(parent?.getWorldQuaternion(new THREE.Quaternion())??new THREE.Quaternion());
  return [{bone,keys,pre:parentRest.invert(),post:rest.get(bone)!.clone()}];
 });
 const hip=get('Hips'),leg=get('LeftLeg'),foot=get('LeftFoot');
 if(!hip||!leg||!foot||tracks.length<20)throw Error('cangkul.fbx does not match current Mixamo rig');
 const ratio=(leg.position.length()+foot.position.length())/(36.5285568+39.9038391);
 const footBones=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].flatMap(n=>{const b=get(n);return b?[b]:[]});
 const delta=new THREE.Quaternion();
 const point=new THREE.Vector3();
 const floor=()=>Math.min(...footBones.map(b=>root.worldToLocal(b.getWorldPosition(point)).y));
 let baseline=0;
 return {count:tracks.length,begin(){baseline=floor()},apply(time:number,remember:(b:THREE.Bone)=>void,rememberPosition:(b:THREE.Bone)=>void){
  const weight=THREE.MathUtils.smoothstep(time,0,.13)*(1-THREE.MathUtils.smoothstep(time,UPLOADED_HOE_DURATION-.18,UPLOADED_HOE_DURATION));
  for(const {bone,keys,pre,post} of tracks){
   remember(bone);sample(keys,time*30,delta);delta.premultiply(pre).multiply(post).normalize();bone.quaternion.slerp(delta,weight);
  }
  rememberPosition(hip);
  const hipTrack=tracks.find(t=>t.bone===hip)!;
  hip.position.add(uploadedHoeHipDelta(time).applyQuaternion(hipTrack.pre).multiplyScalar(ratio*weight));
  root.updateMatrixWorld(true);
  // Use actual target feet to keep the stationary collision origin on the
  // floor while the uploaded clip bends and steps visually.
  const lift=THREE.MathUtils.clamp(baseline-floor(),-.35,.35)*weight;
  if(hip.parent){const world=root.worldToLocal(hip.getWorldPosition(point));world.y+=lift;hip.position.copy(hip.parent.worldToLocal(root.localToWorld(world)));}
  root.updateMatrixWorld(true);return weight;
 }};
}
