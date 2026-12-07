import * as THREE from 'three';

/** Rigid prop fit in actor metres, without changing authored bone poses. */
export function fitNativeHoeGrip(p:THREE.Vector3,q:THREE.Vector3,target:THREE.Vector3,edge:THREE.Vector3,direction:1|-1,weight=1,previous?:THREE.Quaternion){
 const span=p.distanceTo(q),shaft=p.clone().sub(q).multiplyScalar(direction);
 if(shaft.lengthSq()<1e-8)shaft.set(0,1,0).applyQuaternion(previous??new THREE.Quaternion());
 shaft.normalize();
 const min=.055,max=Math.max(min+.1,edge.y-.085),usable=Math.min(span,max-min);
 const lo=direction===1?min+usable:min,hi=direction===1?max:max-usable;
 const delta=target.clone().sub(p),along=delta.dot(shaft);
 const grip=THREE.MathUtils.clamp(THREE.MathUtils.lerp(.42,edge.y-along,weight),lo,hi);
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
