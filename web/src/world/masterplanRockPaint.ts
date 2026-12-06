import * as THREE from 'three';
import {findCuratedRockVariant,loadCuratedRockSource} from './homeRocks.ts';

/** Largest fully covered square in the authored UV islands, excluding padding. */
export function largestPaintSquare(mask:Uint8Array,n:number){
 const dp=new Uint16Array(n+1);let best=0,bx=0,by=0;
 for(let y=0;y<n;y++){let diagonal=0;for(let x=0;x<n;x++){
  const above=dp[x+1];dp[x+1]=mask[y*n+x]?1+Math.min(dp[x],above,diagonal):0;diagonal=above;
  if(dp[x+1]>best){best=dp[x+1];bx=x-best+1;by=y-best+1;}
 }}
 return {x:bx,y:by,size:best};
}
/** Rasterize the union of UV triangles at pixel centres. Canvas alpha
 * compositing each antialiased face creates false holes on shared edges,
 * fragmenting a valid island into tiny squares and aborting world loading. */
export function rasterizeRockUV(uv:THREE.BufferAttribute|THREE.InterleavedBufferAttribute,index:THREE.BufferAttribute|null,n:number,flipY=false){
 const mask=new Uint8Array(n*n),count=index?index.count:uv.count;
 const point=(j:number)=>{const k=index?index.getX(j):j;return [uv.getX(k)*n,(flipY?1-uv.getY(k):uv.getY(k))*n]};
 for(let i=0;i+2<count;i+=3){
  const [ax,ay]=point(i),[bx,by]=point(i+1),[cx,cy]=point(i+2);
  const ux=bx-ax,uy=by-ay,vx=cx-ax,vy=cy-ay,det=ux*vy-uy*vx;
  if(!Number.isFinite(det)||Math.abs(det)<1e-10)continue;
  const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(n,Math.ceil(Math.max(ax,bx,cx)));
  const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(n,Math.ceil(Math.max(ay,by,cy)));
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const dx=x+.5-ax,dy=y+.5-ay,b=(dx*vy-dy*vx)/det,c=(ux*dy-uy*dx)/det;
   if(b>=-1e-8&&c>=-1e-8&&b+c<=1+1e-8)mask[y*n+x]=1;
  }
 }
 return mask;
}
let cached:Promise<THREE.CanvasTexture>|undefined;
/** Extract real variant 02 paint inside its UV islands, never the mossy
 * variant 00 or atlas padding. Mirror the sample for a seam-free projection. */
export function loadPlainRockPaint(){
 return cached??=(async()=>{
  const source=await loadCuratedRockSource(),plain=findCuratedRockVariant(source,2);
  const material=(Array.isArray(plain.material)?plain.material[0]:plain.material) as THREE.MeshStandardMaterial;
  const map=material.map;if(!map?.image)throw Error('Missing original land rock paint');
  const image=map.image as CanvasImageSource&{width:number;height:number};
  const n=512;
  const uv=plain.geometry.getAttribute('uv'),index=plain.geometry.getIndex();
  const mask=rasterizeRockUV(uv,index,n,map.flipY);
  const box=largestPaintSquare(mask,n),pad=2,side=box.size-2*pad;
  if(side<8)throw Error('No usable original land rock UV patch');
  const tile=document.createElement('canvas');tile.width=tile.height=256;
  const ctx=tile.getContext('2d')!;
  ctx.drawImage(image,(box.x+pad)*image.width/n,(box.y+pad)*image.height/n,side*image.width/n,side*image.height/n,0,0,256,256);
  const texture=new THREE.CanvasTexture(tile);texture.name='Land rock 02 original UV pigment';texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;texture.anisotropy=4;
  texture.userData.rockPaintSource='original-variant-02';return texture;
 })().catch(error=>{cached=undefined;throw error});
}
/** Three planar projections blended by the unchanged geometric normal. */
export const ROCK_PAINT_GLSL=`
vec3 originalStonePaint(sampler2D tex,vec3 p,vec3 n){
 vec3 w=pow(abs(normalize(n)),vec3(4.));w/=max(dot(w,vec3(1.)),.0001);
 vec3 a=texture2D(tex,p.zy*1.35+vec2(.17,.31)).rgb;
 vec3 b=texture2D(tex,p.xz*1.35+vec2(.31,.12)).rgb;
 vec3 c=texture2D(tex,p.xy*1.35+vec2(.09,.43)).rgb;
 return a*w.x+b*w.y+c*w.z;
}
`;
export function projectRockExportUV(geometry:THREE.BufferGeometry){
 geometry.computeBoundingBox();const b=geometry.boundingBox!,d=b.getSize(new THREE.Vector3()),p=geometry.getAttribute('position'),uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++)uv.set([(p.getX(i)-b.min.x)/Math.max(d.x,.001),(p.getY(i)-b.min.y)/Math.max(d.y,.001)],i*2);
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}
