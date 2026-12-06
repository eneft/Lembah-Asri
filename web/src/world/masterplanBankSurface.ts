import * as THREE from 'three';
import {riverAt} from './masterplanLayout.ts';
type Face={ax:number;az:number;ay:number;bx:number;bz:number;by:number;cx:number;cz:number;cy:number;normalY:number;ga:number;gb:number;gc:number};
export type BankHit={height:number;normalY:number;grass:number};
/** Spatial index of actual bank triangles, not an analytic profile. */
export function bankSurfaceSampler(geometry:THREE.BufferGeometry){
 const p=geometry.getAttribute('position'),uv=geometry.getAttribute('bankPaintUV'),ix=geometry.getIndex()!,cells=new Map<string,Face[]>();
 for(let i=0;i<ix.count;i+=3){
  const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);
  const ax=p.getX(a),az=p.getZ(a),ay=p.getY(a),bx=p.getX(b),bz=p.getZ(b),by=p.getY(b),cx=p.getX(c),cz=p.getZ(c),cy=p.getY(c);
  const n=new THREE.Vector3(bx-ax,by-ay,bz-az).cross(new THREE.Vector3(cx-ax,cy-ay,cz-az));
  if(Math.abs(n.y)<1e-8)continue;
  const f={ax,az,ay,bx,bz,by,cx,cz,cy,normalY:Math.abs(n.y)/n.length(),ga:uv?uv.getX(a):0,gb:uv?uv.getX(b):0,gc:uv?uv.getX(c):0};
  for(let x=Math.floor(Math.min(ax,bx,cx));x<=Math.floor(Math.max(ax,bx,cx));x++)for(let z=Math.floor(Math.min(az,bz,cz));z<=Math.floor(Math.max(az,bz,cz));z++){
   const k=x+':'+z;let list=cells.get(k);if(!list){list=[];cells.set(k,list)}list.push(f);
  }
 }
 return (x:number,z:number):BankHit|undefined=>{
  let top:BankHit|undefined;
  for(const f of cells.get(Math.floor(x)+':'+Math.floor(z))??[]){
   const ux=f.bx-f.ax,uz=f.bz-f.az,vx=f.cx-f.ax,vz=f.cz-f.az,dx=x-f.ax,dz=z-f.az,den=ux*vz-uz*vx;
   const b=(dx*vz-dz*vx)/den,c=(ux*dz-uz*dx)/den,a=1-b-c;
   if(Math.min(a,b,c)<-1e-6)continue;
   const height=a*f.ay+b*f.by+c*f.cy;
   if(!top||height>top.height)top={height,normalY:f.normalY,grass:1-(a*f.ga+b*f.gb+c*f.gc)};
  }return top;
 };
}
export function meadowRootSurface(x:number,z:number,ground:number,bank?:BankHit){
 if(!bank||bank.height<=ground+.015)return {height:ground-.012,kind:'ground' as const};
 const water=riverAt(x,z).water;
 if(bank.normalY<.50||bank.grass<.68||bank.height<water+.045)return {height:bank.height,kind:'reject' as const};
 return {height:bank.height-.012,kind:'crest' as const};
}
