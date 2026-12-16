import {terrainMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';
import {ISLAND_VILLAGE_ROAD} from './duplicateIslandRoadArt.ts';
import * as T from 'three';
import {masterplanGroundPaint} from './masterplanGroundPaint.ts';
import {MEADOW_STYLE} from './masterplanMeadowStyle.ts';
import {ISLAND_PLAZA} from './duplicateIslandPlazaLayout.ts';

export const ISLAND_SURFACE_REVISION='island-map-baru-surface-v1';
export const ISLAND_REFERENCE_SURFACE='konsep-lama-terrain-reference-v2';
export const ISLAND_YARD_TERRAIN='konsep-lama-pekarangan-alun-alun-turf-v2';
export const ISLAND_SOIL_ALBEDO='konsep-lama-loam-albedo-v1';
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
const yardTerrainPaint=`
   // Feather the surface into the existing world rather than overlaying a flat lawn.
   vec2 yard=abs(xz-vec2(-3.5,15.1));
   vec2 plaza=abs(xz-vec2(${ISLAND_PLAZA.x},${ISLAND_PLAZA.z.toFixed(1)}));
   float yardEdge=max(yard.x-8.9,yard.y-5.5);
   float plazaEdge=max(plaza.x-${ISLAND_PLAZA.halfX},plaza.y-${ISLAND_PLAZA.halfZ});
   float lawn=(1.-smoothstep(.10,1.58,min(yardEdge,plazaEdge)))*smoothstep(.73,.92,n.y);
   vec2 broadUV=xz*.29+vec2(.09*sin(xz.y*.47),.07*cos(xz.x*.39));
   vec2 fineUV=mat2(.79,.61,-.61,.79)*xz*.57+vec2(.41,.17);
   vec3 broad=texture2D(yardMeadow,broadUV).rgb;
   vec3 fine=texture2D(yardMeadow,fineUV).rgb;
   vec3 lawnGrass=mix(broad,fine,.38)*mix(vec3(.77,.97,.90),vec3(1.04,1.14,.86),islandPatch);
   // A worn apron merges with the existing path in front of the house.
   float doorstep=length((xz-vec2(-7.1,14.65))/vec2(3.5,1.52));
   float wear=(1.-smoothstep(.54,1.22,doorstep+(broad.g-.34)*1.6))*lawn;
   if(wear>.001){
    lawnGrass=mix(lawnGrass,texture2D(footpath,broadUV).rgb,wear*.94);
   }
`;
const villageRoadPaint=(localLawn:boolean)=>`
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
   ${localLawn?`
   verge=mix(verge,lawnGrass,lawn);
   vec3 clay=texture2D(footpath,broadUV).rgb;
   vec3 dryEarth=mix(clay,texture2D(footpath,fineUV).rgb,.33);
   pathBase=dryEarth*mix(.90,1.04,islandPatch);
   // Small rooted patches creep onto the worn shoulder while the centre stays clear.
   float blades=smoothstep(.22,.46,broad.g)*smoothstep(.32,.76,abs(vTrailCross));
   verge=mix(verge,lawnGrass,.42*blades);
   shoulderMask=clamp(shoulderMask-.28*blades,0.,1.);
   `:''}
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
const rockBump=`
   vec3 surfaceX=dFdx(-vViewPosition), surfaceY=dFdy(-vViewPosition);
   vec3 r1=cross(surfaceY,normal), r2=cross(normal,surfaceX);
   float det=dot(surfaceX,r1);
   normal=normalize(max(abs(det),1e-8)*normal-sign(det)*stoneFace*.075*(dFdx(rockHeight)*r1+dFdy(rockHeight)*r2));
`;
export type IslandGroundTiles={grass:T.Texture;earth:T.Texture;outcrop?:T.Texture;edge?:T.Texture;workshop?:T.Texture;current?:T.Texture;cliff?:T.Texture;roadEarth?:T.Texture;yardMeadow?:T.Texture;footpath?:T.Texture;studioPaint?:StudioTerrainLayer;loam?:boolean};
export async function loadIslandGroundTiles(anisotropy:number,withCliffRelief=false,withLoam=false,painted=false):Promise<IslandGroundTiles>{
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
  const [grass,earth,outcrop,edge,workshop,current,roadEarth,yardMeadow,footpath]=await Promise.all([
   load('meadow'),withLoam?load('lane'):tile('spring_earth_ground.webp?v=33ae152'),
   withCliffRelief?load('outcrop'):undefined,withCliffRelief?load('turf-edge'):undefined,
   load('workshop'),load('current'),tile('spring_earth_ground.webp?v=33ae152'),load('spring-turf'),load('spring-footpath')
  ]);
  if(edge)edge.wrapT=T.ClampToEdgeWrapping;
  workshop.colorSpace=current.colorSpace=T.NoColorSpace;
  return {grass,earth,outcrop,edge,workshop,current,roadEarth,yardMeadow,footpath,loam:withLoam};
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
 const facets=!!tiles.outcrop&&referencePaint&&mode==='turf';
 const layer=tiles.studioPaint,localLawn=!!tiles.yardMeadow&&(mode==='turf'||road);
 const material=new T.MeshStandardMaterial({color:0xffffff,roughness:1,toneMapped:false,side:mode==='turf'?T.FrontSide:T.DoubleSide,transparent:trail,depthWrite:!trail,forceSinglePass:trail});
 material.name=ISLAND_SURFACE_REVISION+' '+mode;
 material.onBeforeCompile=shader=>{
  shader.uniforms.grass={value:tiles.grass};shader.uniforms.earth={value:tiles.earth};
  if(facets){shader.uniforms.outcrop={value:tiles.outcrop};shader.uniforms.turfEdge={value:tiles.edge};}
  if(localLawn){shader.uniforms.yardMeadow={value:tiles.yardMeadow};shader.uniforms.footpath={value:tiles.footpath??tiles.earth};}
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
   ${localLawn?'uniform sampler2D yardMeadow; uniform sampler2D footpath;':''}
  `+masterplanGroundPaint+(layer?terrainMaskGLSL:'')).replace('#include <map_fragment>',`#include <map_fragment>
   vec2 xz=islandWorld.xz;
   float islandPatch=clamp(.5+.34*sin(xz.x*.19+sin(xz.y*.14)*.9)*cos(xz.y*.17-xz.x*.11)+.23*sin(xz.x*.39-xz.y*.31),0.,1.);
   vec3 n=normalize(islandNorm);
   float dirt=${trail?'vTrailWeight':mode==='earth'?'1.':'(1.-smoothstep(.48,.82,n.y))*smoothstep(.2,1.6,islandWorld.y)*.76'};
   vec3 painted=${facets?'vec3(0.)':'terrainPaint(xz,dirt,n,vec2(islandPatch,0.))'};
   ${facets?`
   vec2 uv=xz*.22+vec2(.035*sin(xz.y*.61),.041*cos(xz.x*.49));
   vec3 turf=mix(texture2D(grass,uv).rgb,texture2D(grass,mat2(.61,-.79,.79,.61)*xz*.09).rgb,.36);
   vec3 grassColor=turf*mix(vec3(.80,.92,.85),vec3(1.12,1.06,.86),islandPatch);
   vec3 earthColor=texture2D(earth,xz*.32).rgb;
   ${rockPaint}
   `:referencePaint?(mode==='turf'?(relief?reliefTurfPaint:referenceTurfPaint):referenceEarthPaint):''}
   ${localLawn?yardTerrainPaint:''}
   ${localLawn&&!trail?'painted=mix(painted,lawnGrass,lawn);':''}
   ${road?villageRoadPaint(localLawn):''}
   ${layer?`
   float brush=studioTerrainAt(xz);
   vec3 brushGrass=terrainPaint(xz,0.,n,vec2(islandPatch,0.))
      *mix(vec3(.73,1.11,.81),vec3(1.045,1.24,.68),smoothstep(.16,.86,islandPatch));
   ${localLawn?'brushGrass=mix(brushGrass,lawnGrass,lawn);':''}
   vec3 brushSoil=terrainPaint(xz,1.,n,vec2(islandPatch,0.))*vec3(1.10,1.04,.91)+vec3(.065,.042,.014);
   painted=mix(painted,mix(brushGrass,brushSoil,step(0.,brush)),clamp(abs(brush),0.,1.));
   ${trail?'diffuseColor.a*=1.-clamp(-brush,0.,1.);':''}
   `:''}
   // Keep this scene's real shadow reception without multiplying the shared pigment by full sunlight.
   diffuseColor.rgb=painted*.78;
   ${trail&&!road?'diffuseColor.a*=smoothstep(.06,.42,vTrailWeight);':''}
  `);
  if(facets)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+rockBump);
  if(relief) shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',reliefNormals);
 };
 material.customProgramCacheKey=()=>ISLAND_SURFACE_REVISION+'-'+mode+(referencePaint?'|'+ISLAND_REFERENCE_SURFACE:'')+(facets?'|painted-outcrop-v1':relief?'|'+ISLAND_CLIFF_RELIEF:'')+(road?'|'+ISLAND_VILLAGE_ROAD:'')+(layer?'|island-studio-paint-v1':'')+(localLawn?'|'+ISLAND_YARD_TERRAIN:'');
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

