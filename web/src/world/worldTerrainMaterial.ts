import * as THREE from 'three';
import { WORLD_TERRAIN, makeWorldTerrainMask } from './worldTerrainMasks.ts';
import { WARM_GRASS_GLSL } from './grassPalette.ts';
import { HOME_FOOTPATH_PAINT } from './homeFootpathPaint.ts';
import { HOME_UNIFIED_GRASS } from './unifiedHomeGrass.ts';

export type WorldTerrainAlbedos={grass:THREE.Texture;dirt:THREE.Texture;custom?:THREE.Texture};
export type WorldTerrainPaint={mask:THREE.DataTexture;grass:THREE.Texture;dirt:THREE.Texture;custom?:THREE.Texture};
type PaintSurface='ground'|'garden'|'shoulder'|'bank';

export const WORLD_ALBEDO_FILES = {
  // This green brush pigment is already used by the accepted home courtyard's
  // riverside art pass; it matches the front-yard brush shapes rather than
  // copying the yellow distant hillside from the same reference screenshot.
  grass: './textures/terrain/creek_meadow.webp',
  dirt: HOME_FOOTPATH_PAINT.url
} as const;

// One authored map for the complete absolute X/Z domain, never repeated.
export const CUSTOM_WORLD_ALBEDO='./textures/terrain/world_albedo.webp';
// The global map owns layout; only neutral, metre-scale detail is repeated.
export const CUSTOM_WORLD_PIGMENT=`
vec3 worldCustomPigment(vec2 uv,vec2 xz){
  vec3 base=texture2D(uWorldCustom,clamp(uv,vec2(0.),vec2(1.))).rgb;
  float earth=smoothstep(.018,.095,base.r-base.g);
  vec2 phase=worldGrassPhase(xz);
  vec2 local=xz*.62+phase*.55;
  vec3 fineA=texture2D(uWorldGrass,local).rgb;
  vec3 fineB=texture2D(uWorldGrass,mat2(.71,-.48,.48,.71)*local+vec2(.37,.19)).rgb;
  float meadowDetail=dot(mix(fineA,fineB,.36),vec3(.26,.65,.09));
  float soilDetail=dot(texture2D(uWorldDirt,xz*.72+phase*.38).rgb,vec3(.26,.65,.09));
  // Multiplicative value detail cannot create a second road or new color band.
  float fine=mix(clamp((meadowDetail-.28)*.26,-.075,.075),
    clamp((soilDetail-.30)*.22,-.065,.065),earth);
  float softLight=.012*sin(xz.x*.24+xz.y*.13)*cos(xz.y*.18-xz.x*.09);
  return clamp(base*(1.+fine+softLight),0.,1.);
}`;

let worldAlbedos: Promise<WorldTerrainAlbedos | undefined> | undefined;

export function loadWorldTerrainAlbedos() {
  if (!worldAlbedos) {
    const loader = new THREE.TextureLoader();
    worldAlbedos = Promise.all([
      loader.loadAsync(WORLD_ALBEDO_FILES.grass),
      loader.loadAsync(WORLD_ALBEDO_FILES.dirt),
      loader.loadAsync(CUSTOM_WORLD_ALBEDO).catch(error=>{
        console.warn('[LembahAsri] Custom world albedo unavailable; using original pigments',error);
        return undefined;
      })
    ]).then(([grass, dirt, custom]) => ({grass, dirt, custom})).catch(error => {
      worldAlbedos = undefined;
      console.warn('[LembahAsri] Could not load the painted world terrain', error);
      return undefined;
    });
  }
  return worldAlbedos;
}

// Both the atlas baker and the live material sample the same painted marks in metres.
// Broad, irregular swaths change the scale and direction without cutting the UV at the gate.
export const HOME_REFERENCE_TERRAIN = Object.freeze({
  revision: 'home-front-painterly-antitile-v2',
  grassTileMetres: HOME_UNIFIED_GRASS.uvTileMetres,
  dirtTileMetres: HOME_FOOTPATH_PAINT.tileMetres,
  grassReference: './textures/terrain/creek_meadow.webp',
  dirtReference: HOME_FOOTPATH_PAINT.url,
  broadGrassBlend: .19,
  // Metre-scale, continuously interpolated phase: no per-tile reset at fence.
  macroPhaseMetres: 23,
  macroPhaseAmplitude: .82,
  grassTextureSamples: 2
});

export const WORLD_PIGMENT_GLSL = WARM_GRASS_GLSL.replace('lembahWarmGrass', 'worldReferenceWarmGrass') + `
// Stable, non-periodic phase over the whole 88x94m WORLD X/Z domain.
// Four hashed corner phases are smoothly interpolated in a rotated ~23m
// lattice, with no hard hash transitions and no extra grass texture reads.
// Both runtime surfaces and exported atlas use this exact function.
vec2 worldGrassCellHash(vec2 cell) {
  return fract(sin(vec2(dot(cell,vec2(127.1,311.7)),
                        dot(cell,vec2(269.5,183.3))))*43758.5453);
}
vec2 worldGrassPhase(vec2 xz) {
  vec2 cellUV=mat2(.965,-.262,.262,.965)*(xz/23.0);
  vec2 cell=floor(cellUV);
  vec2 f=fract(cellUV);
  f=f*f*(3.0-2.0*f);
  vec2 lower=mix(worldGrassCellHash(cell),
                 worldGrassCellHash(cell+vec2(1.0,0.0)),f.x);
  vec2 upper=mix(worldGrassCellHash(cell+vec2(0.0,1.0)),
                 worldGrassCellHash(cell+vec2(1.0,1.0)),f.x);
  return mix(lower,upper,f.y)-vec2(.5);
}
vec3 worldTerrainPigment(vec2 xz, vec4 weights) {
  // Preserve the accepted home scene's gentle 8m world UV, not the former
  // 3m rotated swatches. Fine and broad strokes remain in the same frame.
  vec2 warp = .042 * vec2(sin(xz.y*.092+xz.x*.034), sin(xz.x*.078-xz.y*.041));
  // Retain the approved eight-metre brush scale while de-phasing repeats
  // smoothly across the yard, gate, riverbanks, hills and village.
  vec2 grassUV = xz * .125 + warp + .82 * worldGrassPhase(xz);
  vec2 wideUV = mat2(.73,-.31,.31,.73)*grassUV + vec2(.19,.43);
  vec3 meadowA = texture2D(uWorldGrass,grassUV).rgb;
  vec3 meadowB = texture2D(uWorldGrass,wideUV).rgb;
  vec3 grass = worldReferenceWarmGrass(mix(meadowA,meadowB,.19));
  // The approved footpath's subdued warm earth: no yellow ochre ribbons.
  vec3 earthA = texture2D(uWorldDirt,xz*.125+warp).rgb;
  float earthValue = dot(earthA,vec3(.30,.59,.11));
  vec3 earth = mix(earthA,vec3(earthValue),.25)*vec3(.86,.91,.88);
  vec3 dry = grass * vec3(1.035,1.005,.96);
  vec3 roots = earth * vec3(.82,.84,.78);
  vec3 verge = (grass*weights.r+dry*weights.b+roots*weights.a)/max(1.0-weights.g,.0001);
  // Protect the compacted road centre. Painterly breakup is restricted to
  // transitional weights; no new road or terrain geometry is introduced.
  float marks = dot(meadowA-meadowB,vec3(.26,.65,.09));
  float tread = weights.g + 4.0*weights.g*(1.0-weights.g)*clamp(marks,-.11,.11);
  return mix(verge,earth,clamp(tread,0.0,1.0));
}`;

/** The entire scene shares these THREE texture instances, not one per mesh. */
export function createWorldTerrainPaint(albedo:WorldTerrainAlbedos,size:number=WORLD_TERRAIN.maskSize):WorldTerrainPaint{
  const mask=new THREE.DataTexture(makeWorldTerrainMask(size),size,size,THREE.RGBAFormat);
  mask.name='Home world — continuous RGBA paint weights';
  mask.flipY=false;mask.colorSpace=THREE.NoColorSpace;
  mask.minFilter=mask.magFilter=THREE.LinearFilter;
  mask.wrapS=mask.wrapT=THREE.ClampToEdgeWrapping;
  mask.generateMipmaps=false;mask.needsUpdate=true;
  const tile=(source:THREE.Texture,wrap:THREE.Wrapping)=>{
    const t=source.clone();
    t.wrapS=t.wrapT=wrap;
    t.colorSpace=THREE.SRGBColorSpace;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
  };
  return {mask,grass:tile(albedo.grass,THREE.MirroredRepeatWrapping),dirt:tile(albedo.dirt,THREE.RepeatWrapping),
    custom:albedo.custom?tile(albedo.custom,THREE.ClampToEdgeWrapping):undefined};
}
export function disposeWorldTerrainPaint(paint:WorldTerrainPaint){
  paint.mask.dispose();paint.grass.dispose();paint.dirt.dispose();paint.custom?.dispose();
}

/** Identical global atlas sampling on sculpted surfaces with different local UV0.
 * Never alter the native alpha/geometry UVs of the creek or garden.
 */
export function bindWorldTerrainPaint(material:THREE.MeshBasicMaterial,paint:WorldTerrainPaint,
  surface:PaintSurface='ground'):THREE.MeshBasicMaterial{
  if(material.userData.worldReferenceLivePaint===HOME_REFERENCE_TERRAIN.revision)return material;
  const previous=material.onBeforeCompile;
  const priorKey=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.uTerrainWeights={value:paint.mask};
    shader.uniforms.uWorldGrass={value:paint.grass};
    shader.uniforms.uWorldDirt={value:paint.dirt};
    if(paint.custom)shader.uniforms.uWorldCustom={value:paint.custom};
    shader.uniforms.uWorldDomain={value:new THREE.Vector4(
      WORLD_TERRAIN.minX,WORLD_TERRAIN.minZ,WORLD_TERRAIN.width,WORLD_TERRAIN.depth)};
    shader.vertexShader='varying vec3 vTerrainWorld;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvTerrainWorld=(modelMatrix*vec4(transformed,1.0)).xyz;');
    // Garden paint runs AFTER this base paint; wet-bank stone runs BEFORE its
    // height-dependent blend so the original underwater/wet pigment survives.
    const hook=surface==='bank'?'#include <color_fragment>':'#include <map_fragment>';
    const sample=[
      'vec2 terrainXZ=vTerrainWorld.xz;',
      'vec2 vWorldTerrainUV=(terrainXZ-uWorldDomain.xy)/uWorldDomain.zw;',
      'vec4 weights=texture2D(uTerrainWeights,vWorldTerrainUV);',
      'weights/=max(dot(weights,vec4(1.)),.0001);',
      'vec3 worldPigment=worldTerrainPigment(terrainXZ,weights);',
      ...(paint.custom?['worldPigment=worldCustomPigment(vWorldTerrainUV,terrainXZ);']:[]),
      surface==='bank'
        ?'diffuseColor.rgb=mix(diffuseColor.rgb,worldPigment,smoothstep(-.15,.055,vTerrainWorld.y));'
        :'diffuseColor.rgb=worldPigment;'
    ].join('\n');
    shader.fragmentShader=[
      'varying vec3 vTerrainWorld;',
      'uniform sampler2D uTerrainWeights;',
      'uniform sampler2D uWorldGrass;',
      'uniform sampler2D uWorldDirt;',
      'uniform vec4 uWorldDomain;',
      WORLD_PIGMENT_GLSL,
      ...(paint.custom?['uniform sampler2D uWorldCustom;',CUSTOM_WORLD_PIGMENT]:[]),
      shader.fragmentShader.replace(hook,hook+'\n{\n'+sample+'\n}')
    ].join('\n');
    if(surface==='garden'){
      // The sculpted bed retains its original state and actual relief. All
      // other flat courtyard pixels are drawn ONLY by the new opaque ground.
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
        '#include <alphamap_fragment>\nif(vPlotPaint.z<=.00001)discard;');
    }
  };
  material.customProgramCacheKey=()=>priorKey+'|'+WORLD_TERRAIN.revision+'|'+HOME_REFERENCE_TERRAIN.revision+'|'+surface+'|'+(paint.custom?'custom-atlas-fine-detail-v2':'original-pigments');
  material.userData.worldReferenceLivePaint=HOME_REFERENCE_TERRAIN.revision;
  material.userData.worldTerrainUV='single-global-atlas';
  material.userData.worldTerrainRevision=WORLD_TERRAIN.revision;
  material.userData.worldTerrainSurface=surface;
  material.needsUpdate=true;
  return material;
}

export function createWorldTerrainMaterial(albedo:WorldTerrainAlbedos,
  size:number=WORLD_TERRAIN.maskSize,shared?:WorldTerrainPaint){
  const paint=shared??createWorldTerrainPaint(albedo,size);
  const material=bindWorldTerrainPaint(new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false}),paint);
  if(!shared)material.addEventListener('dispose',()=>disposeWorldTerrainPaint(paint));
  return material;
}
