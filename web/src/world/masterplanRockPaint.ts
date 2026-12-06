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
let cached:Promise<THREE.CanvasTexture>|undefined;
/** Extract real variant 02 paint inside its UV islands, never the mossy
 * variant 00 or atlas padding. Mirror the sample for a seam-free projection. */
export function loadPlainRockPaint(){
 return cached??=(async()=>{
  const source=await loadCuratedRockSource(),plain=findCuratedRockVariant(source,2);
  const material=(Array.isArray(plain.material)?plain.material[0]:plain.material) as THREE.MeshStandardMaterial;
  const map=material.map;if(!map?.image)throw Error('Missing original land rock paint');
  const image=map.image as CanvasImageSource&{width:number;height:number};
  const n=512,maskCanvas=document.createElement('canvas');maskCanvas.width=maskCanvas.height=n;
  const maskCtx=maskCanvas.getContext('2d',{willReadFrequently:true})!;
  const uv=plain.geometry.getAttribute('uv'),index=plain.geometry.getIndex(),count=index?index.count:uv.count;
  maskCtx.fillStyle='#fff';
  for(let i=0;i<count;i+=3){
   maskCtx.beginPath();for(let k=0;k<3;k++){
    const j=index?index.getX(i+k):i+k,x=uv.getX(j)*n,y=(map.flipY?1-uv.getY(j):uv.getY(j))*n;
    if(k===0)maskCtx.moveTo(x,y);else maskCtx.lineTo(x,y);
   }maskCtx.closePath();maskCtx.fill();
  }
  const data=maskCtx.getImageData(0,0,n,n).data,mask=new Uint8Array(n*n);
  for(let i=0;i<mask.length;i++)mask[i]=data[4*i+3]>240?1:0;
  const box=largestPaintSquare(mask,n),pad=2,side=box.size-2*pad;
  if(side<8)throw Error('No usable original land rock UV patch');
  const tile=document.createElement('canvas');tile.width=tile.height=256;
  const ctx=tile.getContext('2d')!;
  ctx.drawImage(image,(box.x+pad)*image.width/n,(box.y+pad)*image.height/n,side*image.width/n,side*image.height/n,0,0,256,256);
  const texture=new THREE.CanvasTexture(tile);texture.name='Land rock 02 original UV pigment';texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.MirroredRepeatWrapping;texture.anisotropy=4;
  texture.userData.rockPaintSource='original-variant-02';return texture;
 })();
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
