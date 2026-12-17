import * as T from 'three';
import {islandMeadowClear} from './duplicateIslandMeadow.ts';
export const ISLAND_HANGING_GRASS='konsep-lama-cliff-crest-short-grass-v1';

const rand=(n:number)=>{const r=Math.sin(n*42.197+13.81)*15439.83;return r-Math.floor(r);};
const rootCol=new T.Color('#657841'),tipCol=new T.Color('#9daf56');
interface Crest {x:number;y:number;z:number;dx:number;dz:number;seed:number;drop:number}
/** Find the turf/stone break. Place only where a gentler shoulder gives way
 * to a real downhill face; exclude paths, houses, waterfall and lake water. */
export function islandGrassCrests(surface:(x:number,z:number)=>number){
 const points:Crest[]=[];
 const used=new Map<string,number>();
 for(let iz=0,z=-72;z<=-16;iz++,z+=.58)for(let ix=0,x=-64;x<=-13;ix++,x+=.58){
  const seed=iz*311+ix,px=x+(rand(seed+90)-.5)*.44,pz=z+(rand(seed+35)-.5)*.44;
  const y=surface(px,pz);if(y<2.0||rand(seed+67)>.66||!islandMeadowClear(px,pz))continue;
  const ddx=surface(px-.30,pz)-surface(px+.30,pz),ddz=surface(px,pz-.30)-surface(px,pz+.30);
  const length=Math.hypot(ddx,ddz);
  if(length<.16||length>.56)continue;
  const dx=ddx/length,dz=ddz/length;
  const drop=y-surface(px+.83*dx,pz+.83*dz);
  const back=surface(px-.41*dx,pz-.41*dz)-y;
  if(drop<.70||back>.29||!islandMeadowClear(px+.20*dx,pz+.20*dz))continue;
  const key=Math.floor(px/4)+':'+Math.floor(pz/4);
  const local=used.get(key)??0;if(local>=5)continue;
  used.set(key,local+1);
  points.push({x:px,y,z:pz,dx,dz,seed,drop});
 }
 return points.sort((a,b)=>{
  // Retain enough around the waterfall itself, then thin the wider cliffs.
  const priority=(p:Crest)=>Math.hypot(p.x+22.4,p.z+21.4)<10?.7+rand(p.seed+19):rand(p.seed+19);
  return priority(b)-priority(a);
 }).slice(0,132);
}
/** Move the tuft onto the upper shoulder so no blade trails down the face. */
export function islandShortCrestTufts(surface:(x:number,z:number)=>number){
 return islandGrassCrests(surface).flatMap(({x,z,dx,dz,seed})=>{
  if(rand(seed+329)>.78)return [];
  const inset=.21+rand(seed+397)*.21,tx=x-dx*inset,tz=z-dz*inset;
  const y=surface(tx,tz);
  if(!Number.isFinite(y)||!islandMeadowClear(tx,tz))return [];
  return [{x:tx,y,z:tz,dx,dz,seed}];
 });
}
export function mountIslandHangingGrass(parent:T.Scene,surface:(x:number,z:number)=>number){
 const tufts=islandShortCrestTufts(surface);
 if(!tufts.length)return 0;
 const pos:number[]=[],colors:number[]=[],indices:number[]=[];
 const hue=new T.Color();
 for(const {x,z,dx,dz,seed} of tufts)for(let blade=0;blade<(rand(seed+231)>.52?5:4);blade++){
  const q=seed+blade*975,off=(blade-2)*.050+(rand(q+88)-.5)*.038;
  const inset=rand(q+22)*.077;
  const ox=x-dz*off-dx*inset,oz=z+dx*off-dz*inset;
  if(!islandMeadowClear(ox,oz))continue;
  const root=surface(ox,oz)-.013;
  const reach=-.037+rand(q+23)*.14,splay=(rand(q+107)-.5)*.18;
  const rise=.12+rand(q+71)*.15,w=.018+rand(q+96)*.016;
  const at=pos.length/3;
  for(let j=0;j<4;j++){
   const f=j/3,drift=f*f*splay,travel=reach*f*f;
   const X=ox+dx*travel-dz*drift,Z=oz+dz*travel+dx*drift;
   const Y=root+rise*f;
   const half=w*(j===3?.025:1-f*.80);
   hue.copy(rootCol).lerp(tipCol,.12+f*.68).multiplyScalar(.91+rand(q+191)*.17);
   for(const edge of [-1,0,1]){
    const rib=edge===0?.008*(1-f):0;
    pos.push(X-dz*half*edge,Y+rib,Z+dx*half*edge);
    colors.push(hue.r,hue.g,hue.b);
   }
   if(j>0)for(let edge=0;edge<2;edge++){
    const k=at+j*3+edge;
    indices.push(k-3,k,k-2,k,k+1,k-2);
   }
  }
 }
 if(!indices.length)return 0;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 const object=new T.Mesh(geo,mat);object.name='Rumpun pendek di atas bibir tebing';object.receiveShadow=false;parent.add(object);
 return tufts.length;
}
