import {mountIslandWaterfallSpray} from './duplicateIslandWaterfallSpray.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {islandFallStoneShape,islandFallStoneSites} from './duplicateIslandFallStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import {ISLAND_FRESHWATER_PIGMENT_GLSL,islandPaintedRiver,type IslandRiverArt} from './duplicateIslandRiverPaint.ts';
import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {hillHeight} from './duplicateIslandLayout.ts';
import {ISLAND_LAKE,lakePoint} from './duplicateIslandLake.ts';
import {ISLAND_WATER_PATH,ISLAND_WATERFALL,ISLAND_UPPER_POOL,type WaterPoint} from './duplicateIslandWatershed.ts';
export const ISLAND_REFERENCE_STONES='konsep-lama-rocks-reference-v2';
const referenceWetRock=['#626965','#747674','#535f63','#6c6864','#84776e'];
const referenceDryRock=['#a3937d','#c2ab87','#9c907b','#ad9e86','#908478'];
const bankColors=['#878c80','#929486','#9a9b87','#777f75','#a7a18c'];
const stone=new T.DodecahedronGeometry(.62);
const leaf=new T.IcosahedronGeometry(.56,0);
const random=(n:number)=>{const t=Math.sin(n*42.71+.35)*28719.116;return t-Math.floor(t);};
const a=(x:number,y:number,t:number)=>x+(y-x)*t;
function sample(path:readonly WaterPoint[],i:number,s:number):WaterPoint{
 const p=path[i],q=path[i+1];
 return {x:a(p.x,q.x,s),y:a(p.y,q.y,s),z:a(p.z,q.z,s),halfWidth:a(p.halfWidth,q.halfWidth,s),foam:a(p.foam??0,q.foam??0,s)};
}
/** One continuous mesh from the lake outlet, over the fall and through the estuary. */
export function watershedGeometry(path:readonly WaterPoint[]=ISLAND_WATER_PATH){
 const xyz:number[]=[],rgb:number[]=[],uv:number[]=[],idx:number[]=[];
 const fresh=new T.Color('#61b8b4'),shallow=new T.Color('#8fcbc3'),white=new T.Color('#dceddf'),ocean=new T.Color('#438e90');
 let len=0,prev:WaterPoint|undefined;
 for(let i=0;i<path.length-1;i++){
  const p=path[i],q=path[i+1],n=Math.max(2,Math.ceil(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)*4));
  const m0=path[Math.max(0,i-1)],m1=path[Math.min(i+2,path.length-1)];
  for(let j=i?1:0;j<=n;j++){
   const t=j/n,r=sample(path,i,t),dx=a(q.x-m0.x,m1.x-p.x,t),dz=a(q.z-m0.z,m1.z-p.z,t);
   const f=Math.max(.01,Math.hypot(dx,dz)),nx=-dz/f,nz=dx/f;
   if(prev)len+=Math.hypot(r.x-prev.x,r.y-prev.y,r.z-prev.z);
   prev=r;
   const off=xyz.length/3;
   for(const u of [-1,-.70,-.30,.13,.58,1]){
    const foam=(r.foam??0)*(.64+.30*Math.sin(u*8+len*5)**2);
    const br=Math.min(1,Math.max(0,(r.x-24)/13));
    const fine=Math.max(0,Math.min(1,1-r.halfWidth*.9));
    const c=fresh.clone().lerp(new T.Color('#6b9e93'),fine*.37).lerp(shallow,Math.abs(u)*.52).lerp(white,foam).lerp(ocean,br*br);
    const curvature=(Math.abs(u)-.34)*.004;
    xyz.push(r.x+nx*u*r.halfWidth,r.y+curvature-(r.z< -31.4?.018:0),r.z+nz*u*r.halfWidth);
    uv.push(len,u*.5+.5);rgb.push(c.r,c.g,c.b);
   }
   if(off>0)for(let k=0;k<5;k++){const c=off+k,b=c-6;idx.push(b,c,b+1,b+1,c,c+1);}
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 return g;
}
export function mountIslandWatershed(scene:T.Scene,referencePaint=false,riverArt?:IslandRiverArt,rockArt?:T.Texture,fallSurface?:((x:number,z:number)=>number),softStones=false,continuous=true,bridgeShore=false,falls:{enabled:boolean;small?:boolean}={enabled:false}){
 const time={value:0};
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.62,metalness:0,transparent:true,depthWrite:false});
 material.onBeforeCompile=shader=>{
  shader.uniforms.watershedT=time;
  shader.vertexShader='varying vec2 vWatershed; varying vec3 vWaterPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvWatershed = uv; vWaterPoint = position;');
  shader.fragmentShader='uniform float watershedT; varying vec2 vWatershed; varying vec3 vWaterPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float wPhase=vWatershed.x*5.4-watershedT*2.75;
   float wRidge=pow(max(0.0,sin(wPhase+sin(vWatershed.y*17.0+vWatershed.x*.55))),9.0);
   float estuary=smoothstep(25.5,37.0,vWaterPoint.x);
   float wMask=0.35+0.65*pow(max(0.0,sin(vWatershed.y*26.5+vWatershed.x*.61)),2.0);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.89,.84),wRidge*wMask*.20*(1.0-estuary));
   float shoreFade=1.0-smoothstep(.73,1.0,abs(vWatershed.y*2.0-1.0));
   diffuseColor.a *= (1.0-estuary)*mix(1.0,shoreFade,smoothstep(27.0,32.0,vWaterPoint.x));
   // Vertical strands break up the flat curtain while keeping the original silhouette.
   vec3 p=vWaterPoint;
   float face=smoothstep(-20.72,-20.39,p.z)*(1.0-smoothstep(-19.17,-18.96,p.z));
   face *= smoothstep(1.12,1.60,p.y)*(1.0-smoothstep(5.43,5.83,p.y));
   float strand=sin(vWatershed.y*51.0+1.2*sin(vWatershed.x*1.65-watershedT*1.9));
   float filaments=pow(max(0.0,strand),3.0);
   float drops=0.42+0.58*pow(max(0.0,sin(vWatershed.x*12.0-watershedT*8.3+vWatershed.y*27.0)),5.0);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.68,.65),face*(1.0-filaments)*.21);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.99,.94),face*filaments*drops*.48);

   // Impact foam is concentrated below the fall, breaking into broken arcs downstream.
   vec2 impact=vec2((p.x+22.48)*1.22,(p.z+18.98)*1.55);
   float r=length(impact);
   float pool=(1.0-smoothstep(1.18,1.86,r))*(1.0-smoothstep(1.25,1.48,p.y));
   float cells=sin(impact.x*23.7+sin(impact.y*15.0-watershedT*2.0)*1.8)*
    sin(impact.y*24.5-watershedT*3.2+sin(impact.x*12.0));
   float foamCore=(1.0-smoothstep(.31,1.02,r))*(.46+.54*smoothstep(-.38,.52,cells));
   float rings=pow(max(0.0,sin(r*20.0-watershedT*4.9)),7.0)*smoothstep(-.46,.31,cells);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.97,.91),pool*clamp(foamCore*.82+rings*.48,0.0,1.0));

   // Small wakes instead of a uniform repeating wave across rocks near the river banks.
   float wakes=0.0;
   for(int i=0;i<8;i++){
    float k=float(i);
    vec2 q=p.xz-vec2(-15.8+k*2.3,mod(k,2.0)<.5?6.95:4.03);
    float tail=smoothstep(-.26,.07,q.x)*(1.0-smoothstep(.32,1.25,q.x));
    float rim=1.0-smoothstep(.027,.12,abs(abs(q.y)-(.16+max(0.0,q.x)*.19)));
    wakes=max(wakes,tail*rim*(.38+.62*pow(max(0.0,sin(q.x*22.0-watershedT*5.0+k)),3.0)));
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.94,.88),wakes*.39*(1.0-estuary));
  `);
 };
 material.customProgramCacheKey=()=> 'island-watershed-impact-foam-v2';
 const stream=new T.Mesh(watershedGeometry(),riverArt?islandPaintedRiver(riverArt,time,continuous,bridgeShore,falls.enabled):material);stream.name='Hulu, air terjun, sungai dan muara timur';scene.add(stream);
 const lake=new T.Mesh(islandLakeGeometry(),lakeMaterial(time,riverArt?.paint,continuous));
 lake.name='Danau Bukit Pandang';scene.add(lake);
 if(falls.enabled&&riverArt)mountIslandWaterfallSpray(scene,time,falls.small);
 const upperRocks=batch(scene),upperDry=rockArt?batch(scene):upperRocks;
 for(let i=0;i<52;i++){
  const angle=i/52*Math.PI*2,seed=random(i+145),[x,z]=lakePoint(angle,1.007+seed*.036);
  if(Math.hypot(x+24.6,z+29.6)<3.1||x>-19)continue; // channel and east footpath
  const y=hillHeight(x,z),s=.35+seed*.85;
  upperRocks.add(softStones?roundedIslandStone(i):stone,x,y-.09,z,s,.29+seed*.36,s*.86,seed*6,(referencePaint?referenceWetRock:bankColors)[i%5]);
 }
 const pool=ISLAND_UPPER_POOL;
 for(const side of [-1,1])for(let k=0;k<4;k++){
  const x=pool.x+side*(1.4+(k%2)*.16),z=pool.z+.22+k*.39;
  upperDry.add(softStones?roundedIslandStone(k+side):stone,x,hillHeight(x,z),z,.41+k*.044,.33,.45,k*.67,(referencePaint?referenceDryRock:bankColors)[k%5]);
 }
 const bankBatch=upperRocks.flush('Batu tepian danau dan saluran limpasan');
 if(rockArt){
  if(bankBatch)applyIslandRockArt(bankBatch.material,rockArt,true,softStones);
  const outcrop=upperDry.flush('Batu di samping aliran hulu');
  if(outcrop)applyIslandRockArt(outcrop.material,rockArt,false,softStones);
 }
 const rocks=batch(scene),decor=rockArt?batch(scene):rocks;
 if(fallSurface){
  for(const r of islandFallStoneSites(fallSurface)){
   rocks.add(islandFallStoneShape[r.shape],r.x,r.y,r.z,r.w,r.h,r.d,r.yaw,['#817f70','#898a7b','#767c70'][r.color]);
  }
 }else{
 // Wet stone shelves sit behind the thread and leave its face unobstructed.
 for(const [x,y,z,w,h,d] of [[-22.72,5.53,-20.71,.91,.61,.55],[-22.69,4.65,-20.56,.93,1.18,.58],[-22.64,3.62,-20.43,.87,1.12,.61],[-22.61,2.78,-20.30,1.09,.99,.68],[-22.53,1.80,-20.02,.99,.96,.57]]){
  rocks.add(stone,x,y,z-.24,w,h,d,.28,referencePaint?'#606d70':'#737d70',.17);
 }
 // Outcrops bracket the vertical curtain; there is no prop wall crossing its face.
 for(const side of [-1,1])for(let k=0;k<20;k++){
  const r=random(k+side*29);
  const z=ISLAND_WATERFALL.z+(k%10-4.4)*.34;
  const x=ISLAND_WATERFALL.x+side*(1.15+r*.91),y=hillHeight(x,z);
  const size=.64+r*1.18;
  rocks.add(stone,x,y-.04,z,size,.46+r*.92,size*.86,r*6,(referencePaint?referenceWetRock:bankColors)[k%5],r*.44);
  if(k%2===0)decor.add(leaf,x+.14,y+.25,z+.13,size*.77,.27,size*.66,r*6,k%3===0?'#7d9c56':'#6d894b');
 }
 }
 const p=ISLAND_WATER_PATH.reduce((a,b)=>Math.abs(b.z+18.20)<Math.abs(a.z+18.20)?b:a);
 for(let k=0;k<10;k++){
  const v=random(k+90),u=random(k+172);
  decor.add(leaf,p.x+(v-.5)*2.16,p.y+.025,p.z+(u-.44)*.93,.064+v*.15,.012,.048+u*.09,v*8,k%3===0?'#e0efe5':'#b0d7c9');
 }
 const fallRocks=rocks.flush('Batu lembap dan buih kolam terjun');
 if(rockArt){
  if(fallRocks)applyIslandRockArt(fallRocks.material,rockArt,true,!!fallSurface);
  decor.flush('Lumut dan buih kolam terjun');
 }
 return (seconds:number)=>{time.value=seconds;};
}

export function islandLakeGeometry(){
 const xyz:number[]=[],colors:number[]=[],idx:number[]=[],n=112;
 const deep=new T.Color('#326f78'),mid=new T.Color('#46898c'),edge=new T.Color('#89b5a1');
 for(const [row,r] of [.001,.33,.68,.88,.97,1.07].entries()){
  for(let i=0;i<n;i++){
   const a=i/n*2*Math.PI,[x,z]=lakePoint(a,r);
   const col=deep.clone().lerp(mid,r*.85).lerp(edge,Math.max(0,(r-.82)/.25)*.76);
   col.multiplyScalar(.965+.035*Math.sin(a*4+r*11));
   xyz.push(x,ISLAND_LAKE.y,z);colors.push(col.r,col.g,col.b);
   if(row>0){const v=row*n+i,k=row*n+(i+1)%n;idx.push(v-n,k-n,v,k-n,k,v);}
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(idx);g.computeVertexNormals();
 return g;
}
function lakeMaterial(time:{value:number},paint?:T.Texture,continuous=true){
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.43,metalness:.08});
 mat.customProgramCacheKey=()=> paint?(continuous?'island-lake-shared-river-v4':'island-lake-muted-paint-v2'):'island-lake-toba-v1';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.lakeTime=time;
  if(paint)shader.uniforms.lakePaint={value:paint};
  shader.vertexShader='varying vec2 vLakeXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLakeXZ = position.xz;');
  shader.fragmentShader=(paint?'uniform sampler2D lakePaint;\n':'')+(paint&&continuous?ISLAND_FRESHWATER_PIGMENT_GLSL:'')+'uniform float lakeTime; varying vec2 vLakeXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 p=vLakeXZ;
   float longW=pow(max(0.0,sin(p.y*3.5+p.x*.53+sin(p.x*.46)*.71-lakeTime*.8)),12.0);
   float chop=pow(max(0.0,sin(p.y*18.4-p.x*.92+sin(p.x*3.2)*.7-lakeTime*1.26)),9.0);
   float mask=smoothstep(-.13,.83,sin(p.x*.94+p.y*.075)*cos(p.y*.55-p.x*.43));
   float glint=(longW*.18+chop*.075)*mask;
   ${paint?`vec3 lagoon=texture2D(lakePaint,vec2(.52+fract(p.x*.025)*.35, p.y*.044-lakeTime*.019)).rgb;
   ${continuous?`vec2 toOutlet=vec2(.54,.842);
   vec2 outletDelta=p-vec2(-25.44,-33.20);
   float toStream=dot(outletDelta,toOutlet);
   float shoreDistance=length((p-vec2(-35.,-43.))/vec2(16.2,16.5));
   float nearOutlet=1.-smoothstep(1.5,5.6,length(outletDelta));
   float across=dot(outletDelta,vec2(-.842,.54));
   // Same pigment, scale and UV origin where the channel starts. Fan it out and
   // slow the phase on open water; moving white foam stays in the river.
   float width=mix(11.,2.1,nearOutlet);
   vec3 freshwater=islandFreshwaterPigment(lakePaint,clamp(across/width,-1.,1.),toStream,lakeTime*mix(.33,1.,nearOutlet));
   vec3 deep=mix(freshwater*.69,freshwater,smoothstep(.2,1.05,shoreDistance));
   diffuseColor.rgb=mix(deep,freshwater,.16+.84*nearOutlet);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.82,.84),glint*.21*(1.-nearOutlet));`:'diffuseColor.rgb=mix(diffuseColor.rgb,lagoon*vec3(.55,.69,.75),.16);'}`:
   'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.87,.84),glint);'}
  `);
 };
 return mat;
}
