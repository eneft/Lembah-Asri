import * as T from 'three';
import {islandLandContains} from './duplicateIslandLayout.ts';
import {batch} from './duplicateConceptDressing.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {terrainMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';

export const ISLAND_RIVER_BANKS='konsep-lama-sculpted-riverbanks-v1';
const lowerStart=-17.0,lowerEnd=25.8;
const swell=(t:number)=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
const wave=(s:number)=>.13*Math.sin(s*1.17)+.071*Math.cos(s*2.9)+.043*Math.sin(s*5.1);
const nearCrossing=(x:number)=>Math.abs(x-7)<2.1;

export function islandRiverBanksGeometry(){
 const pos:number[]=[],col:number[]=[],id:number[]=[],uv:number[]=[],ground:number[]=[];
 const tones=['#526b65','#897f6d','#85745a','#9c8869','#5f783a','#73964d','#7c9e55'].map(x=>new T.Color(x));
 for(const sign of [-1,1]){
  let prior:number|undefined;
  for(let x=lowerStart;x<=lowerEnd;x+=.27){
   const z=sign===-1?2.50:8.50,land=islandLandContains(x,z+sign*.58);
   if(!land){prior=undefined;continue;}
   const s=x+sign*19,fade=swell((x-lowerStart)/1.45)*swell((lowerEnd-x)/1.7);
   const stagger=(nearCrossing(x)?.27:1)*wave(s)*fade;
   // From underwater gravel and the damp lower slope to the grass that meets the
   // existing terrain at its actual height. No visual cap rises into the ramp.
   const profile=[
    [1.76,-.81],[1.03+stagger,-.66],[.63+stagger,-.445],[.31+stagger,-.205],
    [.09+stagger*.59,-.064],[-.22,-.002],[-.78,-.008],
   ];
   const from=pos.length/3;
   profile.forEach(([d,y],i)=>{
    pos.push(x,y,z-sign*d);
    const c=tones[i].clone().multiplyScalar(.94+.08*Math.sin(s*.98+i*.6));
    col.push(c.r,c.g,c.b);uv.push(x*.64,y*1.65+d*.26);ground.push(i>=4?1:0);
   });
   if(prior!==undefined)for(let i=0;i<6;i++){const a=prior+i,b=from+i;id.push(a,b,a+1,a+1,b,b+1);}
   prior=from;
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('bankTurf',new T.Float32BufferAttribute(ground,1));
 g.setIndex(id);g.computeVertexNormals();return g;
}
export function mountIslandRiverBanks(scene:T.Scene,sea:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>,soil?:T.Texture,grass?:T.Texture,paint?:StudioTerrainLayer){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 if(soil&&grass){
  m.customProgramCacheKey=()=>ISLAND_RIVER_BANKS+(paint?'|paint':'');
  m.onBeforeCompile=shader=>{
   shader.uniforms.bankSoil={value:soil};shader.uniforms.bankGrass={value:grass};if(paint)Object.assign(shader.uniforms,paint.uniforms);
   const vary='varying vec3 oldBankPoint;varying vec2 oldBankUv;varying float oldBankTurf;\n';
   shader.vertexShader='attribute float bankTurf;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noldBankPoint=position;oldBankUv=uv;oldBankTurf=bankTurf;');
   shader.fragmentShader=vary+'uniform sampler2D bankSoil,bankGrass;\n'+(paint?terrainMaskGLSL+'\n':'')+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 soil=texture2D(bankSoil,oldBankUv).rgb;
    vec3 turf=texture2D(bankGrass,oldBankPoint.xz*.25).rgb;
    float edge=oldBankTurf+.17*sin(oldBankPoint.x*6.5+oldBankPoint.z*8.3)*cos(oldBankPoint.x*3.2);
    ${paint?'edge-=studioTerrainAt(oldBankPoint.xz)*.7;':''}
    vec3 bank=mix(soil*vec3(1.07,1.03,.90),turf,smoothstep(.28,.92,edge));
    diffuseColor.rgb=mix(diffuseColor.rgb,bank,.44);
   `);
  };
 }
 const bank=new T.Mesh(islandRiverBanksGeometry(),m);bank.name='Bibir rumput, dinding tanah, dan dasar tepian sungai';bank.receiveShadow=true;scene.add(bank);
 // Remove the ocean plane only under this inland reach, never at the sea
 // outlet. An opaque creek bed remains under the banks and the surface.
 const bottom=new T.Mesh(new T.PlaneGeometry(lowerEnd-lowerStart,7.7).rotateX(-Math.PI/2),
  new T.MeshStandardMaterial({color:'#5b6c5d',map:soil??null,roughness:1}));
 bottom.position.set((lowerStart+lowerEnd)*.5,-1.03,5.5);bottom.name='Dasar sungai pedalaman';scene.add(bottom);
 const before=sea.material.onBeforeCompile;
 sea.material.customProgramCacheKey=()=>ISLAND_RIVER_BANKS+'-ocean';
 sea.material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.vertexShader='varying vec2 oldSeaXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noldSeaXZ=(modelMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader='varying vec2 oldSeaXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  if(oldSeaXZ.x>${lowerStart.toFixed(1)}&&oldSeaXZ.x<${lowerEnd.toFixed(1)}&&oldSeaXZ.y>2.47&&oldSeaXZ.y<8.53)discard;
  `);
 };
 sea.material.needsUpdate=true;
 const stones=batch(scene,false);
 for(const sign of [-1,1])for(let j=0;j<34;j++){
  const x=-15.9+j*1.21+.23*Math.sin(j*6.14),z=(sign===-1?2.5:8.5)-sign*(.68+.20*Math.sin(j*2.3));
  if(nearCrossing(x)||!islandLandContains(x,(sign===-1?2.5:8.5)+sign*.58))continue;
  const w=.18+.15*(.5+.5*Math.sin(j*3.26+sign));
  stones.add(roundedIslandStone(j,true),x,-.48,z,w,w*.66,w*.81,j*.8,'#8d8574');
 }
 stones.flush('Kerikil setengah terendam di tepian sungai');
 return bank;
}
