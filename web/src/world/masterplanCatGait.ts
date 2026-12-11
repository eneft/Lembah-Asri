import * as THREE from 'three';

export const CAT_WALK_SPEED=.38;
const CAT_ACCEL=.58,CAT_BRAKE=.76,CAT_TURN_SPEED=2.65;
export const CAT_STEP_CYCLE=.278;
export const CAT_STANCE=.60;
const TAU=Math.PI*2;
const {clamp,smoothstep}=THREE.MathUtils;

/** Slow approach into each stop and ease rotation before taking a step. */
export function catPatrolMotion(speed:number,gap:number,turn:number,dt:number){
 const yaw=clamp(turn*(1-Math.exp(-5*dt)),-CAT_TURN_SPEED*dt,CAT_TURN_SPEED*dt);
 const alignment=1-smoothstep(Math.abs(turn-yaw),.08,.40);
 const goal=Math.min(CAT_WALK_SPEED,Math.sqrt(2*CAT_BRAKE*Math.max(0,gap)))*alignment;
 const rate=goal<speed?CAT_BRAKE:CAT_ACCEL;
 const next=speed+clamp(goal-speed,-rate*dt,rate*dt);
 return {yaw,speed:next,stride:Math.min(gap,dt*next*alignment)};
}

/** Offsets in world metres. In stance the foot moves backwards exactly as fast
 * as the body moves forwards. A four-beat offset leaves multiple paws planted. */
export function catStep(distance:number,phaseOffset:number,rear:boolean){
 const cycles=distance/CAT_STEP_CYCLE+phaseOffset,phase=cycles-Math.floor(cycles);
 const excursion=CAT_STEP_CYCLE*CAT_STANCE;
 if(phase<CAT_STANCE)return {offset:excursion/2-phase*CAT_STEP_CYCLE,lift:0,planted:true};
 const air=(phase-CAT_STANCE)/(1-CAT_STANCE);
 const recovery=air*air*(3-2*air);
 return {offset:excursion*(recovery-.5),lift:Math.sin(Math.PI*air)**2*(rear?.059:.048),planted:false};
}

/** Two-segment solve using the knee's existing bend plane; lengths stay fixed. */
export function catKnee(hip:THREE.Vector3,goal:THREE.Vector3,pole:THREE.Vector3,upper:number,lower:number,axis:THREE.Vector3,knee:THREE.Vector3,tip:THREE.Vector3){
 axis.copy(goal).sub(hip);
 const span=axis.length();
 if(span<1e-7)axis.set(0,-1,0);else axis.multiplyScalar(1/span);
 const reach=clamp(span,Math.abs(upper-lower)+1e-5,upper+lower-1e-5);
 tip.copy(hip).addScaledVector(axis,reach);
 const forward=(reach*reach+upper*upper-lower*lower)/(2*reach);
 knee.copy(pole).addScaledVector(axis,-pole.dot(axis));
 if(knee.lengthSq()<1e-8)knee.set(0,0,1).addScaledVector(axis,-axis.z);
 knee.normalize().multiplyScalar(Math.sqrt(Math.max(0,upper*upper-forward*forward))).addScaledVector(axis,forward).add(hip);
}

export function createCatGait(model:THREE.Object3D){
 const names=new Map<string,THREE.Bone>();
 const label=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
 model.traverse(o=>{if(o instanceof THREE.Bone)names.set(label(o.name),o);});
 const lookup=(n:string)=>names.get(label(n));
 const point=()=>new THREE.Vector3(),quat=()=>new THREE.Quaternion();
 model.updateWorldMatrix(true,true);
 const modelRotation=model.getWorldQuaternion(quat()),inverse=modelRotation.clone().invert();
 const currentPoint=(b:THREE.Object3D,v=point())=>model.worldToLocal(b.getWorldPosition(v));
 const legs=([['rear','R',0],['front','R',.22],['rear','L',.50],['front','L',.72]] as const).map(([kind,side,offset])=>{
  const rear=kind==='rear',upper=lookup(kind+'Leg.'+side+'_01'),lower=lookup(kind+'Leg.'+side+'_02');
  const end=lookup(rear?'rearFoot.'+side+'_01':'frontLeg.'+side+'_03');
  if(!upper||!lower||!end||!upper.parent||!lower.parent||!end.parent)return;
  const a=currentPoint(upper),b=currentPoint(lower),c=currentPoint(end),axis=c.clone().sub(a).normalize();
  const bend=b.clone().sub(a);bend.addScaledVector(axis,-bend.dot(axis));
  // Knees bend forward, front elbows back. Reduce any authored outward skew.
  const pole=new THREE.Vector3(bend.x*.16,0,rear?1:-1).normalize();
  const upperLength=a.distanceTo(b),lowerLength=b.distanceTo(c);
  if(upperLength<.02||lowerLength<.02)return;
  return {rear,offset,upper,lower,end,rest:[upper.quaternion.clone(),lower.quaternion.clone(),end.quaternion.clone()] as const,
   upperLength,lowerLength,pole,restPole:bend.lengthSq()>1e-8?bend.normalize():pole.clone(),home:c,endOrientation:inverse.clone().multiply(end.getWorldQuaternion(quat()))};
 });
 if(legs.some(leg=>!leg))return;
 const resolved=legs as NonNullable<(typeof legs)[number]>[];
 const rootY=model.position.y,baseScale=model.scale.y;
 const hip=point(),target=point(),footWorld=point(),bodyWorld=point(),axis=point(),knee=point(),tip=point(),blendPole=point(),from=point(),to=point(),origin=point();
 const parentQ=quat(),invParent=quat(),worldDelta=quat();
 function aim(b:THREE.Bone,child:THREE.Bone,destination:THREE.Vector3){
  b.getWorldPosition(origin);
  child.getWorldPosition(from).sub(origin).normalize();
  model.localToWorld(to.copy(destination)).sub(origin).normalize();
  worldDelta.setFromUnitVectors(from,to);
  b.parent!.getWorldQuaternion(parentQ);invParent.copy(parentQ).invert();
  b.quaternion.premultiply(invParent.multiply(worldDelta).multiply(parentQ));
  b.updateWorldMatrix(false,true);
 }
 return {update(distance:number,weight:number,surface:(x:number,z:number)=>number){
  const active=weight>1e-4;
  const bodyDrop=weight*(.031-.0015*Math.cos(TAU*2*distance/CAT_STEP_CYCLE));
  model.position.y=rootY-bodyDrop;
  for(const l of resolved){
   l.upper.quaternion.copy(l.rest[0]);l.lower.quaternion.copy(l.rest[1]);l.end.quaternion.copy(l.rest[2]);
  }
  model.updateWorldMatrix(true,true);
  if(!active)return;
  model.getWorldPosition(bodyWorld);model.getWorldQuaternion(modelRotation);
  for(const l of resolved){
   const step=catStep(distance,l.offset,l.rear);
   target.copy(l.home);
   target.z+=step.offset*weight/baseScale;
   footWorld.copy(target);model.localToWorld(footWorld);
   const terrain=clamp(surface(footWorld.x,footWorld.z)-(bodyWorld.y+bodyDrop),-.034,.034);
   target.y+=(bodyDrop+weight*(step.lift+terrain))/baseScale;
   currentPoint(l.upper,hip);
   catKnee(hip,target,blendPole.copy(l.restPole).lerp(l.pole,weight),l.upperLength,l.lowerLength,axis,knee,tip);
   aim(l.upper,l.lower,knee);aim(l.lower,l.end,tip);
   l.end.parent!.getWorldQuaternion(parentQ);
   // Orient each paw with the original sole, independent of the knee rotation.
   l.end.quaternion.copy(invParent.copy(parentQ).invert().multiply(modelRotation).multiply(l.endOrientation));
   l.end.updateWorldMatrix(false,true);
  }
 }};
}
