import * as T from 'three';
import {masterplanGroundPaint} from './masterplanGroundPaint.ts';
import {MEADOW_STYLE} from './masterplanMeadowStyle.ts';

export const ISLAND_SURFACE_REVISION='island-map-baru-surface-v1';
export const ISLAND_REFERENCE_SURFACE='konsep-lama-terrain-reference-v2';
const referenceTurfPaint=`
   float grassBank=(1.-smoothstep(.52,.83,n.y))*smoothstep(.18,1.72,islandWorld.y);
   float grassPatch=smoothstep(.16,.86,islandPatch);
   vec3 green=painted*mix(vec3(.73,1.11,.81),vec3(1.045,1.24,.68),grassPatch);
   float cliffVeins=sin(islandWorld.y*7.1+xz.x*.72+xz.y*.47+2.3*sin(xz.x*1.22-xz.y*.59))*sin(xz.x*1.71+xz.y*1.29+islandWorld.y*1.35);
   float cliffMottle=sin(xz.x*1.12+xz.y*.63+sin(islandWorld.y*1.72+xz.x*.7))*cos(xz.y*.97-islandWorld.y*2.1);
   vec3 cliffGrey=mix(vec3(.175,.170,.163),vec3(.275,.229,.18),grassPatch);
   vec3 cliff=cliffGrey*(.97+.17*cliffMottle+.055*cliffVeins)+painted*.26;
   painted=mix(green,cliff,smoothstep(.17,.74,grassBank));
`;
const referenceEarthPaint=`
   painted*=mix(vec3(1.13,1.10,.94),vec3(1.25,1.19,1.03),islandPatch);
`;
export type IslandGroundTiles={grass:T.Texture;earth:T.Texture};
export async function loadIslandGroundTiles(anisotropy:number):Promise<IslandGroundTiles>{
 const loader=new T.TextureLoader();
 const tile=async(name:string)=>{
  const map=await loader.loadAsync('./textures/terrain/'+name);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=anisotropy;
  return map;
 };
 const [grass,earth]=await Promise.all([tile('spring_meadow_ground.webp'),tile('spring_earth_ground.webp?v=33ae152')]);
 return {grass,earth};
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
// Same continuous variation as Map Baru, without inheriting its tree coordinates.
export const islandMeadowPatch=(x:number,z:number)=>clamp(.5+.34*Math.sin(x*.19+Math.sin(z*.14)*.9)*Math.cos(z*.17-x*.11)+.23*Math.sin(x*.39-z*.31));
export function islandMeadowPigment(x:number,z:number,out:T.Color){
 const t=islandMeadowPatch(x,z),a=MEADOW_STYLE.low,b=MEADOW_STYLE.high;
 return out.setRGB(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t).multiplyScalar(.94);
}
export function makeIslandSurfaceMaterial(tiles:IslandGroundTiles,mode:'turf'|'earth'|'trail',referencePaint=false){
 const trail=mode==='trail';
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1,toneMapped:false,side:mode==='turf'?T.FrontSide:T.DoubleSide,transparent:trail,depthWrite:!trail,forceSinglePass:trail});
 material.name=ISLAND_SURFACE_REVISION+' '+mode;
 material.onBeforeCompile=shader=>{
  shader.uniforms.grass={value:tiles.grass};shader.uniforms.earth={value:tiles.earth};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 islandWorld; varying vec3 islandNorm;
   ${trail?'attribute float trailWeight; varying float vTrailWeight;':''}
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   islandWorld=(modelMatrix*vec4(position,1.)).xyz; islandNorm=normal;
   ${trail?'vTrailWeight=trailWeight;':''}
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 islandWorld; varying vec3 islandNorm;
   ${trail?'varying float vTrailWeight;':''}
  `+masterplanGroundPaint).replace('#include <map_fragment>',`#include <map_fragment>
   vec2 xz=islandWorld.xz;
   float islandPatch=clamp(.5+.34*sin(xz.x*.19+sin(xz.y*.14)*.9)*cos(xz.y*.17-xz.x*.11)+.23*sin(xz.x*.39-xz.y*.31),0.,1.);
   vec3 n=normalize(islandNorm);
   float dirt=${trail?'vTrailWeight':mode==='earth'?'1.':'(1.-smoothstep(.48,.82,n.y))*smoothstep(.2,1.6,islandWorld.y)*.76'};
   vec3 painted=terrainPaint(xz,dirt,n,vec2(islandPatch,0.));
   ${referencePaint?(mode==='turf'?referenceTurfPaint:referenceEarthPaint):''}
   // Keep this scene's real shadow reception without multiplying the shared pigment by full sunlight.
   diffuseColor.rgb=painted*.78;
   ${trail?'diffuseColor.a*=smoothstep(.06,.42,vTrailWeight);':''}
  `);
 };
 material.customProgramCacheKey=()=>ISLAND_SURFACE_REVISION+'-'+mode+(referencePaint?'|'+ISLAND_REFERENCE_SURFACE:'');
 return material;
}

/** Fit only the visual replacement, leaving the authored pose and collider on the same anchor. */
export function fitIslandTreeVisual(source:T.Group,original:T.Group){
 const reference=new T.Box3().setFromObject(original),incoming=new T.Box3().setFromObject(source);
 const from=incoming.getSize(new T.Vector3()),to=reference.getSize(new T.Vector3());
 if(Math.min(from.x,from.y,from.z,to.x,to.y,to.z)<.01)return original;
 // Uniform horizontal scale keeps the bark and crown from looking squeezed.
 const xy=Math.min(to.x/from.x,to.z/from.z),sy=to.y/from.y;
 const visual=source.clone(true),shape=new T.Group(),mid=incoming.getCenter(new T.Vector3()),target=reference.getCenter(new T.Vector3());
 shape.scale.set(xy,sy,xy);
 shape.position.set(target.x-mid.x*xy,reference.min.y-incoming.min.y*sy,target.z-mid.z*xy);
 shape.add(visual);
 shape.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
 const fit=new T.Group();fit.add(shape);return fit;
}
