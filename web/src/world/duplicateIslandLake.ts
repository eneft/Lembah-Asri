/** Danau Bukit Pandang: levels and the shared shoreline profile (metres). */
export const ISLAND_LAKE={x:-35,z:-43,rx:16.2,rz:16.5,y:6.84} as const;
export const LAKE_ISLET={x:-38.5,z:-46.1} as const;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
function shoreWave(a:number){return 1+.047*Math.sin(a*3+.7)+.034*Math.cos(a*5-.9)+.018*Math.sin(a*9);}
export function lakePoint(a:number,r:number):[number,number]{
 const d=shoreWave(a)*r;
 return [ISLAND_LAKE.x+Math.cos(a)*ISLAND_LAKE.rx*d,ISLAND_LAKE.z+Math.sin(a)*ISLAND_LAKE.rz*d];
}
export function lakeRadius(x:number,z:number){
 const sx=(x-ISLAND_LAKE.x)/ISLAND_LAKE.rx,sz=(z-ISLAND_LAKE.z)/ISLAND_LAKE.rz;
 return Math.hypot(sx,sz)/shoreWave(Math.atan2(sz,sx));
}
export function lakeIsletRise(x:number,z:number){
 const r=Math.hypot((x-LAKE_ISLET.x+.24*(z-LAKE_ISLET.z))/4.65,(z-LAKE_ISLET.z)/3.25);
 return 6.1*smooth((1-r)/.83);
}
export function lakeTerrain(x:number,z:number,base:number){
 const r=lakeRadius(x,z);
 if(r>=1.46)return base;
 const a=Math.atan2((z-ISLAND_LAKE.z)/ISLAND_LAKE.rz,(x-ISLAND_LAKE.x)/ISLAND_LAKE.rx);
 const crest=8.3+3.9*smooth(.44+.41*Math.sin(2.2*a+.8)+.21*Math.cos(a*5-.5));
 const bed=ISLAND_LAKE.y-2.83+2.83*smooth(r/.98);
 const bank=ISLAND_LAKE.y+(crest-ISLAND_LAKE.y)*smooth((r-.98)/.19);
 const outer=1-smooth((r-1.10)/.36);
 return r<.98?bed+lakeIsletRise(x,z):base+(Math.max(base,bank)-base)*outer;
}
export function inLakeDeepWater(x:number,footY:number,z:number){
 return lakeRadius(x,z)<1.01&&footY<ISLAND_LAKE.y-.73;
}
