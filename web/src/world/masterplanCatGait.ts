import * as THREE from 'three';

export const CAT_WALK_SPEED=.315;
const CAT_ACCEL=.58,CAT_BRAKE=.76,CAT_TURN_SPEED=2.65;
export const CAT_STEP_CYCLE=.275;
export const CAT_STANCE=.65;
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
export const CAT_FOOTFALLS=[['rear','R',0],['front','R',.25],['rear','L',.50],['front','L',.75]] as const;

export function catStep(distance:number,phaseOffset:number,rear:boolean){
 const cycles=distance/CAT_STEP_CYCLE+phaseOffset,phase=cycles-Math.floor(cycles);
 const excursion=CAT_STEP_CYCLE*CAT_STANCE;
 if(phase<CAT_STANCE)return {offset:excursion/2-phase*CAT_STEP_CYCLE,lift:0,planted:true,swing:0};
 const air=(phase-CAT_STANCE)/(1-CAT_STANCE);
 // Start and finish the swing at ground velocity; no sudden change on contact.
 const recover=air*air*air*(10+air*(-15+6*air));
 const offset=excursion*(recover-.5)-CAT_STEP_CYCLE*(1-CAT_STANCE)*air*(1-air)*(1-2*air);
 const swing=Math.sin(Math.PI*air)**2;
 return {offset,lift:swing*(rear?.075:.054),planted:false,swing};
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

/**
 * Front ankles retain a 2-link chain. The rear chain solves the knee and hock
 * separately, with a dedicated sole contact joint below each ankle.
 */
export function createCatGait(model:THREE.Object3D){
 const names=new Map<string,THREE.Bone>();
 const label=(name:string)=>name.toLowerCase().replace(/[^a-z0-9]/g,'');
 model.traverse(o=>{if(o instanceof THREE.Bone)names.set(label(o.name),o);});
 const lookup=(n:string)=>names.get(label(n));
 const point=()=>new THREE.Vector3(),quat=()=>new THREE.Quaternion();
 model.updateWorldMatrix(true,true);
 const modelRotation=model.getWorldQuaternion(quat()),inverse=modelRotation.clone().invert();
 const currentPoint=(b:THREE.Object3D,v=point())=>model.worldToLocal(b.getWorldPosition(v));
 const legs=CAT_FOOTFALLS.map(([kind,side,offset])=>{
  const rear=kind==='rear',upper=lookup(kind+'Leg.'+side+'_01'),lower=lookup(kind+'Leg.'+side+'_02');
  const end=lookup(rear?'rearFoot.'+side+'_01':'frontLeg.'+side+'_03');
  const hock=rear?lookup('rearLeg.'+side+'_03'):undefined;
  const sole=rear?lookup('rearSole.'+side+'_01'):undefined;
  if(!upper||!lower||!end||!upper.parent||!lower.parent||!end.parent)return;
  const a=currentPoint(upper),b=currentPoint(lower),c=currentPoint(end),h=hock?currentPoint(hock):c;
  const axis=h.clone().sub(a).normalize(),bend=b.clone().sub(a);bend.addScaledVector(axis,-bend.dot(axis));
  const pole=new THREE.Vector3(bend.x*.14,0,rear?1:-1).normalize();
  const upperLength=a.distanceTo(b),lowerLength=b.distanceTo(h);
  if(Math.min(upperLength,lowerLength)<.02)return;
  const home=sole?currentPoint(sole):c.clone(),ankleFromSole=c.clone().sub(home);
  return {rear,offset,upper,lower,hock,end,home,ankleFromSole,
   hockFromAnkle:h.clone().sub(c),upperLength,lowerLength,pole,
   restPole:bend.lengthSq()>1e-8?bend.normalize():pole.clone(),
   rest:[upper.quaternion.clone(),lower.quaternion.clone(),end.quaternion.clone(),hock?.quaternion.clone()] as const,
   endOrientation:inverse.clone().multiply(end.getWorldQuaternion(quat())),
   heightOffset: sole ? .002 : home.y*model.scale.y};
 });
 if(legs.some(leg=>!leg))return;
 const resolved=legs as NonNullable<(typeof legs)[number]>[];
 const rootY=model.position.y,baseScale=model.scale.y;
 const spine=lookup('spine_01'),spineRest=spine?.quaternion.clone(),spinePitch=quat();
 const hip=point(),target=point(),ankle=point(),hockTarget=point(),footWorld=point(),bodyWorld=point(),
   axis=point(),knee=point(),tip=point(),blendPole=point(),from=point(),to=point(),origin=point(),best=point();
 const parentQ=quat(),invParent=quat(),worldDelta=quat(),pitchAxis=new THREE.Vector3(1,0,0);
 function aim(b:THREE.Bone,child:THREE.Bone,destination:THREE.Vector3){
  b.getWorldPosition(origin);child.getWorldPosition(from).sub(origin).normalize();
  model.localToWorld(to.copy(destination)).sub(origin).normalize();
  worldDelta.setFromUnitVectors(from,to);
  b.parent!.getWorldQuaternion(parentQ);
  b.quaternion.premultiply(invParent.copy(parentQ).invert().multiply(worldDelta).multiply(parentQ));
  b.updateWorldMatrix(false,true);
 }
 return {update(distance:number,weight:number,surface:(x:number,z:number)=>number){
  const active=weight>1e-4;
  // Keep the rump higher than in the old crouched walk. A slight forward
  // pitch preserves room for the front legs without folding the hind legs.
  const bodyDrop=weight*(.013-.0015*Math.cos(TAU*2*distance/CAT_STEP_CYCLE));
  model.position.y=rootY-bodyDrop;
  if(spine&&spineRest)spine.quaternion.copy(spineRest).premultiply(spinePitch.setFromAxisAngle(pitchAxis,weight*.073));
  for(const l of resolved){
   l.upper.quaternion.copy(l.rest[0]);l.lower.quaternion.copy(l.rest[1]);l.end.quaternion.copy(l.rest[2]);
   if(l.hock&&l.rest[3])l.hock.quaternion.copy(l.rest[3]);
  }
  model.updateWorldMatrix(true,true);
  if(!active)return;
  model.getWorldPosition(bodyWorld);model.getWorldQuaternion(modelRotation);
  for(const l of resolved){
   const step=catStep(distance,l.offset,l.rear);
   target.copy(l.home);target.z+=step.offset*weight/baseScale;
   model.localToWorld(footWorld.copy(target));
   const ground=bodyWorld.y+bodyDrop-rootY;
   const localGround=ground+clamp(surface(footWorld.x,footWorld.z)-ground,-.06,.06);
   footWorld.y=THREE.MathUtils.lerp(footWorld.y+bodyDrop,localGround+l.heightOffset,weight)+step.lift*weight;
   target.copy(model.worldToLocal(footWorld));
   currentPoint(l.upper,hip);
   ankle.copy(target).add(l.ankleFromSole);
   let joint=l.end,goal=ankle;
   if(l.hock){
    joint=l.hock;goal=hockTarget;
    // Flex the hock on recovery. If the desired angle exceeds reach, find
    // the nearest reachable hock angle without translating bones.
    const flex=.24*step.swing*weight,reach=l.upperLength+l.lowerLength-.0005;
    const min=Math.abs(l.upperLength-l.lowerLength)+.0005;
    let score=Infinity;
    for(const correction of [0,-.16,.16,-.32,.32,-.48,.48,-.66,.66,-.86,.86,-1.08,1.08]){
     hockTarget.copy(l.hockFromAnkle).applyAxisAngle(pitchAxis,flex+correction).add(ankle);
     const span=hockTarget.distanceTo(hip),cost=Math.max(0,span-reach,min-span)*50+Math.abs(correction)*.02;
     if(cost<score){score=cost;best.copy(hockTarget);}
     if(cost===0)break;
    }
    hockTarget.copy(best);
   }
   catKnee(hip,goal,blendPole.copy(l.restPole).lerp(l.pole,weight*.68),l.upperLength,l.lowerLength,axis,knee,tip);
   aim(l.upper,l.lower,knee);aim(l.lower,joint,tip);
   if(l.hock)aim(l.hock,l.end,ankle);
   // Keep the palm flat through contact; the hock absorbs the knee flex.
   l.end.parent!.getWorldQuaternion(parentQ);
   l.end.quaternion.copy(invParent.copy(parentQ).invert().multiply(modelRotation).multiply(l.endOrientation));
   l.end.updateWorldMatrix(false,true);
  }
 }};
}
