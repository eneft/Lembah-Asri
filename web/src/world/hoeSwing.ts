import * as THREE from 'three';

const vec = () => new THREE.Vector3();
const quat = () => new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;
type Limb = { upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; side: number };
export const HOE_TIMING = Object.freeze({ windup: .68, impact: .98, hold: 1.22, pull: 1.52, end: 2.02 });
// Lower cutting edge of the existing angled hoe blade, in tool space.
export const HOE_EDGE = new THREE.Vector3(0,1.14,.21);
type Pose = { angle:number; y:number; z:number; bend:number; crouch:number; twist:number; grip:number };
type BodyBeat = { shift:number; lateral:number; pelvisYaw:number; pelvisRoll:number; shoulder:number; neck:number; heel:number };
/** Force originates in the stance and pelvis before the tool accelerates.
 * Separate channels give clavicles, neck and rear heel overlapping timing. */
export function sampleHoeBody(time:number):BodyBeat {
  const frames: Array<[number,BodyBeat]> = [
    [0,{shift:0,lateral:0,pelvisYaw:0,pelvisRoll:0,shoulder:0,neck:0,heel:0}],
    [.32,{shift:-.045,lateral:-.026,pelvisYaw:-.10,pelvisRoll:-.055,shoulder:-.09,neck:-.045,heel:0}],
    [.61,{shift:-.070,lateral:-.040,pelvisYaw:-.18,pelvisRoll:-.075,shoulder:-.16,neck:-.085,heel:0}],
    [.79,{shift:.035,lateral:.018,pelvisYaw:.07,pelvisRoll:.025,shoulder:-.04,neck:.02,heel:.12}],
    [HOE_TIMING.impact,{shift:.085,lateral:.032,pelvisYaw:.16,pelvisRoll:.065,shoulder:.17,neck:.16,heel:.25}],
    [1.10,{shift:.095,lateral:.035,pelvisYaw:.18,pelvisRoll:.075,shoulder:.23,neck:.24,heel:.19}],
    [HOE_TIMING.hold,{shift:.075,lateral:.025,pelvisYaw:.12,pelvisRoll:.04,shoulder:.16,neck:.19,heel:.13}],
    [HOE_TIMING.pull,{shift:.015,lateral:.012,pelvisYaw:.06,pelvisRoll:.015,shoulder:.08,neck:.11,heel:.035}],
    [1.85,{shift:0,lateral:0,pelvisYaw:0,pelvisRoll:0,shoulder:.015,neck:.025,heel:0}],
    [HOE_TIMING.end,{shift:0,lateral:0,pelvisYaw:0,pelvisRoll:0,shoulder:0,neck:0,heel:0}]
  ];
  for(let i=1;i<frames.length;i++){
    const [end,b]=frames[i],[start,a]=frames[i-1];
    if(time<=end){
      const u=smooth(THREE.MathUtils.clamp((time-start)/(end-start),0,1),0,1);
      return {shift:THREE.MathUtils.lerp(a.shift,b.shift,u),lateral:THREE.MathUtils.lerp(a.lateral,b.lateral,u),
        pelvisYaw:THREE.MathUtils.lerp(a.pelvisYaw,b.pelvisYaw,u),pelvisRoll:THREE.MathUtils.lerp(a.pelvisRoll,b.pelvisRoll,u),
        shoulder:THREE.MathUtils.lerp(a.shoulder,b.shoulder,u),neck:THREE.MathUtils.lerp(a.neck,b.neck,u),heel:THREE.MathUtils.lerp(a.heel,b.heel,u)};
    }
  }
  return frames[frames.length-1][1];
}

function blend(a:Pose,b:Pose,u:number):Pose {
  return {angle:THREE.MathUtils.lerp(a.angle,b.angle,u),y:THREE.MathUtils.lerp(a.y,b.y,u),
    z:THREE.MathUtils.lerp(a.z,b.z,u),bend:THREE.MathUtils.lerp(a.bend,b.bend,u),
    crouch:THREE.MathUtils.lerp(a.crouch,b.crouch,u),twist:THREE.MathUtils.lerp(a.twist,b.twist,u),
    grip:THREE.MathUtils.lerp(a.grip,b.grip,u)};
}

/** Explicit pose phases. Anchor the blade edge, not the center of the handle,
 * at ground contact. Windup is slower than the gravity-assisted downswing. */
export function sampleHoePose(time:number,ground:number,distance=.82):Pose {
  const angle=2.48;
  const edge=HOE_EDGE.clone().applyAxisAngle(vec().set(1,0,0),angle);
  const impact:Pose={angle,y:ground+.018-edge.y,z:distance-edge.z,bend:.82,crouch:.15,twist:.06,grip:1};
  const ready:Pose={angle:1.12,y:1.02,z:.24,bend:.12,crouch:.025,twist:0,grip:1};
  const raised:Pose={angle:-1.02,y:1.31,z:.32,bend:-.16,crouch:.045,twist:-.22,grip:1};
  const pullAngle=2.67;
  const pullEdge=HOE_EDGE.clone().applyAxisAngle(vec().set(1,0,0),pullAngle);
  const pull:Pose={angle:pullAngle,y:ground+.11-pullEdge.y,z:distance-.16-pullEdge.z,bend:.58,crouch:.105,twist:.11,grip:1};
  const keys: Array<[number,Pose]> = [
    [0,{...ready,grip:0}], [.16,ready], [.49,raised], [HOE_TIMING.windup,raised],
    [HOE_TIMING.impact,impact], [HOE_TIMING.hold,impact], [HOE_TIMING.pull,pull],
    [1.84,ready], [HOE_TIMING.end,{...ready,bend:0,crouch:0,grip:0}]
  ];
  for(let i=1;i<keys.length;i++){
    const [end,b]=keys[i], [start,a]=keys[i-1];
    if(time<=end){
      const u=THREE.MathUtils.clamp((time-start)/(end-start),0,1);
      // Accelerate on the downstroke, with a short planted contact phase.
      const eased=end===HOE_TIMING.impact?u*u:smooth(u,0,1);
      return blend(a,b,eased);
    }
  }
  return keys[keys.length-1][1];
}

// Rotate a joint in world space, then express the result in its parent frame.
function aim(joint: THREE.Bone, child: THREE.Bone, target: THREE.Vector3, weight: number) {
  if (!joint.parent) return;
  const origin = joint.getWorldPosition(vec());
  const from = child.getWorldPosition(vec()).sub(origin);
  const to = target.clone().sub(origin);
  if (from.lengthSq()<1e-10 || to.lengthSq()<1e-10) return;
  const world = quat().setFromUnitVectors(from.normalize(), to.normalize()).multiply(joint.getWorldQuaternion(quat()));
  const local = joint.parent.getWorldQuaternion(quat()).invert().multiply(world);
  joint.quaternion.slerp(local, weight);
}

function grip(limb: Limb, target: THREE.Vector3, pole: THREE.Vector3, weight: number) {
  const shoulder = limb.upper.getWorldPosition(vec());
  const elbow = limb.fore.getWorldPosition(vec());
  const upperLength = elbow.distanceTo(shoulder);
  const lowerLength = limb.hand.getWorldPosition(vec()).distanceTo(elbow);
  if (upperLength<.002 || lowerLength<.002) return;
  const axis = target.clone().sub(shoulder);
  if (axis.lengthSq()<1e-10) return;
  const reach = THREE.MathUtils.clamp(axis.length(), Math.abs(upperLength-lowerLength)+.001, upperLength+lowerLength-.001);
  axis.normalize();
  const along = (reach*reach + upperLength*upperLength - lowerLength*lowerLength) / (2*reach);
  pole.sub(shoulder);
  pole.addScaledVector(axis, -pole.dot(axis));
  if(pole.lengthSq()<1e-8){
    pole.set(0,0,1).addScaledVector(axis,-axis.z);
    if(pole.lengthSq()<1e-8) pole.set(1,0,0).addScaledVector(axis,-axis.x);
  }
  pole.normalize();
  const bend = shoulder.clone().addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, upperLength*upperLength-along*along)));
  aim(limb.upper, limb.fore, bend, weight);
  aim(limb.fore, limb.hand, target, weight);
}

/** Build a proper right-handed joint frame: x along the segment, z along
 * the elbow hinge normal. Map the complete frame, not merely its direction.
 * This preserves the authored axial roll and makes elbow motion a hinge. */
function segmentFrame(direction:THREE.Vector3,normal:THREE.Vector3) {
  const x=direction.clone().normalize();
  const z=normal.clone().addScaledVector(x,-normal.dot(x)).normalize();
  const y=z.clone().cross(x).normalize();
  return quat().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}

/** Analytic two-bone arm IK with a shared anatomical plane. Bone translations,
 * scales, inverse bind matrices, skin weights and finger joints are untouched. */
export function solveAnatomicalArm(upper:THREE.Bone,fore:THREE.Bone,hand:THREE.Bone,
  target:THREE.Vector3,pole:THREE.Vector3,weight:number,referenceNormal?:THREE.Vector3) {
  if(!upper.parent||!fore.parent||weight<=0)return;
  const origin=upper.getWorldPosition(vec());
  const e=fore.getWorldPosition(vec()),h=hand.getWorldPosition(vec());
  const u=e.clone().sub(origin),l=h.clone().sub(e);
  const a=u.length(),b=l.length();
  if(a<.002||b<.002)return;
  u.divideScalar(a);l.divideScalar(b);
  const axis=target.clone().sub(origin);
  if(axis.lengthSq()<1e-10)return;
  const distance=axis.length();axis.divideScalar(distance);
  const reference=u.clone().cross(l);
  // Straight arms do not define a numerically stable elbow plane. Reuse a
  // rig-calibrated local normal in that case instead of inventing axial roll.
  if(reference.lengthSq()<.0025&&referenceNormal){
    reference.copy(referenceNormal).applyQuaternion(upper.getWorldQuaternion(quat()));
  }
  if(reference.lengthSq()<1e-8)reference.copy(u).cross(vec().set(0,0,1));
  if(reference.lengthSq()<1e-8)reference.copy(u).cross(vec().set(1,0,0));
  reference.normalize();
  const bend=pole.clone().sub(origin);
  bend.addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<1e-6)bend.copy(axis).cross(reference);
  if(bend.lengthSq()<1e-8)bend.copy(axis).cross(vec().set(0,1,0));
  if(bend.lengthSq()<1e-8)bend.copy(axis).cross(vec().set(1,0,0));
  bend.normalize();
  // Do not lock straight or fold the elbow backwards. Reach is constrained
  // by the actual segment lengths and a 9–150 degree flexion envelope.
  const reachFor=(flex:number)=>Math.sqrt(a*a+b*b+2*a*b*Math.cos(flex));
  const reach=THREE.MathUtils.clamp(distance,reachFor(2.62),reachFor(.16));
  const along=(reach*reach+a*a-b*b)/(2*reach);
  const elbow=origin.clone().addScaledVector(axis,along)
    .addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
  const wrist=origin.clone().addScaledVector(axis,reach);
  const newU=elbow.clone().sub(origin).normalize(),newL=wrist.clone().sub(elbow).normalize();
  const normal=newU.clone().cross(newL).normalize();
  const upperWorld=segmentFrame(newU,normal).multiply(segmentFrame(u,reference).invert())
    .multiply(upper.getWorldQuaternion(quat()));
  const foreWorld=segmentFrame(newL,normal).multiply(segmentFrame(l,reference).invert())
    .multiply(fore.getWorldQuaternion(quat()));
  // Both desired transforms are computed from the SAME unmodified reference
  // pose. The forearm local delta therefore cannot gain independent twist.
  const upperLocal=upper.parent.getWorldQuaternion(quat()).invert().multiply(upperWorld);
  const foreLocal=upperWorld.clone().invert().multiply(foreWorld);
  upper.quaternion.slerp(upperLocal,weight).normalize();
  fore.quaternion.slerp(foreLocal,weight).normalize();
}

export class HoeSwing {
  private readonly tool = new THREE.Group();
  private readonly carry: THREE.Group;
  private readonly carryingHand?: THREE.Bone;
  private contactSoil=true;
  private readonly joints = new Map<THREE.Bone, THREE.Quaternion>();
  private readonly positions = new Map<THREE.Bone, THREE.Vector3>();
  private readonly arms: Limb[] = [];
  private readonly legs: Limb[] = [];
  private readonly spine?: THREE.Bone;
  private readonly chest?: THREE.Bone;
  private readonly hips?: THREE.Bone;
  private readonly head?: THREE.Bone;
  private readonly neck?: THREE.Bone;
  private readonly upperChest?: THREE.Bone;
  private readonly shoulders: Array<{bone:THREE.Bone;side:number}>=[];
  private readonly armNormals = new Map<THREE.Bone,THREE.Vector3>();
  private readonly fingers = new Map<THREE.Bone,THREE.Bone>();
  private readonly toes = new Map<THREE.Bone,THREE.Bone>();
  private plantedFeet: Array<{leg:Limb;target:THREE.Vector3;rotation:THREE.Quaternion;toe?:THREE.Vector3}>=[];
  private readonly root: THREE.Group;
  private elapsed = 0;
  private ground = 0;
  private distance = .82;
  private readonly dust: THREE.InstancedMesh;
  private readonly dustTransform = new THREE.Object3D();
  get active() { return this.tool.visible; }

  constructor(root: THREE.Group) {
    this.root=root;
    const bone = (suffix: string) => {
      const object=root.getObjectByName('mixamorig'+suffix);
      return object instanceof THREE.Bone?object:undefined;
    };
    this.spine = bone('Spine');
    this.chest = bone('Spine1');
    this.hips = bone('Hips');
    this.head = bone('Head');
    this.neck = bone('Neck');
    this.upperChest = bone('Spine2');
    for (const [name, side] of [['Left',1], ['Right',-1]] as const) {
      const upper = bone(name+'Arm'), fore = bone(name+'ForeArm'), hand = bone(name+'Hand');
      if (upper && fore && hand) {
        this.arms.push({upper,fore,hand,side});
        const u=fore.getWorldPosition(vec()).sub(upper.getWorldPosition(vec())).normalize();
        const l=hand.getWorldPosition(vec()).sub(fore.getWorldPosition(vec())).normalize();
        const normal=u.clone().cross(l);
        if(normal.lengthSq()<.0025)normal.copy(u).cross(vec().set(0,0,1).applyQuaternion(root.getWorldQuaternion(quat())));
        if(normal.lengthSq()<1e-8)normal.copy(u).cross(vec().set(0,1,0));
        this.armNormals.set(upper,normal.normalize().applyQuaternion(upper.getWorldQuaternion(quat()).invert()));
        const finger=bone(name+'HandMiddle1')??bone(name+'HandIndex1');
        if(finger)this.fingers.set(hand,finger);
      }
      const shoulder=bone(name+'Shoulder');
      if(shoulder)this.shoulders.push({bone:shoulder,side});
      const thigh=bone(name+'UpLeg'), shin=bone(name+'Leg'), foot=bone(name+'Foot');
      if(thigh&&shin&&foot){
        this.legs.push({upper:thigh,fore:shin,hand:foot,side});
        const toe=bone(name+'ToeBase');if(toe)this.toes.set(foot,toe);
      }
    }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.019,.025,1.15,10),
      new THREE.MeshBasicMaterial({color:0x976737}));
    handle.position.y = .575;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.19,.037,.23),
      new THREE.MeshBasicMaterial({color:0x596365}));
    blade.position.set(0,1.13,.095);
    blade.rotation.x = -.23;
    this.tool.name = 'Cangkul';
    this.tool.visible = false;
    this.tool.add(handle,blade);
    root.add(this.tool);
    // Separate carried representation shares the swing geometry/materials.
    // The active flag remains tied only to the actual swing for locomotion.
    this.carry=this.tool.clone();
    this.carry.name='EquippedCangkul';
    this.carry.visible=false;
    this.carryingHand=bone('RightHand')??bone('LeftHand');
    root.add(this.carry);
    // Small stylized earth crumbs mark the actual contact, not the windup.
    this.dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.024,0),
      new THREE.MeshBasicMaterial({color:0x9a7045}),9);
    this.dust.name='HoeSoilCrumbs';
    this.dust.frustumCulled=false;
    this.dust.visible=false;
    root.add(this.dust);
  }

  start(groundOffset: number,distance=.82,contactSoil=true) {
    this.contactSoil=contactSoil;
    this.carry.visible=false;
    this.restore();
    this.elapsed = 0;
    this.plantedFeet=this.legs.map(leg=>({leg,target:this.root.worldToLocal(leg.hand.getWorldPosition(vec())),
      rotation:this.root.getWorldQuaternion(quat()).invert().multiply(leg.hand.getWorldQuaternion(quat())),
      toe:this.toes.has(leg.hand)?this.root.worldToLocal(this.toes.get(leg.hand)!.getWorldPosition(vec())):undefined}));
    this.ground = groundOffset;
    this.distance = THREE.MathUtils.clamp(distance,.62,.95);
    this.tool.visible = true;
    this.dust.visible=false;
    this.update(0);
  }

  updateCarry(equipped:boolean) {
    this.carry.visible=equipped&&!this.active&&!!this.carryingHand;
    if(!this.carry.visible||!this.carryingHand)return;
    // Position the shaft through the animated hand, off the body, in actor
    // space so it follows walk/run/idle without disturbing the original clips.
    this.carry.rotation.set(.20,0,-.15);
    const grip=vec().set(0,.24,0).applyQuaternion(this.carry.quaternion);
    this.carry.position.copy(this.root.worldToLocal(this.carryingHand.getWorldPosition(vec()))).sub(grip);
  }

  // Undo every procedural joint change before the locomotion mixer runs.
  restore() {
    for (const [joint, rotation] of this.joints) joint.quaternion.copy(rotation);
    for (const [joint, position] of this.positions) joint.position.copy(position);
    this.joints.clear();
    this.positions.clear();
  }

  private remember(joint:THREE.Bone) {
    if(!this.joints.has(joint))this.joints.set(joint,joint.quaternion.clone());
  }

  private turn(joint:THREE.Bone|undefined,x:number,y=0,z=0) {
    if(!joint?.parent)return;
    this.remember(joint);
    const inverse=joint.parent.getWorldQuaternion(quat()).invert();
    const rootRotation=this.root.getWorldQuaternion(quat());
    const axisX=vec().set(1,0,0).applyQuaternion(rootRotation).applyQuaternion(inverse);
    const axisY=vec().set(0,1,0).applyQuaternion(rootRotation).applyQuaternion(inverse);
    const axisZ=vec().set(0,0,1).applyQuaternion(rootRotation).applyQuaternion(inverse);
    joint.quaternion.premultiply(quat().setFromAxisAngle(axisY,y))
      .premultiply(quat().setFromAxisAngle(axisZ,z))
      .premultiply(quat().setFromAxisAngle(axisX,x));
  }

  /** Slide both grips along the same rigid shaft, keeping separation.
   * Choose the reachable pair closest to the nominal two-handed grip.
   * Never scale bones or disconnect a hand to force an unreachable target. */
  private gripOffsets() {
    const upper = this.arms.find(a=>a.side===1);
    const lower = this.arms.find(a=>a.side===-1);
    const nominal=.07, spacing=.23;
    if(!upper||!lower)return {upper:nominal+spacing,lower:nominal};
    const reach=(arm:Limb)=>{
      const shoulder=arm.upper.getWorldPosition(vec()),elbow=arm.fore.getWorldPosition(vec());
      return {shoulder,max:elbow.distanceTo(shoulder)+arm.hand.getWorldPosition(vec()).distanceTo(elbow)-.004};
    };
    const a=reach(upper),b=reach(lower);
    let best=nominal,score=Infinity;
    for(let i=0;i<=30;i++){
      const offset=.035+i*.01;
      const ga=this.tool.localToWorld(vec().set(0,offset+spacing,0));
      const gb=this.tool.localToWorld(vec().set(0,offset,0));
      const ea=Math.max(0,ga.distanceTo(a.shoulder)-a.max);
      const eb=Math.max(0,gb.distanceTo(b.shoulder)-b.max);
      const cost=ea*ea+eb*eb+.0008*(offset-nominal)**2;
      if(cost<score){score=cost;best=offset;}
    }
    return {upper:best+spacing,lower:best};
  }

  private soilCrumbs() {
    const age=this.elapsed-HOE_TIMING.impact;
    this.dust.visible=this.contactSoil&&age>=0&&age<.48;
    if(!this.dust.visible)return;
    for(let i=0;i<this.dust.count;i++){
      const theta=i*2.399963;
      const speed=.18+(i%3)*.075;
      const radius=.045+speed*age;
      const height=Math.max(0,(.75+(i%4)*.13)*age-2.35*age*age);
      this.dustTransform.position.set(Math.cos(theta)*radius-.035,
        this.ground+.025+height,this.distance+Math.sin(theta)*radius);
      this.dustTransform.rotation.set(theta+age*4,i+age*5,age*3);
      this.dustTransform.scale.setScalar(Math.max(.001,1-age/.48)*(1+(i%3)*.22));
      this.dustTransform.updateMatrix();
      this.dust.setMatrixAt(i,this.dustTransform.matrix);
    }
    this.dust.instanceMatrix.needsUpdate=true;
  }

  update(dt: number) {
    if (!this.active) return;
    // Also safe when called without an animation mixer (tests, first frame).
    this.restore();
    this.elapsed += dt;
    if (this.elapsed >= HOE_TIMING.end) { this.tool.visible = false; this.dust.visible=false; return; }
    const pose=sampleHoePose(this.elapsed,this.ground,this.distance);
    const root=this.root;
    const beat=sampleHoeBody(this.elapsed);
    const feet=this.plantedFeet;
    const rootQ=root.getWorldQuaternion(quat());
    // Lower the center of mass, then solve the legs to the original planted
    // foot targets. This keeps the visible feet from sinking with the hips.
    if(this.hips?.parent && feet.length===2){
      this.positions.set(this.hips,this.hips.position.clone());
      const p=root.worldToLocal(this.hips.getWorldPosition(vec()));
      p.y-=pose.crouch;p.z+=beat.shift;p.x+=beat.lateral;
      this.hips.position.copy(this.hips.parent.worldToLocal(root.localToWorld(p)));
      this.turn(this.hips,pose.bend*.12,beat.pelvisYaw,beat.pelvisRoll);
      // Front foot stays planted; rear heel rolls around its toe, not the ankle.
      // Both targets are cached at action start rather than following idle drift.
      for(const {leg,target,rotation,toe} of feet){
        this.remember(leg.upper);this.remember(leg.fore);this.remember(leg.hand);
        const roll=leg.side===-1&&toe?beat.heel:0;
        const heelQ=quat().setFromAxisAngle(vec().set(1,0,0),roll);
        const localTarget=toe&&roll?target.clone().sub(toe).applyQuaternion(heelQ).add(toe):target.clone();
        const pole=localTarget.clone();
        pole.y+=.40;pole.z+=.65;pole.x+=leg.side*.07;
        grip(leg,root.localToWorld(localTarget),root.localToWorld(pole),1);
        const desired=rootQ.clone().multiply(heelQ).multiply(rotation);
        if(leg.hand.parent)leg.hand.quaternion.copy(leg.hand.parent.getWorldQuaternion(quat()).invert().multiply(desired));
      }
    }
    this.turn(this.spine,pose.bend*.52,pose.twist*.45,-beat.pelvisRoll*.5);
    this.turn(this.chest,pose.bend*.24,pose.twist*.35);
    this.turn(this.upperChest,pose.bend*.12,pose.twist*.20);
    this.turn(this.neck,beat.neck*.42,-beat.pelvisYaw*.15);
    this.turn(this.head,beat.neck*.58-pose.bend*.20,-beat.pelvisYaw*.24);
    for(const {bone,side} of this.shoulders){
      this.turn(bone,beat.shoulder*(side===1?1:.72),side*beat.shoulder*.42,side*beat.shoulder*.31);
    }
    this.tool.rotation.set(pose.angle,0,0);
    this.tool.position.set(-.035,pose.y,pose.z);
    this.tool.userData.hoePhase=this.elapsed<HOE_TIMING.windup?'windup':
      this.elapsed<HOE_TIMING.impact?'strike':this.elapsed<=HOE_TIMING.hold?'contact':
      this.elapsed<HOE_TIMING.pull?'pull':'recover';
    const offsets=this.gripOffsets();
    this.tool.userData.hoeGrip=[offsets.upper,offsets.lower];
    this.tool.userData.hoeWeight=pose.grip;
    this.tool.userData.hoeBend=pose.bend;
    this.tool.userData.hoeElapsed=this.elapsed;
    for (const arm of this.arms) {
      this.remember(arm.upper);this.remember(arm.fore);
      const target = this.tool.localToWorld(vec().set(0,arm.side===1?offsets.upper:offsets.lower,0));
      const pole=root.localToWorld(vec().set(arm.side*(.48+.06*Math.abs(beat.shoulder)),.84-beat.shoulder*.30,.17+beat.shift));
      solveAnatomicalArm(arm.upper,arm.fore,arm.hand,target,pole,pose.grip,this.armNormals.get(arm.upper));
      // Turn the wrist so the palm follows the shaft. The finger axis is
      // derived from the rig rather than assuming a Mixamo local-axis convention.
      this.remember(arm.hand);
      const finger=this.fingers.get(arm.hand);
      if(finger){
        const hand=arm.hand.getWorldPosition(vec());
        const direction=finger.getWorldPosition(vec()).sub(hand).normalize();
        const shaft=this.tool.getWorldQuaternion(quat());
        const shaftAxis=vec().set(0,1,0).applyQuaternion(shaft);
        const across=direction.clone().addScaledVector(shaftAxis,-direction.dot(shaftAxis));
        if(across.lengthSq()>.01){
          across.normalize();
          const turn=quat().setFromUnitVectors(direction,across);
          const limited=quat().slerp(turn,Math.min(1,.24/Math.max(.001,turn.angleTo(quat())))*pose.grip);
          const world=limited.multiply(arm.hand.getWorldQuaternion(quat()));
          if(arm.hand.parent)arm.hand.quaternion.copy(arm.hand.parent.getWorldQuaternion(quat()).invert().multiply(world));
        }
      }else{
        this.turn(arm.hand,beat.shoulder*.20,arm.side*beat.shoulder*.12);
      }
    }
    this.tool.userData.hoeArmAudit=this.arms.map(arm=>{
      const a=arm.fore.getWorldPosition(vec()).sub(arm.upper.getWorldPosition(vec()));
      const b=arm.hand.getWorldPosition(vec()).sub(arm.fore.getWorldPosition(vec()));
      return {side:arm.side,upperLength:a.length(),foreLength:b.length(),flex:a.angleTo(b),
        wristDelta:arm.hand.quaternion.angleTo(this.joints.get(arm.hand)!),
        finite:[arm.upper,arm.fore,arm.hand].every(bone=>bone.quaternion.toArray().every(Number.isFinite))};
    });
    this.tool.userData.hoeBody=beat;
    this.tool.userData.hoeRigDeltas=Object.fromEntries([...this.joints].map(([bone,base])=>[bone.name,bone.quaternion.angleTo(base)]));
    this.soilCrumbs();
  }

  dispose() {
    this.restore();
    for (const part of this.tool.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.tool.removeFromParent();
    this.carry.removeFromParent();
    this.dust.geometry.dispose();
    (this.dust.material as THREE.Material).dispose();
    this.dust.removeFromParent();
  }
}
