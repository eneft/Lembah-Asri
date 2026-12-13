import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {hillHeight} from './duplicateIslandLayout.ts';
import {ISLAND_WATER_PATH,ISLAND_WATERFALL,type WaterPoint} from './duplicateIslandWatershed.ts';
const bankColors=['#878c80','#929486','#9a9b87','#777f75','#a7a18c'];
const stone=new T.DodecahedronGeometry(.62);
const leaf=new T.IcosahedronGeometry(.56,0);
const random=(n:number)=>{const t=Math.sin(n*42.71+.35)*28719.116;return t-Math.floor(t);};
const a=(x:number,y:number,t:number)=>x+(y-x)*t;
function sample(i:number,s:number):WaterPoint{
 const p=ISLAND_WATER_PATH[i],q=ISLAND_WATER_PATH[i+1];
 return {x:a(p.x,q.x,s),y:a(p.y,q.y,s),z:a(p.z,q.z,s),halfWidth:a(p.halfWidth,q.halfWidth,s),foam:a(p.foam??0,q.foam??0,s)};
}
/** One continuous mesh from the spring, over the fall and through the estuary. */
export function watershedGeometry(){
 const xyz:number[]=[],rgb:number[]=[],uv:number[]=[],idx:number[]=[];
 const fresh=new T.Color('#61b8b4'),shallow=new T.Color('#8fcbc3'),white=new T.Color('#dceddf'),ocean=new T.Color('#438e90');
 let len=0,prev:WaterPoint|undefined;
 for(let i=0;i<ISLAND_WATER_PATH.length-1;i++){
  const p=ISLAND_WATER_PATH[i],q=ISLAND_WATER_PATH[i+1],n=Math.max(2,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)*4));
  const m0=ISLAND_WATER_PATH[Math.max(0,i-1)],m1=ISLAND_WATER_PATH[Math.min(i+2,ISLAND_WATER_PATH.length-1)];
  for(let j=i?1:0;j<=n;j++){
   const t=j/n,r=sample(i,t),dx=a(q.x-m0.x,m1.x-p.x,t),dz=a(q.z-m0.z,m1.z-p.z,t);
   const f=Math.max(.01,Math.hypot(dx,dz)),nx=-dz/f,nz=dx/f;
   if(prev)len+=Math.hypot(r.x-prev.x,r.y-prev.y,r.z-prev.z);
   prev=r;
   const off=xyz.length/3;
   for(const u of [-1,-.70,-.30,.13,.58,1]){
    const foam=(r.foam??0)*(.64+.30*Math.sin(u*8+len*5)**2);
    const br=Math.min(1,Math.max(0,(r.x-24)/13));
    const c=fresh.clone().lerp(shallow,Math.abs(u)*.52).lerp(white,foam).lerp(ocean,br*br);
    const curvature=(Math.abs(u)-.34)*.009;
    xyz.push(r.x+nx*u*r.halfWidth,r.y+curvature,r.z+nz*u*r.halfWidth);
    uv.push(len,u*.5+.5);rgb.push(c.r,c.g,c.b);
   }
   if(off>0)for(let k=0;k<5;k++){const c=off+k,b=c-6;idx.push(b,c,b+1,b+1,c,c+1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
export function mountIslandWatershed(scene:T.Scene){
 const time={value:0};
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.62,metalness:0,transparent:true,depthWrite:false});
 material.onBeforeCompile=shader=>{
  shader.uniforms.watershedT=time;
  shader.vertexShader='varying vec2 vWatershed; varying float vWaterX;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWatershed = uv; vWaterX = position.x;');
  shader.fragmentShader='uniform float watershedT; varying vec2 vWatershed; varying float vWaterX;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float wPhase=vWatershed.x*5.4-watershedT*2.75;
   float wRidge=pow(max(0.0,sin(wPhase+sin(vWatershed.y*17.0+vWatershed.x*.55))),9.0);
   float estuary=smoothstep(25.5,37.0,vWaterX);
   float wMask=0.35+0.65*pow(max(0.0,sin(vWatershed.y*26.5+vWatershed.x*.61)),2.0);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.89,.84),wRidge*wMask*.20*(1.0-estuary));
   float shoreFade=1.0-smoothstep(.73,1.0,abs(vWatershed.y*2.0-1.0));
   diffuseColor.a *= (1.0-estuary)*mix(1.0,shoreFade,smoothstep(27.0,32.0,vWaterX));
  `);
 };
 material.customProgramCacheKey=()=> 'continuous-island-watershed-v1';
 const stream=new T.Mesh(watershedGeometry(),material);stream.name='Hulu, air terjun, sungai dan muara timur';scene.add(stream);
 const rocks=batch(scene);
 // Outcrops bracket the vertical curtain; there is no prop wall crossing its face.
 for(const side of [-1,1])for(let k=0;k<20;k++){
  const r=random(k+side*29);
  const z=ISLAND_WATERFALL.z+(k%10-4.4)*.34;
  const x=ISLAND_WATERFALL.x+side*(1.15+r*.91),y=hillHeight(x,z);
  const size=.64+r*1.18;
  rocks.add(stone,x,y-.04,z,size,.46+r*.92,size*.86,r*6,bankColors[k%5],r*.44);
  if(k%2===0)rocks.add(leaf,x+.14,y+.25,z+.13,size*.77,.27,size*.66,r*6,k%3===0?'#7d9c56':'#6d894b');
 }
 const p=ISLAND_WATER_PATH[11];
 for(let k=0;k<18;k++){
  const v=random(k+90),u=random(k+172);
  rocks.add(leaf,p.x+(v-.5)*2.1,p.y+.025,p.z+(u-.44)*1.35,.12+v*.32,.014,.095+u*.14,v*8,k%3===0?'#d7e9de':'#a4d2c6');
 }
 rocks.flush('Batu lembap dan buih kolam terjun');
 return (seconds:number)=>{time.value=seconds;};
}
