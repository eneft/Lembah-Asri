import * as THREE from 'three';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {readStudioModel,type StudioModel} from './studioModelKit.ts';
import {applyStudioMaterial,copyStudioGlbMaterialIndex,type StudioMaterialMode} from './studioMaterial.ts';
import {CAT_MODEL_URL} from './studioCatTexture.ts';
import type {StudioSlot} from './masterplanStudioSlots.ts';
import {CAT_STEP_CYCLE,catPatrolMotion,createCatGait} from './masterplanCatGait.ts';
import {createCharacterContactShadow} from './sceneShadows.ts';
import type {StudioSolid} from './masterplanStudioCollision.ts';

export const CAT_PATROL = [[-35.5,8],[-36.7,9.4],[-36.3,11],[-34.9,10.5]] as const;
const idleTimes=[2.7,2.4,3.1,2.0] as const;
const CAT_HEIGHT=.555,CAT_SCALE=.74;
let original:Promise<StudioModel>|undefined;
function loadDefaultCat(){
 return original??=(async()=>{
  const r=await fetch(CAT_MODEL_URL);if(!r.ok)throw Error('Cat model unavailable.');
  return readStudioModel(await r.arrayBuffer(),'kucing_npc.glb');
 })().catch(e=>{original=undefined;throw e;});
}
function catVisual(source:StudioModel){
 const root=clone(source.root),idle=source.clips.find(c=>c.name==='Cat_Idle'),trot=source.clips.find(c=>c.name==='Cat_Trot');
 let hasSkin=false;root.traverse(o=>{if(o instanceof THREE.SkinnedMesh){hasSkin=true;o.frustumCulled=false;}});
 if(!hasSkin||!idle||!trot)throw Error('Rig or animations missing in kucing_npc.glb.');
 root.scale.setScalar(CAT_SCALE);
 return {root,idle,trot};
}
function skin(model:THREE.Object3D){
 let mesh:THREE.SkinnedMesh|undefined;
 model.traverse(o=>{if(!mesh&&o instanceof THREE.SkinnedMesh)mesh=o;});
 return mesh;
}
/** Studio stores paint in a copy of the model. Bring forward its albedo, not
 * the old skeleton, when it is a texture variant of the same cat geometry. */
export function paintCatRig(rig:THREE.Object3D,painted:THREE.Object3D){
 const target=skin(rig),source=skin(painted);
 if(!target||!source||!(target.material instanceof THREE.MeshStandardMaterial)||
  !(source.material instanceof THREE.MeshStandardMaterial)||!source.material.map)return false;
 const a=target.geometry.getAttribute('position'),b=source.geometry.getAttribute('position');
 if(!a||!b||a.count!==b.count||a.itemSize!==b.itemSize||
  a.array.length!==b.array.length||!a.array.every((coordinate,i)=>coordinate===b.array[i]))return false;
 const sourceUv=source.geometry.getAttribute('uv'),targetUv=target.geometry.getAttribute('uv');
 if(!sourceUv||!targetUv||sourceUv.array.length!==targetUv.array.length||
  !targetUv.array.every((uv,i)=>uv===sourceUv.array[i]))return false;
 const material=target.material.clone() as THREE.MeshStandardMaterial;
 material.map=source.material.map;copyStudioGlbMaterialIndex(source.material,material);target.material=material;
 return true;
}
export async function createStudioCat(scene:THREE.Scene,surface:Terrain):Promise<StudioSlot>{
 const [x,z]=CAT_PATROL[0],anchor=new THREE.Group();
 anchor.position.set(x,surface(x,z),z);anchor.rotation.y=.74;
 anchor.name='Kucing NPC Studio';anchor.userData.masterplanRuntimeOnly=true;
 anchor.add(catVisual(await loadDefaultCat()).root);scene.add(anchor);
 return {id:'cat',label:'Kucing NPC',group:'NPC',anchor,height:CAT_HEIGHT,essential:true,appearanceOnly:true};
}
type Terrain=(x:number,z:number)=>number;

export function catCanStep(x:number,z:number,y:number,solids:readonly StudioSolid[],house?:THREE.Box3) {
 if(!Number.isFinite(y))return false;
 if(house&&x>=house.min.x-.45&&x<=house.max.x+.45&&z>=house.min.z-.45&&z<=house.max.z+.45&&y<house.max.y&&y+.52>house.min.y)return false;
 for(const s of solids){
  if(y>=s.y+s.halfY||y+.55<=s.y-s.halfY)continue;
  const dx=x-s.x,dz=z-s.z;
  if(s.cylinder){if(Math.hypot(dx,dz)<s.halfX+.26)return false;}
  else{
   const c=Math.cos(s.yaw),sn=Math.sin(s.yaw);
   if(Math.abs(dx*c-dz*sn)<s.halfX+.26&&Math.abs(dx*sn+dz*c)<s.halfZ+.32)return false;
  }
 }
 return true;
}

export async function createMasterplanCat(scene:THREE.Scene,surface:Terrain,solids:readonly StudioSolid[],house?:THREE.Box3,appearance?:{material?:StudioMaterialMode;model?:StudioModel}){
 const safe=(x:number,z:number)=>catCanStep(x,z,surface(x,z),solids,house);
 let previous=CAT_PATROL.findIndex(([x,z])=>safe(x,z));
 if(previous<0)return;
 let visual:ReturnType<typeof catVisual>;
 try{
  visual=catVisual(await loadDefaultCat());
  if(appearance?.model&&!paintCatRig(visual.root,appearance.model.root)){
   try{visual=catVisual(appearance.model);}catch{/* The bundled rig remains valid. */}
  }
 }catch(error){
  if(!appearance?.model)throw error;
  visual=catVisual(appearance.model);
 }
 const root=new THREE.Group();root.name='Kucing NPC';root.userData.masterplanRuntimeOnly=true;root.userData.catGait='patroli-postur-v3';
 root.add(visual.root);applyStudioMaterial(visual.root,appearance?.material,appearance?.model?.embeddedMaterialSlots);
 const shadow=createCharacterContactShadow();shadow.name='Bayangan kontak kucing';
 shadow.scale.set(.48,.86,1);shadow.material.opacity=.40;shadow.position.set(0,.026,.025);shadow.renderOrder=7;root.add(shadow);
 const [x,z]=CAT_PATROL[previous];root.position.set(x,surface(x,z),z);root.rotation.y=.74;
 const mixer=new THREE.AnimationMixer(visual.root),idle=mixer.clipAction(visual.idle),trot=mixer.clipAction(visual.trot);
 const gait=createCatGait(visual.root);
 idle.play();if(!gait)trot.play().setEffectiveWeight(0);
 let target:number|undefined,wait=idleTimes[previous] as number,blend=0,backoff=0,distance=0,speed=0;
 const clearSegment=(x:number,z:number,tx:number,tz:number)=>{
  const count=Math.max(1,Math.ceil(Math.hypot(tx-x,tz-z)/.20));
  let h=surface(x,z);
  for(let i=1;i<=count;i++){
   const ax=THREE.MathUtils.lerp(x,tx,i/count),az=THREE.MathUtils.lerp(z,tz,i/count),y=surface(ax,az);
   if(!catCanStep(ax,az,y,solids,house)||Math.abs(y-h)>.16)return false;
   h=y;
  }
  return true;
 };
 scene.add(root);
 return {root,renderable:visual.root,update(dt:number,player?:THREE.Vector3){
  const p=root.position,oldX=p.x,oldZ=p.z;let moving=false;
  backoff=Math.max(0,backoff-dt);
  const playerDistance=player?Math.hypot(player.x-p.x,player.z-p.z):Infinity;
  if(target===undefined&&(wait-=dt)<=0&&backoff<=0){
   for(let offset=1;offset<CAT_PATROL.length;offset++){
    const i=(previous+offset)%CAT_PATROL.length,[tx,tz]=CAT_PATROL[i];
    if(clearSegment(p.x,p.z,tx,tz)){target=i;break;}
   }
   if(target===undefined)backoff=1;
  }
  if(target!==undefined&&playerDistance>.78){
   const [tx,tz]=CAT_PATROL[target],vx=tx-p.x,vz=tz-p.z,gap=Math.hypot(vx,vz),heading=Math.atan2(vx,vz);
   const turn=Math.atan2(Math.sin(heading-root.rotation.y),Math.cos(heading-root.rotation.y));
   const motion=catPatrolMotion(speed,gap,turn,dt);
   root.rotation.y+=motion.yaw;speed=motion.speed;
   if(gap<=Math.max(1e-6,motion.stride)){
    p.x=tx;p.z=tz;previous=target;target=undefined;wait=idleTimes[previous];speed=0;
   }else if(motion.stride>0){
    p.x+=vx*motion.stride/gap;p.z+=vz*motion.stride/gap;moving=true;
   }
  }else speed=0;
  p.y=surface(p.x,p.z);
  const walked=Math.hypot(p.x-oldX,p.z-oldZ);
  if(walked>0)distance=(distance+walked)%CAT_STEP_CYCLE;
  const engagement=moving?THREE.MathUtils.smoothstep(walked/Math.max(dt,.001),.010,.09):0;
  blend=THREE.MathUtils.damp(blend,engagement,moving?9:7,dt);
  if(!gait){idle.setEffectiveWeight(1-blend);trot.setEffectiveWeight(blend).setEffectiveTimeScale(.65);}
  root.userData.catMotion=moving?'walk':'idle';
  mixer.update(dt);gait?.update(distance,blend,surface);
 }};
}
