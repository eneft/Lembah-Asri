export type WaterPoint={x:number;y:number;z:number;halfWidth:number;foam?:number};
const node=(x:number,y:number,z:number,halfWidth:number,foam=0):WaterPoint=>({x,y,z,halfWidth,foam});
/** Heights are world-space water surfaces. Order is the physical direction of flow. */
export const ISLAND_WATER_PATH:readonly WaterPoint[]=[
 node(-23.35,6.85,-28.7,.055),node(-23.28,6.69,-28.30,.10),node(-23.12,6.57,-27.88,.39),node(-23.18,6.56,-27.40,.35),
 node(-23.35,6.53,-26.98,.14),node(-23.46,6.37,-25.8,.125),node(-23.10,6.14,-24.0,.145),
 node(-22.77,5.93,-22.4,.15),node(-22.74,5.73,-21.15,.143,.06),
 node(-22.72,5.66,-20.56,.158,.26),node(-22.70,5.46,-20.31,.181,.62),
 node(-22.64,3.60,-19.99,.184,.76),node(-22.60,1.46,-19.59,.205,.72),node(-22.47,1.15,-19.12,.248,.50),
 node(-22.16,1.10,-18.20,.51,.24),node(-21.66,1.01,-17.31,.41,.16),
 node(-21.0,.77,-15.91,.30),node(-20.76,.50,-14.50,.31),node(-20.51,.27,-12.80,.38),
 node(-20.88,.11,-11.02,.49),node(-21.62,.057,-9.10,.54),node(-21.98,.042,-7.35,.56),node(-21.66,.039,-5.30,.57),
 node(-21.4,.036,-3.10,.64),node(-21.31,.025,-1.47,.77),node(-21.40,-.14,-.18,.94,.28),
 node(-21.49,-.40,1.24,1.20,.33),node(-21.0,-.50,3.08,1.22,.18),
 node(-19.05,-.511,5.0,2.21),node(-16.6,-.518,5.52,2.99),node(-10,-.520,5.50,3.05),
 node(-2,-.523,5.50,3.04),node(7,-.525,5.50,3.04),node(14,-.527,5.50,3.04),
 node(21,-.535,5.55,3.10),node(26,-.542,5.67,3.38),node(29.25,-.553,5.75,4.03),
 node(33,-.565,5.46,4.90),node(37,-.579,4.80,5.85),node(39,-.591,4.10,6.40),
];
export const ISLAND_SPRING={x:-23.35,y:6.85,z:-28.7,poolX:-23.12,poolY:6.57,poolZ:-27.88};
export const ISLAND_TRIBUTARIES:readonly (readonly WaterPoint[])[]=[
 [node(-25.15,1.20,-17.45,.065),node(-24.69,.89,-16.81,.083),node(-23.89,.62,-15.62,.098),node(-22.72,.45,-14.39,.13),node(-21.7,.34,-13.46,.158),node(-20.51,.272,-12.80,.19)],
 [node(-17.72,.71,-16.40,.065),node(-18.05,.53,-15.74,.089),node(-18.61,.35,-14.35,.108),node(-19.26,.22,-13.21,.136),node(-20.04,.16,-12.24,.15),node(-20.88,.112,-11.02,.19)],
];
const WATER_DRAW_PATHS=[ISLAND_WATER_PATH.slice(0,26),...ISLAND_TRIBUTARIES];
export const ISLAND_WATERFALL={x:-22.68,z:-20.12,lip:5.66,pool:1.10};
export const ISLAND_MOUTH={x:35,z:5.1,sea:-.58};
export const ISLAND_RIDGE={x:-22.72,z:-27.2};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export function nearestHeadwater(x:number,z:number){
 let best={distance:Infinity,y:0,width:0,segment:0,tributary:false};
 for(let k=0;k<WATER_DRAW_PATHS.length;k++){
  const path=WATER_DRAW_PATHS[k];
  for(let i=0;i<path.length-1;i++){
   const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z;
   const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
   const dist=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
   if(dist<best.distance)best={distance:dist,y:a.y+(b.y-a.y)*t,width:a.halfWidth+(b.halfWidth-a.halfWidth)*t,segment:i,tributary:k!==0};
  }
 }
 return best;
}
export function watershedHeight(x:number,z:number,oldHill:number){
 // Broad granite shoulders around the spring; the east-facing path keeps its walkable slope.
 const ridgeDist=Math.hypot((x-ISLAND_RIDGE.x)/7.7,(z-ISLAND_RIDGE.z)/10.7);
 const shoulder=8.6*smooth((1-ridgeDist)/.77);
 const left=6.1*smooth((1-Math.hypot((x+26.9)/4.8,(z+23.9)/8.2))/.30);
 const base=Math.max(oldHill,shoulder,left);
 if(x>-16.6||x< -30.5||z< -30.1||z>-.05)return base;
 const r=nearestHeadwater(x,z),bedWidth=r.tributary?Math.max(.24,r.width+.13):Math.max(.34,r.width+.15),extent=bedWidth+(r.tributary?.65:1.48);
 if(r.distance>extent)return base;
 const blend=smooth((r.distance-bedWidth)/(extent-bedWidth));
 const channelHeight=r.y-(r.tributary?.145:.27);
 return Math.max(-.24,channelHeight*(1-blend)+base*blend);
}
