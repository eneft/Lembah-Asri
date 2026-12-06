import * as THREE from 'three';
import {applyLembahDaylight,applyHomeWarmMorning,HOME_WARM_MORNING} from './sceneArtDirection.ts';
import {configureSunShadows,focusSunShadows,createCharacterContactShadow} from './sceneShadows.ts';
import {createHomeClouds} from './homeClouds.ts';
import {PLAN,planHeight,bridgeHeight} from './masterplanLayout.ts';
import {createMasterplanSky,createNightPigmentPass,MOON_OFFSET,type SkyMood} from './masterplanSky.ts';
import {masterplanFarmHeight} from './masterplanFarm.ts';

export const MASTERPLAN_LIGHT='masterplan-warm-daylight-v1';
export const MASTERPLAN_SUN_OFFSET=new THREE.Vector3(-24,36,18);
// The moving skinned silhouette must use the same pose as the visible frame.
export const masterplanShadowMapSize=(mobile:boolean)=>mobile?1536:2048;
export const shouldRefreshMasterplanShadow=(visible:boolean,wasVisible:boolean,focusChanged:boolean)=>visible||wasVisible||focusChanged;
export function createMasterplanShadowReceiver(source:THREE.Mesh){
 // Share exactly the sculpted mesh and indices; never change physical geometry.
 const material=new THREE.ShadowMaterial({color:HOME_WARM_MORNING.shadowColor,opacity:HOME_WARM_MORNING.shadowOpacity,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
 material.toneMapped=false;
 const mesh=new THREE.Mesh(source.geometry,material);
 mesh.name='Masterplan shadow receiver — '+source.name;mesh.position.copy(source.position);mesh.position.y+=.008;mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);
 mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=6;mesh.userData.masterplanRuntimeOnly=true;return mesh;
}
export function masterplanShadowGround(x:number,z:number){
 const deck=bridgeHeight(x,z);if(deck!==undefined)return Math.max(planHeight(x,z),deck);
 return masterplanFarmHeight(x,z);
}
export function createMasterplanDaylight(scene:THREE.Scene,renderer:THREE.WebGLRenderer,surfaces:THREE.Mesh[],mobile:boolean,mood:SkyMood='morning'){
 const sun=new THREE.DirectionalLight(),hemisphere=new THREE.HemisphereLight(),fill=new THREE.DirectionalLight();
 sun.name='Masterplan soft morning sun';hemisphere.name='Masterplan diffuse sky fill';fill.name='Masterplan warm bounce';
 scene.add(sun,sun.target,hemisphere,fill);fill.position.set(12,9,-18);
 applyLembahDaylight(scene,renderer,sun,hemisphere,fill);applyHomeWarmMorning(scene,renderer,sun,hemisphere,fill);
 // Keep mist restrained across the playable area; no hard cutoff.
 scene.fog=new THREE.Fog('#c5d9cd',52,160);
 scene.userData.masterplanLighting=MASTERPLAN_LIGHT;
 const night=mood==='night',offset=night?MOON_OFFSET:MASTERPLAN_SUN_OFFSET;
 const sky=createMasterplanSky(mood,MASTERPLAN_SUN_OFFSET);scene.add(sky);
 const gradeNight=createNightPigmentPass();
 if(night){scene.background=new THREE.Color('#182647');scene.fog=new THREE.Fog('#657696',48,140);sun.color.set('#b8caff');sun.intensity=.55;hemisphere.color.set('#98b2dd');hemisphere.groundColor.set('#80778d');hemisphere.intensity=.80;fill.color.set('#b6bfe7');fill.intensity=.18;gradeNight(scene)}
 configureSunShadows(sun,mobile);const mapSize=Math.min(masterplanShadowMapSize(mobile),renderer.capabilities.maxTextureSize);sun.shadow.mapSize.set(mapSize,mapSize);
 sun.shadow.radius=3;sun.shadow.camera.left=-32;sun.shadow.camera.right=32;sun.shadow.camera.top=32;sun.shadow.camera.bottom=-32;sun.shadow.camera.updateProjectionMatrix();
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 focusSunShadows(sun,PLAN.spawn.x,PLAN.spawn.z,offset);
 const overlays=surfaces.map(createMasterplanShadowReceiver);scene.add(...overlays);
 const contact=createCharacterContactShadow();contact.userData.masterplanRuntimeOnly=true;scene.add(contact);
 let clouds:ReturnType<typeof createHomeClouds>|undefined;
 async function loadClouds(){
  try{
   const texture=await new THREE.TextureLoader().loadAsync('./textures/sky/awan-berlapis.webp');
   clouds=createHomeClouds(texture);
   // Legacy radius 270 exceeds masterplan camera far plane 240.
   clouds.group.scale.setScalar(.62);
   if(night)clouds.group.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshBasicMaterial){o.material.color.set('#61739b');o.material.opacity*=.70}});clouds.group.userData.masterplanRuntimeOnly=true;scene.add(clouds.group);
   return true;
  }catch(error){console.warn('Masterplan optional clouds unavailable',error);return false}
 }
 function markCaster(root:THREE.Object3D){
  if(night)gradeNight(root);
  root.traverse(o=>{if(o instanceof THREE.Mesh){
   o.castShadow=true;
   // The painted Basic materials retain authored pigments, receivers handle ground shadows.
   o.receiveShadow=o.material instanceof THREE.MeshLambertMaterial||o.material instanceof THREE.MeshStandardMaterial;
  }});renderer.shadowMap.needsUpdate=true;
 }
 let lastX=Infinity,lastZ=Infinity,wasVisible=false;
 return {sun,hemisphere,fill,overlays,contact,sky,loadClouds,markCaster,gradeDynamic(root:THREE.Object3D){if(night)gradeNight(root)},update(camera:THREE.Camera,target:THREE.Vector3,actor:THREE.Object3D|undefined,dt:number,_time:number){
  sky.position.copy(camera.position);clouds?.update(camera,dt);
  const visible=!!actor?.visible;
  // Follow the interpolated actor, not the damped/clamped camera target.
  const focus=visible&&actor?actor.position:target;
  const x=focus.x,z=focus.z;
  const focusChanged=visible||wasVisible||!Number.isFinite(lastX)||Math.hypot(x-lastX,z-lastZ)>2;
  if(focusChanged){
   focusSunShadows(sun,x,z,offset);lastX=x;lastZ=z;
  }
  // Render the current skeleton every visible frame; retain the cached
  // environment map when the actor is hidden and the overview is stationary.
  if(shouldRefreshMasterplanShadow(visible,wasVisible,focusChanged))renderer.shadowMap.needsUpdate=true;
  wasVisible=visible;
  contact.visible=visible;
  if(actor&&visible){
   const p=actor.position,ground=masterplanShadowGround(p.x,p.z),air=Math.max(0,p.y-ground);
   contact.position.set(p.x,ground+.026,p.z);contact.scale.set(1+air*.17,1+air*.17,1);contact.material.opacity=.30/(1+air*.8);
  }
 }};
}
