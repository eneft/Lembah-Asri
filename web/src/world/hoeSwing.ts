import * as THREE from 'three';

const vec = () => new THREE.Vector3();
const quat = () => new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;
type Limb = { upper: THREE.Bone; fore: THREE.Bone; hand: THREE.Bone; side: number };
export const HOE_TIMING = Object.freeze({ windup: .48, impact: .73, hold: .89, pull: 1.13, end: 1.48 });
// Lower cutting edge of the existing angled hoe blade, in tool space.
export const HOE_EDGE = new THREE.Vector3(0,.90,.21);
type Pose = { angle:number; y:number; z:number; bend:number; crouch:number; twist:number; grip:number };

function blend(a:Pose,b:Pose,u:number):Pose {
  return {angle:THREE.MathUtils.lerp(a.angle,b.angle,u),y:THREE.MathUtils.lerp(a.y,b.y,u),
    z:THREE.MathUtils.lerp(a.z,b.z,u),bend:THREE.MathUtils.lerp(a.bend,b.bend,u),
    crouch:THREE.MathUtils.lerp(a.crouch,b.crouch,u),twist:THREE.MathUtils.lerp(a.twist,b.twist,u),
    grip:THREE.MathUtils.lerp(a.grip,b.grip,u)};
}

/** Explicit pose phases. Anchor the blade edge, not the center of the handle,
 * at ground contact. Windup is slower than the gravity-assisted downswing. */
export function sampleHoePose(time:number,ground:number,distance=.82):Pose {
  const angle=2.10;
  const edge=HOE_EDGE.clone().applyAxisAngle(vec().set(1,0,0),angle);
  const impact:Pose={angle,y:ground+.018-edge.y,z:distance-edge.z,bend:.36,crouch:.065,twist:0,grip:1};
  const ready:Pose={angle:1.03,y:.91,z:.19,bend:.08,crouch:.018,twist:0,grip:1};
  const raised:Pose={angle:-.68,y:1.12,z:.25,bend:-.055,crouch:.028,twist:-.12,grip:1};
  const pullAngle=2.34;
  const pullEdge=HOE_EDGE.clone().applyAxisAngle(vec().set(1,0,0),pullAngle);
  const pull:Pose={angle:pullAngle,y:ground+.11-pullEdge.y,z:distance-.16-pullEdge.z,bend:.26,crouch:.045,twist:.04,grip:1};
  const keys: Array<[number,Pose]> = [
    [0,{...ready,grip:0}], [.13,ready], [HOE_TIMING.windup,raised],
    [HOE_TIMING.impact,impact], [HOE_TIMING.hold,impact], [HOE_TIMING.pull,pull],
    [1.34,ready], [HOE_TIMING.end,{...ready,bend:0,crouch:0,grip:0}]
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

export class HoeSwing {
  private readonly tool = new THREE.Group();
  private readonly joints = new Map<THREE.Bone, THREE.Quaternion>();
  private readonly positions = new Map<THREE.Bone, THREE.Vector3>();
  private readonly arms: Limb[] = [];
  private readonly legs: Limb[] = [];
  private readonly spine?: THREE.Bone;
  private readonly chest?: THREE.Bone;
  private readonly hips?: THREE.Bone;
  private readonly head?: THREE.Bone;
  private readonly root: THREE.Group;
  private elapsed = 0;
  private ground = 0;
  private distance = .82;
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
    for (const [name, side] of [['Left',1], ['Right',-1]] as const) {
      const upper = bone(name+'Arm'), fore = bone(name+'ForeArm'), hand = bone(name+'Hand');
      if (upper && fore && hand) this.arms.push({upper,fore,hand,side});
      const thigh=bone(name+'UpLeg'), shin=bone(name+'Leg'), foot=bone(name+'Foot');
      if(thigh&&shin&&foot)this.legs.push({upper:thigh,fore:shin,hand:foot,side});
    }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.018,.023,.91,10),
      new THREE.MeshBasicMaterial({color:0x976737}));
    handle.position.y = .455;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.19,.037,.23),
      new THREE.MeshBasicMaterial({color:0x596365}));
    blade.position.set(0,.89,.095);
    blade.rotation.x = -.23;
    this.tool.name = 'Cangkul';
    this.tool.visible = false;
    this.tool.add(handle,blade);
    root.add(this.tool);
  }

  start(groundOffset: number,distance=.82) {
    this.elapsed = 0;
    this.ground = groundOffset;
    this.distance = THREE.MathUtils.clamp(distance,.62,.95);
    this.tool.visible = true;
    this.update(0);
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

  private turn(joint:THREE.Bone|undefined,x:number,y=0) {
    if(!joint?.parent)return;
    this.remember(joint);
    const inverse=joint.parent.getWorldQuaternion(quat()).invert();
    const rootRotation=this.root.getWorldQuaternion(quat());
    const axisX=vec().set(1,0,0).applyQuaternion(rootRotation).applyQuaternion(inverse);
    const axisY=vec().set(0,1,0).applyQuaternion(rootRotation).applyQuaternion(inverse);
    joint.quaternion.premultiply(quat().setFromAxisAngle(axisY,y))
      .premultiply(quat().setFromAxisAngle(axisX,x));
  }

  update(dt: number) {
    if (!this.active) return;
    // Also safe when called without an animation mixer (tests, first frame).
    this.restore();
    this.elapsed += dt;
    if (this.elapsed >= HOE_TIMING.end) { this.tool.visible = false; return; }
    const pose=sampleHoePose(this.elapsed,this.ground,this.distance);
    const root=this.root;
    const feet=this.legs.map(leg=>({leg,target:leg.hand.getWorldPosition(vec()),
      rotation:leg.hand.getWorldQuaternion(quat())}));
    // Lower the center of mass, then solve the legs to the original planted
    // foot targets. This keeps the visible feet from sinking with the hips.
    if(this.hips?.parent && feet.length===2){
      this.positions.set(this.hips,this.hips.position.clone());
      const p=root.worldToLocal(this.hips.getWorldPosition(vec()));
      p.y-=pose.crouch;p.z-=pose.crouch*.42;
      this.hips.position.copy(this.hips.parent.worldToLocal(root.localToWorld(p)));
      for(const {leg,target,rotation} of feet){
        this.remember(leg.upper);this.remember(leg.fore);this.remember(leg.hand);
        const pole=root.worldToLocal(target.clone());
        pole.y+=.40;pole.z+=.65;pole.x+=leg.side*.07;
        grip(leg,target,root.localToWorld(pole),1);
        if(leg.hand.parent)leg.hand.quaternion.copy(leg.hand.parent.getWorldQuaternion(quat()).invert().multiply(rotation));
      }
    }
    this.turn(this.spine,pose.bend*.70,pose.twist*.65);
    this.turn(this.chest,pose.bend*.30,pose.twist*.35);
    this.turn(this.head,-pose.bend*.40);
    this.tool.rotation.set(pose.angle,0,0);
    this.tool.position.set(-.035,pose.y,pose.z);
    this.tool.userData.hoePhase=this.elapsed<HOE_TIMING.windup?'windup':
      this.elapsed<HOE_TIMING.impact?'strike':this.elapsed<=HOE_TIMING.hold?'contact':
      this.elapsed<HOE_TIMING.pull?'pull':'recover';
    for (const arm of this.arms) {
      this.remember(arm.upper);this.remember(arm.fore);
      const target = this.tool.localToWorld(vec().set(0,arm.side===1?.29:.055,0));
      grip(arm,target,root.localToWorld(vec().set(arm.side*.55,.80,.03)),pose.grip);
    }
  }

  dispose() {
    this.restore();
    for (const part of this.tool.children as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>[]) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.tool.removeFromParent();
  }
}
