import * as THREE from 'three';

export const HOE_IMPACT_LIFE=.48;
export const HOE_CONTACT_TOLERANCE=.045;
export type SoilSample={point:THREE.Vector3;ground:number;gap:number};

/** A descending cutting edge enters the soil contact envelope. No timed
 * farming fallback, upward movement, or stationary hovering can emit dust. */
export function soilContact(previous:SoilSample|undefined,current:SoilSample){
 if(!previous||!Number.isFinite(previous.gap)||!Number.isFinite(current.gap))return undefined;
 if(previous.gap<=HOE_CONTACT_TOLERANCE||current.gap>HOE_CONTACT_TOLERANCE||current.gap>=previous.gap)return undefined;
 // Interpolate the first contact, even if a slow render skips the crossing.
 const t=THREE.MathUtils.clamp((previous.gap-HOE_CONTACT_TOLERANCE)/(previous.gap-current.gap),0,1);
 const p=previous.point.clone().lerp(current.point,t);
 p.y=THREE.MathUtils.lerp(previous.ground,current.ground,t)+.015;
 return p;
}

/** Soft irregular painted-looking dust silhouette, created once without
 * canvas, network requests or a particle physics system. */
function dustMap(){
 const size=64,data=new Uint8Array(size*size*4);
 const lobes=[[-.35,.10,.49],[.05,-.16,.61],[.42,.15,.43],[-.08,.40,.37]];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=2*(x+.5)/size-1,v=2*(y+.5)/size-1;
  let a=0;
  for(const [cx,cy,r] of lobes){
   const d=Math.hypot(u-cx,v-cy)/r;
   a=Math.max(a,1-THREE.MathUtils.smoothstep(d,.42,1));
  }
  const grain=.86+.14*Math.sin(x*2.19+y*3.21)*Math.cos(y*.83-x*1.17);
  const i=(y*size+x)*4;data[i]=255;data[i+1]=255;data[i+2]=255;data[i+3]=Math.round(255*a*grain);
 }
 const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.needsUpdate=true;
 map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearFilter;return map;
}

/** One pooled effect per actor. World position stays fixed as the player
 * moves or turns, while the effect remains inside the excluded actor group. */
export class HoeImpactVfx{
 readonly group=new THREE.Group();
 readonly crumbs:THREE.InstancedMesh<THREE.IcosahedronGeometry,THREE.MeshBasicMaterial>;
 private readonly map=dustMap();
 private readonly puffs:THREE.Sprite[]=[];
 private readonly dummy=new THREE.Object3D();
 private readonly anchor=new THREE.Vector3();
 private readonly point=new THREE.Vector3();
 private age=HOE_IMPACT_LIFE;
 private readonly actor:THREE.Group;
 constructor(actor:THREE.Group){
  this.actor=actor;
  this.group.name='Hoe impact VFX';this.group.userData.masterplanRuntimeOnly=true;
  this.crumbs=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}),18);
  this.crumbs.name='HoeSoilCrumbs';this.crumbs.frustumCulled=false;
  for(let i=0;i<this.crumbs.count;i++)this.crumbs.setColorAt(i,new THREE.Color(['#875631','#a87541','#c18c50','#99663d'][i%4]));
  this.crumbs.instanceColor!.needsUpdate=true;
  this.group.add(this.crumbs);
  for(let i=0;i<5;i++){
   const material=new THREE.SpriteMaterial({map:this.map,color:i%2===0?'#d8b181':'#b58b5b',transparent:true,opacity:0,depthWrite:false,depthTest:true,toneMapped:false});
   const sprite=new THREE.Sprite(material);sprite.name='Hoe impact dust '+(i+1);sprite.center.set(.5,.35);sprite.frustumCulled=false;
   this.group.add(sprite);this.puffs.push(sprite);
  }
  actor.add(this.group);this.group.visible=false;this.crumbs.visible=false;
 }
 emit(world:THREE.Vector3){
  this.anchor.copy(world);this.age=0;this.update(0);
 }
 update(dt:number){
  this.age=Math.min(HOE_IMPACT_LIFE,this.age+Math.max(0,dt));
  const t=this.age/HOE_IMPACT_LIFE;
  this.group.visible=t<1;this.crumbs.visible=t<1;
  if(t>=1){for(const sprite of this.puffs)sprite.visible=false;return;}
  // Transform each world-space position into the actor's current local space.
  this.actor.updateWorldMatrix(true,false);
  const a=this.age;
  for(let i=0;i<this.crumbs.count;i++){
   const theta=i*2.399963,r=.025+( .32+(i%5)*.105)*a;
   const y=Math.max(0,(.95+(i%4)*.27)*a-4.5*a*a);
   this.point.set(this.anchor.x+Math.cos(theta)*r,this.anchor.y+y,this.anchor.z+Math.sin(theta)*r);
   this.dummy.position.copy(this.actor.worldToLocal(this.point));this.dummy.rotation.set(theta+a*9,i+a*6,a*7);
   const scale=(.021+(i%4)*.008)*Math.max(.001,1-THREE.MathUtils.smoothstep(t,.42,1));
   this.dummy.scale.set(scale,scale*.72,scale*1.15);this.dummy.updateMatrix();this.crumbs.setMatrixAt(i,this.dummy.matrix);
  }
  this.crumbs.instanceMatrix.needsUpdate=true;
  this.puffs.forEach((sprite,i)=>{
   const angle=i*2.399963,rad=.035+(.20+i*.045)*a;
   this.point.set(this.anchor.x+Math.cos(angle)*rad,this.anchor.y+.025+a*(.25+i*.06),this.anchor.z+Math.sin(angle)*rad);
   sprite.position.copy(this.actor.worldToLocal(this.point));
   const size=(.18+i*.035)+.52*t;
   sprite.scale.set(size,size*.72,1);
   sprite.material.opacity=.64*Math.min(1,.35+t*8)*(1-THREE.MathUtils.smoothstep(t,.18,1));
   sprite.material.rotation=(i-2)*.22+t*(i%2===0 ? .2 : -.2);sprite.visible=true;
  });
 }
 dispose(){
  this.group.removeFromParent();this.crumbs.geometry.dispose();this.crumbs.material.dispose();
  for(const sprite of this.puffs)sprite.material.dispose();this.map.dispose();
 }
}
