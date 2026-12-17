import {WORLD_ALBEDO_FILES} from './worldTerrainMaterial.ts';
import {studioSurfaceGLSL} from './studioSurfacePalette.ts';
import {ISLAND_PLAZA_ART,plazaSurfacePaint} from './duplicateIslandPlazaArt.ts';
import {terrainMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';
import {ISLAND_VILLAGE_ROAD} from './duplicateIslandRoadArt.ts';
import * as T from 'three';
import {masterplanGroundPaint,masterplanMeadowPaint} from './masterplanGroundPaint.ts';
import {MEADOW_STYLE} from './masterplanMeadowStyle.ts';

export const ISLAND_SURFACE_REVISION='island-map-baru-surface-v1';
export const ISLAND_REFERENCE_SURFACE='konsep-lama-terrain-reference-v2';
export const ISLAND_YARD_TERRAIN='konsep-lama-continuous-home-ground-v3';
export const ISLAND_SOIL_ALBEDO='konsep-lama-loam-albedo-v1';
export const ISLAND_REFERENCE_CLIFF='konsep-lama-cliff-terracotta-v1';
export const ISLAND_CLIFF_RELIEF='konsep-lama-cliff-relief-v1';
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
// RGB channels store elevation, rock pigment, and light occlusion from one tile.
const reliefTurfPaint=`
   float grassBank=(1.-smoothstep(.55,.84,n.y))*smoothstep(.25,1.7,islandWorld.y);
   float grassPatch=smoothstep(.16,.86,islandPatch);
   vec3 green=painted*mix(vec3(.73,1.11,.81),vec3(1.045,1.24,.68),grassPatch);
   vec2 cliffUVx=vec2(islandWorld.z*.107+islandWorld.y*.009,islandWorld.y*.081);
   vec2 cliffUVz=vec2(islandWorld.x*.107-islandWorld.y*.012,islandWorld.y*.081)+vec2(.337,.58);
   vec2 cliffXdx=dFdx(cliffUVx),cliffXdy=dFdy(cliffUVx);
   vec2 cliffZdx=dFdx(cliffUVz),cliffZdy=dFdy(cliffUVz);
   vec3 cliffTex=vec3(.5,.5,1.);
   if(grassBank>.08) {
    float canyonBlend=pow(abs(n.x),5.)/(pow(abs(n.x),5.)+pow(abs(n.z),5.)+.0001);
    cliffTex=mix(textureGrad(cliffRelief,cliffUVz,cliffZdx,cliffZdy).rgb,
                 textureGrad(cliffRelief,cliffUVx,cliffXdx,cliffXdy).rgb,canyonBlend);
   }
   // Keep grass over the shoulder, with an uneven edge rather than a painted line.
   float lipFray=.08*((cliffTex.g-.5)+sin(xz.x*5.4+xz.y*4.3)*sin(xz.x*8.7-xz.y*7.1));
   float islandCliffMask=smoothstep(.23,.86,grassBank+lipFray);
   float stoneTone=smoothstep(.14,.89,cliffTex.g);
   vec3 rockFace=mix(vec3(.183,.111,.084),vec3(.416,.291,.214),stoneTone);
   vec3 cliff=rockFace*mix(.63,1.06,cliffTex.b);
   painted=mix(green,cliff,islandCliffMask);
   float islandReliefHeight=(cliffTex.r-.5)*.34;
`;
const reliefNormals=`
   #include <normal_fragment_maps>
   // Perturb the lighting normal only; keep the mesh and collision untouched.
   vec3 cliffDpX=dFdx(-vViewPosition),cliffDpY=dFdy(-vViewPosition);
   vec3 cliffCrossX=cross(cliffDpY,normal),cliffCrossY=cross(normal,cliffDpX);
   float cliffDet=dot(cliffDpX,cliffCrossX);
   vec3 cliffGradient=sign(cliffDet)*(dFdx(islandReliefHeight)*cliffCrossX+dFdy(islandReliefHeight)*cliffCrossY);
   if(islandCliffMask>.002&&abs(cliffDet)>1e-10) {
    vec3 bump=cliffGradient/abs(cliffDet);
    normal=normalize(normal-bump/(1.+.60*length(bump))*islandCliffMask);
   }
`;
const referenceEarthPaint=`
   painted*=mix(vec3(1.13,1.10,.94),vec3(1.25,1.19,1.03),islandPatch);
`;
// World coordinates keep the lawn, road shoulders and river lip in register.
export const islandSpringPaint=`
 vec3 springGrass(sampler2D albedo,vec2 xz){
  vec2 uv=xz*.235+vec2(.09*sin(xz.y*.43),.08*cos(xz.x*.38));
  vec3 blades=texture2D(albedo,uv).rgb;
  vec3 field=texture2D(albedo,mat2(.80,-.60,.60,.80)*xz*.089+.37).rgb;
  return mix(blades,field,.28)*vec3(.93,1.53,.87);
 }
 vec3 springEarth(sampler2D albedo,vec2 xz){
  vec3 clay=texture2D(albedo,xz*.29).rgb;
  vec3 sand=texture2D(albedo,mat2(.8,.6,-.6,.8)*xz*.11+.23).rgb;
  return mix(clay,sand,.32)*vec3(1.04,1.39,1.48)+vec3(.176,.169,.102);
 }
`;
export const ISLAND_MAP_BARU_TURF='konsep-lama-terrain-rumput-map-baru-v1';
export const ISLAND_MEADOW_LOOK='konsep-lama-pigmen-padang-map-baru-v2';
export function islandSpringPaintFor(mapBaruGrass=false,matchGrassLook=false,sharedDefined=false){
 if(!mapBaruGrass)return islandSpringPaint;
 if(!matchGrassLook)return islandSpringPaint.replace('vec3(.93,1.53,.87)','vec3(.96,1.075,.98)');
 const exact=`
 vec3 springGrass(sampler2D albedo,vec2 xz){
  float meadowPatchFactor=clamp(.5+.34*sin(xz.x*.19+sin(xz.y*.14)*.9)*cos(xz.y*.17-xz.x*.11)+.23*sin(xz.x*.39-xz.y*.31),0.,1.);
  return masterplanMeadowPigment(albedo,xz,vec2(meadowPatchFactor,0.));
 }
 `;
 return (sharedDefined?'vec3 masterplanMeadowPigment(sampler2D grassMap,vec2 q,vec2 meadowStyle);\n':masterplanMeadowPaint)+exact+islandSpringPaint.slice(islandSpringPaint.indexOf(' vec3 springEarth'));
}
const springTrailPaint=`
   // Trail overlays reveal the underlying terrain through the soft shoulders.
   float pigment=clamp((grassColor.g-.27)*.86,-.13,.16);
   float shoulderMask=1.-smoothstep(.17,1.,abs(vTrailCross)+pigment+.06*sin(xz.x*1.4+xz.y*.83));
   float tip=smoothstep(0.,.54,vTrailTip);
   painted=earthColor;
   diffuseColor.a*=shoulderMask*tip;
`;
const villageRoadPaint=`
   // Fine pigment from the older terrain tile only; no relief or added height.
   float oldSoil=dot(texture2D(roadEarth,xz*.73).rgb,vec3(.2126,.7152,.0722));
   float broadSoil=dot(texture2D(roadEarth,xz*.21+vec2(.61,.28)).rgb,vec3(.2126,.7152,.0722));
   vec3 loam=texture2D(earth,xz*.46+vec2(.23,.71)).rgb;
   vec3 pathBase=loam*.94+vec3(.100,.063,.023);
   pathBase*=clamp(1.+2.6*(oldSoil-broadSoil),.73,1.21);
   // Irregular clusters of grass and dirt intermingle, rather than two parallel lines.
   float edgePattern=sin(xz.x*2.3+xz.y*1.73+1.2*sin(xz.y*1.09))*cos(xz.y*2.9-xz.x*.69);
   float speck=clamp((oldSoil-broadSoil)*2.4,-.18,.18);
   float shoulderMask=1.-smoothstep(.36,.98,abs(vTrailCross)+edgePattern*.20+speck);
   float endCover=smoothstep(.08,.58,vTrailTip-abs(vTrailCross)*.21+edgePattern*.13);
   vec3 verge=terrainPaint(xz,0.,n,vec2(islandPatch,0.))
      *mix(vec3(.73,1.11,.81),vec3(1.045,1.24,.68),smoothstep(.16,.86,islandPatch));
   painted=mix(verge,pathBase,smoothstep(.12,.90,shoulderMask));
   diffuseColor.a*=smoothstep(0.,.51,shoulderMask)*endCover;
`;
// Packed alpha holds the height of the same painted facets as the albedo.
const rockPaint=`
   float side = smoothstep(.22,.78,abs(n.z)/(abs(n.x)+abs(n.z)+.0001));
   vec2 scale = vec2(.117,.139);
   vec2 offset = .13*vec2(sin(xz.y*.32+xz.x*.21), cos(xz.x*.25-xz.y*.19));
   vec4 rock = mix(texture2D(outcrop,islandWorld.zy*scale+offset),
                   texture2D(outcrop,islandWorld.xy*scale+offset+vec2(.32,.19)),side);
   float bank = (1.-abs(n.y))*smoothstep(-.15,.65,islandWorld.y);
   // A ragged turf lip casts a narrow contact shade onto the ochre subsoil.
   float edge = bank + (rock.a-.47)*.14 + (grassColor.g-.33)*.32;
   float soilBand = smoothstep(.17,.30,edge);
   float stoneFace = smoothstep(.24,.43,edge);
   vec3 soil = mix(vec3(.15,.077,.043), earthColor*.68, smoothstep(.19,.34,edge));
   painted = mix(mix(grassColor,soil,soilBand),rock.rgb,stoneFace);
   // Convert the slope boundary to metres in screen space. On a long, even incline
   // the gradient approaches zero, so a fringe cannot stretch across the hillside.
   vec2 screenSlope=vec2(dFdx(edge),dFdy(edge));
   vec2 pixelMetres=max(vec2(length(dFdx(islandWorld)),length(dFdy(islandWorld))),vec2(.001));
   float edgeSlope=clamp(length(screenSlope/pixelMetres),.012,.9);
   float belowCrest=(edge-.22)/edgeSlope;
   float fringeV=clamp(belowCrest/.23,0.,1.);
   vec4 fringe=texture2D(turfEdge,vec2(dot(xz,vec2(.28,.36)),1.-fringeV));
   float crestMask=smoothstep(-.04,0.,belowCrest)*(1.-smoothstep(.15,.23,belowCrest))*smoothstep(.06,.20,edgeSlope);
   painted=mix(painted,mix(grassColor,fringe.rgb,.64),fringe.a*crestMask);
   float rockHeight = rock.a;
`;
export const fallFootStoneGLSL=`
 float fallFootStoneBlend(vec3 p){
  float left=length((p.xz-vec2(-24.55,-18.10))/vec2(.95,1.51));
  float right=length((p.xz-vec2(-20.67,-18.57))/vec2(.94,1.54));
  return (1.-smoothstep(.55,1.02,min(left,right)))*
         smoothstep(.61,1.18,p.y)*(1.-smoothstep(3.05,3.66,p.y));
 }
`;
const referenceRockPaint=rockPaint
 .replace('vec2(.117,.139)','vec2(.139,.112)')
 .replace('vec2(.32,.19)','vec2(.39,.22)')
 .replace('painted = mix(mix(grassColor,soil,soilBand),rock.rgb,stoneFace);',`
   // Ochre at high faces; the lower rock becomes cooler and damp, without changing water.
   float damp = 1.-smoothstep(-.05,1.95,islandWorld.y);
   vec3 rockPigment = rock.rgb * mix(vec3(1.025,.97,.91),vec3(.72,.78,.80),damp*.72);
   painted = mix(mix(grassColor,soil,soilBand),rockPigment,max(stoneFace,fallFootStoneBlend(islandWorld)));`);
const rockBump=`
   vec3 surfaceX=dFdx(-vViewPosition), surfaceY=dFdy(-vViewPosition);
   vec3 r1=cross(surfaceY,normal), r2=cross(normal,surfaceX);
   float det=dot(surfaceX,r1);
   normal=normalize(max(abs(det),1e-8)*normal-sign(det)*stoneFace*.075*(dFdx(rockHeight)*r1+dFdy(rockHeight)*r2));
`;
export type IslandGroundTiles={plazaArt?:boolean;grass:T.Texture;earth:T.Texture;mapBaruGrass?:boolean;matchGrassLook?:boolean;outcrop?:T.Texture;edge?:T.Texture;workshop?:T.Texture;current?:T.Texture;cliff?:T.Texture;roadEarth?:T.Texture;spring?:boolean;studioPaint?:StudioTerrainLayer;loam?:boolean;referenceCliff?:boolean};
export async function loadIslandGroundTiles(anisotropy:number,withCliffRelief=false,withLoam=false,painted=false,referenceCliff=false,mapBaruGrass=false):Promise<IslandGroundTiles>{
 const loader=new T.TextureLoader();
 const tile=async(name:string,folder='terrain')=>{
  const map=await loader.loadAsync('./textures/'+folder+'/'+name);
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=anisotropy;
  return map;
 };
 const relief=async()=>{
  const map=await loader.loadAsync('./textures/terrain/island_cliff_relief.webp');
  map.colorSpace=T.NoColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=anisotropy;
  return map;
 };
 if(painted){
  const load=(name:string)=>tile(name+'.webp','konsep-lama');
  const oldGrass=()=>tile('home_unified_meadow.webp').then(grass=>({grass,mapBaruGrass:false}));
  const newGrass=async()=>{
   const grass=await loader.loadAsync(WORLD_ALBEDO_FILES.grass);
   grass.colorSpace=T.SRGBColorSpace;grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.anisotropy=anisotropy;
   return {grass,mapBaruGrass:true};
  };
  const [turf,earth,outcrop,edge,workshop,current]=await Promise.all([
   mapBaruGrass?newGrass().catch(oldGrass):oldGrass(),tile('home_dirt_path_painterly.webp'),
   withCliffRelief?(referenceCliff?load('outcrop-terracotta').catch(()=>load('outcrop')):load('outcrop')):undefined,withCliffRelief?load('turf-edge'):undefined,
   load('workshop'),load('current')
  ]);
  if(edge)edge.wrapT=T.ClampToEdgeWrapping;
  workshop.colorSpace=current.colorSpace=T.NoColorSpace;
  return {...turf,earth,outcrop,edge,workshop,current,roadEarth:earth,spring:true,loam:withLoam,referenceCliff:referenceCliff&&outcrop?.image?.src?.includes('outcrop-terracotta.webp')};
 }
 const [grass,earth,cliff,loam]=await Promise.all([
  tile('spring_meadow_ground.webp'),tile('spring_earth_ground.webp?v=33ae152'),
  withCliffRelief?relief().catch(()=>undefined):undefined,
  withLoam?tile('island_loam_albedo.webp').catch(()=>undefined):undefined
 ]);
 return {grass,earth:loam??earth,roadEarth:earth,cliff,loam:!!loam};
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
// Same continuous variation as Map Baru, without inheriting its tree coordinates.
export const islandMeadowPatch=(x:number,z:number)=>clamp(.5+.34*Math.sin(x*.19+Math.sin(z*.14)*.9)*Math.cos(z*.17-x*.11)+.23*Math.sin(x*.39-z*.31));
export function islandMeadowPigment(x:number,z:number,out:T.Color){
 const t=islandMeadowPatch(x,z),a=MEADOW_STYLE.low,b=MEADOW_STYLE.high;
 return out.setRGB(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t).multiplyScalar(.94);
}
export function makeIslandSurfaceMaterial(tiles:IslandGroundTiles,mode:'turf'|'earth'|'trail',referencePaint=false,villageRoad=false){
 const trail=mode==='trail', road=trail&&villageRoad, relief=referencePaint&&mode==='turf'&&!!tiles.cliff;
 const facets=!!tiles.spring&&!!tiles.outcrop&&referencePaint&&mode==='turf';
 const layer=tiles.studioPaint,spring=!!tiles.spring,plaza=mode==='turf'&&tiles.plazaArt;
 const matchGrassLook=!!(tiles.mapBaruGrass&&tiles.matchGrassLook&&spring),matchTurf=matchGrassLook&&mode==='turf';
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1,toneMapped:false,side:mode==='turf'?T.FrontSide:T.DoubleSide,transparent:trail,depthWrite:!trail,forceSinglePass:trail});
 material.name=ISLAND_SURFACE_REVISION+' '+mode;
 material.onBeforeCompile=shader=>{
  shader.uniforms.grass={value:tiles.grass};shader.uniforms.earth={value:tiles.earth};
  if(facets){shader.uniforms.outcrop={value:tiles.outcrop};shader.uniforms.turfEdge={value:tiles.edge};}
  if(layer)Object.assign(shader.uniforms,layer.uniforms);
  if(road)shader.uniforms.roadEarth={value:tiles.roadEarth??tiles.earth};
  if(relief) shader.uniforms.cliffRelief={value:tiles.cliff};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 islandWorld; varying vec3 islandNorm;
   ${road?'attribute float trailCross; attribute float trailTip; varying float vTrailCross; varying float vTrailTip;':''}
   ${trail?'attribute float trailWeight; varying float vTrailWeight;':''}
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   islandWorld=(modelMatrix*vec4(position,1.)).xyz; islandNorm=normal;
   ${road?'vTrailCross=trailCross; vTrailTip=trailTip;':''}
   ${trail?'vTrailWeight=trailWeight;':''}
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 islandWorld; varying vec3 islandNorm;
   ${facets?'uniform sampler2D outcrop,turfEdge;':relief?'uniform sampler2D cliffRelief;':''}
   ${road?'uniform sampler2D roadEarth; varying float vTrailCross; varying float vTrailTip;':''}
   ${trail?'varying float vTrailWeight;':''}
   ${spring?islandSpringPaintFor(tiles.mapBaruGrass,matchGrassLook,true):''}
   ${facets&&tiles.referenceCliff?fallFootStoneGLSL:''}
  `+masterplanGroundPaint+(layer?terrainMaskGLSL+(layer.palette?studioSurfaceGLSL:''):'')).replace('#include <map_fragment>',`#include <map_fragment>
   vec2 xz=islandWorld.xz;
   float islandPatch=clamp(.5+.34*sin(xz.x*.19+sin(xz.y*.14)*.9)*cos(xz.y*.17-xz.x*.11)+.23*sin(xz.x*.39-xz.y*.31),0.,1.);
   vec3 n=normalize(islandNorm);
   float dirt=${trail?'vTrailWeight':mode==='earth'?'1.':'(1.-smoothstep(.48,.82,n.y))*smoothstep(.2,1.6,islandWorld.y)*.76'};
   ${spring?`
   vec3 grassColor=springGrass(grass,xz);
   vec3 earthColor=springEarth(earth,xz);
   float doorstep=length((xz-vec2(-7.1,14.65))/vec2(3.5,1.52));
   float wear=1.-smoothstep(.38,1.23,doorstep+(grassColor.g-.27)*1.5);
   grassColor=mix(grassColor,earthColor,wear*.94);
   vec3 painted=mix(grassColor,earthColor,dirt);
   ${facets?(tiles.referenceCliff?referenceRockPaint:rockPaint):''}
   ${road?springTrailPaint:''}
   `:`
   vec3 painted=terrainPaint(xz,dirt,n,vec2(islandPatch,0.));
   ${referencePaint?(mode==='turf'?(relief?reliefTurfPaint:referenceTurfPaint):referenceEarthPaint):''}
   ${road?(tiles.mapBaruGrass?villageRoadPaint.replace(/vec3 verge=[\s\S]*?;/,'vec3 verge=springGrass(grass,xz);'):villageRoadPaint):''}
   `}
   ${plaza?plazaSurfacePaint:''}
   ${layer?`
   float brush=studioTerrainAt(xz);
   vec3 brushGrass=${spring?'grassColor':`terrainPaint(xz,0.,n,vec2(islandPatch,0.))
      *mix(vec3(.73,1.11,.81),vec3(1.045,1.24,.68),smoothstep(.16,.86,islandPatch))`};
   vec3 brushSoil=${spring?'earthColor':'terrainPaint(xz,1.,n,vec2(islandPatch,0.))*vec3(1.10,1.04,.91)+vec3(.065,.042,.014)'};
   painted=mix(painted,mix(brushGrass,brushSoil,step(0.,brush)),clamp(abs(brush),0.,1.));
   ${trail?'diffuseColor.a*=1.-clamp(-brush,0.,1.);':''}
   `:''}
   ${matchTurf?`
   float meadowFace=1.-smoothstep(.12,.52,dirt);
   ${facets?'meadowFace*=1.-soilBand;':''}
   meadowFace*=1.-wear*.94;
   ${layer?'meadowFace*=1.-clamp(max(-brush,0.),0.,1.);':''}
   `:''}
   // Keep this scene's real shadow reception without multiplying the shared pigment by full sunlight.
   diffuseColor.rgb=painted*.78;
   ${layer?.palette?`diffuseColor.rgb=studioSurfaceColor(diffuseColor.rgb,islandWorld,step(abs(n.z),abs(n.x)));
    ${trail?'diffuseColor.a*=1.-smoothstep(.0,.9,mod(floor(texture2D(studioSurfaceMask,(xz-studioTerrainRect.xy)/studioTerrainRect.zw).r*255.+.5),16.)/15.);':''}`:''}
   ${trail&&!road?'diffuseColor.a*=smoothstep(.06,.42,vTrailWeight);':''}
  `);
  if(matchTurf)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   // Reuse the shadow already present in the direct light, rather than another shadow lookup.
   float meadowLight=dot(outgoingLight/max(diffuseColor.rgb,vec3(.015)),vec3(.2126,.7152,.0722));
   float meadowShade=mix(.80,1.015,smoothstep(.47,1.21,meadowLight));
   outgoingLight=mix(outgoingLight,(diffuseColor.rgb/.78)*meadowShade,meadowFace*.91);
   #include <opaque_fragment>
  `);
  if(facets)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+rockBump);
  if(relief) shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',reliefNormals);
 };
 material.customProgramCacheKey=()=>ISLAND_SURFACE_REVISION+'-'+mode+(referencePaint?'|'+ISLAND_REFERENCE_SURFACE:'')+(facets?'|'+(tiles.referenceCliff?ISLAND_REFERENCE_CLIFF:'painted-outcrop-v1'):relief?'|'+ISLAND_CLIFF_RELIEF:'')+(road?'|'+ISLAND_VILLAGE_ROAD:'')+(layer?'|island-studio-paint-v1':'')+(layer?.palette?'|surface-palette-v1':'')+(spring?'|'+ISLAND_YARD_TERRAIN:'')+(plaza?'|'+ISLAND_PLAZA_ART:'')+(tiles.mapBaruGrass?'|'+ISLAND_MAP_BARU_TURF:'')+(matchGrassLook?'|'+ISLAND_MEADOW_LOOK:'');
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

