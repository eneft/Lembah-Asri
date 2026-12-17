import * as THREE from 'three';
import {TERRAIN_PAINT_SIZE,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {readTerrainMask,packTerrainMask,stampTerrain,type PaintBounds,type PaintBrush} from './studioTerrainMask.ts';

import {stampStudioSurface} from './studioSurfacePalette.ts';

export function createStudioTerrainLayer(bounds:PaintBounds,data?:ReleaseTerrainPaint|null,river?:ReleaseTerrainPaint|null,palette?:{data?:ReleaseTerrainPaint|null;atlas:THREE.Texture}){
 const bytes=readTerrainMask(data);
 const riverBytes=readTerrainMask(river);
 const riverTexture=new THREE.DataTexture(riverBytes,TERRAIN_PAINT_SIZE,TERRAIN_PAINT_SIZE,THREE.RedFormat,THREE.UnsignedByteType);
 riverTexture.minFilter=riverTexture.magFilter=THREE.LinearFilter;
 riverTexture.name='Studio riverbank materials';riverTexture.needsUpdate=true;
 const texture=new THREE.DataTexture(bytes,TERRAIN_PAINT_SIZE,TERRAIN_PAINT_SIZE,THREE.RedFormat,THREE.UnsignedByteType);
 texture.minFilter=texture.magFilter=THREE.LinearFilter;
 texture.name='Studio terrain paint';texture.needsUpdate=true;
 const paletteBytes=readTerrainMask(palette?.data);
 const paletteTexture=new THREE.DataTexture(paletteBytes,TERRAIN_PAINT_SIZE,TERRAIN_PAINT_SIZE,THREE.RedFormat,THREE.UnsignedByteType);
 paletteTexture.name='Studio surface palette mask';paletteTexture.needsUpdate=true;
 const uniforms={studioSurfaceMask:{value:paletteTexture},studioSurfaceAtlas:{value:palette?.atlas??null},studioRiverMask:{value:riverTexture},studioTerrainMask:{value:texture},studioTerrainRect:{value:new THREE.Vector4(bounds.minX,bounds.minZ,bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)}};
 return {uniforms,palette:!!palette,paletteSnapshot:()=>paletteBytes.slice(),
  replacePalette(snapshot:Uint8Array){paletteBytes.set(snapshot);paletteTexture.needsUpdate=true;},
  encodePalette:()=>packTerrainMask(paletteBytes),applyPalette(value:ReleaseTerrainPaint|null){paletteBytes.set(readTerrainMask(value));paletteTexture.needsUpdate=true;},
  stampPalette(x:number,z:number,brush:{radius:number;strength:number;hardness:number;material:number},initial:Uint8Array){return stampStudioSurface(paletteBytes,bounds,x,z,brush,initial);},
  snapshot:()=>bytes.slice(),replace(snapshot:Uint8Array){bytes.set(snapshot);texture.needsUpdate=true;},
  riverSnapshot:()=>riverBytes.slice(),replaceRiver(snapshot:Uint8Array){riverBytes.set(snapshot);riverTexture.needsUpdate=true;},
  encodeRiver:()=>packTerrainMask(riverBytes),applyRiver(value:ReleaseTerrainPaint|null){riverBytes.set(readTerrainMask(value));riverTexture.needsUpdate=true;},
  stampRiver(x:number,z:number,brush:PaintBrush,baseline:Uint8Array){return stampTerrain(riverBytes,bounds,x,z,brush,baseline);},
  encode:()=>packTerrainMask(bytes),apply(value:ReleaseTerrainPaint|null){bytes.set(readTerrainMask(value));texture.needsUpdate=true;},
  stamp(x:number,z:number,brush:PaintBrush,baseline:Uint8Array){return stampTerrain(bytes,bounds,x,z,brush,baseline);},flush(){texture.needsUpdate=true;riverTexture.needsUpdate=true;paletteTexture.needsUpdate=true;}};
}
export type StudioTerrainLayer=ReturnType<typeof createStudioTerrainLayer>;
export const terrainMaskGLSL=`
uniform sampler2D studioTerrainMask;
uniform vec4 studioTerrainRect;
float studioTerrainAt(vec2 p){
 return (texture2D(studioTerrainMask,(p-studioTerrainRect.xy)/studioTerrainRect.zw).r*255.-128.)/127.;
}`;
export const riverMaskGLSL=`
uniform sampler2D studioRiverMask;
float studioRiverAt(vec2 p){
 return (texture2D(studioRiverMask,(p-studioTerrainRect.xy)/studioTerrainRect.zw).r*255.-128.)/127.;
}`;

export function maskMeadowMaterial(material:THREE.MeshBasicMaterial,layer:StudioTerrainLayer){
 const previous=material.onBeforeCompile,cache=material.customProgramCacheKey.bind(material);
 const key=cache();
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  Object.assign(shader.uniforms,layer.uniforms);
  shader.vertexShader=terrainMaskGLSL+'\nvarying float studioMeadowVis;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vec2 studioRoot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;
  float studioNoise=fract(sin(dot(studioRoot,vec2(127.1,311.7)))*43758.5453);
  float studioDirt=clamp(studioTerrainAt(studioRoot),0.,1.);
  studioMeadowVis=step(studioDirt,studioNoise);
  `);
  shader.fragmentShader='varying float studioMeadowVis;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(studioMeadowVis<.5)discard;');
 };
 material.customProgramCacheKey=()=>key+'-studio-terrain';
}
