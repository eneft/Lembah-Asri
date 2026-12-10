import {TERRAIN_SCULPT_SIZE as N} from './studioReleaseData.ts';
import {PLAN,PLAN_WALK,riverAt,smooth,planHeight} from './masterplanLayout.ts';
import {TERRAIN_NEUTRAL} from './studioTerrainMask.ts';

export const CONTOUR_METRES_PER_UNIT=.05;
export const CONTOUR_MAX_UNITS=60;
export type SculptMode='raise'|'lower'|'erase'|'smooth';
export const contourBounds=PLAN.bounds;
const {minX,minZ,maxX,maxZ}=contourBounds;
const cellX=(maxX-minX)/N,cellZ=(maxZ-minZ)/N;
const editableCell=new Int8Array(N*N);
const baseHeights=new Float32Array(N*N).fill(NaN);
const range=(d:number,min:number,max:number)=>Math.min(max,Math.max(d,min));
const rectangle=(x:number,z:number,cx:number,cz:number,hx:number,hz:number)=>Math.hypot(Math.max(0,Math.abs(x-cx)-hx),Math.max(0,Math.abs(z-cz)-hz));
/** Keep water/bridge, foundations, existing farm meshes, spawn and the map seam intact.
 * The shoulder fades the height smoothly outside the protected footprint. */
export function contourWeight(x:number,z:number){
 const {house,garden,bridge,spawn,hill}=PLAN;
 let dist=Math.min(x-minX,maxX-x,z-minZ,maxZ-z)-1;
 dist=Math.min(dist,rectangle(x,z,house.x,house.z,house.width/2+.6,house.depth/2+.6),
  rectangle(x,z,garden.x,garden.z,garden.width/2+.6,garden.depth/2+.6),
  rectangle(x,z,bridge.x,bridge.z,bridge.width/2+1.5,bridge.length/2+PLAN_WALK.ramp+.9),
  Math.hypot(x-spawn.x,z-spawn.z)-2,Math.hypot(x-hill.x,z-hill.z)-.7);
 if(dist<=0)return 0;
 const river=riverAt(x,z);
 return smooth(0,2.4,Math.min(dist,river.distance-river.half-2.4));
}
function cellEditable(i:number,j:number){
 const at=j*N+i;
 if(!editableCell[at])editableCell[at]=contourWeight(minX+(i+.5)*cellX,minZ+(j+.5)*cellZ)>0?1:-1;
 return editableCell[at]>0;
}
function baseHeight(i:number,j:number){
 const at=j*N+i;
 if(Number.isNaN(baseHeights[at]))baseHeights[at]=planHeight(minX+(i+.5)*cellX,minZ+(j+.5)*cellZ);
 return baseHeights[at];
}
/** Relax sharp peaks/holes in the local surface, including authored slopes.
 * Read only the stroke baseline so movement and framerate cannot stack it. */
function smoothedCode(baseline:Uint8Array,i:number,j:number){
 const neighborOffsets=[-1,0,1];
 const origin=baseHeight(i,j);
 let sum=0,weight=0;
 for(const dz of neighborOffsets)for(const dx of neighborOffsets){
  const x=i+dx,z=j+dz;
  if(x<0||x>=N||z<0||z>=N||!cellEditable(x,z))continue;
  const w=(dx===0?2:1)*(dz===0?2:1);
  const natural=(baseHeight(x,z)-origin)/CONTOUR_METRES_PER_UNIT;
  sum+=(natural+baseline[z*N+x])*w;
  weight+=w;
 }
 return range(sum/weight,TERRAIN_NEUTRAL-CONTOUR_MAX_UNITS,TERRAIN_NEUTRAL+CONTOUR_MAX_UNITS);
}
/** Map cell centers to a bounded height grid, with one strength application per stroke. */
export function stampContour(target:Uint8Array,baseline:Uint8Array,x:number,z:number,radius:number,amount:number,mode:SculptMode){
 let dirty=false;
 const minI=Math.max(0,Math.floor((x-radius-minX)/cellX)),maxI=Math.min(N-1,Math.floor((x+radius-minX)/cellX));
 const minJ=Math.max(0,Math.floor((z-radius-minZ)/cellZ)),maxJ=Math.min(N-1,Math.floor((z+radius-minZ)/cellZ));
 for(let j=minJ;j<=maxJ;j++)for(let i=minI;i<=maxI;i++){
  const sx=minX+(i+.5)*cellX,sz=minZ+(j+.5)*cellZ;
  const d=Math.hypot(sx-x,sz-z)/radius;
  if(d>=1)continue;
  const at=j*N+i;
  if(!cellEditable(i,j))continue;
  const opacity=(1-smooth(.16,1,d))*(mode==='smooth'?range(amount/1.5,0,1):1),start=baseline[at],old=target[at];
  const desired=mode==='erase'?TERRAIN_NEUTRAL:mode==='smooth'?smoothedCode(baseline,i,j):range(start+(mode==='raise'?1:-1)*Math.round(amount/CONTOUR_METRES_PER_UNIT),TERRAIN_NEUTRAL-CONTOUR_MAX_UNITS,TERRAIN_NEUTRAL+CONTOUR_MAX_UNITS);
  const next=Math.round(start+(desired-start)*opacity),goal=Math.round(desired);
  if(Math.abs(next-goal)<Math.abs(old-goal)){target[at]=next;dirty=true;}
 }
 return dirty;
}
export function sampleContourRaw(cells:Uint8Array,x:number,z:number){
 const gx=range((x-minX)/cellX-.5,0,N-1),gz=range((z-minZ)/cellZ-.5,0,N-1);
 const i=Math.min(Math.floor(gx),N-2),j=Math.min(Math.floor(gz),N-2),u=gx-i,v=gz-j,k=j*N+i;
 const a=cells[k]*(1-u)+cells[k+1]*u,b=cells[k+N]*(1-u)+cells[k+N+1]*u;
 return a*(1-v)+b*v-TERRAIN_NEUTRAL;
}
