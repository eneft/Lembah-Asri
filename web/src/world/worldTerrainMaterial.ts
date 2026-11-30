import * as THREE from 'three';
import { WORLD_TERRAIN, makeWorldTerrainMask } from './worldTerrainMasks.ts';
import { WARM_GRASS_GLSL } from './grassPalette.ts';
import { HOME_FOOTPATH_PAINT } from './homeFootpathPaint.ts';
import {makeMeadowDepthMap} from './meadowDepth.ts';

export type WorldTerrainAlbedos={grass:THREE.Texture;dirt:THREE.Texture};
export type WorldTerrainPaint={mask:THREE.DataTexture;grass:THREE.Texture;dirt:THREE.Texture;depth:THREE.DataTexture};
type PaintSurface='ground'|'garden'|'shoulder'|'bank';

export const WORLD_ALBEDO_FILES = {
  // This green brush pigment is already used by the accepted home courtyard's
  // riverside art pass; it matches the front-yard brush shapes rather than
  // copying the yellow distant hillside from the same reference screenshot.
  grass: './textures/terrain/spring_meadow_ground.webp',
  dirt: './textures/terrain/spring_earth_ground.webp'
} as const;

export const ORIGINAL_WORLD_ALBEDO_FILES={grass:'./textures/terrain/creek_meadow.webp',dirt:HOME_FOOTPATH_PAINT.url} as const;

let worldAlbedos: Promise<WorldTerrainAlbedos | undefined> | undefined;

export function loadWorldTerrainAlbedos() {
  if (!worldAlbedos) {
    const loader = new THREE.TextureLoader();
    worldAlbedos = Promise.all([
      loader.loadAsync(WORLD_ALBEDO_FILES.grass).catch(()=>loader.loadAsync(ORIGINAL_WORLD_ALBEDO_FILES.grass)),
      loader.loadAsync(WORLD_ALBEDO_FILES.dirt).catch(()=>loader.loadAsync(ORIGINAL_WORLD_ALBEDO_FILES.dirt))
    ]).then(([grass, dirt]) => ({grass, dirt})).catch(error => {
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
  revision: 'coordinate-painted-spring-v5-garden-earth',
  grassTileMetres: 4,
  dirtTileMetres: 2.5,
  grassReference: WORLD_ALBEDO_FILES.grass,
  dirtReference: WORLD_ALBEDO_FILES.dirt,
  broadGrassBlend: .36,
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
  vec2 grassUV = xz * .25 + warp + .82 * worldGrassPhase(xz);
  // Secondary finer brush scale: only grass pigment is tiled, never paths.
  vec2 wideUV = mat2(.73,-.31,.31,.73)*(xz*.60+warp+.55*worldGrassPhase(xz)) + vec2(.19,.43);
  vec3 meadowA = texture2D(uWorldGrass,grassUV).rgb;
  vec3 meadowB = texture2D(uWorldGrass,wideUV).rgb;
  vec3 meadow = mix(meadowA,meadowB,.36);
  vec3 grass = mix(meadow,worldReferenceWarmGrass(meadow),.20);
  float broadLight=sin(xz.x*.19+xz.y*.13)*cos(xz.y*.21-xz.x*.09);
  // Richer greens without neon highlights; broad patches preserve depth.
  grass*=vec3(.76,.94,.75)*(1.+broadLight*.12);
  // Independent warm compacted earth. No grass palette, tint or meadow brush sampling.
  vec3 earthA = texture2D(uWorldDirt,xz*.40+warp+.28*worldGrassPhase(xz)).rgb;
  // Authored from the flat footways between garden rows, NOT the raised
  // bed faces or grass. Keep that actual warm brown pigment; no beige wash.
  // Two world scales preserve fine brush marks without regular strip repeats.
  vec3 earthB = texture2D(uWorldDirt,mat2(.83,-.38,.38,.83)*(xz*.85+warp)+vec2(.41,.17)).rgb;
  vec3 earth = mix(earthA,earthB,.32);
  float earthVariation = sin(xz.x*.32+xz.y*.21)*cos(xz.y*.38-xz.x*.16);
  earth*=1.+earthVariation*.045;
  vec3 dry = grass * vec3(1.09,1.025,.96);
  vec3 roots = earth * vec3(.82,.84,.78);
  vec3 verge = (grass*weights.r+dry*weights.b+roots*weights.a)/max(1.0-weights.g,.0001);
  // Protect the compacted road centre. Painterly breakup is restricted to
  // transitional weights; no new road or terrain geometry is introduced.
  float marks = dot(meadowA-meadowB,vec3(.26,.65,.09));
  // Compact core is always pure dirt; organic brush breakup lives only on the narrow fringe.
  float edge=4.0*weights.g*(1.0-weights.g);
  float tread = weights.g + edge*clamp(marks,-.065,.065);
  return mix(verge,earth,clamp(tread,0.0,1.0));
}
vec3 applyMeadowDepth(vec3 pigment,vec2 uv){
  float shade=texture2D(uMeadowDepth,clamp(uv,vec2(0.),vec2(1.))).r;
  return pigment*mix(vec3(.92,.97,1.04),vec3(1.),shade)*shade;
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
  return {mask,grass:tile(albedo.grass,THREE.MirroredRepeatWrapping),dirt:tile(albedo.dirt,THREE.RepeatWrapping),depth:makeMeadowDepthMap()};
}
export function disposeWorldTerrainPaint(paint:WorldTerrainPaint){
  paint.mask.dispose();paint.grass.dispose();paint.dirt.dispose();paint.depth.dispose();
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
    shader.uniforms.uMeadowDepth={value:paint.depth};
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
      'worldPigment=applyMeadowDepth(worldPigment,vWorldTerrainUV);',
      surface==='bank'
        ?'diffuseColor.rgb=mix(diffuseColor.rgb,worldPigment,smoothstep(-.15,.055,vTerrainWorld.y));'
        :'diffuseColor.rgb=worldPigment;'
    ].join('\n');
    shader.fragmentShader=[
      'varying vec3 vTerrainWorld;',
      'uniform sampler2D uTerrainWeights;',
      'uniform sampler2D uWorldGrass;',
      'uniform sampler2D uWorldDirt;',
      'uniform sampler2D uMeadowDepth;',
      'uniform vec4 uWorldDomain;',
      WORLD_PIGMENT_GLSL,
      shader.fragmentShader.replace(hook,hook+'\n{\n'+sample+'\n}')
    ].join('\n');
    if(surface==='garden'){
      // The sculpted bed retains its original state and actual relief. All
      // other flat courtyard pixels are drawn ONLY by the new opaque ground.
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
        '#include <alphamap_fragment>\nif(vPlotPaint.z<=.00001)discard;');
    }
  };
  material.customProgramCacheKey=()=>priorKey+'|'+WORLD_TERRAIN.revision+'|'+HOME_REFERENCE_TERRAIN.revision+'|'+surface+'|meadow-depth-v1';
  material.userData.worldReferenceLivePaint=HOME_REFERENCE_TERRAIN.revision;
  material.userData.worldTerrainUV='single-global-atlas';
  material.userData.worldTerrainRevision=WORLD_TERRAIN.revision;
  material.userData.worldTerrainSurface=surface;
  material.userData.meadowEarthContrast='defined-earth-fringe-v1';
  material.userData.earthPigmentSource='garden-flat-footway-v1';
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
