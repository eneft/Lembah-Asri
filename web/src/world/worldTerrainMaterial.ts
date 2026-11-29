import * as THREE from 'three';
import { WORLD_TERRAIN, makeWorldTerrainMask } from './worldTerrainMasks.ts';

export type WorldTerrainAlbedos={grass:THREE.Texture;dirt:THREE.Texture};
export type WorldTerrainPaint={mask:THREE.DataTexture;grass:THREE.Texture;dirt:THREE.Texture};
type PaintSurface='ground'|'garden'|'shoulder'|'bank';

/** The entire scene shares these THREE texture instances, not one per mesh. */
export function createWorldTerrainPaint(albedo:WorldTerrainAlbedos,size:number=WORLD_TERRAIN.maskSize):WorldTerrainPaint{
  const mask=new THREE.DataTexture(makeWorldTerrainMask(size),size,size,THREE.RGBAFormat);
  mask.name='Home world — continuous RGBA paint weights';
  mask.flipY=false;mask.colorSpace=THREE.NoColorSpace;
  mask.minFilter=mask.magFilter=THREE.LinearFilter;
  mask.wrapS=mask.wrapT=THREE.ClampToEdgeWrapping;
  mask.generateMipmaps=false;mask.needsUpdate=true;
  const tile=(source:THREE.Texture)=>{
    const t=source.clone();
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;return t;
  };
  return {mask,grass:tile(albedo.grass),dirt:tile(albedo.dirt)};
}
export function disposeWorldTerrainPaint(paint:WorldTerrainPaint){
  paint.mask.dispose();paint.grass.dispose();paint.dirt.dispose();
}

/** Identical global atlas sampling on sculpted surfaces with different local UV0.
 * Never alter the native alpha/geometry UVs of the creek or garden.
 */
export function bindWorldTerrainPaint(material:THREE.MeshBasicMaterial,paint:WorldTerrainPaint,
  surface:PaintSurface='ground'):THREE.MeshBasicMaterial{
  if(material.userData.worldTerrainUV==='single-global-atlas')return material;
  const previous=material.onBeforeCompile;
  const priorKey=material.customProgramCacheKey();
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.uniforms.uTerrainWeights={value:paint.mask};
    shader.uniforms.uWorldGrass={value:paint.grass};
    shader.uniforms.uWorldDirt={value:paint.dirt};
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
      'vec2 q=terrainXZ*.25;',
      'vec2 wobble=.10*vec2(sin(terrainXZ.y*.34),cos(terrainXZ.x*.31));',
      'vec3 gA=texture2D(uWorldGrass,q+wobble).rgb;',
      'vec3 gB=texture2D(uWorldGrass,mat2(.81,-.59,.59,.81)*q*.43+.37).rgb;',
      'vec3 grassPaint=mix(gA,gB,.32);',
      'grassPaint=grassPaint*vec3(.84,1.03,1.62)+vec3(0.,0.,.027);',
      'vec3 dirtPaint=texture2D(uWorldDirt,terrainXZ*.28+wobble).rgb;',
      'dirtPaint=mix(dirtPaint,vec3(dot(dirtPaint,vec3(.30,.59,.11))),.28)*vec3(.88,.94,.90);',
      'vec3 dryPaint=grassPaint*vec3(1.03,.98,.85);',
      'vec3 rootPaint=dirtPaint*vec3(.82,.84,.78);',
      'vec3 worldPigment=grassPaint*weights.r+dirtPaint*weights.g+dryPaint*weights.b+rootPaint*weights.a;',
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
      shader.fragmentShader.replace(hook,hook+'\n{\n'+sample+'\n}')
    ].join('\n');
    if(surface==='garden'){
      // The sculpted bed retains its original state and actual relief. All
      // other flat courtyard pixels are drawn ONLY by the new opaque ground.
      shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
        '#include <alphamap_fragment>\nif(vPlotPaint.z<=.00001)discard;');
    }
  };
  material.customProgramCacheKey=()=>priorKey+'|'+WORLD_TERRAIN.revision+'|'+surface;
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
