import * as THREE from 'three';

export const HOE_RECOVERY_SECONDS=.42;
type JointPose={position:THREE.Vector3;quaternion:THREE.Quaternion;scale:THREE.Vector3};
export type CharacterPose=Map<string,JointPose>;

/** Capture the actually evaluated local skeleton pose, including joints
 * omitted by a source clip. No retargeting or rest-pose reconstruction. */
export function captureCharacterPose(model:THREE.Object3D):CharacterPose{
 const pose:CharacterPose=new Map();
 model.traverse(o=>{if(o instanceof THREE.Bone)pose.set(o.uuid,{position:o.position.clone(),quaternion:o.quaternion.clone(),scale:o.scale.clone()});});
 return pose;
}

/** A real skeletal recovery clip, not an alpha fade or two-model swap.
 * Smooth endpoint velocities keep the straightening and arm relaxation
 * continuous. Quaternion interpolation uses each joint's shortest arc. */
export function createHoeRecoveryClip(from:CharacterPose,to:CharacterPose){
 const duration=HOE_RECOVERY_SECONDS,segments=26;
 const times=Array.from({length:segments+1},(_,i)=>i===segments?duration:i*duration/segments);
 const tracks:THREE.KeyframeTrack[]=[];
 for(const [uuid,a] of from){
  const b=to.get(uuid);if(!b)throw Error('Hoe recovery joint missing: '+uuid);
  const positions:number[]=[],rotations:number[]=[],scales:number[]=[];
  for(let i=0;i<=segments;i++){
   const t=i/segments,ease=t*t*(3-2*t);
   positions.push(...a.position.clone().lerp(b.position,ease).toArray());
   rotations.push(...a.quaternion.clone().slerp(b.quaternion,ease).normalize().toArray());
   scales.push(...a.scale.clone().lerp(b.scale,ease).toArray());
  }
  tracks.push(new THREE.VectorKeyframeTrack(uuid+'.position',times,positions),
   new THREE.QuaternionKeyframeTrack(uuid+'.quaternion',times,rotations),
   new THREE.VectorKeyframeTrack(uuid+'.scale',times,scales));
 }
 if(!tracks.length)throw Error('Hoe recovery requires a skeleton');
 return new THREE.AnimationClip('Hoeing recovery to Idle',duration,tracks);
}
