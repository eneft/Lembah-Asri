import * as T from 'three';
import {ROCK_PAINT_GLSL} from './masterplanRockPaint.ts';

export const ISLAND_ROCK_ALBEDO='konsep-lama-rock-map-baru-02-v1';
export async function loadIslandRockArt(anisotropy:number){
 const map=await new T.TextureLoader().loadAsync('./textures/terrain/island_rock_map_baru_02.webp');
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
 map.anisotropy=anisotropy;
 return map;
}
/** Match Map Baru's plain stone 02 surface, not its underlying shape. This
 * projection also works on the old unwrapped or merged primitive scenery. */
export function applyIslandRockArt(m:T.MeshStandardMaterial,tile:T.Texture,wet=false,softFalls=false){
 if(m.userData.islandRockAlbedo)return;
 m.userData.islandRockAlbedo=ISLAND_ROCK_ALBEDO;
 const before=m.onBeforeCompile,key=m.customProgramCacheKey();
 const varying='varying vec3 oldRockP; varying vec3 oldRockN;\n';
 m.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.oldRockPaint={value:tile};
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\noldRockP=position;oldRockN=normal;');
  shader.fragmentShader=varying+'uniform sampler2D oldRockPaint;\n'+ROCK_PAINT_GLSL+
   shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 rockFacing=normalize(oldRockN);
    vec3 mineral=originalStonePaint(oldRockPaint,oldRockP${softFalls?'*.76':''},rockFacing);
    float rockValue=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    mineral*=mix(.76,1.16,smoothstep(.10,.52,rockValue));
    mineral*=${wet?'vec3(.83,.91,.94)':'vec3(1.10,1.04,.93)'};
    diffuseColor.rgb=mix(diffuseColor.rgb,mineral,${softFalls?'.44':'.78'});
   `);
 };
 m.customProgramCacheKey=()=>key+'|'+ISLAND_ROCK_ALBEDO+(wet?'-wet':'-dry')+(softFalls?'-soft-falls':'');
 m.needsUpdate=true;
}
