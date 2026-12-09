import type {NativeHoe} from './nativeHoe.ts';
import {nativeHoeImpactMode,nativeHoeSubsteps} from './nativeHoeGrip.ts';
import {HoeImpactVfx,soilContact,type SoilSample} from './hoeImpactVfx.ts';
import {PAINTED_HOE_EDGE,type HoeProp} from './paintedHoe.ts';
import {createUploadedHoeMotion,UPLOADED_HOE_DURATION,UPLOADED_HOE_IMPACT,UPLOADED_HOE_SOURCE} from './uploadedHoeMotion.ts';
import * as THREE from 'three';
import {JUMP_FLIGHT_SECONDS,JUMP_GRAVITY,JUMP_UPWARD_SPEED,jumpPoseTime} from './characterAnimation.ts';

// Shorter takeoff under the same gravity. Replay the full leg pose in less time.
const STRIKE_SPEED_SCALE=1;
const STRIKE_FLIGHT=JUMP_FLIGHT_SECONDS*STRIKE_SPEED_SCALE;
const vec = () => new THREE.Vector3();
const quat = () => new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;
type Limb = { upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; side: number };
export const HOE_TIMING = Object.freeze({ windup: .43, impact: .67, hold: .83, pull: 1.02, end: 1.43 });
// Visual hop in actor space. The collision capsule and camera stay grounded.
export function hoeHop(t:number){
  const u=THREE.MathUtils.clamp((t-.21)/(HOE_TIMING.impact-.21),0,1);
  return 4*u*(1-u);
}
// Lower cutting edge of the existing angled hoe blade, in tool space.
export const HOE_EDGE = new THREE.Vector3(0,1.14,.21);
type Pose = { angle:number; y:number; z:number; bend:number; crouch:number; twist:number; grip:number };
type BodyBeat = { shift:number; lateral:number; pelvisYaw:number; pelvisRoll:number; shoulder:number; neck:number; heel:number };
/** Force originates in the stance and pelvis before the tool accelerates.
 * Separate channels give clavicles, neck and rear heel overlapping timing. */
export function sampleHoeBody(time:number):BodyBeat {
  const frames: Array<[number,BodyBeat]> = [
    [0,{shift:0,lateral:0,pelvisYaw:0,pelvisRoll:0,shoulder:0,neck:0,heel:0}],
    [.19,{shift:-.045,lateral:-.026,pelvisYaw:-.10,pelvisRoll:-.055,shoulder:-.09,neck:-.045,heel:0}],
    [.39,{shift:-.070,lateral:-.040,pelvisYaw:-.18,pelvisRoll:-.075,shoulder:-.16,neck:-.085,heel:0}],
    [.54,{shift:.035,lateral:.018,pelvisYaw:.07,pelvisRoll:.025,shoulder:-.04,neck:.02,heel:.12}],
    [HOE_TIMING.impact,{shift:.085,lateral:.032,pelvisYaw:.16,pelvisRoll:.065,shoulder:.17,neck:.16,heel:.25}],
    [.74,{shift:.095,lateral:.035,pelvisYaw:.18,pelvisRoll:.075,shoulder:.23,neck:.24,heel:.19}],
    [HOE_TIMING.hold,{shift:.075,lateral:.025,pelvisYaw:.12,pelvisRoll:.04,shoulder:.16,neck:.19,heel:.13}],
    [HOE_TIMING.pull,{shift:.015,lateral:.012,pelvisYaw:.06,pelvisRoll:.015,shoulder:.08,neck:.11,heel:.035}],
    [1.25,{shift:0,lateral:0,pelvisYaw:0,pelvisRoll:0,shoulder:.015,neck:.025,heel:0}],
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
export function sampleHoePose(time:number,ground:number,distance=.82,cuttingEdge=HOE_EDGE):Pose {
  const angle=2.48;
  const edge=cuttingEdge.clone().applyAxisAngle(vec().set(1,0,0),angle);
  const impact:Pose={angle,y:ground+.018-edge.y,z:distance-edge.z,bend:.65,crouch:.17,twist:.035,grip:1};
  const ready:Pose={angle:1.12,y:1.02,z:.24,bend:.12,crouch:.025,twist:0,grip:1};
  const raised:Pose={angle:-.92,y:1.31,z:.32,bend:-.095,crouch:.035,twist:-.10,grip:1};
  const pullAngle=2.67;
  const pullEdge=cuttingEdge.clone().applyAxisAngle(vec().set(1,0,0),pullAngle);
  const pull:Pose={angle:pullAngle,y:ground+.11-pullEdge.y,z:distance-.16-pullEdge.z,bend:.43,crouch:.12,twist:.055,grip:1};
  const keys: Array<[number,Pose]> = [
    [0,{...ready,bend:0,crouch:0,grip:0}], [.115,ready], [HOE_TIMING.windup,raised],
    [HOE_TIMING.impact,impact], [HOE_TIMING.hold,impact], [HOE_TIMING.pull,pull],
    [1.19,ready], [HOE_TIMING.end,{...ready,bend:0,crouch:0,grip:0}]
  ];
  for(let i=1;i<keys.length;i++){
    const [end,b]=keys[i], [start,a]=keys[i-1];
    if(time<=end){
      const u=THREE.MathUtils.clamp((time-start)/(end-start),0,1);
      // Continuous velocity at each pose boundary; avoid snapping at impact.
      const eased=smooth(u,0,1);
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

// Local quaternion limits protect the original skinning envelope. Never solve
// reach by translating/scaling a bone or by spinning the upper arm about its axis.
export const HOE_ARM_LIMITS=Object.freeze({swing:1.16,twist:.20,elbow:1.20,wrist:.24});
export function limitArmSwing(base:THREE.Quaternion,desired:THREE.Quaternion,axis:THREE.Vector3,
  swingLimit:number=HOE_ARM_LIMITS.swing,twistLimit:number=HOE_ARM_LIMITS.twist) {
  const delta=base.clone().invert().multiply(desired).normalize();
  if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);
  const unit=axis.clone().normalize();
  const projection=delta.x*unit.x+delta.y*unit.y+delta.z*unit.z;
  const twist=quat().set(unit.x*projection,unit.y*projection,unit.z*projection,delta.w);
  if(twist.lengthSq()<1e-9)twist.identity();else twist.normalize();
  const swing=delta.clone().multiply(twist.clone().invert());
  const cap=(q:THREE.Quaternion,max:number)=>quat().slerp(q,Math.min(1,max/Math.max(1e-6,q.angleTo(quat()))));
  return base.clone().multiply(cap(swing,swingLimit)).multiply(cap(twist,twistLimit)).normalize();
}

// Carry is a different pose from the two-handed digging action. The grip
// is close to the handle butt so the short tail cannot reach the neck.
// The shaft projects forward/outward and the cutting edge faces the ground.
export const HOE_CARRY_GRIP=.12;
export function placeCarriedHoe(tool:THREE.Group,palm:THREE.Vector3,side:number){
 const drop=THREE.MathUtils.clamp((palm.y-.43)*.60,.06,.30);
 const y=new THREE.Vector3(side*.30,-drop,1).normalize();
 const z=new THREE.Vector3(0,-1,0).addScaledVector(y,y.y).normalize();
 const x=y.clone().cross(z).normalize();
 tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
 tool.position.copy(palm).sub(new THREE.Vector3(0,HOE_CARRY_GRIP,0).applyQuaternion(tool.quaternion));
 tool.userData.hoeCarryGrip=HOE_CARRY_GRIP;
 tool.userData.hoeCarryPalm=palm.toArray();
}

export class HoeSwing {
  private readonly tool = new THREE.Group();
  private readonly cuttingEdge:THREE.Vector3;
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
  private readonly palmLocals=new Map<THREE.Bone,THREE.Vector3>();
  private readonly foreAxes=new Map<THREE.Bone,THREE.Vector3>();
  private readonly primaryGrip=.34;
  private readonly assistDeltas=new Map<THREE.Bone,THREE.Quaternion>();
  private frameDt=0;
  private readonly toes = new Map<THREE.Bone,THREE.Bone>();
  private plantedFeet: Array<{leg:Limb;target:THREE.Vector3;rotation:THREE.Quaternion;toe?:THREE.Vector3}>=[];
  private readonly root: THREE.Group;
  private readonly soilHeight?:(x:number,z:number)=>number|undefined;
  private onImpact?:()=>void;
  private elapsed = 0;
  private ground = 0;
  private distance = .82;
  private readonly impactVfx:HoeImpactVfx;
  private soilPrevious?:SoilSample;
  private soilEmitted=false;
  get active() { return this.tool.visible||!!this.nativeHoe?.recovering; }
  get ownsMixer(){return this.active&&!!this.nativeHoe?.sharedRig;}

  private strikeClock=0;
  private support=1;
  private reach=1;
  private armTime=0;
  private readonly jumpArms:{bone:THREE.Bone,sampler:THREE.Interpolant}[]=[];
  private armLift=0;
  private bodyLift=0;
  private readonly jumpTracks:{bone:THREE.Bone,sampler:THREE.Interpolant}[]=[];
  private jumpDuration=0;
  private readonly uploadedMotion?:ReturnType<typeof createUploadedHoeMotion>;
  private readonly nativeHoe?:NativeHoe;
  private nativeImpactTime?:number;
  private nativePreviousGap?:number;
  constructor(root: THREE.Group,jump?:THREE.AnimationClip,useUploaded=false,nativeHoe?:NativeHoe,paintedHoe?:HoeProp,locomotionModel?:THREE.Object3D,soilHeight?:(x:number,z:number)=>number|undefined) {
    this.soilHeight=soilHeight;
    this.nativeHoe=nativeHoe;
    this.cuttingEdge=(paintedHoe?PAINTED_HOE_EDGE:HOE_EDGE).clone();
    // Legs and both arms share the normal jump clock.
    if(jump){
      this.jumpDuration=jump.duration;
      for(const track of jump.tracks){
        if(/^mixamorig(Left|Right)(Shoulder|Arm|ForeArm|Hand)\.quaternion$/.test(track.name)){
          const bone=root.getObjectByName(track.name.split('.')[0]);
          if(bone instanceof THREE.Bone)this.jumpArms.push({bone,sampler:track.createInterpolant()});
        }
        if(!/^mixamorig(Left|Right)(UpLeg|Leg|Foot|ToeBase)\.quaternion$/.test(track.name))continue;
        const joint=root.getObjectByName(track.name.split('.')[0]);
        if(joint instanceof THREE.Bone)this.jumpTracks.push({bone:joint,sampler:track.createInterpolant()});
      }
    }
    this.root=root;
    if(useUploaded&&!nativeHoe)this.uploadedMotion=createUploadedHoeMotion(root);
    const bone = (suffix: string) => {
      const source=locomotionModel??root;
      const object=source.getObjectByName('mixamorig'+suffix)??source.getObjectByName('mixamorig:'+suffix);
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
        if(finger){
          this.fingers.set(hand,finger);
          this.palmLocals.set(hand,hand.worldToLocal(finger.getWorldPosition(vec())).multiplyScalar(.65));
        }else this.palmLocals.set(hand,vec());
        const upperLocalNormal=this.armNormals.get(upper)!.clone();
        const worldNormal=upperLocalNormal.applyQuaternion(upper.getWorldQuaternion(quat()));
        this.foreAxes.set(fore,worldNormal.applyQuaternion(fore.parent!.getWorldQuaternion(quat()).invert()).normalize());
      }
      const shoulder=bone(name+'Shoulder');
      if(shoulder)this.shoulders.push({bone:shoulder,side});
      const thigh=bone(name+'UpLeg'), shin=bone(name+'Leg'), foot=bone(name+'Foot');
      if(thigh&&shin&&foot){
        this.legs.push({upper:thigh,fore:shin,hand:foot,side});
        const toe=bone(name+'ToeBase');if(toe)this.toes.set(foot,toe);
      }
    }
    this.tool.name = 'Cangkul';
    this.tool.visible = false;
    if(paintedHoe){
      this.tool.add(paintedHoe);
      this.tool.userData.hoePropSource='cangkul.glb';
    }else{
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(.019,.025,1.15,10),
        new THREE.MeshBasicMaterial({color:0x976737}));
      handle.position.y = .575;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(.19,.037,.23),
        new THREE.MeshBasicMaterial({color:0x596365}));
      blade.position.set(0,1.13,.095);
      blade.rotation.x = -.23;
      this.tool.add(handle,blade);
    }
    root.add(this.tool);
    this.nativeHoe?.bindTool(this.tool,this.cuttingEdge);
    // Separate carried representation shares the swing geometry/materials.
    // The active flag remains tied only to the actual swing for locomotion.
    this.carry=this.tool.clone();
    this.carry.name='EquippedCangkul';
    this.carry.visible=false;
    this.carryingHand=bone('RightHand')??bone('LeftHand');
    root.add(this.carry);
    this.impactVfx=new HoeImpactVfx(root);
  }

  start(groundOffset: number,distance=.82,contactSoil=true,onImpact?:()=>void) {
    this.onImpact=onImpact;
    this.contactSoil=contactSoil;
    this.assistDeltas.clear();this.frameDt=0;
    this.carry.visible=false;
    this.restore();
    this.strikeClock=0;
    this.elapsed = 0;
    this.plantedFeet=this.legs.map(leg=>({leg,target:this.root.worldToLocal(leg.hand.getWorldPosition(vec())),
      rotation:this.root.getWorldQuaternion(quat()).invert().multiply(leg.hand.getWorldQuaternion(quat())),
      toe:this.toes.has(leg.hand)?this.root.worldToLocal(this.toes.get(leg.hand)!.getWorldPosition(vec())):undefined}));
    this.uploadedMotion?.begin();
    this.ground = groundOffset;
    this.distance = THREE.MathUtils.clamp(distance,.62,.95);
    this.nativeImpactTime=undefined;this.nativePreviousGap=undefined;
    this.root.userData.hoeRecovering=false;this.tool.userData.hoeRecovery=null;
    this.soilPrevious=undefined;this.soilEmitted=false;
    this.tool.userData.hoeVfxContact=null;this.tool.userData.hoeVfxMinGap=null;
    this.tool.userData.hoeImpactMode=undefined;
    this.tool.userData.hoeImpactRecord=null;
    this.tool.userData.hoeAudit={mode:this.nativeHoe?(this.nativeHoe.sharedRig?'shared-rig-direct':'native-mesh-native-rig'):this.uploadedMotion?'uploaded-retarget':'procedural',samples:0,phases:[],maxPalmError:0,maxGripDrift:0,finished:false};
    this.tool.userData.hoeGround=this.ground;
    this.nativeHoe?.start(this.ground,this.distance,this.cuttingEdge);
    this.tool.visible = true;
    this.update(0);
  }

  updateCarry(equipped:boolean,studioPose=false) {
    this.carry.visible=(studioPose||!this.nativeHoe?.sharedRig)&&equipped&&!this.active&&!!this.carryingHand;
    if(!this.carry.visible||!this.carryingHand)return;
    // Sample the visible locomotion rig's actual palm on every frame.
    const palm=this.root.worldToLocal(this.palm(this.carryingHand));
    const side=palm.x<0?-1:1;
    placeCarriedHoe(this.carry,palm,side);
    this.carry.userData.hoeCarryHand=this.carryingHand.name;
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

  private palm(hand:THREE.Bone) {
    return hand.localToWorld((this.palmLocals.get(hand)??vec()).clone());
  }

  /** FK primary motion, expressed in actor space and evaluated on the real
   * rig. The shoulder moves through an arc; forearm flexes on the calibrated
   * elbow hinge. Neither hand nor finger orientation is forced to the tool. */
  // Infer anatomical left/right from the actual rig in actor space; imported
  // FBX axis conventions need not agree with a hard-coded world X sign.
  private outward(arm:Limb) {
    const other=this.arms.find(a=>a!==arm);
    const x=this.root.worldToLocal(arm.upper.getWorldPosition(vec())).x;
    const opposite=other?this.root.worldToLocal(other.upper.getWorldPosition(vec())).x:0;
    return Math.sign(x-opposite)||-arm.side;
  }

  private primaryPose(arm:Limb,pose:Pose) {
    const {upper,fore,hand}=arm;
    this.remember(upper);this.remember(fore);this.remember(hand);
    const base=upper.quaternion.clone();
    // Sweep from relaxed arm towards forward/up on windup and forward/down
    // on strike. Use actual segment directions, not human-sized world targets.
    const high=smooth(-pose.angle,0,1.02);
    const strike=smooth(pose.angle,1.1,2.48);
    const current=fore.getWorldPosition(vec()).sub(upper.getWorldPosition(vec())).normalize();
    // Keep the elbow on its own side during the lift. Retain the proven
    // contact stance while the blade approaches the selected soil plot.
    const windup=(1-smooth(pose.angle,.3,1.65))*pose.grip;
    const lateral=THREE.MathUtils.lerp(.26+strike*.10,this.outward(arm)*.42,windup);
    const localDir=vec().set(lateral,-.82+high*.65+.24*this.armLift,.52+high*.36);
    const desired=localDir.normalize().applyQuaternion(this.root.getWorldQuaternion(quat()));
    const world=quat().setFromUnitVectors(current,desired).multiply(upper.getWorldQuaternion(quat()));
    const local=upper.parent!.getWorldQuaternion(quat()).invert().multiply(world);
    upper.quaternion.copy(base).slerp(limitArmSwing(base,local,fore.position,1.02+.14*this.armLift,.16),pose.grip);
    const a=fore.getWorldPosition(vec()).sub(upper.getWorldPosition(vec()));
    const b=hand.getWorldPosition(vec()).sub(fore.getWorldPosition(vec()));
    const hinge=this.foreAxes.get(fore);
    if(hinge){
      const flex=a.angleTo(b),goal=.74+high*.48+.06*this.armLift-strike*.16;
      const correction=THREE.MathUtils.clamp(goal-flex,-.65,1.0)*pose.grip;
      fore.quaternion.premultiply(quat().setFromAxisAngle(hinge,correction)).normalize();
    }
  }

  /** Secondary hand is an assist only. Clamp axial twist, swing and elbow
   * delta after solving, so an unreachable socket can never distort the rig. */
  private assist(arm:Limb,target:THREE.Vector3,pole:THREE.Vector3,weight:number) {
    const {upper,fore,hand}=arm;
    this.remember(upper);this.remember(fore);this.remember(hand);
    const uq=upper.quaternion.clone(),fq=fore.quaternion.clone();
    const wristTarget=target.clone().sub(this.palm(hand).sub(hand.getWorldPosition(vec())));
    solveAnatomicalArm(upper,fore,hand,wristTarget,pole,1,this.armNormals.get(upper));
    const limited=limitArmSwing(uq,upper.quaternion,fore.position);
    const desired=fore.quaternion.clone();
    const elbow=limitArmSwing(fq,desired,hand.position,HOE_ARM_LIMITS.elbow,.12);
    // Filter relative to authored locomotion, rather than accumulating
    // absolute IK transforms. Fade to exactly zero at the action boundary.
    const filter=(bone:THREE.Bone,base:THREE.Quaternion,target:THREE.Quaternion)=>{
      const delta=base.clone().invert().multiply(target);
      const previous=this.assistDeltas.get(bone)??quat();
      previous.slerp(delta,1-Math.exp(-32*Math.max(0,this.frameDt))).normalize();
      this.assistDeltas.set(bone,previous);
      bone.quaternion.copy(base).multiply(quat().slerp(previous,weight)).normalize();
    };
    filter(upper,uq,limited);
    filter(fore,fq,elbow);
  }

  /** A rigid socket on the PRIMARY palm determines tool translation.
   * Fit only the shaft direction and the secondary socket to attainable
   * palms. If the secondary hand cannot reach, let it release naturally:
   * do not distort skin merely to pass a grip-distance test. */
  private blendJumpArm(side:'Left'|'Right'){
    const weight=(1-this.reach)*smooth(this.strikeClock,.08,.21);
    if(weight<=0)return;
    for(const {bone,sampler} of this.jumpArms){
      if(!bone.name.startsWith('mixamorig'+side))continue;
      this.remember(bone);
      bone.quaternion.slerp(quat().fromArray(sampler.evaluate(this.armTime)),weight);
    }
  }

  private handLedTool(pose:Pose,beat:BodyBeat) {
    const primary=this.arms.find(a=>a.side===-1),secondary=this.arms.find(a=>a.side===1);
    if(!primary||!secondary)return;
    this.primaryPose(primary,pose);
    // Sample the carrying hand before placing the rigid handle on its palm.
    this.blendJumpArm('Right');
    const rootQ=this.root.getWorldQuaternion(quat());
    const primaryPalm=this.palm(primary.hand);
    // Preferred shaft follows the authored arc, not a fixed world position.
    // Unwrapped pitch prevents a shortest-arc reversal in the windup.
    const side=this.outward(primary);
    const windup=(1-smooth(pose.angle,.30,1.65))*pose.grip;
    // Angle the blade diagonally OUTSIDE the right shoulder. A centered
    // vertical shaft masks the face and forces both arms across the chest.
    const preferred=quat().setFromEuler(new THREE.Euler(
      THREE.MathUtils.lerp(2.36,pose.angle,pose.grip),0,
      -.15*(1-pose.grip)-side*.50*windup,'ZYX')).premultiply(rootQ);
    // During contact, align the blade with the requested soil point by changing
    // the prop's pose/socket, NEVER by extending or twisting the primary arm.
    const planting=smooth(pose.angle,1.65,2.48)*pose.grip;
    const nominalEdge=this.cuttingEdge.clone().applyAxisAngle(vec().set(1,0,0),pose.angle)
      .add(vec().set(-.035,pose.y,pose.z));
    const toBlade=this.root.localToWorld(nominalEdge).sub(primaryPalm);
    const length=toBlade.length();
    let primaryOffset=this.primaryGrip;
    if(planting>0&&length>.25){
      const fitted=THREE.MathUtils.clamp(this.cuttingEdge.y-Math.sqrt(Math.max(0,length*length-this.cuttingEdge.z*this.cuttingEdge.z)),.08,.67);
      primaryOffset=THREE.MathUtils.lerp(this.primaryGrip,fitted,planting);
      const edge=this.cuttingEdge.clone().sub(vec().set(0,primaryOffset,0)).applyQuaternion(preferred);
      const correction=quat().setFromUnitVectors(edge.normalize(),toBlade.normalize());
      preferred.premultiply(quat().slerp(correction,planting));
    }
    const direction=vec().set(0,1,0).applyQuaternion(preferred);
    const shoulder=secondary.upper.getWorldPosition(vec());
    const a=secondary.fore.getWorldPosition(vec()).distanceTo(shoulder);
    const b=secondary.hand.getWorldPosition(vec()).distanceTo(secondary.fore.getWorldPosition(vec()));
    // Choose a point along the shaft inside the short character's reach.
    // Continuous projected reach: no discrete 12 mm socket jumps.
    const projection=shoulder.clone().sub(primaryPalm).dot(direction);
    const perpendicular=primaryPalm.clone().addScaledVector(direction,projection).distanceTo(shoulder);
    const radius=(a+b)*.88;
    const span=Math.sqrt(Math.max(0,radius*radius-perpendicular*perpendicular));
    const closest=THREE.MathUtils.clamp(.17,projection-span,projection+span);
    const secondaryOffset=THREE.MathUtils.clamp(THREE.MathUtils.lerp(.17,closest,.92),.08,.368);
    const target=primaryPalm.clone().addScaledVector(direction,secondaryOffset);
    const shoulderLocal=this.root.worldToLocal(shoulder.clone());
    // Elbow pole on the support arm's own anatomical side, not through the
    // torso. Smoothly open the elbow a little further during the lift.
    const pole=this.root.localToWorld(vec().set(
      shoulderLocal.x+this.outward(secondary)*(.25+.10*windup),
      .85+this.bodyLift+.08*this.armLift-beat.shoulder*.25,.24+beat.shift));
    const gripWeight=pose.grip*this.support;
    // Blend from the authored jump into the reachable grip on descent.
    // Only the right hand controls the shaft until the feet touch down.
    this.assist(secondary,target,pole,pose.grip*smooth(this.reach,0,.45));
    this.blendJumpArm('Left');
    // The secondary palm can steer the shaft a limited amount. The main
    // hand never loses its grip, even during transition back to locomotion.
    const secondPalm=this.palm(secondary.hand);
    const between=secondPalm.clone().sub(primaryPalm);
    const separation=between.length();
    let shaft=direction.clone();
    if(separation>1e-5){
      const actual=between.clone().normalize();
      const correction=quat().setFromUnitVectors(direction,actual);
      const blend=Math.min(1,(.48+.06*this.armLift)/Math.max(.001,correction.angleTo(quat())))*gripWeight*(1-planting*.93)*smooth(separation,.04,.08)*(1-smooth(separation,.43,.52));
      shaft.applyQuaternion(quat().slerp(correction,blend)).normalize();
    }
    // Head clearance on the actual transformed shaft segment. Only the
    // prop changes orientation; neither wrist is forced to compensate.
    // During the strike the existing soil-target constraint takes priority.
    if(this.head&&windup>0){
      const head=this.head.getWorldPosition(vec());
      const relative=head.sub(primaryPalm);
      const along=THREE.MathUtils.clamp(relative.dot(shaft),-primaryOffset,1.15-primaryOffset);
      const clearance=relative.clone().addScaledVector(shaft,-along).length();
      const need=(1-smooth(clearance,.075,this.jumpTracks.length ? .205 : .16))*windup;
      const outward=vec().set(side,0,0).applyQuaternion(rootQ);
      // Prevent secondary-palm steering from bringing the shaft back
      // through the face. Smooth strength avoids another pose snap.
      shaft.addScaledVector(outward,.60*need).normalize();
    }
    // Re-orient the same rigid tool around its hand socket.
    const orientation=quat().setFromUnitVectors(direction,shaft).multiply(preferred);
    this.tool.quaternion.copy(rootQ.clone().invert().multiply(orientation));
    this.tool.position.copy(this.root.worldToLocal(primaryPalm.clone()))
      .sub(vec().set(0,primaryOffset,0).applyQuaternion(this.tool.quaternion));
    const offset=THREE.MathUtils.clamp(between.dot(shaft),.04,Math.min(.42,1.12-primaryOffset));
    this.tool.userData.hoeGrip=[primaryOffset+offset,primaryOffset];
    const socket=primaryPalm.clone().addScaledVector(shaft,offset);
    // Close the remaining gap after the rigid shaft settles. Rotate at the
    // elbow and shoulder while preserving wrist rotation and bone lengths.
    if(this.jumpTracks.length&&gripWeight>0&&secondary.upper.parent){
      const joint=secondary.upper,origin=joint.getWorldPosition(vec());
      const elbow=secondary.fore.getWorldPosition(vec());
      const upper=elbow.clone().sub(origin),lower=secondPalm.clone().sub(elbow);
      const axis=vec().crossVectors(upper,lower);
      if(axis.lengthSq()>1e-8){
        const cosine=(socket.distanceToSquared(origin)-upper.lengthSq()-lower.lengthSq())/(2*upper.length()*lower.length());
        const flex=Math.acos(THREE.MathUtils.clamp(cosine,-1,1))-upper.angleTo(lower);
        const localAxis=axis.normalize().applyQuaternion(joint.getWorldQuaternion(quat()).invert());
        secondary.fore.quaternion.premultiply(quat().setFromAxisAngle(localAxis,gripWeight*THREE.MathUtils.clamp(flex,-.20,.20)));
        secondPalm.copy(this.palm(secondary.hand));
      }
      const correction=quat().setFromUnitVectors(secondPalm.clone().sub(origin).normalize(),socket.clone().sub(origin).normalize());
      const parent=joint.parent!.getWorldQuaternion(quat());
      const amount=gripWeight*Math.min(1,.19/Math.max(.001,correction.angleTo(quat())));
      joint.quaternion.premultiply(parent.clone().invert().multiply(quat().slerp(correction,amount)).multiply(parent));
      secondPalm.copy(this.palm(secondary.hand));
    }
    const secondaryError=secondPalm.distanceTo(socket);
    this.tool.userData.hoeSecondaryContact=secondaryError<.035&&gripWeight>.95;
    this.tool.userData.hoePrimarySocketError=this.palm(primary.hand).distanceTo(this.tool.localToWorld(vec().set(0,primaryOffset,0)));
    this.tool.userData.hoeBlade=this.root.worldToLocal(this.tool.localToWorld(this.cuttingEdge.clone())).toArray();
    this.tool.userData.hoeGround=this.ground;
    this.tool.userData.hoePalmErrors=[secondaryError,this.tool.userData.hoePrimarySocketError];
    const localPalm=this.root.worldToLocal(primaryPalm.clone());
    const localSecond=this.root.worldToLocal(secondPalm.clone());
    const localPrimaryElbow=this.root.worldToLocal(primary.fore.getWorldPosition(vec()));
    const localSecondaryElbow=this.root.worldToLocal(secondary.fore.getWorldPosition(vec()));
    const headRelative=this.head?.getWorldPosition(vec()).sub(primaryPalm);
    const headAlong=headRelative?THREE.MathUtils.clamp(headRelative.dot(shaft),-primaryOffset,1.15-primaryOffset):0;
    this.tool.userData.hoeClearance={
      windup,side,primaryPalm:localPalm.toArray(),secondaryPalm:localSecond.toArray(),
      primaryElbow:localPrimaryElbow.toArray(),secondaryElbow:localSecondaryElbow.toArray(),
      headShaft:headRelative?headRelative.addScaledVector(shaft,-headAlong).length():null,
      bladeSide:side*(this.tool.userData.hoeBlade[0]-localPalm.x)
    };
  }

  private soilCrumbs(blade?:THREE.Vector3) {
    if(this.soilEmitted)return;
    const values=this.tool.userData.hoeBlade as number[]|undefined;
    if(!blade&&!values)return;
    const world=this.root.localToWorld(blade?.clone()??new THREE.Vector3().fromArray(values!));
    // Use the actual terrain under the edge, not the selected farm target.
    // Legacy unit tests without a sampler retain the local soil plane.
    const ground=this.soilHeight?this.soilHeight(world.x,world.z):this.root.position.y+this.ground;
    if(ground===undefined||!Number.isFinite(ground)){this.soilPrevious=undefined;return;}
    const current={point:world,ground,gap:world.y-ground};
    const prior=this.tool.userData.hoeVfxMinGap;
    this.tool.userData.hoeVfxMinGap=prior===null||prior===undefined?current.gap:Math.min(prior,current.gap);
    const hit=soilContact(this.soilPrevious,current);
    this.soilPrevious=current;
    if(!hit)return;
    this.soilEmitted=true;this.impactVfx.emit(hit);
    this.tool.userData.hoeVfxContact={point:hit.toArray(),gap:current.gap,source:'descending-blade'};
  }

  /** Authored motion controls every mapped joint. Only the existing prop is
   * fitted to the palms and the selected soil contact; no procedural IK or
   * old jump pose is layered onto the imported animation. */
  private updateUploaded(dt:number) {
    const motion=this.uploadedMotion!;
    this.strikeClock=Math.min(UPLOADED_HOE_DURATION,this.strikeClock+Math.max(0,dt));
    const time=this.strikeClock;
    if(time>=UPLOADED_HOE_DURATION){
      this.tool.visible=false;return;
    }
    const weight=motion.apply(time,b=>this.remember(b),b=>{if(!this.positions.has(b))this.positions.set(b,b.position.clone())});
    const primary=this.arms.find(a=>a.hand.name==='mixamorigRightHand');
    const secondary=this.arms.find(a=>a.hand.name==='mixamorigLeftHand');
    if(primary){
      const p=this.root.worldToLocal(this.palm(primary.hand));
      const q=secondary?this.root.worldToLocal(this.palm(secondary.hand)):p.clone().add(vec().set(0,-.1,-.1));
      const along=p.clone().sub(q);
      if(along.lengthSq()<1e-6)along.set(0,1,0);
      const normal=along.normalize();
      const preferred=quat().setFromUnitVectors(vec().set(0,1,0),normal);
      const target=vec().set(-.035,this.ground+.025,this.distance),toTarget=target.clone().sub(p);
      const planting=smooth(time,1.15,UPLOADED_HOE_IMPACT)*(1-smooth(time,1.82,2.24));
      const grip=THREE.MathUtils.lerp(.42,THREE.MathUtils.clamp(this.cuttingEdge.y-Math.sqrt(Math.max(0,toTarget.lengthSq()-this.cuttingEdge.z*this.cuttingEdge.z)),.18,1.02),planting);
      const edge=this.cuttingEdge.clone().sub(vec().set(0,grip,0));
      const contact=toTarget.lengthSq()>1e-6?quat().setFromUnitVectors(edge.normalize(),toTarget.normalize()):preferred;
      this.tool.quaternion.copy(preferred).slerp(contact,planting);
      this.tool.position.copy(p).sub(vec().set(0,grip,0).applyQuaternion(this.tool.quaternion));
      this.tool.userData.hoeBlade=this.cuttingEdge.clone().applyQuaternion(this.tool.quaternion).add(this.tool.position).toArray();
      this.tool.userData.hoeGrip=[grip,Math.max(.04,grip-p.distanceTo(q))];
    }
    this.elapsed=HOE_TIMING.impact+time-UPLOADED_HOE_IMPACT;
    this.tool.userData.hoePhase=time<1.15?'windup':time<UPLOADED_HOE_IMPACT?'strike':time<1.82?'contact':time<2.24?'pull':'recover';
    this.tool.userData.hoeAnimationSource=UPLOADED_HOE_SOURCE;
    this.tool.userData.hoeAnimationTime=time;
    this.tool.userData.hoeAnimationDuration=UPLOADED_HOE_DURATION;
    this.tool.userData.hoeAnimationTracks=motion.count;
    this.tool.userData.hoeWeight=weight;
    if(time>=UPLOADED_HOE_IMPACT&&this.onImpact){const strike=this.onImpact;this.onImpact=undefined;strike();}
    this.soilCrumbs();
  }

  private updateNative(dt:number){
    const motion=this.nativeHoe!;
    const target=vec().set(-.035,this.ground+.018,this.distance);
    const {count,step}=nativeHoeSubsteps(dt);
    let time=0;
    for(let i=0;i<count;i++){
      time=motion.update(step);
      const blade=motion.placeTool(this.tool);
      this.soilCrumbs(blade);
      const gap=blade.y-target.y;
      const audit=this.tool.userData.hoeAudit;
      audit.samples++;
      audit.maxPalmError=Math.max(audit.maxPalmError,...(this.tool.userData.hoePalmErrors as number[]));
      audit.maxGripDrift=Math.max(audit.maxGripDrift,this.tool.userData.hoeGripDrift);
      const recordPhase=(phase:string)=>{if(!audit.phases.includes(phase))audit.phases.push(phase)};
      recordPhase(time<motion.contactTime-.25?'windup':this.nativeImpactTime===undefined?'strike':time<this.nativeImpactTime+.3?'contact':'recover');
      if(this.nativeImpactTime===undefined){
        const mode=nativeHoeImpactMode(time,motion.contactTime,blade,target,this.nativePreviousGap)
          ??(time>=motion.clip.duration?'timed-fallback':undefined);
        if(mode){
          this.nativeImpactTime=time;this.tool.userData.hoeImpactMode=mode;
          this.tool.userData.hoeImpactGap=gap;
          this.tool.userData.hoeImpactRecord={mode,time,blade:blade.toArray(),target:target.toArray(),gap,
            horizontal:Math.hypot(blade.x-target.x,blade.z-target.z),previousGap:this.nativePreviousGap??null,
            errors:[...this.tool.userData.hoePalmErrors],gripDrift:this.tool.userData.hoeGripDrift};
          recordPhase('contact');
          if(this.onImpact){const strike=this.onImpact;this.onImpact=undefined;strike();}
        }
      }
      this.nativePreviousGap=gap;
    }
    // During the visual model handover, carry the SAME prop continuously
    // between the visible locomotion palm and the authored action palms.
    // Contact measurements above always use the actual action pose.
    if(motion.transitionWeight<1&&this.carryingHand){
      const palm=this.root.worldToLocal(this.palm(this.carryingHand));
      placeCarriedHoe(this.carry,palm,palm.x<0?-1:1);
      this.tool.position.lerpVectors(this.carry.position,this.tool.position,motion.transitionWeight);
      this.tool.quaternion.slerpQuaternions(this.carry.quaternion,this.tool.quaternion,motion.transitionWeight);
    }
    this.tool.userData.hoeAnimationSource=motion.model.userData.animationSource??'cangkul.fbx';
    this.tool.userData.hoeAnimationMode=motion.sharedRig?'shared-rig-direct':'native-mesh-native-rig';
    this.tool.userData.hoeTransitionWeight=motion.transitionWeight;
    this.tool.userData.hoeAnimationTime=time;
    this.tool.userData.hoeAnimationDuration=motion.clip.duration;
    this.tool.userData.hoeAnimationTracks=motion.clip.tracks.length;
    this.tool.userData.hoeCalibratedContact=motion.contactTime;
    this.tool.userData.hoeGroundGap=this.nativePreviousGap;
    this.tool.userData.hoePhase=time<motion.contactTime-.25?'windup':this.nativeImpactTime===undefined?'strike':time<(this.nativeImpactTime+.3)?'contact':'recover';
    this.elapsed=HOE_TIMING.impact+(this.nativeImpactTime===undefined?Math.min(-.001,time-motion.contactTime):time-this.nativeImpactTime);
    if(time>=motion.clip.duration){
      this.tool.userData.hoeAudit.finished=true;this.tool.visible=false;
      if(motion.beginRecovery()){
        this.root.userData.hoeRecovering=true;
        this.tool.userData.hoeRecovery={duration:motion.recoveryDuration,elapsed:0,samples:0,finished:false};
      }else motion.finish();
    }
  }

  update(dt: number) {
    this.impactVfx.update(dt);
    if(this.nativeHoe?.recovering){
      const done=this.nativeHoe.updateRecovery(dt),audit=this.tool.userData.hoeRecovery;
      audit.elapsed=this.nativeHoe.recoveryTime;audit.samples++;audit.finished=done;
      this.root.userData.hoeRecovering=!done;
      return;
    }
    if (!this.active) return;
    // Also safe when called without an animation mixer (tests, first frame).
    this.restore();
    if(this.nativeHoe){this.updateNative(dt);return;}
    if(this.uploadedMotion){this.updateUploaded(dt);return;}
    // Capture the exact contact boundary even if the render skips the hold.
    if(!this.jumpTracks.length&&this.strikeClock<HOE_TIMING.impact&&this.strikeClock+dt>HOE_TIMING.impact){
      const first=HOE_TIMING.impact-this.strikeClock;
      this.updateProcedural(first);
      if(this.active){this.restore();this.updateProcedural(dt-first);}
      return;
    }
    this.updateProcedural(dt);
  }

  private updateProcedural(dt:number){
    this.frameDt=dt;
    this.strikeClock+=dt;
    const jumping=this.jumpTracks.length>0;
    const flight=THREE.MathUtils.clamp(this.strikeClock-.21,0,STRIKE_FLIGHT);
    const remaining=STRIKE_FLIGHT-flight;
    const poseTime=flight/STRIKE_SPEED_SCALE,poseRemaining=remaining/STRIKE_SPEED_SCALE;
    // Begin winding up before the apex and strike as soon as the grip closes.
    const landed=this.strikeClock-(.21+STRIKE_FLIGHT);
    const catchTime=.035;
    this.armTime=jumpPoseTime(this.jumpDuration,poseTime,-1);
    // Leave takeoff untouched. Start the reach on the way up and carry
    // its momentum across the apex without pausing or gripping early.
    const prepare=smooth(flight,STRIKE_FLIGHT*.26,STRIKE_FLIGHT*.68);
    this.reach=jumping ? .52*prepare+.48*smooth(landed,-STRIKE_FLIGHT*.58,catchTime):1;
    this.support=jumping?smooth(landed,-.045,catchTime):1;
    const rise=smooth(flight,0,STRIKE_FLIGHT*.48);
    // Carry the downswing through descent, with contact just after touchdown.
    const down=smooth(landed,-STRIKE_FLIGHT*.52,catchTime);
    this.elapsed=!jumping||this.strikeClock<=.21?this.strikeClock:
      THREE.MathUtils.lerp(.21,HOE_TIMING.windup,rise)
      +(HOE_TIMING.impact-HOE_TIMING.windup)*down+Math.max(0,landed-catchTime);
    if(this.elapsed>=HOE_TIMING.impact && this.onImpact){
      const strike=this.onImpact;
      this.onImpact=undefined;
      strike();
    }
    if (this.elapsed >= HOE_TIMING.end) { this.tool.userData.hoeAudit.finished=true;this.tool.visible = false;  return; }
    const pose=sampleHoePose(this.elapsed,this.ground,this.distance,this.cuttingEdge);
    const root=this.root;
    const beat=sampleHoeBody(this.elapsed);
    const hop=jumping?0:hoeHop(this.elapsed);
    const load=smooth(this.elapsed,.04,.15)*(1-smooth(this.elapsed,.15,.24));
    const lift=(jumping?flight*(JUMP_UPWARD_SPEED*STRIKE_SPEED_SCALE-.5*JUMP_GRAVITY*flight):.34*hop)-.09*load;
    // Raise the hands during ascent, brace overhead, then lead the descent
    // with the elbows. Keep the support elbow target in the moving body frame.
    this.bodyLift=jumping?lift:0;
    this.armLift=jumping?smooth(poseTime,.015,.37)*(1-smooth(landed,-.04,catchTime+.12)):0;
    pose.angle-=.17*this.armLift;
    pose.y+=lift;
    const feet=this.plantedFeet;
    const rootQ=root.getWorldQuaternion(quat());
    // Lower the center of mass, then solve the legs to the original planted
    // foot targets. This keeps the visible feet from sinking with the hips.
    if(this.hips?.parent && feet.length===2){
      this.positions.set(this.hips,this.hips.position.clone());
      const p=root.worldToLocal(this.hips.getWorldPosition(vec()));
      p.y+=lift-pose.crouch;p.z+=beat.shift;p.x+=beat.lateral;
      this.hips.position.copy(this.hips.parent.worldToLocal(root.localToWorld(p)));
      this.turn(this.hips,pose.bend*.12,beat.pelvisYaw,beat.pelvisRoll);
      // Front foot stays planted; rear heel rolls around its toe, not the ankle.
      // Both targets are cached at action start rather than following idle drift.
      for(const {leg,target,rotation,toe} of feet){
        this.remember(leg.upper);this.remember(leg.fore);this.remember(leg.hand);
        const roll=leg.side===-1&&toe?beat.heel:0;
        const heelQ=quat().setFromAxisAngle(vec().set(1,0,0),roll);
        const localTarget=toe&&roll?target.clone().sub(toe).applyQuaternion(heelQ).add(toe):target.clone();
        localTarget.y+=hop*(leg.side===1?.43:.39);
        localTarget.z+=hop*leg.side*.09;
        const pole=localTarget.clone();
        pole.y+=.40;pole.z+=.65;pole.x+=leg.side*.07;
        grip(leg,root.localToWorld(localTarget),root.localToWorld(pole),pose.grip);
        const desired=rootQ.clone().multiply(heelQ).multiply(rotation);
        if(leg.hand.parent)leg.hand.quaternion.slerp(leg.hand.parent.getWorldQuaternion(quat()).invert().multiply(desired),pose.grip);
      }
    }
    // Fade back to planted feet before impact, without moving the plot,
    // camera target or collision capsule away from the selected tile.
    if(jumping&&flight>0&&remaining>0){
      const weight=smooth(poseTime,0,.11)*smooth(poseRemaining,0,.16);
      const t=jumpPoseTime(this.jumpDuration,poseTime,-1);
      for(const {bone,sampler} of this.jumpTracks){
        this.remember(bone);
        bone.quaternion.slerp(quat().fromArray(sampler.evaluate(t)),weight);
      }
    }
    // Distribute the bend, avoiding concentrated jacket deformation.
    this.turn(this.spine,pose.bend*.32,pose.twist*.34,-beat.pelvisRoll*.32);
    this.turn(this.chest,pose.bend*.29,pose.twist*.33);
    this.turn(this.upperChest,pose.bend*.24,pose.twist*.33);
    this.turn(this.neck,beat.neck*.42,-beat.pelvisYaw*.15);
    this.turn(this.head,beat.neck*.58-pose.bend*.20,-beat.pelvisYaw*.24);
    for(const {bone,side} of this.shoulders){
      this.turn(bone,beat.shoulder*(side===1?.82:.66),side*beat.shoulder*.18,side*beat.shoulder*.18+this.armLift*.13*Math.sign(this.root.worldToLocal(bone.getWorldPosition(vec())).x));
    }
    this.tool.rotation.set(pose.angle,0,0);
    this.tool.position.set(-.035,pose.y,pose.z);
    this.tool.userData.hoePhase=this.elapsed<HOE_TIMING.windup?'windup':
      this.elapsed<HOE_TIMING.impact?'strike':this.elapsed<=HOE_TIMING.hold?'contact':
      this.elapsed<HOE_TIMING.pull?'pull':'recover';
    this.tool.userData.hoeGrip=[this.primaryGrip+.17,this.primaryGrip];
    this.tool.userData.hoeReach=this.reach;
    this.tool.userData.hoeSupportWeight=this.support;
    this.tool.userData.hoeWeight=pose.grip;
    this.tool.userData.hoeBend=pose.bend;
    this.tool.userData.hoeElapsed=this.elapsed;
    this.handLedTool(pose,beat);
    this.tool.userData.hoeArmAudit=this.arms.map(arm=>{
      const a=arm.fore.getWorldPosition(vec()).sub(arm.upper.getWorldPosition(vec()));
      const b=arm.hand.getWorldPosition(vec()).sub(arm.fore.getWorldPosition(vec()));
      return {side:arm.side,upperLength:a.length(),foreLength:b.length(),flex:a.angleTo(b),
        wristDelta:arm.hand.quaternion.angleTo(this.joints.get(arm.hand)!),
        upperDelta:arm.upper.quaternion.angleTo(this.joints.get(arm.upper)!),
        foreDelta:arm.fore.quaternion.angleTo(this.joints.get(arm.fore)!),
        finite:[arm.upper,arm.fore,arm.hand].every(bone=>bone.quaternion.toArray().every(Number.isFinite))};
    });
    this.tool.userData.hoeBody=beat;
    this.tool.userData.hoeRigDeltas=Object.fromEntries([...this.joints].map(([bone,base])=>[bone.name,bone.quaternion.angleTo(base)]));
    const audit=this.tool.userData.hoeAudit;
    audit.samples++;
    const phase=this.tool.userData.hoePhase;
    if(!audit.phases.includes(phase))audit.phases.push(phase);
    if(phase==='contact'&&!this.tool.userData.hoeImpactRecord){
      const data=this.tool.userData;
      this.tool.userData.hoeImpactRecord={mode:'procedural',time:this.elapsed,phase,bend:data.hoeBend,
        blade:data.hoeBlade?.slice()??null,ground:data.hoeGround,errors:data.hoePalmErrors?.slice()??[],
        primarySocket:data.hoePrimarySocketError,secondaryContact:data.hoeSecondaryContact,body:{...data.hoeBody}};
    }
    this.soilCrumbs();
  }

  dispose() {
    this.restore();
    if(this.nativeHoe&&this.active)this.nativeHoe.finish();
    for (const part of this.tool.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]) {
      part.geometry.dispose();
      part.material.map?.dispose();
      part.material.dispose();
    }
    this.tool.removeFromParent();
    this.carry.removeFromParent();
    this.impactVfx.dispose();
  }
}
