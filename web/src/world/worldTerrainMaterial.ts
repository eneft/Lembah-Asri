import * as THREE from 'three';
import { WORLD_TERRAIN, makeWorldTerrainMask } from './worldTerrainMasks.ts';

/** Draft shared material: one atlas UV, one RGBA control map.
 * Existing authored grass and dirt tiles provide detail; no floating decals.
 * Dry meadow and root earth derive from these same two source pigments.
 */
export type WorldTerrainAlbedos={grass:THREE.Texture;dirt:THREE.Texture};

export function createWorldTerrainMaterial(albedo:WorldTerrainAlbedos,
  size=WORLD_TERRAIN.maskSize){
  const mask=new THREE.DataTexture(makeWorldTerrainMask(size),size,size,THREE.RGBAFormat);
  mask.name='Home world — continuous RGBA paint weights';
  mask.flipY=false;
  mask.colorSpace=THREE.NoColorSpace;
  mask.minFilter=mask.magFilter=THREE.LinearFilter;
  mask.wrapS=mask.wrapT=THREE.ClampToEdgeWrapping;
  mask.generateMipmaps=false;
  mask.needsUpdate=true;
  // Clone sampler settings, not pixels. Do not mutate current live materials.
  const tile=(source:THREE.Texture)=>{
    const t=source.clone();
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace;
    t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;return t;
  };
  const grass=tile(albedo.grass),dirt=tile(albedo.dirt);
  const material=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  material.onBeforeCompile=(shader)=>{
    shader.uniforms.uTerrainWeights={value:mask};
    shader.uniforms.uWorldGrass={value:grass};
    shader.uniforms.uWorldDirt={value:dirt};
    shader.uniforms.uWorldDomain={value:new THREE.Vector4(
      WORLD_TERRAIN.minX,WORLD_TERRAIN.minZ,WORLD_TERRAIN.width,WORLD_TERRAIN.depth)};
    shader.vertexShader='varying vec2 vWorldTerrainUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvWorldTerrainUV=uv;');
    shader.fragmentShader=[
      'varying vec2 vWorldTerrainUV;',
      'uniform sampler2D uTerrainWeights;',
      'uniform sampler2D uWorldGrass;',
      'uniform sampler2D uWorldDirt;',
      'uniform vec4 uWorldDomain;',
      shader.fragmentShader.replace('#include <map_fragment>',[
        '#include <map_fragment>',
        'vec2 terrainXZ=uWorldDomain.xy+vWorldTerrainUV*uWorldDomain.zw;',
        'vec4 weights=texture2D(uTerrainWeights,vWorldTerrainUV);',
        'weights/=max(dot(weights,vec4(1.)),.0001);',
        // All detail UVs derive from ONE global atlas transform.
        'vec2 q=terrainXZ*.25;',
        'vec2 wobble=.10*vec2(sin(terrainXZ.y*.34),cos(terrainXZ.x*.31));',
        'vec3 gA=texture2D(uWorldGrass,q+wobble).rgb;',
        'vec3 gB=texture2D(uWorldGrass,mat2(.81,-.59,.59,.81)*q*.43+.37).rgb;',
        'vec3 grassPaint=mix(gA,gB,.32);',
        'vec3 dirtPaint=texture2D(uWorldDirt,terrainXZ*.28+wobble).rgb;',
        'dirtPaint=mix(dirtPaint,vec3(dot(dirtPaint,vec3(.30,.59,.11))),.28)*vec3(.88,.94,.90);',
        'vec3 dryPaint=grassPaint*vec3(1.03,.98,.85);',
        'vec3 rootPaint=dirtPaint*vec3(.82,.84,.78);',
        'diffuseColor.rgb=grassPaint*weights.r+dirtPaint*weights.g+dryPaint*weights.b+rootPaint*weights.a;'
      ].join('\n'))
    ].join('\n');
  };
  material.customProgramCacheKey=()=>WORLD_TERRAIN.revision;
  material.userData.worldTerrainUV='single-global-atlas';
  material.userData.worldTerrainRevision=WORLD_TERRAIN.revision;
  material.addEventListener('dispose',()=>{mask.dispose();grass.dispose();dirt.dispose();});
  return material;
}
