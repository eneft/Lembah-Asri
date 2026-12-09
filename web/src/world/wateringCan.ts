import * as THREE from 'three';
import {clone as cloneRig} from 'three/examples/jsm/utils/SkeletonUtils.js';

const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const hand=(model:THREE.Object3D,part='Hand')=>model.getObjectByName('mixamorigRight'+part)??model.getObjectByName('mixamorig:Right'+part);
export const WATERING_ROSE=v(0,-.20,.325);

/** Low-poly painted metal gembor, in world metres. Origin is the centre
 * of the top handle, not the centre of its tank. +Z is the spout direction. */
export function makeWateringCan(){
 const root=new THREE.Group();root.name='Gembor';
 const mesh=(geometry:THREE.BufferGeometry,color:string,name:string)=>{
  const c=new THREE.Color(color),p=geometry.getAttribute('position'),colors=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const shade=.88+.12*Math.sin(x*17+z*11)+.08*Math.sin(y*23+x*13)+.07*Math.cos(z*37-y*9);
   colors.set([c.r*shade,c.g*shade,c.b*shade],i*3);
  }
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const result=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  result.name=name;root.add(result);result.castShadow=true;return result;
 };
 const body=mesh(new THREE.LatheGeometry([
  new THREE.Vector2(0,-.29),new THREE.Vector2(.095,-.29),new THREE.Vector2(.118,-.272),
  new THREE.Vector2(.126,-.245),new THREE.Vector2(.126,-.145),new THREE.Vector2(.115,-.116),
  new THREE.Vector2(.085,-.105),new THREE.Vector2(.055,-.105)
 ],20),'#789b85','Painted sage metal tank');body.scale.z=1.13;
 const rim=mesh(new THREE.TorusGeometry(.055,.007,6,20),'#b8c6aa','Fill opening rim');rim.rotation.x=Math.PI/2;rim.position.y=-.105;
 const opening=mesh(new THREE.CircleGeometry(.052,20),'#435b4b','Recessed fill opening');opening.rotation.x=-Math.PI/2;opening.position.y=-.109;
 const ring=mesh(new THREE.TorusGeometry(.118,.006,6,20),'#b4bda1','Rolled bottom rim');ring.rotation.x=Math.PI/2;ring.position.y=-.271;ring.scale.y=1.13;
 const tube=(points:THREE.Vector3[],radius:number,color:string,name:string)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),16,radius,8,false),color,name);
 // Top carrying handle with a straight horizontal grip passing through (0,0,0).
 tube([v(-.105,-.13,0),v(-.105,-.04,0),v(-.06,0,0),v(.06,0,0),v(.105,-.04,0),v(.105,-.13,0)],.014,'#587c66','Top handle');
 mesh(new THREE.CylinderGeometry(.018,.018,.105,10),'#ab875c','Wooden handle sleeve').rotation.z=Math.PI/2;
 tube([v(0,-.13,-.115),v(0,-.12,-.21),v(0,-.21,-.225),v(0,-.26,-.115)],.012,'#587c66','Rear handle');
 tube([v(0,-.247,.11),v(0,-.23,.19),v(0,-.19,.28),WATERING_ROSE.clone()],.023,'#789b85','Long pouring spout');
 const rose=mesh(new THREE.CylinderGeometry(.045,.032,.035,14),'#b6bda5','Sprinkler head');rose.position.copy(WATERING_ROSE);rose.quaternion.setFromUnitVectors(v(0,1,0),v(0,-.36,1).normalize());
 const face=mesh(new THREE.CircleGeometry(.038,14),'#7a8f7a','Perforated rose face');face.position.copy(WATERING_ROSE).add(v(0,-.36,1).normalize().multiplyScalar(.018));face.quaternion.setFromUnitVectors(v(0,0,1),v(0,-.36,1).normalize());
 const holeGeo=new THREE.CircleGeometry(.0027,6),holeMat=new THREE.MeshBasicMaterial({color:0x405e55,toneMapped:false});
 const holes=new THREE.InstancedMesh(holeGeo,holeMat,13),dummy=new THREE.Object3D();holes.name='Sprinkler holes';face.add(holes);
 for(let i=0;i<13;i++){const a=i*2.399963,r=.030*Math.sqrt(i/13);dummy.position.set(Math.cos(a)*r,Math.sin(a)*r,.001);dummy.updateMatrix();holes.setMatrixAt(i,dummy.matrix);}holes.instanceMatrix.needsUpdate=true;
 root.userData={tool:'watering-can',style:'painted-sage-metal',grip:'right-palm',height:.29};
 return root;
}

/** Rigid socket calibrated once against the actual source wrist. No IK or
 * bone edits. A replacement Studio clip gets its own wrist calibration. */
export class WateringCan{
 readonly group=makeWateringCan();
 private readonly root:THREE.Group;
 private readonly model:THREE.Object3D;
 private readonly wrist:THREE.Object3D|undefined;
 private readonly finger:THREE.Object3D|undefined;
 private readonly offsets=new WeakMap<THREE.AnimationClip,THREE.Quaternion>();
 private readonly drops:THREE.InstancedMesh;
 private readonly dummy=new THREE.Object3D();
 private readonly grip=v();
 private readonly orientation=new THREE.Quaternion();
 private readonly actorQ=new THREE.Quaternion();
 private readonly waterOrigin=v();
 private readonly waterDirection=v();
 private current:THREE.AnimationClip|undefined;
 private offset=new THREE.Quaternion();
 constructor(root:THREE.Group,model:THREE.Object3D){
  this.root=root;this.model=model;this.wrist=hand(model);this.finger=hand(model,'HandMiddle1')??hand(model,'HandIndex1');
  this.group.visible=false;root.add(this.group);
  this.drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,5,4),new THREE.MeshBasicMaterial({color:0xa8dce6,transparent:true,opacity:.82,depthWrite:false,toneMapped:false}),36);
  this.drops.name='Watering spray';this.drops.frustumCulled=false;this.drops.visible=false;root.add(this.drops);
 }
 private calibrate(clip:THREE.AnimationClip){
  const cached=this.offsets.get(clip);if(cached)return cached;
  const model=cloneRig(this.model),wrist=hand(model);
  if(!wrist)return new THREE.Quaternion();
  const mixer=new THREE.AnimationMixer(model),action=mixer.clipAction(clip);action.setLoop(THREE.LoopOnce,1);action.clampWhenFinished=true;action.play();
  action.time=clip.duration*.285;mixer.update(0);model.updateMatrixWorld(true);
  // At the middle of the authored sweep, tip the nose toward the soil.
  const reference=new THREE.Quaternion().setFromAxisAngle(v(1,0,0),.38);
  const offset=wrist.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(reference).normalize();
  mixer.stopAllAction();mixer.uncacheRoot(model);this.offsets.set(clip,offset);return offset;
 }
 prepare(clip:THREE.AnimationClip){this.offset=this.calibrate(clip);this.current=clip;}
 update(clip:THREE.AnimationClip|undefined,time:number){
  if(!clip||!this.wrist||time>=clip.duration){this.group.visible=false;this.drops.visible=false;this.current=undefined;return;}
  if(this.current!==clip)this.prepare(clip);
  this.root.updateWorldMatrix(true,true);
  this.wrist.getWorldPosition(this.grip);
  if(this.finger)this.grip.lerp(this.finger.getWorldPosition(v()),.48);
  this.group.position.copy(this.root.worldToLocal(this.grip));
  this.root.getWorldQuaternion(this.actorQ).invert();
  this.wrist.getWorldQuaternion(this.orientation);
  this.group.quaternion.copy(this.actorQ.multiply(this.orientation).multiply(this.offset)).normalize();
  this.group.visible=true;this.group.updateMatrixWorld(true);
  const phase=time/clip.duration;
  this.group.userData.actionTime=time;this.group.userData.gripError=this.group.getWorldPosition(v()).distanceTo(this.wrist.getWorldPosition(v()).lerp(this.finger?.getWorldPosition(v())??this.wrist.getWorldPosition(v()),.48));
  // Spray originates at the rose. No inventory mutation from visual-only
  // practice. Fixed pool and analytical gravity instead of physics bodies.
  this.drops.visible=phase>.14&&phase<.83;
  if(!this.drops.visible)return;
  this.waterOrigin.copy(WATERING_ROSE).applyQuaternion(this.group.quaternion).add(this.group.position);
  this.waterDirection.set(0,-.36,1).applyQuaternion(this.group.quaternion);
  for(let i=0;i<this.drops.count;i++){
   const t=(time*2.5+i/this.drops.count)%1*.48,angle=i*2.399963;
   this.dummy.position.copy(this.waterOrigin).addScaledVector(this.waterDirection,t*.8);
   this.dummy.position.x+=Math.cos(angle)*t*.27;this.dummy.position.z+=Math.sin(angle)*t*.19;this.dummy.position.y-=3.1*t*t;
   this.dummy.scale.set(.009,.015,.009).multiplyScalar(1-t*.8);
   this.dummy.updateMatrix();this.drops.setMatrixAt(i,this.dummy.matrix);
  }
  this.drops.instanceMatrix.needsUpdate=true;
 }
 dispose(){
  this.group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
  this.drops.geometry.dispose();(this.drops.material as THREE.Material).dispose();this.drops.removeFromParent();this.group.removeFromParent();
 }
}
