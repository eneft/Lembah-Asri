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

/** Shared Hoeing: the authored left palm is behind the right palm at
 * the strike. Keep the left hand near the butt (+Y points toward the head)
 * and let the other hand follow the authored separation, not the soil.
 * Roll is anchored to a downward-facing blade at the strike, then transported
 * through the clip in both directions to avoid target-driven twists. */
export const SHARED_HOE_BUTT_GRIP=.10;
export function bakeSharedHoeTool(samples:readonly HoePalmSample[],edge:THREE.Vector3,nominal:number){
 if(!samples.length)throw Error('No Hoeing palm samples');
 const reference=new THREE.Vector3(-.035,.14,.88),grip=SHARED_HOE_BUTT_GRIP,direction=1 as const;
 const anchor=samples.reduce((best,s,i)=>Math.abs(s.time-nominal)<Math.abs(samples[best].time-nominal)?i:best,0);
 const axes=samples.map(({p,q})=>p.clone().sub(q).normalize());
 const axis=axes[anchor];
 if(axis.lengthSq()<.5)throw Error('Cannot determine authored hoe shaft at strike');
 for(let i=0;i<axes.length;i++)if(axes[i].lengthSq()<.5)axes[i].copy(i?axes[i-1]:axis);
 const project=(v:THREE.Vector3,y:THREE.Vector3)=>v.addScaledVector(y,-v.dot(y));
 const zs:THREE.Vector3[]=Array(samples.length);
 let down=project(new THREE.Vector3(0,-1,0),axis);
 if(down.lengthSq()<1e-6)down=project(new THREE.Vector3(0,0,1),axis);
 zs[anchor]=down.normalize();
 for(const step of [-1,1]){
  for(let i=anchor+step;i>=0&&i<samples.length;i+=step){
   const previous=i-step,y=axes[i];
   const carried=zs[previous].clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axes[previous],y));
   zs[i]=project(carried,y).normalize();
  }
 }
 const times:number[]=[],positions:number[]=[],rotations:number[]=[];
 let previous:THREE.Quaternion|undefined,contactTime=samples[anchor].time,best=Infinity;
 const reservedSpan=samples.reduce((max,s)=>Math.max(max,s.p.distanceTo(s.q)),0)+.005;
 for(let i=0;i<samples.length;i++){
  const s=samples[i],y=axes[i],z=zs[i],x=y.clone().cross(z).normalize();
  const rotation=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).normalize();
  if(previous&&previous.dot(rotation)<0)rotation.set(-rotation.x,-rotation.y,-rotation.z,-rotation.w);
  previous=rotation;
  // Exactly 10 cm from the physical butt for the rear (left) hand.
  const position=s.q.clone().addScaledVector(y,-grip);
  const blade=edge.clone().applyQuaternion(rotation).add(position);
  if(Math.abs(s.time-nominal)<=.26){
   const score=blade.distanceTo(reference)+Math.abs(s.time-nominal)*.12+Math.max(0,-y.z)*2+Math.max(0,z.y)*2;
   if(score<best){best=score;contactTime=s.time;}
  }
  times.push(s.time);positions.push(...position.toArray());rotations.push(...rotation.toArray());
 }
 const tracks=[new THREE.VectorKeyframeTrack('Cangkul.position',times,positions),new THREE.QuaternionKeyframeTrack('Cangkul.quaternion',times,rotations)];
 return {direction,contactTime,grip,reservedSpan,tracks,reference,anchorTime:samples[anchor].time};
}
