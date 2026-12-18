import * as T from 'three';
import {riverX,waterY} from './konsepLimaAreaLayout.ts';

export async function loadArea4Andesite(anisotropy:number){
 const tile=await new T.TextureLoader().loadAsync('./textures/terrain/area4-andesite.webp');
 tile.colorSpace=T.SRGBColorSpace;
 tile.anisotropy=Math.min(anisotropy,4);
 tile.wrapS=tile.wrapT=T.MirroredRepeatWrapping;
 return tile;
}

// Metre-based UV charts on the final, indexed terrain. Store the shared
// components only once: XY faces, ZY returns and XZ shelves. A phase offset
// keeps the submerged stones from inheriting the exact pattern behind them.
export function mapCliffUV(g:T.BufferGeometry,phase=0){
 const p=g.getAttribute('position');
 const front=new Float32Array(2*p.count),bank=new Float32Array(3*p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  front[2*i]=x-15+phase;
  front[2*i+1]=y-.95;
  bank[3*i]=z+14.7+phase;
  bank[3*i+1]=Math.abs(x-riverX(z));
  bank[3*i+2]=y-waterY(z);
 }
 g.setAttribute('uv',new T.BufferAttribute(front,2));
 g.setAttribute('cliffBank',new T.BufferAttribute(bank,3));
}

const varyings=`
 varying vec3 cliffCoord;
 varying vec2 cliffWater;
`;
export function bindCliffUV(shader:{vertexShader:string;fragmentShader:string}){
 shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
  attribute vec3 cliffBank;
  ${varyings}
 `).replace('#include <begin_vertex>',`#include <begin_vertex>
  cliffCoord=vec3(uv,cliffBank.x);
  cliffWater=cliffBank.yz;
 `);
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
  ${varyings}
  uniform sampler2D andesite,bankStone;
  // Blend the dominant charts in linear space across lips and rounded edges.
  vec3 cliffWeights(vec3 n){
   vec3 w=n*n;w*=w;
   return w/max(dot(w,vec3(1.)),.00001);
  }
  vec3 cliffSample(sampler2D tile,vec3 w,vec3 p,float frequency){
   mat2 rotation=mat2(.973,.231,-.231,.973);
   return texture2D(tile,rotation*p.zy*frequency+vec2(.17,.59)).rgb*w.x+
          texture2D(tile,rotation*p.xz*frequency+vec2(.83,.23)).rgb*w.y+
          texture2D(tile,rotation*p.xy*frequency+vec2(.43,.78)).rgb*w.z;
  }
  vec3 cliffPaint(vec3 w,vec3 n,float joint,float scale){
   // Keep the long brush strokes vertical. The full height of the fall
   // fits inside one copy, with different horizontal offsets on the banks.
   vec3 p=cliffCoord*scale;
   float v=.055*p.y+.061;
   float u=.066*p.x+.03+.19*smoothstep(-1.1,1.1,p.x);
   vec3 wall=texture2D(andesite,vec2(u,v)).rgb;
   vec3 side=texture2D(andesite,vec2(.071*p.z+.46,v)).rgb;
   vec3 shelf=texture2D(andesite,p.xz*.115+vec2(.63,.32)).rgb;
   vec3 paint=wall*w.z+side*w.x+shelf*w.y;
   vec3 detail=cliffSample(andesite,w,p,.294);
   float grain=dot(detail,vec3(.26,.6,.14));
   float luma=dot(paint,vec3(.26,.6,.14));
   float sun=smoothstep(-.37,.82,dot(n,normalize(vec3(-.64,.78,.34))));
   float crest=smoothstep(10.6,14.7,cliffCoord.y+1.8*(grain-.25)+.52*n.y);
   float openFace=clamp(.21+.33*sun+.43*crest+.16*luma-.6*joint,0.,1.);
   vec3 cool=mix(vec3(luma),paint,.42)*vec3(.69,.86,1.10);
   vec3 warm=paint*vec3(1.18,1.17,.93);
   vec3 rock=mix(cool,warm,openFace)*(.85+.59*grain);
   rock*=mix(vec3(.93,.99,1.04),vec3(1.17,1.12,.97),crest);
   float wet=(1.-smoothstep(.14,1.63,cliffWater.y+.57*(grain-.25)))*
             (1.-smoothstep(3.,6.8,cliffWater.x));
   return rock*mix(vec3(1.),vec3(.69,.81,.91),wet);
  }
 `);
}

// Weight the same mineral paint by the final rock normals. Only the
// splash-zone rocks get a little lichen on their upward-facing facets.
export function paintFallStones(mesh:T.Mesh,tile:T.Texture,bed:T.Texture){
 mapCliffUV(mesh.geometry,2.73);
 const mat=mesh.material as T.MeshStandardMaterial;
 mat.onBeforeCompile=shader=>{
  bindCliffUV(shader);
  shader.uniforms.andesite={value:tile};
  shader.uniforms.bankStone={value:bed};
  shader.vertexShader='varying vec3 stoneN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stoneN=normal;');
  shader.fragmentShader='varying vec3 stoneN;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 n=normalize(stoneN);
   vec3 w=cliffWeights(n);
   vec3 color=cliffPaint(w,n,0.,2.75);
   vec3 grain=cliffSample(bankStone,w,cliffCoord,.42);
   float lichen=smoothstep(.51,.91,n.y)*smoothstep(.15,.36,grain.g+.15*(color.r-.23))*smoothstep(.17,.66,cliffWater.y);
   vec3 albedo=mix(color,grain,.12)*(.61+.42*diffuseColor.g);
   diffuseColor.rgb=mix(albedo,vec3(.15,.221,.042),lichen*.84);
  `);
 };
 mat.customProgramCacheKey=()=> 'area4-fall-stone-andesite-v1';
}
