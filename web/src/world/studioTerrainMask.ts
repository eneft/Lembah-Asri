import {TERRAIN_PAINT_SIZE,type ReleaseTerrainPaint} from './studioReleaseData.ts';
export type PaintLayer='grass'|'earth'|'wet-earth'|'gravel'|'erase';
export const isRiverPaint=(layer:PaintLayer)=>layer==='wet-earth'||layer==='gravel';
export type PaintBounds={minX:number;minZ:number;maxX:number;maxZ:number};
export type PaintBrush={layer:PaintLayer;radius:number;strength:number;hardness:number};
export const TERRAIN_NEUTRAL=128;
export const emptyTerrainMask=(size=TERRAIN_PAINT_SIZE)=>new Uint8Array(size*size).fill(TERRAIN_NEUTRAL);

export function readTerrainMask(data?:ReleaseTerrainPaint|null,N=TERRAIN_PAINT_SIZE){
 const out=emptyTerrainMask(N);
 if(data){
  const bytes=atob(data.pixels);
  for(let j=0;j<data.h;j++)for(let i=0;i<data.w;i++)out[(data.z+j)*N+data.x+i]=bytes.charCodeAt(j*data.w+i);
 }
 return out;
}

export function packTerrainMask(data:Uint8Array,N=TERRAIN_PAINT_SIZE):ReleaseTerrainPaint|null{
 let left=N,right=-1,top=N,bottom=-1;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(data[j*N+i]!==TERRAIN_NEUTRAL){
  left=Math.min(left,i);right=Math.max(right,i);top=Math.min(top,j);bottom=Math.max(bottom,j);
 }
 if(right<0)return null;
 let chars='';
 for(let j=top;j<=bottom;j++)chars+=String.fromCharCode(...data.subarray(j*N+left,j*N+right+1));
 return {x:left,z:top,w:right-left+1,h:bottom-top+1,pixels:btoa(chars)};
}

export function stampTerrain(mask:Uint8Array,bounds:PaintBounds,x:number,z:number,brush:PaintBrush,baseline=mask){
 const N=TERRAIN_PAINT_SIZE;
 const stepX=(bounds.maxX-bounds.minX)/N,stepZ=(bounds.maxZ-bounds.minZ)/N;
 const {radius,hardness,strength}=brush;
 const target=brush.layer==='earth'||brush.layer==='gravel'?255:brush.layer==='grass'||brush.layer==='wet-earth'?1:TERRAIN_NEUTRAL;
 const i0=Math.max(0,Math.floor((x-radius-bounds.minX)/stepX)),i1=Math.min(N-1,Math.floor((x+radius-bounds.minX)/stepX));
 const j0=Math.max(0,Math.floor((z-radius-bounds.minZ)/stepZ)),j1=Math.min(N-1,Math.floor((z+radius-bounds.minZ)/stepZ));
 let changed=false;
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const d=Math.hypot(bounds.minX+(i+.5)*stepX-x,bounds.minZ+(j+.5)*stepZ-z)/radius;
  if(d>=1)continue;
  const f=Math.max(0,(d-hardness)/(1-hardness));const opacity=strength*(1-f*f*(3-2*f));
  const idx=j*N+i,old=mask[idx],start=baseline[idx],next=Math.round(start+(target-start)*opacity);
  if(Math.abs(next-target)<Math.abs(old-target)){mask[idx]=next;changed=true;}
 }
 return changed;
}
