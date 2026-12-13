export type WaterPoint={x:number;y:number;z:number;halfWidth:number;foam?:number};
const node=(x:number,y:number,z:number,halfWidth:number,foam=0):WaterPoint=>({x,y,z,halfWidth,foam});
/** Heights are world-space water surfaces. Order is the physical direction of flow. */
export const ISLAND_WATER_PATH:readonly WaterPoint[]=[
 node(-23.35,6.85,-28.7,.055),node(-23.28,6.69,-28.30,.10),node(-23.12,6.57,-27.88,.26),node(-23.18,6.56,-27.40,.25),
 node(-23.35,6.53,-26.98,.28),node(-23.46,6.37,-25.80,1.16),node(-23.27,6.31,-25.04,1.24),node(-23.10,6.14,-24.0,.86),
 node(-22.77,5.93,-22.4,.62),node(-22.74,5.73,-21.15,.57,.12),
 node(-22.72,5.66,-20.56,.65,.40),node(-22.70,5.46,-20.31,.72,.77),
 node(-22.64,3.60,-19.99,.76,.95),node(-22.60,1.46,-19.59,.78,.88),node(-22.47,1.15,-19.12,1.03,.57),
 node(-22.16,1.10,-18.20,1.27,.33),node(-21.66,1.01,-17.31,1.19,.20),
 node(-21.0,.77,-15.91,.78),node(-20.76,.50,-14.50,.71),node(-20.51,.27,-12.80,.75),
 node(-20.88,.11,-11.02,.79),node(-21.62,.057,-9.10,.77),node(-21.98,.042,-7.35,.79),node(-21.66,.039,-5.30,.69),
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
export const ISLAND_UPPER_POOL={x:-23.46,z:-25.8,y:6.37,halfWidth:1.16};
export const ISLAND_UPPER_FEEDERS:readonly (readonly WaterPoint[])[]=[
 [node(-25.62,7.38,-28.72,.074),node(-25.42,7.16,-28.03,.123),node(-25.10,6.97,-27.60,.141),node(-24.85,6.64,-26.91,.145),node(-24.36,6.53,-26.22,.18),node(-23.46,6.372,-25.80,.23)],
 [node(-20.98,7.82,-28.60,.08),node(-21.30,7.64,-27.94,.118),node(-21.77,7.26,-27.49,.132),node(-22.10,6.96,-26.93,.148),node(-22.65,6.58,-26.33,.175),node(-23.46,6.373,-25.80,.23)],
];
const WATER_DRAW_PATHS=[ISLAND_WATER_PATH.slice(0,27),...ISLAND_TRIBUTARIES,...ISLAND_UPPER_FEEDERS];
export const ISLAND_WATERFALL={x:-22.68,z:-20.12,lip:5.66,pool:1.10};
export const ISLAND_MOUTH={x:35,z:5.1,sea:-.58};
export const ISLAND_RIDGE={x:-22.72,z:-27.2};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
function nearestOnPath(path:readonly WaterPoint[],x:number,z:number,tributary:boolean){
 let best={distance:Infinity,y:0,width:0,segment:0,tributary};
 for(let i=0;i<path.length-1;i++){
  const a=path[i],b=path[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
  const dist=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
  if(dist<best.distance)best={distance:dist,y:a.y+(b.y-a.y)*t,width:a.halfWidth+(b.halfWidth-a.halfWidth)*t,segment:i,tributary};
 }
 return best;
}
export function nearestHeadwater(x:number,z:number){
 return WATER_DRAW_PATHS.map((path,k)=>nearestOnPath(path,x,z,k!==0)).reduce((a,b)=>a.distance<b.distance?a:b);
}
export function watershedHeight(x:number,z:number,oldHill:number){
 // Broad granite shoulders around the spring; the east-facing path keeps its walkable slope.
 const ridgeDist=Math.hypot((x-ISLAND_RIDGE.x)/7.7,(z-ISLAND_RIDGE.z)/10.7);
 const shoulder=8.6*smooth((1-ridgeDist)/.77);
 const left=6.1*smooth((1-Math.hypot((x+26.9)/4.8,(z+23.9)/8.2))/.30);
 const base=Math.max(oldHill,shoulder,left);
 if(x>-16.6||x< -30.5||z< -30.1||z>-.05)return base;
 // Blend each cut independently to avoid a ridge seam where channels converge.
 let cut=base,fill=base;
 for(let k=0;k<WATER_DRAW_PATHS.length;k++){
  const r=nearestOnPath(WATER_DRAW_PATHS[k],x,z,k!==0);
  const bedWidth=r.tributary?Math.max(.24,r.width+.13):Math.max(.34,r.width+.15);
  const extent=bedWidth+(r.tributary?(k>=3?1.30:.65):1.78);
  if(r.distance>=extent)continue;
  const blend=smooth((r.distance-bedWidth)/(extent-bedWidth));
  const channelHeight=r.y-(r.tributary?.145:.27);
  const y=channelHeight*(1-blend)+base*blend;
  cut=Math.min(cut,y);fill=Math.max(fill,y);
 }
 return Math.max(-.24,cut<base?cut:fill);
}
