import * as THREE from 'three';

/** Rigid prop fit in actor metres, without changing authored bone poses. */
export function fitNativeHoeGrip(p:THREE.Vector3,q:THREE.Vector3,target:THREE.Vector3,edge:THREE.Vector3,direction:1|-1,weight=1,previous?:THREE.Quaternion,lockedGrip?:number,reservedSpan=0){
 const span=p.distanceTo(q),shaft=p.clone().sub(q).multiplyScalar(direction);
 if(shaft.lengthSq()<1e-8)shaft.set(0,1,0).applyQuaternion(previous??new THREE.Quaternion());
 shaft.normalize();
 const min=.055,max=Math.max(min+.1,edge.y-.085),usable=Math.min(Math.max(span,reservedSpan),max-min);
 const lo=direction===1?min+usable:min,hi=direction===1?max:max-usable;
 const delta=target.clone().sub(p),along=delta.dot(shaft);
 const grip=THREE.MathUtils.clamp(lockedGrip??THREE.MathUtils.lerp(.42,edge.y-along,weight),lo,hi);
 const project=(v:THREE.Vector3)=>v.addScaledVector(shaft,-v.dot(shaft));
 let desired=project(delta.clone());
 if(desired.lengthSq()<1e-8)desired=project(new THREE.Vector3(0,-1,0));
 if(desired.lengthSq()<1e-8)desired=project(new THREE.Vector3(0,0,1));
 desired.normalize();
 let z=desired.clone();
 if(previous){
  const oldY=new THREE.Vector3(0,1,0).applyQuaternion(previous);
  z=project(new THREE.Vector3(0,0,1).applyQuaternion(previous).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(oldY,shaft))).normalize();
  if(z.lengthSq()<1e-8)z.copy(desired);
  const angle=Math.atan2(shaft.dot(z.clone().cross(desired)),THREE.MathUtils.clamp(z.dot(desired),-1,1));
  z.applyAxisAngle(shaft,angle*weight);
 }
 const x=shaft.clone().cross(z).normalize();
 const quaternion=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,shaft,z));
 const position=p.clone().addScaledVector(shaft,-grip);
 const blade=edge.clone().applyQuaternion(quaternion).add(position);
 const leftGrip=THREE.MathUtils.clamp(grip-direction*span,min,max);
 const secondary=position.clone().addScaledVector(shaft,leftGrip);
 return {position,quaternion,blade,rightGrip:grip,leftGrip,secondaryError:secondary.distanceTo(q),targetError:blade.distanceTo(target),span};
}

export type HoePalmSample={time:number,p:THREE.Vector3,q:THREE.Vector3};

/** Select one grip per strike, reserving room for the full authored palm span.
 * No per-frame sliding to chase the soil. Secondary palm follows the actual
 * separation authored in the FBX; changing that requires editing its pose. */
export function calibrateNativeHoe(samples:readonly HoePalmSample[],target:THREE.Vector3,edge:THREE.Vector3,nominal:number){
 const reservedSpan=samples.reduce((max,s)=>Math.max(max,s.p.distanceTo(s.q)),0)+.005;
 let best=Infinity,direction:1|-1=1,contactTime=nominal,grip=.42;
 for(const sample of samples){
  if(Math.abs(sample.time-nominal)>.26+1e-6)continue;
  for(const sign of [1,-1] as const){
   const fit=fitNativeHoeGrip(sample.p,sample.q,target,edge,sign,1,undefined,undefined,reservedSpan);
   const score=fit.targetError+fit.secondaryError*2+Math.abs(sample.time-nominal)*.08;
   if(score<best){best=score;direction=sign;contactTime=sample.time;grip=fit.rightGrip;}
  }
 }
 return {direction,contactTime,grip,reservedSpan,score:best};
}

/** Bound physics/contact samples to at most 1/60 s. Epsilon avoids adding a
 * redundant substep for floating-point multiples of the simulation rate. */
export function nativeHoeSubsteps(dt:number){
 const elapsed=Math.max(0,dt),count=Math.max(1,Math.ceil(elapsed*60-1e-9));
 return {count,step:elapsed/count};
}

/** A fallback must not be reported as physical contact. */
export function nativeHoeImpactMode(time:number,contactTime:number,blade:THREE.Vector3,target:THREE.Vector3,previousGap:number|undefined){
 if(time<Math.max(0,contactTime-.22))return undefined;
 const gap=blade.y-target.y,horizontal=Math.hypot(blade.x-target.x,blade.z-target.z);
 const crossing=previousGap!==undefined&&previousGap>0&&gap<=0;
 if(horizontal<=.32&&(Math.abs(gap)<=.065||crossing))return 'contact' as const;
 if(time>=contactTime+.16)return 'timed-fallback' as const;
 return undefined;
}

/** Short alpha-hashed visual handover; source poses and assets untouched. */
export function makeNativeHoeTransition(locomotion:THREE.Group,action:THREE.Group){
 function collect(root:THREE.Group){
  const meshes:{mesh:THREE.Mesh,cast:boolean}[]=[],materials=new Map<THREE.Material,{opacity:number,transparent:boolean,depthWrite:boolean,alphaHash:boolean}>();
  root.traverse(o=>{
   if(!(o instanceof THREE.Mesh))return;
   meshes.push({mesh:o,cast:o.castShadow});
   for(const mat of Array.isArray(o.material)?o.material:[o.material])if(!materials.has(mat))materials.set(mat,{opacity:mat.opacity,transparent:mat.transparent,depthWrite:mat.depthWrite,alphaHash:mat.alphaHash});
  });
  return {root,meshes,materials};
 }
 const idle=collect(locomotion),active=collect(action);
 function apply(group:ReturnType<typeof collect>,opacity:number,dominant:boolean){
  group.root.visible=opacity>0;
  const partial=opacity>0&&opacity<1;
  for(const [m,original] of group.materials){
   const hash=partial||original.alphaHash,transparent=partial?false:original.transparent;
   if(m.alphaHash!==hash||m.transparent!==transparent)m.needsUpdate=true;
   m.alphaHash=hash;m.transparent=transparent;m.opacity=original.opacity*(partial?opacity:1);
   m.depthWrite=partial?true:original.depthWrite;
  }
  for(const {mesh,cast} of group.meshes)mesh.castShadow=cast&&dominant;
 }
 return {
  set(weight:number){const w=THREE.MathUtils.clamp(weight,0,1);apply(idle,1-w,w<.5);apply(active,w,w>=.5);},
  finish(){apply(idle,1,true);apply(active,0,true);}
 };
}

/** Bake the rigid tool once from the uploaded clip, not from a live plot.
 * Every use has identical actor-local keyframes. The fixed reference is a
 * typical reachable bed; runtime terrain only measures the blade contact. */
export function bakeSharedHoeTool(samples:readonly HoePalmSample[],edge:THREE.Vector3,nominal:number){
 const reference=new THREE.Vector3(-.035,.14,.88);
 const calibrated=calibrateNativeHoe(samples,reference,edge,nominal);
 const times:number[]=[],positions:number[]=[],rotations:number[]=[];
 let previous:THREE.Quaternion|undefined;
 for(const sample of samples){
  const fit=fitNativeHoeGrip(sample.p,sample.q,reference,edge,calibrated.direction,1,previous,calibrated.grip,calibrated.reservedSpan);
  previous=fit.quaternion.clone();
  times.push(sample.time);positions.push(...fit.position.toArray());rotations.push(...fit.quaternion.toArray());
 }
 const tracks=[new THREE.VectorKeyframeTrack('Cangkul.position',times,positions),new THREE.QuaternionKeyframeTrack('Cangkul.quaternion',times,rotations)];
 return {...calibrated,tracks,reference};
}
