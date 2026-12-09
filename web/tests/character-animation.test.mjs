import test from 'node:test';
import assert from 'node:assert/strict';
import {
  removeBakedHipTravel,
  isPlayerGrounded,
  jumpMayFinish,
  jumpPoseTime,
  JUMP_LANDING_SECONDS,
  JUMP_FLIGHT_SECONDS,
  JUMP_UPWARD_SPEED,
  JUMP_GRAVITY_SCALE,
  JUMP_GRAVITY,
  WORLD_GRAVITY,
  steerAirVelocity,
  followJumpCameraHeight,
  resolveLocomotion
} from '../src/world/characterAnimation.ts';

function sampleClip(values, name = 'mixamorigHips.position') {
  return {
    tracks: [{
      name,
      times: new Float32Array([0, 0.25, 0.5, 0.75, 1]),
      values: new Float32Array(values.flat())
    }]
  };
}

test('walking clears forward displacement without deleting hip sway or Y bob', () => {
  const clip = sampleClip([
    [2, 68, 1], [2.3, 65, 31.1], [2.5, 68.5, 61.3],
    [2.2, 64, 91.2], [2, 68, 121]
  ]);
  removeBakedHipTravel(clip, 'walk');
  const v = clip.tracks[0].values;
  assert.ok(Math.abs(v[14] - v[2]) < 0.001, 'loop Z should close');
  assert.ok(Math.abs(v[12] - v[0]) < 0.001, 'loop X should close');
  assert.ok(Math.abs(v[5] - 1.1) < 0.001, 'subtle forward sway remains');
  assert.ok(Math.abs(v[3] - 2.3) < 0.001, 'lateral sway remains');
  assert.equal(v[4], 65, 'vertical step bob remains');
});

test('running also closes each baked travel loop', () => {
  const clip = sampleClip([
    [0, 63, 1.2], [0, 68, 55], [0, 62, 108],
    [0, 67, 164], [0, 63, 217.2]
  ]);
  removeBakedHipTravel(clip, 'run');
  assert.ok(Math.abs(clip.tracks[0].values[14] - 1.2) < 0.0001);
  assert.equal(clip.tracks[0].values[4], 68);
});

test('jump uses physical vertical arc, never double-adds the FBX hip jump', () => {
  const clip = sampleClip([
    [-0.05, 57.8, 1.2], [0.2, 106, 69],
    [-3, 109, 138], [-1, 60, 207], [-0.05, 57.8, 272.7]
  ]);
  const unrelated = {
    name: 'mixamorigHead.position',
    times: new Float32Array([0, 1]),
    values: new Float32Array([1, 2, 3, 4, 5, 6])
  };
  clip.tracks.push(unrelated);
  removeBakedHipTravel(clip, 'jump');
  const v = clip.tracks[0].values;
  assert.ok(Math.abs(v[14] - v[2]) < 0.0001);
  const hipOffsets = [];
  for (let i = 1; i < v.length; i += 3) {
    hipOffsets.push(v[i] - v[1]);
    assert.ok(Math.abs(v[i] - v[1]) <= 6.01, 'large baked jump removed but small squat remains');
  }
  assert.ok(hipOffsets.some(offset => Math.abs(offset) > 0.1),
    'jump keeps the original subtle vertical compression instead of a rigid hip');
  const first = [...v];
  removeBakedHipTravel(clip, 'jump');
  assert.deepEqual([...v], first, 'jump root correction must be idempotent');
  assert.deepEqual([...unrelated.values], [1, 2, 3, 4, 5, 6]);
});

test('root-motion correction is stable if applied twice', () => {
  const clip = sampleClip([
    [0, 60, 0], [1, 63, 30], [2, 59, 60], [1, 62, 90], [0, 60, 120]
  ]);
  removeBakedHipTravel(clip, 'walk');
  const once = [...clip.tracks[0].values];
  removeBakedHipTravel(clip, 'walk');
  for (let i = 0; i < once.length; i++) {
    assert.ok(Math.abs(clip.tracks[0].values[i] - once[i]) < 0.00001);
  }
});

test('grounded detection matches Rapier capsule and rejects rising/falling', () => {
  assert.equal(isPlayerGrounded(0.84, 0), true);
  assert.equal(isPlayerGrounded(0.90, 0.1), true);
  assert.equal(isPlayerGrounded(0.84, 5.2), false);
  assert.equal(isPlayerGrounded(0.90, -3), false);
  assert.equal(isPlayerGrounded(1.42, 0), false);
});

test('jump only releases after physical contact and a short landing recovery', () => {
  assert.equal(jumpMayFinish(false, true, .15), false);
  assert.equal(jumpMayFinish(true, false, .15), false);
  assert.equal(jumpMayFinish(true, true, .07), false);
  assert.equal(jumpMayFinish(true, true, JUMP_LANDING_SECONDS), true);
  assert.equal(jumpMayFinish(true, true), false, 'missing contact timer cannot end jump');
});

test('Jump FBX phase follows the physical arc and reserves landing keys', () => {
  const duration = 1.933; // original Jump Over duration, but accepts any clip
  assert.equal(jumpPoseTime(duration, 0, -1), 0);
  const midair=jumpPoseTime(duration, JUMP_FLIGHT_SECONDS / 2, -1);
  assert.ok(Math.abs(midair - duration * .39) < 1e-5);
  assert.ok(Math.abs(jumpPoseTime(duration, JUMP_FLIGHT_SECONDS * 3, -1) - duration * .78) < 1e-5,
    'even a long fall must not advance to landing poses');
  assert.ok(Math.abs(jumpPoseTime(duration, .65, JUMP_LANDING_SECONDS / 2) - duration * .89) < 1e-5,
    'early stair landing reaches recovery phase only at real contact');
  assert.equal(jumpPoseTime(duration, .65, JUMP_LANDING_SECONDS), duration);
  assert.equal(jumpPoseTime(0, 2, -1), 0);
});

test('in-air steering preserves takeoff momentum and is nearly frame-rate independent', () => {
  const first=steerAirVelocity(6,0,-6,0,1/60);
  assert.ok(first.x>5.7 && first.x<6 && first.z===0);
  const hold=steerAirVelocity(0,0,0,0,1/60);
  assert.deepEqual(hold,{x:0,z:0});
  const simulate=dt=>{
    let x=6,z=0;
    for(let elapsed=0;elapsed<.5-1e-7;elapsed+=dt) {
      ({x,z}=steerAirVelocity(x,z,-6,0,dt));
    }
    return {x,z};
  };
  const a=simulate(1/60),b=simulate(1/120);
  assert.ok(Math.abs(a.x-b.x)<.05);
  assert.ok(a.x>-6, 'movement does not reverse instantly on key press');
  assert.deepEqual(steerAirVelocity(0,0,3.5,0,0),{x:0,z:0});
});

test('camera follows walking heights but dampens jump bob above takeoff', () => {
  let y=0;
  for(let i=0;i<60;i++) y=followJumpCameraHeight(y,1.38,0,true,1/60);
  assert.ok(y>0.15 && y<.21, 'camera height caps at 20 cm despite a tall jump');
  for(let i=0;i<60;i++) y=followJumpCameraHeight(y,0,0,false,1/60);
  assert.ok(y<.002, 'camera returns smoothly to ground level');
  assert.ok(followJumpCameraHeight(0,2,0,true,0)===0);
});

test('jump has a snappy ~0.8s flight and preserves most of the previous clearance', () => {
  assert.equal(WORLD_GRAVITY, 9.81);
  assert.equal(JUMP_GRAVITY, WORLD_GRAVITY * JUMP_GRAVITY_SCALE);
  assert.ok(JUMP_FLIGHT_SECONDS > .79 && JUMP_FLIGHT_SECONDS < .82);
  const dt=1/60;
  let y=0,v=JUMP_UPWARD_SPEED,frame=0,peak=0,nearApexFrames=0;
  for(;frame<120;frame++){
    v-=JUMP_GRAVITY*dt;
    y+=v*dt;
    peak=Math.max(peak,y);
    if(Math.abs(v)<.5) nearApexFrames++;
    if(y<=0)break;
  }
  assert.ok(frame*dt>.75 && frame*dt<.85);
  assert.ok(peak>1.15 && peak<1.32, 'retain practical obstacle clearance');
  assert.ok(nearApexFrames<=4, 'no prolonged hover around the apex');
  assert.ok(JUMP_LANDING_SECONDS<=.10);
  assert.ok(jumpPoseTime(1.4,frame*dt,-1)<=1.4*.78+1e-5);
});

test('joystick motion uses walk by default and RUN toggle increases the same movement', () => {
  assert.deepEqual(resolveLocomotion(1, 0, false), {
    moving: true, speed: 3.5, motion: 'walk'
  });
  assert.deepEqual(resolveLocomotion(1, 0, true), {
    moving: true, speed: 6, motion: 'run'
  });
  assert.deepEqual(resolveLocomotion(0, 0, true), {
    moving: false, speed: 6, motion: 'idle'
  });
  assert.equal(resolveLocomotion(0.7, 0.7, true).motion, 'run');
});

test('switching to jump does not change selected horizontal speed or next landing gait', () => {
  const running = resolveLocomotion(1, 0.5, true);
  assert.equal(running.motion, 'run');
  assert.equal(running.speed, 6);
  // While Jump is playing, physics continues using the same locomotion input.
  assert.equal(jumpMayFinish(true, false, 0.7), false);
  assert.equal(resolveLocomotion(1, 0.5, true).speed, running.speed);
  // At touchdown and after brief recovery, next locomotion is still Running.
  assert.equal(jumpMayFinish(true, true, JUMP_LANDING_SECONDS), true);
  assert.equal(resolveLocomotion(1, 0.5, true).motion, 'run');
});


test('hoe builds momentum, plants its cutting edge at the actual ground height, then lifts and recovers', async()=>{
  const {sampleHoePose,HOE_TIMING,HOE_EDGE}=await import('../src/world/hoeSwing.ts');
  const THREE=await import('three');
  const at=(t,g,d)=>{const pose=sampleHoePose(t,g,d);
    const tip=HOE_EDGE.clone().applyAxisAngle(new THREE.Vector3(1,0,0),pose.angle);
    tip.y+=pose.y;tip.z+=pose.z;return {pose,tip};};
  for(const ground of [-.15,0,.18])for(const distance of [.62,.82,.95]){
    const high=at(HOE_TIMING.windup,ground,distance);
    const hit=at(HOE_TIMING.impact,ground,distance);
    const hold=at(HOE_TIMING.hold,ground,distance);
    const pull=at(HOE_TIMING.pull,ground,distance);
    assert.ok(high.tip.y>1.95,'blade must clear the 1.68 m character head during windup');
    assert.ok(Math.abs(hit.tip.y-ground-.018)<1e-6);
    assert.ok(Math.abs(hit.tip.z-distance)<1e-6);
    assert.ok(hit.tip.distanceTo(hold.tip)<1e-6);
    assert.ok(pull.tip.z<hit.tip.z && pull.tip.y>hit.tip.y);
    assert.ok(hit.pose.bend>=.6 && hit.pose.crouch>=.14 && hit.pose.bend>high.pose.bend && hit.pose.crouch>high.pose.crouch);
    assert.ok(HOE_TIMING.windup>HOE_TIMING.impact-HOE_TIMING.windup);
    assert.ok(HOE_TIMING.end>=1.3 && HOE_TIMING.end<=1.5 && HOE_TIMING.hold-HOE_TIMING.impact>=.14);
    for(let t=0;t<=HOE_TIMING.end;t+=.01)assert.ok(Object.values(at(t,ground,distance).pose).every(Number.isFinite));
  }
  assert.equal(sampleHoePose(HOE_TIMING.end,0).grip,0);
});

test('hoe restores the rig and releases movement lock after a complete swing',async()=>{
  const {HoeSwing,HOE_TIMING}=await import('../src/world/hoeSwing.ts');
  const THREE=await import('three');
  const root=new THREE.Group();
  const spine=new THREE.Bone();spine.name='mixamorigSpine';root.add(spine);
  const initial=spine.quaternion.clone();
  const hoe=new HoeSwing(root);hoe.start(0,.82);hoe.update(HOE_TIMING.impact);
  assert.equal(hoe.active,true);
  assert.ok(spine.quaternion.angleTo(initial)>.1);
  hoe.restore();assert.ok(spine.quaternion.angleTo(initial)<1e-6);
  hoe.update(HOE_TIMING.end);
  assert.equal(hoe.active,false);
  assert.ok(spine.quaternion.angleTo(initial)<1e-6);
  hoe.dispose();
});


test('hoe body transfers weight before strike and overlaps shoulder and neck follow-through',async()=>{
  const {sampleHoeBody,HOE_TIMING}=await import('../src/world/hoeSwing.ts');
  const back=sampleHoeBody(.39),drive=sampleHoeBody(.54),hit=sampleHoeBody(HOE_TIMING.impact);
  const follow=sampleHoeBody(.74),end=sampleHoeBody(HOE_TIMING.end);
  assert.ok(back.shift<-.05&&drive.shift>0&&hit.shift>.07,'rear-to-front weight transfer');
  assert.ok(back.pelvisYaw<0&&drive.pelvisYaw>0,'pelvis initiates downswing');
  assert.ok(follow.shoulder>hit.shoulder&&follow.neck>hit.neck,'overlapping follow-through');
  assert.ok(hit.heel>.2&&end.heel===0,'rear heel returns to floor');
  assert.ok(Object.values(end).every(n=>n===0),'all secondary channels recover');
});


test('arm IK shares a hinge plane, preserves authored segment lengths and avoids elbow lock',async()=>{
  const {solveAnatomicalArm}=await import('../src/world/hoeSwing.ts');
  const THREE=await import('three');
  const root=new THREE.Group(), upper=new THREE.Bone(), fore=new THREE.Bone(), hand=new THREE.Bone();
  root.add(upper);upper.add(fore);fore.add(hand);
  fore.position.set(.31,0,0);hand.position.set(.27,0,0);
  fore.rotation.z=.48;
  const initialUpper=upper.quaternion.clone(),initialFore=fore.quaternion.clone(),initialHand=hand.quaternion.clone();
  const normal=new THREE.Vector3(0,0,1);
  for(let i=0;i<=40;i++){
    upper.quaternion.copy(initialUpper);fore.quaternion.copy(initialFore);hand.quaternion.copy(initialHand);
    const angle=-.8+i*.04;
    const target=new THREE.Vector3(.44*Math.cos(angle),.44*Math.sin(angle),.08);
    solveAnatomicalArm(upper,fore,hand,target,new THREE.Vector3(.08,.3,-.1),1,normal);
    const a=fore.getWorldPosition(new THREE.Vector3()).sub(upper.getWorldPosition(new THREE.Vector3()));
    const b=hand.getWorldPosition(new THREE.Vector3()).sub(fore.getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.abs(a.length()-.31)<1e-6&&Math.abs(b.length()-.27)<1e-6);
    assert.ok(a.angleTo(b)>=.159&&a.angleTo(b)<=2.621);
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).distanceTo(target)<1e-5);
    assert.ok(hand.quaternion.angleTo(initialHand)<1e-6,'solver does not twist wrist or fingers');
    const delta=initialFore.clone().invert().multiply(fore.quaternion);
    assert.ok(Math.abs(delta.x)<1e-5&&Math.abs(delta.y)<1e-5,'forearm changes only about authored hinge');
    assert.deepEqual(fore.position.toArray(),[.31,0,0]);
    assert.deepEqual(hand.position.toArray(),[.27,0,0]);
  }
});


test('rig-safe swing limiter independently caps swing and axial twist',async()=>{
  const {limitArmSwing,HOE_ARM_LIMITS}=await import('../src/world/hoeSwing.ts');
  const THREE=await import('three');
  const axis=new THREE.Vector3(1,0,0),base=new THREE.Quaternion();
  for(let i=0;i<80;i++){
    const desired=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),Math.PI*i/79)
      .multiply(new THREE.Quaternion().setFromAxisAngle(axis,Math.PI));
    const result=limitArmSwing(base,desired,axis);
    const twist=new THREE.Quaternion(result.x,0,0,result.w).normalize();
    const swing=result.clone().multiply(twist.clone().invert());
    assert.ok(swing.angleTo(base)<=HOE_ARM_LIMITS.swing+1e-6);
    assert.ok(twist.angleTo(base)<=HOE_ARM_LIMITS.twist+1e-6);
    assert.ok(Math.abs(result.length()-1)<1e-6);
  }
});


test('real production FBX hoe pose preserves original rig and primary palm through the complete cycle',async()=>{
  const {HoeSwing,HOE_TIMING}=await import('../src/world/hoeSwing.ts');
  const THREE=await import('three');
  const {FBXLoader}=await import('three/examples/jsm/loaders/FBXLoader.js');
  const {readFile}=await import('node:fs/promises');
  // Same Node-only FBX loader approach as scripts/build-character-clips.mjs.
  const previousWindow=globalThis.window,previousLoad=THREE.TextureLoader.prototype.load;
  let model,jump;
  try{
    globalThis.window={URL};
    THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
    const raw=await readFile(new URL('../public/models/character/Jump.fbx',import.meta.url));
    jump=new FBXLoader().parse(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'').animations[0];
    const bytes=await readFile(new URL('../public/models/character/Idle.fbx',import.meta.url));
    model=new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  }finally{
    THREE.TextureLoader.prototype.load=previousLoad;
    if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
  }
  const box=new THREE.Box3().setFromObject(model),scale=1.68/Math.max(.001,box.max.y-box.min.y);
  model.scale.setScalar(scale);
  const root=new THREE.Group(),visual=new THREE.Group();
  visual.position.y=-box.min.y*scale;visual.add(model);root.add(visual);
  root.updateMatrixWorld(true);
  const mixer=new THREE.AnimationMixer(model),clip=model.animations[0];
  mixer.clipAction(clip).play();mixer.update(.5);
  const hoe=new HoeSwing(root),tool=root.getObjectByName('Cangkul');
  const snapshots=[];
  root.traverse(b=>{if(b.isBone&&/mixamorig(Left|Right)(Arm|ForeArm|Hand)/.test(b.name))
    snapshots.push({b,position:b.position.clone(),scale:b.scale.clone()});});
  assert.ok(snapshots.length>=6);
  for(const ground of [0,.15]){
    hoe.start(ground,.82,true);
    const data=[];
    let previousPose;let maxFrameDelta=0;
    for(let i=0;i<Math.ceil(HOE_TIMING.end*60)-1;i++){
      hoe.restore();mixer.update(1/60);
      for(const sample of snapshots){sample.position.copy(sample.b.position);sample.scale.copy(sample.b.scale);}
      hoe.update(1/60);
      if(!hoe.active)break;
      const currentPose=snapshots.map(({b})=>b.quaternion.clone());
      if(previousPose)maxFrameDelta=Math.max(maxFrameDelta,...currentPose.map((q,j)=>q.angleTo(previousPose[j])));
      previousPose=currentPose;
      const u=tool.userData;
      data.push({t:u.hoeElapsed,phase:u.hoePhase,errors:u.hoePalmErrors,blade:u.hoeBlade,
        grip:u.hoeWeight,ground:u.hoeGround,arms:u.hoeArmAudit,clearance:u.hoeClearance});
      assert.ok(u.hoePrimarySocketError<.002,'primary palm attachment must remain exact');
      assert.ok(u.hoeArmAudit.every(a=>a.finite&&a.upperDelta<=1.20&&a.foreDelta<=1.22&&a.wristDelta<.001));
      for(const {b,position,scale} of snapshots){
        // FBX animations can contain constant authored position channels;
        // compare translations/scales with the mixer pose after restoration.
        assert.ok(b.scale.distanceTo(scale)<1e-5);
        assert.ok(b.position.distanceTo(position)<.001);
      }
    }
    const working=data.filter(s=>s.grip>.99),contact=working.filter(s=>s.phase==='contact');
    const raised=data.filter(s=>s.clearance?.windup>.8&&s.grip>.99);
    const clearanceReport={frames:raised.length,minHeadShaft:Math.min(...raised.map(s=>s.clearance.headShaft)),
      maxOutwardBlade:Math.max(...raised.map(s=>s.clearance.bladeSide))};
    console.log('Right shoulder windup clearance',JSON.stringify(clearanceReport));
    assert.ok(raised.length>0&&clearanceReport.minHeadShaft>.055,'shaft must clear head joint in raised pose: '+JSON.stringify(clearanceReport));
    assert.ok(clearanceReport.maxOutwardBlade>.10,'blade must lift to right shoulder side');
    const report={ground,frames:data.length,maxFrameDelta,primary:Math.max(...data.map(s=>s.errors[1])),
      maxSecondary:Math.max(...working.map(s=>s.errors[0])),contactSecondary:Math.max(...contact.map(s=>s.errors[0])),
      contactBlade:Math.max(...contact.map(s=>Math.abs(s.blade[1]-ground-.018)))};
    console.log('Real FBX hand-led hoe audit',JSON.stringify(report));
    assert.ok(contact.length>0);
    assert.ok(maxFrameDelta<.38,'no abrupt arm quaternion jumps at 60Hz: '+JSON.stringify(report));
    assert.ok(report.contactBlade<.13,'actual blade must reach soil: '+JSON.stringify(report));
    assert.ok(report.contactSecondary<.09,'both palms must reach handle during contact: '+JSON.stringify(report));
    hoe.update(HOE_TIMING.end);hoe.restore();
  }
  hoe.dispose();
  const strike=new HoeSwing(root,jump),prop=root.getObjectByName('Cangkul');
  const leg=model.getObjectByName('mixamorigLeftUpLeg');
  const foot=model.getObjectByName('mixamorigLeftFoot');
  const y=()=>foot.getWorldPosition(new THREE.Vector3()).y;
  const base=y();
  let hits=0,peak=0,maxGap=0,clearance=Infinity;
  strike.start(0,.82,true,()=>hits++);
  for(let frame=1;frame<=140;frame++){
    strike.restore();mixer.update(1/60);strike.update(1/60);
    peak=Math.max(peak,y()-base);
    if(frame>=13&&frame<=79){
      const u=prop.userData;
      assert.ok(u.hoePrimarySocketError<.002);
      assert.ok(u.hoeArmAudit.every(a=>a.finite&&Number.isFinite(a.wristDelta)&&(frame<64||a.wristDelta<.001)));
      if(frame<=45){
        assert.equal(u.hoeSupportWeight,0);
        assert.ok(u.hoePalmErrors[0]>.12);
        assert.equal(hits,0);
      }
      if(frame>=64){
        assert.equal(u.hoeSupportWeight,1);
        maxGap=Math.max(maxGap,u.hoePalmErrors[0]);
      }
      clearance=Math.min(clearance,u.hoeClearance.headShaft);
    }
    if(frame>=13&&frame<=20){
      for(const name of ['LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand']){
        const bone=model.getObjectByName('mixamorig'+name);
        const track=jump.tracks.find(t=>t.name===bone.name+'.quaternion');
        const t=jumpPoseTime(jump.duration,(frame/60-.21),-1);
        assert.ok(bone.quaternion.angleTo(new THREE.Quaternion().fromArray(track.createInterpolant().evaluate(t)))<.002);
      }
    }
    // Apex is near frame 37. The free hand is already reaching
    // on ascent, while the right hand alone carries the hoe.
    if(frame===33){
      assert.ok(prop.userData.hoeReach>.10);
      assert.equal(prop.userData.hoeSupportWeight,0);
      assert.ok(prop.userData.hoePalmErrors[0]>.12);
    }
    if(frame===55){
      assert.ok(prop.userData.hoeReach>0&&prop.userData.hoeReach<1);
      assert.equal(hits,0);
    }
    if(frame===37){
      const track=jump.tracks.find(t=>t.name===leg.name+'.quaternion');
      const {jumpPoseTime}=await import('../src/world/characterAnimation.ts');
      const q=new THREE.Quaternion().fromArray(track.createInterpolant().evaluate(jumpPoseTime(jump.duration,(frame/60-.21),-1)));
      assert.ok(leg.quaternion.angleTo(q)<.002);
      assert.equal(hits,0);
    }
    if(frame===62){
      assert.equal(hits,0);
      assert.ok(Math.abs(y()-base)<.08);
    }
    if(frame===64){
      assert.equal(hits,1);
      assert.ok(Math.abs(y()-base)<.08);
      assert.ok(Math.abs(prop.userData.hoeBlade[1])<.13);
    }
  }
  console.log('Jump strike', {peak,maxGap,clearance});
  assert.ok(maxGap<.065&&clearance>.16);
  assert.ok(peak>1.15&&peak<1.75);
  assert.equal(hits,1);
  assert.equal(strike.active,false);
  strike.dispose();
});

test('hoe hop peaks during windup and commits one strike even across a slow frame',async()=>{
  const THREE=await import('three');
  const {HoeSwing,hoeHop,HOE_TIMING:t}=await import('../src/world/hoeSwing.ts');
  assert.equal(hoeHop(0),0);
  assert.ok(hoeHop(t.windup)>.98);
  assert.equal(hoeHop(t.impact),0);
  assert.equal(hoeHop(t.end),0);
  const hoe=new HoeSwing(new THREE.Group());
  let hits=0;
  hoe.start(0,.82,true,()=>hits++);
  hoe.update(t.impact-.01);
  assert.equal(hits,0);
  hoe.update(.18);
  assert.equal(hits,1);
  hoe.update(t.end);
  assert.equal(hits,1);
  hoe.dispose();
});

import {decodeHoeTracks,uploadedHoeHipDelta,UPLOADED_HOE_DURATION,UPLOADED_HOE_IMPACT} from '../src/world/uploadedHoeMotion.ts';
test('uploaded cangkul retains original timing, body and finger channels',()=>{
 const tracks=decodeHoeTracks();assert.equal(tracks.length,52);assert.equal(tracks.reduce((n,t)=>n+t.keys.length,0),777);assert.equal(UPLOADED_HOE_DURATION,82/30);assert.ok(UPLOADED_HOE_IMPACT>1.3&&UPLOADED_HOE_IMPACT<1.5);
 for(const t of tracks){assert.equal(t.keys[0].frame,0);assert.ok(t.keys.every((k,i)=>k.q.toArray().every(Number.isFinite)&&Math.abs(k.q.length()-1)<1e-6&&(!i||k.frame>t.keys[i-1].frame)));if(t.keys.length>1)assert.equal(t.keys.at(-1).frame,82);}
 assert.ok(uploadedHoeHipDelta(1.4).y<-30);assert.ok(uploadedHoeHipDelta(1.4).z>20);assert.ok(uploadedHoeHipDelta(0).length()<.01);assert.ok(uploadedHoeHipDelta(UPLOADED_HOE_DURATION).length()<2);
});

import {characterBindBounds,fitActionCharacter} from '../src/world/nativeHoeHeight.ts';
test('native hoe matches height without flattening the authored T-pose into arms-down reference bounds',async()=>{
 const THREE=await import('three');
 const actor=new THREE.Group();actor.position.set(12,3,-9);actor.rotation.y=.8;
 const reference=new THREE.Group(),source=new THREE.Group();
 const a=new THREE.SkinnedMesh(new THREE.BoxGeometry(52,168,47)),b=new THREE.SkinnedMesh(new THREE.BoxGeometry(145,190,57));
 reference.scale.setScalar(.01);reference.position.y=.84;reference.add(a);actor.add(reference);
 source.position.y=15;source.add(b);const original=source.position.clone(),originalScale=source.scale.clone(),vertices=b.geometry.attributes.position.array.slice();
 const fit=fitActionCharacter(actor,reference,source);
 assert.ok(Math.abs(fit.height-1.68)<1e-6);assert.ok(Math.abs(fit.fittedHeight-fit.height)<1e-6);
 assert.ok(Math.abs(fit.fittedFloor-fit.floor)<1e-6);assert.ok(Math.abs(fit.scale-1.68/190)<1e-8);
 assert.ok(fit.sourceSize.every((v,i)=>Math.abs(v*fit.scale-fit.fittedSize[i])<1e-6));
 assert.ok(fit.axisScale.every(v=>Math.abs(v-fit.scale)<1e-10));
 assert.ok(fit.fittedSize[0]>fit.targetSize[0]*2,'T-pose arm span must not be compressed to the idle mesh width');
 assert.deepEqual(source.position.toArray(),original.toArray());assert.deepEqual(source.scale.toArray(),originalScale.toArray());
 assert.deepEqual(b.geometry.attributes.position.array,vertices);assert.equal(source.parent,fit.wrapper);
 const bounds=characterBindBounds(source,actor);assert.ok(Math.abs(bounds.max.y-bounds.min.y-1.68)<1e-6);
});

import {isolateActorScene} from '../src/world/actorSceneIsolation.ts';
test('native actor FBX cannot inject its own lighting or camera into the game world',async()=>{
 const THREE=await import('three');
 const scene=new THREE.Scene(),actor=new THREE.Group(),model=new THREE.Group();
 const sun=new THREE.DirectionalLight(0xffffff,1.32);scene.add(sun,actor);actor.add(model);
 const imported=new THREE.PointLight(0xffffff,1000);imported.castShadow=true;imported.name='Light';model.add(imported);
 const camera=new THREE.PerspectiveCamera();camera.name='Camera';model.add(camera);
 const mesh=new THREE.SkinnedMesh(new THREE.BoxGeometry(1,2,1));model.add(mesh);
 const clip=new THREE.AnimationClip('original',2.7,[]);model.animations=[clip];
 assert.deepEqual(isolateActorScene(model),{lights:1,cameras:1});
 assert.equal(imported.visible,false);assert.equal(imported.intensity,0);assert.equal(imported.castShadow,false);
 assert.equal(camera.visible,false);assert.equal(model.getObjectByName('Light'),imported);assert.equal(model.animations[0],clip);
 assert.equal(mesh.visible,true);assert.equal(sun.intensity,1.32);assert.equal(sun.visible,true);
});


test('carry pose anchors shaft near its butt to palm, directs blade down/out and keeps tail away from neck',async()=>{
 const THREE=await import('three');
 const {placeCarriedHoe,HOE_CARRY_GRIP}=await import('../src/world/hoeSwing.ts');
 const {PAINTED_HOE_EDGE}=await import('../src/world/paintedHoe.ts');
 for(const side of [-1,1])for(const height of [.45,.65,.85]){
  const tool=new THREE.Group(),palm=new THREE.Vector3(side*.25,height,.04);
  placeCarriedHoe(tool,palm,side);
  const point=p=>p.applyQuaternion(tool.quaternion).add(tool.position);
  assert.ok(point(new THREE.Vector3(0,HOE_CARRY_GRIP,0)).distanceTo(palm)<1e-6);
  assert.ok(tool.position.y-palm.y<.04,'butt must stay near the hand, not neck');
  const blade=point(PAINTED_HOE_EDGE.clone());
  assert.ok(side*(blade.x-palm.x)>0,'blade must remain outside body');
  assert.ok(blade.y<palm.y&&blade.y>.01,'blade points down but clears floor');
  assert.ok(blade.z>palm.z,'blade is carried ahead, away from neck');
 }
});

test('native rigid hoe fits two palms inside handle and aims blade towards reachable strike',async()=>{
 const THREE=await import('three');
 const {fitNativeHoeGrip,nativeHoeImpactMode}=await import('../src/world/nativeHoeGrip.ts');
 const edge=new THREE.Vector3(0,.929,.303);
 for(const sign of [-1,1]){
  const p=new THREE.Vector3(.12,.65,.28),q=p.clone().add(new THREE.Vector3(0,sign*.24,0));
  const target=p.clone().add(new THREE.Vector3(0,-.48,.303));
  const fit=fitNativeHoeGrip(p,q,target,edge,sign);
  const point=y=>new THREE.Vector3(0,y,0).applyQuaternion(fit.quaternion).add(fit.position);
  assert.ok(point(fit.rightGrip).distanceTo(p)<1e-6);
  assert.ok(point(fit.leftGrip).distanceTo(q)<1e-6);
  assert.ok(fit.rightGrip>=.055-1e-8&&fit.leftGrip>=.055-1e-8);
  assert.ok(fit.rightGrip<=edge.y-.085+1e-8&&fit.leftGrip<=edge.y-.085+1e-8);
  assert.ok(fit.targetError<1e-6);
 }
 const target=new THREE.Vector3(0,.018,.82);
 // Supply all five parameters, including the actual soil target.
 const hit=(time,x,y,z,previousGap)=>nativeHoeImpactMode(time,1.36,target.clone().add(new THREE.Vector3(x,y,z)),target,previousGap);
 assert.equal(hit(1.1,0,0,0,0),undefined,'ignore early contact during windup');
 assert.equal(hit(1.36,.02,.01,0,.1),'contact','blade within soil tolerance');
 assert.equal(hit(1.36,0,-.1,0,.1),'contact','downward crossing between frames');
 assert.equal(hit(1.36,0,-.1,0,-.12),undefined,'already below ground is not a new crossing');
 assert.equal(hit(1.36,0,.4,0,.4),undefined,'air strike must not trigger early');
 assert.equal(hit(1.36,.5,-.01,0,.1),undefined,'strike outside target radius is not contact');
 assert.equal(hit(1.53,0,.4,0,.4),'timed-fallback','preserve gameplay but distinguish fallback');
 assert.equal(hit(1.53,.5,-.01,0,.1),'timed-fallback','off-target strike remains a fallback');
});
test('native visual handover restores materials and selects one shadow caster',async()=>{
 const THREE=await import('three');
 const {makeNativeHoeTransition}=await import('../src/world/nativeHoeGrip.ts');
 const idle=new THREE.Group(),action=new THREE.Group();
 const a=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial()),b=a.clone();b.material=a.material.clone();
 a.castShadow=b.castShadow=true;idle.add(a);action.add(b);
 const transition=makeNativeHoeTransition(idle,action);
 transition.set(.3);assert.equal(a.material.opacity,.7);assert.equal(b.material.opacity,.3);
 assert.equal(a.material.alphaHash,true);assert.equal(b.castShadow,false);
 transition.set(1);assert.equal(idle.visible,false);assert.equal(action.visible,true);
 assert.equal(b.material.alphaHash,false);assert.equal(b.material.opacity,1);
 transition.finish();assert.equal(idle.visible,true);assert.equal(action.visible,false);
 assert.equal(a.castShadow,true);assert.equal(a.material.alphaHash,false);assert.equal(a.material.opacity,1);
});

test('sample original native FBX palms through complete clip without changing tracks or bones',async()=>{
 const THREE=await import('three');
 const {FBXLoader}=await import('three/examples/jsm/loaders/FBXLoader.js');
 const {readFile}=await import('node:fs/promises');
 const {fitNativeHoeGrip,calibrateNativeHoe,nativeHoeSubsteps,nativeHoeImpactMode}=await import('../src/world/nativeHoeGrip.ts');
 const {PAINTED_HOE_EDGE}=await import('../src/world/paintedHoe.ts');
 const previousWindow=globalThis.window,previousLoad=THREE.TextureLoader.prototype.load;
 let locomotion,actionModel;
 try{
  globalThis.window={URL};THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
  async function load(path){
   const bytes=await readFile(new URL(path,import.meta.url));
   return new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  }
  locomotion=await load('../public/models/character/Idle.fbx');
  actionModel=await load('../src/world/hoeAssets/cangkul.fbx');
 }finally{
  THREE.TextureLoader.prototype.load=previousLoad;
  if(previousWindow===undefined)delete globalThis.window;else globalThis.window=previousWindow;
 }
 const actor=new THREE.Group(),box=new THREE.Box3().setFromObject(locomotion),scale=1.68/Math.max(.001,box.max.y-box.min.y);
 locomotion.scale.setScalar(scale);locomotion.position.y=-box.min.y*scale;actor.add(locomotion);
 fitActionCharacter(actor,locomotion,actionModel);
 const clip=actionModel.animations[0],tracks=clip.tracks.map(t=>({track:t,times:t.times.slice(),values:t.values.slice()}));
 const mixer=new THREE.AnimationMixer(actionModel),action=mixer.clipAction(clip);
 action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();
 const get=name=>actionModel.getObjectByName('mixamorig'+name)??actionModel.getObjectByName('mixamorig:'+name);
 const right=get('RightHand'),left=get('LeftHand');assert.ok(right&&left);
 const palmLocal=(hand,side)=>{const finger=get(side+'HandMiddle1');return finger?hand.worldToLocal(finger.getWorldPosition(new THREE.Vector3())).multiplyScalar(.65):new THREE.Vector3()};
 const rp=palmLocal(right,'Right'),lp=palmLocal(left,'Left'),target=new THREE.Vector3(-.035,.018,.82);
 const palms=()=>[actor.worldToLocal(right.localToWorld(rp.clone())),actor.worldToLocal(left.localToWorld(lp.clone()))];
 const sampleTimes=new Set();
 for(let i=0;i<=Math.ceil(clip.duration*60);i++)sampleTimes.add(Math.min(i/60,clip.duration));
 for(let time=1.10;time<=1.62+1e-6;time+=1/30)sampleTimes.add(time);
 const samples=[];
 for(const time of [...sampleTimes].sort((a,b)=>a-b)){
  action.time=time;mixer.update(0);actor.updateMatrixWorld(true);
  const [p,q]=palms();samples.push({time,p,q});
 }
 const {direction,contactTime:contact,grip,reservedSpan}=calibrateNativeHoe(samples,target,PAINTED_HOE_EDGE,1.36);
 assert.ok(Number.isFinite(grip)&&reservedSpan>0);
 let previous,maxSecondary=0,minGroundGap=Infinity,closestTarget=Infinity,maxSpan=0,maxGripDrift=0;
 let footMin=Infinity,footMax=-Infinity,minFinger=Infinity,maxFinger=0;
 const feet=['LeftFoot','RightFoot','LeftToeBase','RightToeBase'].map(get).filter(Boolean);
 const fingers=['LeftHandMiddle1','RightHandMiddle1','LeftHandIndex1','RightHandIndex1'].map(get).filter(Boolean);
 action.reset().play();
 for(let i=0;i<=Math.ceil(clip.duration*60);i++){
  const time=Math.min(i/60,clip.duration);
  action.time=time;mixer.update(0);actor.updateMatrixWorld(true);
  const [p,q]=palms();
  const planting=THREE.MathUtils.smoothstep(time,Math.max(0,contact-.40),contact)*(1-THREE.MathUtils.smoothstep(time,contact+.10,contact+.44));
  const fit=fitNativeHoeGrip(p,q,target,PAINTED_HOE_EDGE,direction,Math.max(.10,planting),previous,grip,reservedSpan);previous=fit.quaternion;
  const primary=new THREE.Vector3(0,fit.rightGrip,0).applyQuaternion(fit.quaternion).add(fit.position);
  assert.ok(primary.distanceTo(p)<1e-6);
  assert.ok(fit.blade.toArray().every(Number.isFinite));
  assert.ok(fit.leftGrip>=.055-1e-8&&fit.leftGrip<=PAINTED_HOE_EDGE.y-.085+1e-8);
  maxSecondary=Math.max(maxSecondary,fit.secondaryError);maxSpan=Math.max(maxSpan,fit.span);
  maxGripDrift=Math.max(maxGripDrift,Math.abs(fit.rightGrip-grip));
  if(Math.abs(time-contact)<.25){minGroundGap=Math.min(minGroundGap,Math.abs(fit.blade.y-target.y));closestTarget=Math.min(closestTarget,fit.targetError);}
  const footYs=feet.map(f=>actor.worldToLocal(f.getWorldPosition(new THREE.Vector3())).y);
  if(footYs.length){const low=Math.min(...footYs);footMin=Math.min(footMin,low);footMax=Math.max(footMax,low);}
  const axis=new THREE.Vector3(0,1,0).applyQuaternion(fit.quaternion);
  for(const finger of fingers){
   const rel=actor.worldToLocal(finger.getWorldPosition(new THREE.Vector3())).sub(fit.position);
   const radial=rel.clone().addScaledVector(axis,-rel.dot(axis)).length();
   minFinger=Math.min(minFinger,radial);maxFinger=Math.max(maxFinger,radial);
  }
 }
 assert.ok(maxGripDrift<.001,'right palm grip must not slide along shaft');
 assert.ok(maxSecondary<.002,'actual native palm span must fit rigid handle');
 assert.ok(closestTarget<.08,'locked grip must keep the calibrated strike reachable');
 // Examine loaded GPU weights without rewriting the source FBX or hiding
 // the loader warning. Foot/finger measurements are bone proxies, not mesh contact.
 let vertices=0,nonUnit=0,invalid=0,zero=0,weightsWithFour=0;
 actionModel.traverse(mesh=>{
  if(!mesh.isSkinnedMesh)return;
  const w=mesh.geometry.getAttribute('skinWeight'),j=mesh.geometry.getAttribute('skinIndex');
  if(!w||!j)return;
  for(let i=0;i<w.count;i++){
   vertices++;
   const weights=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)],indices=[j.getX(i),j.getY(i),j.getZ(i),j.getW(i)];
   const sum=weights.reduce((a,b)=>a+b,0);
   if(weights.some(v=>!Number.isFinite(v)||v<0)||indices.some((v,k)=>weights[k]>0&&(!Number.isInteger(v)||v<0||v>=mesh.skeleton.bones.length)))invalid++;
   if(sum<1e-8)zero++;
   if(Math.abs(sum-1)>1e-4)nonUnit++;
   if(weights.every(v=>v>0))weightsWithFour++;
  }
 });
 assert.ok(vertices>0&&invalid===0,'GPU skin attributes must be valid');
 // Exercise the same substep and roll logic at real 15/30/60 FPS.
 const fpsReports=[];
 for(const fps of [15,30,60]){
  action.reset().play();let time=0,prev,previousGap,impactMode,impactTime,drift=0;
  while(time<clip.duration-1e-9){
   const {count,step}=nativeHoeSubsteps(Math.min(1/fps,clip.duration-time));
   for(let i=0;i<count;i++){
    time=Math.min(clip.duration,time+step);action.time=time;mixer.update(0);actor.updateMatrixWorld(true);
    const [p,q]=palms();
    const planting=THREE.MathUtils.smoothstep(time,Math.max(0,contact-.40),contact)*(1-THREE.MathUtils.smoothstep(time,contact+.10,contact+.44));
    const fit=fitNativeHoeGrip(p,q,target,PAINTED_HOE_EDGE,direction,Math.max(.10,planting),prev,grip,reservedSpan);prev=fit.quaternion;
    drift=Math.max(drift,Math.abs(fit.rightGrip-grip));
    const gap=fit.blade.y-target.y;
    if(!impactMode){impactMode=nativeHoeImpactMode(time,contact,fit.blade,target,previousGap);if(impactMode)impactTime=time;}
    previousGap=gap;
   }
  }
  assert.ok(drift<.001);assert.ok(impactMode);
  fpsReports.push({fps,impactMode,impactTime,drift});
 }
 assert.ok(fpsReports.every(r=>r.impactMode===fpsReports[0].impactMode));
 assert.ok(Math.max(...fpsReports.map(r=>r.impactTime))-Math.min(...fpsReports.map(r=>r.impactTime))<=1/60+1e-6);
 console.log('Native hoe stable grip and skin audit',JSON.stringify({grip,reservedSpan,maxGripDrift,footBoneY:[footMin,footMax],fingerBoneRadial:[minFinger,maxFinger],skin:{vertices,invalid,nonUnit,zero,weightsWithFour},fpsReports}));
 assert.equal(clip.tracks.length,tracks.length);
 for(const x of tracks){assert.deepEqual(x.track.times,x.times);assert.deepEqual(x.track.values,x.values);}
 console.log('Native FBX rigid prop audit',JSON.stringify({duration:clip.duration,direction,calibratedContact:contact,maxSecondary,maxSpan,minGroundGap,closestTarget,maxGripDrift}));
});

test('procedural fallback retains exact impact evidence when render skips contact interval',async()=>{
 const THREE=await import('three');
 const {HoeSwing,HOE_TIMING}=await import('../src/world/hoeSwing.ts');
 const root=new THREE.Group();const hoe=new HoeSwing(root);
 let hits=0;
 hoe.start(0,.82,true,()=>hits++);
 hoe.update(.6326);hoe.update(.2);
 const tool=root.getObjectByName('Cangkul'),impact=tool.userData.hoeImpactRecord;
 assert.equal(hits,1);assert.equal(impact.mode,'procedural');
 assert.ok(Math.abs(impact.time-HOE_TIMING.impact)<1e-8);
 assert.ok(impact.bend>=.6);
 hoe.update(HOE_TIMING.end);
 assert.equal(hits,1);assert.equal(tool.userData.hoeAudit.finished,true);assert.equal(hoe.active,false);
 hoe.start(0,.82,true);
 assert.equal(tool.userData.hoeImpactRecord,null,'new action cannot reuse stale impact');
 hoe.dispose();
});

test('shared hoe prop is baked into deterministic actor-local keyframes and remains on the palms',async()=>{
 const THREE=await import('three');
 const {bakeSharedHoeTool}=await import('../src/world/nativeHoeGrip.ts');
 const samples=Array.from({length:361},(_,i)=>{
  const time=i/240,p=new THREE.Vector3(.1,.8+.2*Math.sin(time*4),.4),shaft=new THREE.Vector3(0,Math.cos(time),Math.sin(time));
  return {time,p,q:p.clone().addScaledVector(shaft,-.22)};
 });
 const edge=new THREE.Vector3(0,.929,.303),a=bakeSharedHoeTool(samples,edge,.825),b=bakeSharedHoeTool(samples,edge,.825);
 assert.equal(a.tracks.length,2);assert.equal(a.tracks[0].name,'Cangkul.position');assert.equal(a.tracks[1].name,'Cangkul.quaternion');
 assert.equal(a.tracks[0].times.length,361);assert.deepEqual(a.tracks[0].values,b.tracks[0].values);assert.deepEqual(a.tracks[1].values,b.tracks[1].values);
 for(let i=0;i<samples.length;i++){
  const pos=new THREE.Vector3().fromArray(a.tracks[0].values,i*3),q=new THREE.Quaternion().fromArray(a.tracks[1].values,i*4);
  const axis=new THREE.Vector3(0,1,0).applyQuaternion(q);
  assert.equal(a.grip,.10);
  assert.ok(pos.clone().addScaledVector(axis,a.grip).distanceTo(samples[i].q)<1e-6,'rear hand stays 10 cm from butt');
  assert.ok(pos.clone().addScaledVector(axis,a.grip+samples[i].p.distanceTo(samples[i].q)).distanceTo(samples[i].p)<1e-6,'forward hand stays on shaft');
  if(Math.abs(samples[i].time-a.anchorTime)<1e-6){
   assert.ok(axis.z>0,'shaft head points forward');
   assert.ok(new THREE.Vector3(0,0,1).applyQuaternion(q).y<0,'blade points down at strike');
  }
 }
});

test('hoe soil VFX only emits on descending ground contact and stays at the strike point',async()=>{
 const THREE=await import('three');
 const {soilContact,HoeImpactVfx,HOE_IMPACT_LIFE}=await import('../src/world/hoeImpactVfx.ts');
 const sample=(x,y,z,ground=0)=>({point:new THREE.Vector3(x,y,z),ground,gap:y-ground});
 assert.equal(soilContact(undefined,sample(0,0,0)),undefined);
 assert.equal(soilContact(sample(0,.8,0),sample(0,.3,0)),undefined,'air swing cannot emit');
 assert.equal(soilContact(sample(0,.02,0),sample(0,.09,0)),undefined,'upward motion cannot emit');
 assert.equal(soilContact(sample(0,.01,0),sample(0,.01,0)),undefined,'resting blade cannot emit');
 const contact=soilContact(sample(0,.2,0),sample(.2,-.1,.1));
 assert.ok(contact&&contact.y===.015&&contact.x>0&&contact.x<.2);
 const actor=new THREE.Group(),effect=new HoeImpactVfx(actor);
 assert.equal(effect.group.visible,false);
 effect.emit(contact);assert.equal(effect.group.visible,true);assert.equal(effect.crumbs.count,18);
 const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
 effect.crumbs.getMatrixAt(0,matrix);const before=actor.localToWorld(point.setFromMatrixPosition(matrix)).clone();
 actor.position.set(3,0,4);actor.rotation.y=1;effect.update(0);
 effect.crumbs.getMatrixAt(0,matrix);assert.ok(actor.localToWorld(point.setFromMatrixPosition(matrix)).distanceTo(before)<1e-6,'effect does not follow player');
 effect.update(.20);assert.equal(effect.group.visible,true);
 effect.update(HOE_IMPACT_LIFE);assert.equal(effect.group.visible,false);
 effect.dispose();assert.equal(effect.group.parent,null);
});

test('Hoeing recovery starts from the exact last pose and moves to the exact idle pose on one skeleton',async()=>{
 const THREE=await import('three');
 const {captureCharacterPose,createHoeRecoveryClip,HOE_RECOVERY_SECONDS}=await import('../src/world/hoeRecovery.ts');
 const actor=new THREE.Group(),bone=new THREE.Bone();bone.name='mixamorigSpine';actor.add(bone);
 bone.position.set(0,.75,.12);bone.rotation.x=.7;
 const from=captureCharacterPose(actor);
 bone.position.set(0,.9,0);bone.rotation.x=0;
 const idle=captureCharacterPose(actor);
 const clip=createHoeRecoveryClip(from,idle),mixer=new THREE.AnimationMixer(actor);
 const action=mixer.clipAction(clip).setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();mixer.update(0);
 const a=from.get(bone.uuid),b=idle.get(bone.uuid);
 assert.ok(bone.position.distanceTo(a.position)<1e-6);assert.ok(bone.quaternion.angleTo(a.quaternion)<.001);
 mixer.update(HOE_RECOVERY_SECONDS/2);
 assert.ok(bone.position.distanceTo(a.position)>.02&&bone.position.distanceTo(b.position)>.02);
 assert.ok(bone.quaternion.angleTo(a.quaternion)>.1&&bone.quaternion.angleTo(b.quaternion)>.1);
 mixer.update(HOE_RECOVERY_SECONDS/2+.0001);
 assert.ok(bone.position.distanceTo(b.position)<1e-6);assert.ok(bone.quaternion.angleTo(b.quaternion)<.001);
 assert.equal(clip.tracks.length,3);
});

test('relaxed Idle bakes shoulder elbow and wrist movement without changing authored non-arm tracks',async()=>{
 const THREE=await import('three');
 const {relaxIdleArms}=await import('../scripts/relax-idle-arms.mjs');
 const model=new THREE.Group(),hips=new THREE.Bone();hips.name='mixamorigHips';model.add(hips);
 const tracks=[new THREE.VectorKeyframeTrack(hips.name+'.position',[0,2],[0,0,0,0,0,0])];
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  let parent=hips;
  for(const [i,joint] of ['Shoulder','Arm','ForeArm','Hand'].entries()){
   const bone=new THREE.Bone();bone.name='mixamorig'+side+joint;
   bone.position.set(i===0?sign*.14:i===1?sign*.08:0,i===0?.8:i===1?-.02:-.24,0);
   parent.add(bone);parent=bone;
   tracks.push(new THREE.QuaternionKeyframeTrack(bone.name+'.quaternion',[0,2],[0,0,0,1,0,0,0,1]));
  }
 }
 const original=new THREE.AnimationClip('Idle',2,tracks),snapshot=JSON.stringify(THREE.AnimationClip.toJSON(original));
 const result=relaxIdleArms(model,original);
 assert.equal(result.duration,original.duration);assert.equal(result.tracks.length,9);
 assert.deepEqual(result.tracks[0].values,original.tracks[0].values);
 assert.equal(JSON.stringify(THREE.AnimationClip.toJSON(original)),snapshot);
 for(const track of result.tracks.slice(1)){
  const first=new THREE.Quaternion().fromArray(track.values),last=new THREE.Quaternion().fromArray(track.values,track.values.length-4);
  assert.ok(first.angleTo(last)<.001,'loop closes');
  let movement=0;
  for(let i=1;i<track.times.length;i++){
   const pose=new THREE.Quaternion().fromArray(track.values,i*4);
   const previous=new THREE.Quaternion().fromArray(track.values,(i-1)*4);
   assert.ok(pose.angleTo(previous)<.04,'smooth keyframes');
   movement=Math.max(movement,first.angleTo(pose));
  }
  assert.ok(movement>.003,'each shoulder arm and wrist participates');
 }
});

test('normal Idle corrects an already forward-reaching upper arm rather than increasing forward reach',async()=>{
 const THREE=await import('three');
 const {relaxIdleArms}=await import('../scripts/relax-idle-arms.mjs');
 const model=new THREE.Group(),hips=new THREE.Bone();hips.name='mixamorigHips';model.add(hips);
 const tracks=[];
 for(const [side,sign] of [['Left',1],['Right',-1]]){
  let parent=hips;
  for(const [i,joint] of ['Shoulder','Arm','ForeArm','Hand','HandMiddle1'].entries()){
   const bone=new THREE.Bone();bone.name='mixamorig'+side+joint;
   bone.position.set(i===0?sign*.16:i===1?sign*.08:0,i===0?.8:i===1?-.01:-.24,0);
   parent.add(bone);parent=bone;
   const pose=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),i===1?-.32:0);
   tracks.push(new THREE.QuaternionKeyframeTrack(bone.name+'.quaternion',[0,2],[...pose.toArray(),...pose.toArray()]));
  }
 }
 const clip=new THREE.AnimationClip('Idle',2,tracks),corrected=relaxIdleArms(model,clip);
 const mixer=new THREE.AnimationMixer(model);mixer.clipAction(corrected).play();mixer.update(0);model.updateMatrixWorld(true);
 for(const side of ['Left','Right']){
  const p=j=>model.getObjectByName('mixamorig'+side+j).getWorldPosition(new THREE.Vector3());
  const upper=p('ForeArm').sub(p('Arm')).normalize(),lower=p('Hand').sub(p('ForeArm')).normalize();
  assert.ok(upper.z<.03,'upper arm no longer reaches forward');
  assert.ok(upper.y<-.94&&lower.y<-.94,'arms hang beside torso');
  assert.ok(upper.angleTo(lower)>.09&&upper.angleTo(lower)<.48,'relaxed elbow bend');
 }
});

test('watering can is real compact painted geometry with a fixed palm grip and action-only visibility',async()=>{
 const THREE=await import('three');
 const {makeWateringCan,WateringCan}=await import('../src/world/wateringCan.ts');
 const prop=makeWateringCan(),box=new THREE.Box3().setFromObject(prop);
 assert.ok(box.max.z>.32&&box.min.z<-.19&&box.min.y<-.28);
 assert.ok(prop.getObjectByName('Sprinkler holes')?.isInstancedMesh);
 assert.ok(prop.getObjectByName('Painted sage metal tank').geometry.getAttribute('color'));
 const actor=new THREE.Group(),model=new THREE.Group();actor.add(model);
 const wrist=new THREE.Bone();wrist.name='mixamorigRightHand';wrist.position.set(.2,.9,.2);model.add(wrist);
 const finger=new THREE.Bone();finger.name='mixamorigRightHandIndex1';finger.position.y=.06;wrist.add(finger);
 const clip=new THREE.AnimationClip('Watering',5.6,[new THREE.QuaternionKeyframeTrack(wrist.name+'.quaternion',[0,5.6],[0,0,0,1,0,0,0,1])]);
 const can=new WateringCan(actor,model);
 assert.equal(can.group.visible,false);can.prepare(clip);can.update(clip,1.5);
 assert.equal(can.group.visible,true);assert.ok(can.group.userData.gripError<1e-6);
 assert.equal(actor.getObjectByName('Watering spray').visible,true);
 actor.rotation.y=.8;wrist.rotation.x=.4;can.update(clip,2);assert.ok(can.group.userData.gripError<1e-6);
 can.update(undefined,0);assert.equal(can.group.visible,false);assert.equal(actor.getObjectByName('Watering spray').visible,false);can.dispose();
});
