import * as T from 'three';
import {islandMeadowClear} from './duplicateIslandMeadow.ts';
export const ISLAND_HANGING_GRASS='konsep-lama-cliff-hanging-grass-v3';

const rand=(n:number)=>{const r=Math.sin(n*42.197+13.81)*15439.83;return r-Math.floor(r);};
const rootCol=new T.Color('#526337'),tipCol=new T.Color('#88a947');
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
export function mountIslandHangingGrass(parent:T.Scene,surface:(x:number,z:number)=>number){
 const crests=islandGrassCrests(surface);
 if(!crests.length)return 0;
 const pos:number[]=[],colors:number[]=[],indices:number[]=[];
 const hue=new T.Color();
 for(const {x,y,z,dx,dz,seed} of crests)for(let blade=0;blade<(rand(seed+231)>.44?5:4);blade++){
  const q=seed+blade*975,off=(blade-2)*.087+(rand(q+88)-.5)*.058;
  // Blend to the upright meadow just behind the crest; never plant a free-floating curtain.
  const upright=blade===0,back=upright?.12:0;
  const ox=x-dz*off-dx*back,oz=z+dx*off-dz*back;
  const root=surface(ox,oz)+.018;
  const reach=upright?.20+rand(q+23)*.23:.43+rand(q+23)*.49;
  const hang=.43+rand(q+71)*.57+Math.min(.14,Math.max(0,(surface(ox,oz)-surface(ox+dx*reach,oz+dz*reach))*.09));
  const w=.046+rand(q+96)*.044,splay=(rand(q+107)-.5)*.18;
  const at=pos.length/3;
  for(let j=0;j<4;j++){
   const f=j/3;
   const travel=reach*f;
   const drift=f*f*splay;
   const X=ox+dx*travel-dz*drift,Z=oz+dz*travel+dx*drift;
   const shapeY=upright?root+(.31+rand(q+55)*.22)*f:root+.23*Math.sin(Math.PI*f)-hang*Math.pow(f,1.48);
   const Y=Math.max(shapeY,surface(X,Z)+.038+.06*f);
   const half=w*(j===3?.035:1-f*.81);
   hue.copy(rootCol).lerp(tipCol,.18+f*.66).multiplyScalar(.85+rand(q+191)*.23);
   for(const edge of [-1,0,1]){
    const rib=edge===0?.022*(1-f):0;
    pos.push(X-dz*half*edge,Y+rib,Z+dx*half*edge);
    colors.push(hue.r,hue.g,hue.b);
   }
   if(j>0)for(let edge=0;edge<2;edge++){
    const k=at+j*3+edge;
    indices.push(k-3,k,k-2,k,k+1,k-2);
   }
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setIndex(indices);geo.computeVertexNormals();
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1,emissive:'#526337',emissiveIntensity:.16});
 const object=new T.Mesh(geo,mat);object.name='Rumpun rumput menjuntai dari bibir tebing';object.receiveShadow=true;parent.add(object);
 return crests.length;
}
