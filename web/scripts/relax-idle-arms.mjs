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
function aimDirection(bone,child,target,weight,maxAngle){
 const current=child.getWorldPosition(v()).sub(bone.getWorldPosition(v())).normalize();
 if(current.lengthSq()<.5||target.lengthSq()<.5)return;
 const desired=current.clone().lerp(target.clone().normalize(),weight).normalize();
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
    // Correct the BASE pose rather than adding forward rotation to an
    // already-forward authored arm. Elbows hang beside and slightly behind
    // the torso; the forearms bend forward just enough to relax the joint.
    const shoulderDir=outward.clone().addScaledVector(up,-.12+.022*breath).addScaledVector(forward,-.025+.012*shift);
    const upperDir=up.clone().negate().addScaledVector(outward,.13+.018*shift).addScaledVector(forward,-.13+.020*breath);
    const lowerDir=up.clone().negate().addScaledVector(outward,-.055+.018*shift).addScaledVector(forward,.13+.032*elbow);
    aimDirection(shoulder,upper,shoulderDir,.68,.18);
    aimDirection(upper,fore,upperDir,.86,.48);
    aimDirection(fore,hand,lowerDir,.87,.48);
    // Keep the palm following the forearm instead of pitching ahead like
    // a rigid paddle. Middle-finger base gives the actual hand long axis.
    const middle=model.getObjectByName(boneName(side,'HandMiddle1'))??model.getObjectByName('mixamorig:'+side+'HandMiddle1')??model.getObjectByName(boneName(side,'HandIndex1'))??model.getObjectByName('mixamorig:'+side+'HandIndex1');
    if(middle?.isBone){
     const handDir=up.clone().negate().addScaledVector(outward,-.08+.018*shift).addScaledVector(forward,.025+.025*wrist);
     aimDirection(hand,middle,handDir,.84,.46);
    }else{
     rotateWorld(hand,q().setFromAxisAngle(lateral,.018+.020*wrist));
     rotateWorld(hand,q().setFromAxisAngle(forward,sign*(.012+.018*shift)));
    }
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
 if(!Number.isFinite(maxCorrection)||maxCorrection>.50)throw Error('Unsafe Idle arm correction '+maxCorrection);
 console.log('Relaxed Idle base pose v2: 8 quaternion tracks, '+times.length+' samples, maximum correction '+THREE.MathUtils.radToDeg(maxCorrection).toFixed(2)+' degrees');
 return clone;
}
