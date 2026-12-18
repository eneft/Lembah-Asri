import * as T from 'three';
import {riverX,waterY} from './konsepLimaAreaLayout.ts';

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
  uniform sampler2D highlandTile,bankStone;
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
  vec3 cliffPaint(vec3 w,vec3 n,float joint){
   // Break mirror lines with a bounded displacement, shared by adjoining faces.
   vec3 p=cliffCoord+.12*sin(cliffCoord.yzx*1.25+cliffCoord.zxy*.48);
   vec3 base=cliffSample(highlandTile,w,p,.317);
   // Fade across mirrored corners into a second, independently oriented
   // sample. Both layers stay attached to the same surface coordinates.
   vec3 alternate=p;
   alternate.xy=mat2(.8,-.6,.6,.8)*p.xy;
   vec3 flakes=cliffSample(highlandTile,w,alternate+vec3(1.6,.2,-.6),.547);
   vec2 cell=fract(mat2(.973,.231,-.231,.973)*p.xy*.317+vec2(.43,.78));
   float corner=length(min(cell,1.-cell));
   base=mix(base,flakes,.23+.64*w.z*(1.-smoothstep(.07,.36,corner)));
   float value=dot(base,vec3(.26,.6,.14));
   float fleck=dot(flakes,vec3(.26,.6,.14));
   float facet=smoothstep(.16,.31,value+.17*(fleck-.3));
   float key=smoothstep(-.55,.76,dot(n,normalize(vec3(-.62,.78,.41))));
   float cap=smoothstep(11.8,14.7,p.y+(value-.3)*1.7+.44*n.y);
   float light=clamp(.09+.37*key+.43*cap+.17*facet-.48*joint,0.,1.);
   vec3 ochre=mix(vec3(.13,.15,.18),vec3(.82,.536,.252),light);
   vec3 rock=mix(ochre,base,.23)*(.73+.71*value+.21*fleck+.07*facet);
   float wet=(1.-smoothstep(.14,1.63,cliffWater.y+.57*(fleck-.25)))*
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
  shader.uniforms.highlandTile={value:tile};
  shader.uniforms.bankStone={value:bed};
  shader.vertexShader='varying vec3 stoneN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stoneN=normal;');
  shader.fragmentShader='varying vec3 stoneN;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec3 n=normalize(stoneN);
   vec3 w=cliffWeights(n);
   vec3 color=cliffPaint(w,n,0.);
   vec3 grain=cliffSample(bankStone,w,cliffCoord,.42);
   float lichen=smoothstep(.51,.91,n.y)*smoothstep(.15,.36,grain.g+.15*(color.r-.23))*smoothstep(.17,.66,cliffWater.y);
   vec3 albedo=mix(color,grain,.12)*(.61+.42*diffuseColor.g);
   diffuseColor.rgb=mix(albedo,vec3(.15,.221,.042),lichen*.84);
  `);
 };
 mat.customProgramCacheKey=()=> 'area4-fall-stone-uv-v1';
}
