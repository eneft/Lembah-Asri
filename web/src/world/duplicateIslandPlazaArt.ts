import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {ISLAND_PLAZA as P} from './duplicateIslandPlazaLayout.ts';

export const ISLAND_PLAZA_ART='konsep-lama-alun-alun-referensi-v1';
const noise=(i:number)=>{const n=Math.sin(i*91.473+5.31)*16626.833;return n-Math.floor(n);};
const tint=new T.Color();
type XYZ=[number,number,number];

export const plazaSurfacePaint=`
  vec2 pp=xz-vec2(4.8,-31.);
  float plazaMask=(1.-smoothstep(7.4,11.,abs(pp.x)))*(1.-smoothstep(5.7,8.0,abs(pp.y)));
  float splotch=.47+.22*sin(pp.x*2.1+cos(pp.y*1.87))+.15*cos(pp.y*3.19-pp.x*.64)
    +.10*sin(6.5*pp.x+5.1*pp.y)*sin(pp.y*4.7-pp.x*3.8);
  float rootShade=1.-smoothstep(1.15,4.65,length(pp*vec2(.93,1.02)));
  vec3 plazaGrass=painted*vec3(.88,.81,.72)+vec3(.012,.004,.001);
  plazaGrass*=1.-rootShade*.20;
  float plazaWear=smoothstep(.66,.88,splotch+rootShade*.065);
  vec3 freshSoil=vec3(.26,.167,.071)+(painted*vec3(.29,.22,.14));
  painted=mix(painted,mix(plazaGrass,freshSoil,plazaWear*.79),plazaMask*.91);
`;

function batchProps(entries:{g:T.BufferGeometry;pos:XYZ;scale:XYZ;rot:number;color:string}[],scene:T.Scene,name:string){
 const geos:T.BufferGeometry[]=[];
 const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),y=new T.Vector3(0,1,0),s=new T.Vector3();
 for(const a of entries){
  const g=a.g.clone();m.compose(p.fromArray(a.pos),q.setFromAxisAngle(y,a.rot),s.fromArray(a.scale));
  g.applyMatrix4(m);const n=g.attributes.position.count,c=new Float32Array(n*3);tint.set(a.color);
  for(let i=0;i<n;i++){c[i*3]=tint.r;c[i*3+1]=tint.g;c[i*3+2]=tint.b;}
  g.setAttribute('color',new T.BufferAttribute(c,3));geos.push(g);
 }
 const merged=mergeGeometries(geos);
 for(const g of geos)g.dispose();
 const mesh=new T.Mesh(merged,new T.MeshStandardMaterial({color:0xffffff,roughness:1,vertexColors:true,side:T.DoubleSide}));
 mesh.name=name;mesh.receiveShadow=true;mesh.userData.masterplanRuntimeOnly=true;mesh.raycast=()=>{};scene.add(mesh);
 return mesh;
}
function leaflet(){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([[0,0,-.46],[-.25,0,-.12],[-.27,.02,.17],[0,0,.58],[.27,.02,.17],[.25,0,-.12],[0,.055,.07]].flat(),3));
 g.setIndex([6,1,0,6,2,1,6,3,2,6,4,3,6,5,4,6,0,5]);g.computeVertexNormals();return g;
}
function herb(){
 const g=new T.BufferGeometry(),v:number[]=[],ix:number[]=[];
 for(let i=0;i<5;i++){
  const a=i*2.4,c=Math.cos(a),s=Math.sin(a),w=.12-.016*i,k=v.length/3;
  v.push(0,0,0, c*.18-s*w,.42,s*.18+c*w,c*.22+s*w,.48,s*.22-c*w,c*.60,.68+i*.044,s*.60);
  ix.push(k,k+1,k+2,k+1,k+3,k+2);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
export function mountPlazaGarden(scene:T.Scene){
 const g=leaflet(),grass=herb(),petal=new T.CircleGeometry(1,5).rotateX(-Math.PI/2),stem=new T.CylinderGeometry(.012,.016,1,4);
 // Strip optional UVs so all geometries can share a single colored batch.
 for(const v of [g,grass,petal,stem])v.deleteAttribute('uv');
 const entries:Parameters<typeof batchProps>[0]=[];
 const add=(g:T.BufferGeometry,pos:XYZ,scale:XYZ,rot:number,color:string)=>entries.push({g,pos,scale,rot,color});
 const ochres=['#81653a','#ab8242','#b18c4a','#c1a365','#7d7443','#aa7d45'];
 for(let i=0;i<156;i++){
  const a=noise(i*3+1)*Math.PI*2,r=1.24+3.33*Math.sqrt(noise(i*3+2)),w=.09+.13*noise(i*3+3);
  add(g,[P.x+Math.cos(a)*r,.011+noise(i+150)*.010,P.z+Math.sin(a)*r],[w,w,w],noise(i+290)*6.283,ochres[i%6]);
 }
 // Little pockets rather than a uniform field: leave the walking ring, sign and central routes clear.
 const beds=[[-6.60,-2.1,1.15],[-6.44,2.73,.95],[-4.53,4.2,.92],[-1.9,4.96,.62],[3.32,4.5,.65],[5.58,3.83,.95],[6.73,.85,.62],[6.45,-2.50,.83],[3.24,-4.76,.75],[-2.98,-4.74,.77],[-2.93,-1.8,.65],[2.63,-1.72,.50]];
 for(const [i,[x,z,r]] of beds.entries()){
  for(let k=0;k<13;k++){
   const seed=i*19+k+756,a=noise(seed)*6.283,d=r*Math.sqrt(noise(seed+314)),px=P.x+x+Math.cos(a)*d,pz=P.z+z+Math.sin(a)*d;
   const h=.16+.23*noise(seed+520),angle=noise(seed+580)*6.283;
   add(grass,[px,.001,pz],[.24,h,.24],angle,['#657941','#8a944e','#9b9e52','#6d843f'][k%4]);
   if(k%3===2)continue;
   add(stem,[px,h*.54,pz],[.83,h*1.08,.83],angle,'#70804b');
   const color=k%4===0?'#f2cb66':k%4===1?'#ebdfb5':'#f4edcf';
   const size=.027+.017*noise(seed+98);
   for(let j=0;j<5;j++){
    const aa=j*6.283/5+angle;
    add(petal,[px+Math.cos(aa)*size*.79,h*1.08,pz+Math.sin(aa)*size*.79],[size,1,size*.87],aa,color);
   }
   add(petal,[px,h*1.08+.004,pz],[size*.49,1,size*.49],angle,'#c79543');
  }
 }
 const mesh=batchProps(entries,scene,'Bunga liar dan daun kering alun-alun');
 for(const v of [g,grass,petal,stem])v.dispose();
 return mesh;
}
export function warmBanyanCanopy(source:T.Object3D){
 source.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  for(const mat of Array.isArray(o.material)?o.material:[o.material]){
   if(!(mat instanceof T.MeshStandardMaterial)||!mat.map||mat.alphaTest<=0)continue;
   const prev=mat.onBeforeCompile,key=mat.customProgramCacheKey();
   mat.onBeforeCompile=(sh,renderer)=>{
    prev.call(mat,sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float leafPigment=dot(diffuseColor.rgb,vec3(.24,.67,.09));
      float leafSun=smoothstep(.102,.300,leafPigment);
      vec3 olive=diffuseColor.rgb*vec3(.94,.93,.84);
      vec3 honey=diffuseColor.rgb*vec3(1.43,1.12,.54)+vec3(.047,.018,0.);
      diffuseColor.rgb=mix(olive,honey,leafSun*.92);
    `);
   };
   mat.customProgramCacheKey=()=>key+'|plaza-honey-leaf';
   mat.emissiveIntensity=.65;
  }
 });
}
/** Rounded overlap on clay tile courses, batched with the existing architecture. */
export function curvedPlazaTile(point:(u:number,t:number)=>XYZ,u0:number,u1:number,t0:number,t1:number,raise=.069){
 const v:number[]=[],uv:number[]=[],ix:number[]=[];
 for(let row=0;row<2;row++)for(let i=0;i<=4;i++){
  const f=i/4,p=point(T.MathUtils.lerp(u0,u1,f),row?t1:t0);
  v.push(p[0],p[1]+.005+raise*Math.sin(f*Math.PI)**.83*(row?.53:1),p[2]);uv.push(f,row);
  if(row&&i){const k=i-1;ix.push(k,k+1,k+5,k+1,k+6,k+5);}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
export function mountPlazaValley(scene:T.Scene){
 const group=new T.Group();group.name='Lembah berhutan di belakang alun-alun';scene.add(group);
 for(const [i,[span,z,base,amp,lo,hi]] of ([
  [224,-142,6.2,15,'#678792','#8c9f92'],
  [166,-107,5.2,9.6,'#556e68','#79936f'],
  [148,-78,3.8,7.8,'#4e6755','#819265']
 ] as const).entries()){
  const vs:number[]=[],ix:number[]=[],cs:number[]=[],seg=92,rows=6,c1=new T.Color(lo),c2=new T.Color(hi);
  for(let j=0;j<=seg;j++){
   const u=j/seg,x=(u-.49)*span+16.;
   const hump=.52+.32*Math.sin(u*11+i*2.38)+.10*Math.cos(u*24-i)+.085*Math.sin(u*43+i);
   const edge=Math.sin(u*Math.PI)**.49;
   const ridge=-.40+(base+amp*Math.max(.08,hump))*edge;
   for(let k=0;k<=rows;k++){
    const v=k/rows,y=T.MathUtils.lerp(-4.1,ridge,v),depth=z-7*v+3*Math.sin(x*.15+i)*v;
    vs.push(x,y,depth);
    const fleck=noise(i*823+j*121+k*59),grove=.13*Math.sin(24*u+v*5+i)+.13*Math.cos(u*42.8+v*4);
    tint.copy(c1).lerp(c2,T.MathUtils.clamp(.16+.34*v+.52*fleck+grove,0,1));
    cs.push(tint.r,tint.g,tint.b);
    if(j&&k){const h=j*(rows+1)+k;ix.push(h,h-1,h-rows-1,h-1,h-rows-2,h-rows-1);}
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3));g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(ix);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:true}));
  m.userData.masterplanRuntimeOnly=true;m.raycast=()=>{};group.add(m);
 }
 return (camera:T.Camera)=>{
  // Pure scenery, not additional playable terrain or collision.
  group.visible=camera.position.z<8&&camera.position.y<52&&Math.abs(camera.position.x)<52;
 };
}
