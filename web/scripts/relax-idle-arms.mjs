import * as THREE from 'three';

// Bake only the normal Idle arm rotations. The authored skeleton, translations,
// scale, legs, torso, fingers and all other animation clips remain untouched.
const jointNames=['Shoulder','Arm','ForeArm','Hand'];
const boneName=(side,joint)=>'mixamorig'+side+joint;
const v=()=>new THREE.Vector3(),q=()=>new THREE.Quaternion();
function rotateWorld(bone,delta){
 const parent=bone.parent.getWorldQuaternion(q());
 bone.quaternion.copy(parent.clone().invert().multiply(delta).multiply(parent).multiply(bone.quaternion)).normalize();
 bone.updateWorldMatrix(false,true);
}
function aimOffset(bone,child,offset,maxAngle){
 const current=child.getWorldPosition(v()).sub(bone.getWorldPosition(v())).normalize();
 if(current.lengthSq()<.5)return;
 const desired=current.clone().add(offset).normalize();
 const rotation=q().setFromUnitVectors(current,desired);
 const angle=rotation.angleTo(q());
 if(angle>maxAngle)rotation.copy(q().slerp(rotation,maxAngle/angle));
 rotateWorld(bone,rotation);
}

export function relaxIdleArms(model,source){
 const clone=source.clone(),mixer=new THREE.AnimationMixer(model);
 const action=mixer.clipAction(source).setLoop(THREE.LoopOnce,1);
 action.clampWhenFinished=true;
 const byName=new Map(source.tracks.map(t=>[t.name.replace('mixamorig:','mixamorig'),t]));
 const chains=['Left','Right'].map(side=>{
  const joints=jointNames.map(joint=>{
   const bone=model.getObjectByName(boneName(side,joint))??model.getObjectByName('mixamorig:'+side+joint);
   const track=byName.get(boneName(side,joint)+'.quaternion');
   if(!bone?.isBone||!track)throw Error('Idle arm joint/track missing: '+side+' '+joint);
   return {bone,track,interpolant:track.createInterpolant(),values:[]};
  });
  return {side,joints};
 });
 const duration=source.duration,count=Math.max(2,Math.ceil(duration*60));
 const times=Array.from({length:count+1},(_,i)=>duration*i/count);
 const saved=chains.flatMap(c=>c.joints.map(j=>[j.bone,j.bone.quaternion.clone()]));
 let maxCorrection=0;
 try{
  action.play();
  for(const time of times){
   action.time=time;mixer.update(0);
   // Restore source rotations explicitly each sample, even when a constant
   // animation track is skipped by Three's property-mixer change detection.
   for(const chain of chains)for(const j of chain.joints)j.bone.quaternion.fromArray(j.interpolant.evaluate(time)).normalize();
   model.updateMatrixWorld(true);
   const rootQ=model.getWorldQuaternion(q());
   const up=v().set(0,1,0).applyQuaternion(rootQ),forward=v().set(0,0,1).applyQuaternion(rootQ),lateral=v().set(1,0,0).applyQuaternion(rootQ);
   const phase=time/duration*Math.PI*2;
   for(const {side,joints} of chains){
    const [shoulder,upper,fore,hand]=joints.map(j=>j.bone);
    const sign=Math.sign(upper.getWorldPosition(v()).sub(shoulder.getWorldPosition(v())).dot(lateral))||(side==='Left'?1:-1);
    const outward=lateral.clone().multiplyScalar(sign);
    // Different phase and small amplitude on each side avoids mirrored
    // pendulum motion. Breath leads shoulder, elbow and wrist in sequence.
    const sidePhase=side==='Left'?0:1.07;
    const breath=Math.sin(2*phase+sidePhase),elbow=Math.sin(2*phase+sidePhase-.48);
    const wrist=Math.sin(2*phase+sidePhase-.92),shift=Math.sin(phase+sidePhase);
    aimOffset(shoulder,upper,up.clone().multiplyScalar(-.035+.012*breath).addScaledVector(forward,.012*shift),.07);
    aimOffset(upper,fore,outward.clone().multiplyScalar(.032+.012*shift).addScaledVector(forward,.045+.018*breath),.10);
    aimOffset(fore,hand,forward.clone().multiplyScalar(.12+.035*elbow).addScaledVector(outward,-.018+.012*shift),.18);
    // Relax the wrist, counter a little of the elbow's flex and give a tiny
    // delayed side-to-side movement. No finger curl or hand scale changes.
    rotateWorld(hand,q().setFromAxisAngle(lateral,.035+.022*wrist));
    rotateWorld(hand,q().setFromAxisAngle(forward,sign*(.015+.018*shift)));
    for(const j of joints){
     const authored=q().fromArray(j.interpolant.evaluate(time)).normalize();
     maxCorrection=Math.max(maxCorrection,authored.angleTo(j.bone.quaternion));
     const prev=j.values.length>=4?q().fromArray(j.values,j.values.length-4):null;
     const result=j.bone.quaternion.clone();
     if(prev&&prev.dot(result)<0)result.set(-result.x,-result.y,-result.z,-result.w);
     j.values.push(...result.toArray());
    }
   }
  }
 }finally{
  mixer.stopAllAction();mixer.uncacheRoot(model);
  for(const [bone,rotation] of saved)bone.quaternion.copy(rotation);
  model.updateMatrixWorld(true);
 }
 for(const chain of chains)for(const j of chain.joints){
  const track=clone.tracks.find(t=>t.name===j.track.name);
  track.times=Float32Array.from(times);track.values=Float32Array.from(j.values);
 }
 if(!Number.isFinite(maxCorrection)||maxCorrection>.22)throw Error('Unsafe Idle arm correction '+maxCorrection);
 console.log('Relaxed Idle arms: 8 quaternion tracks, '+times.length+' samples, maximum correction '+THREE.MathUtils.radToDeg(maxCorrection).toFixed(2)+' degrees');
 return clone;
}
