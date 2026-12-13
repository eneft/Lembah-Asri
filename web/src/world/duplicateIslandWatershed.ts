export type WaterPoint={x:number;y:number;z:number;halfWidth:number;foam?:number};
const node=(x:number,y:number,z:number,halfWidth:number,foam=0):WaterPoint=>({x,y,z,halfWidth,foam});
/** Heights are world-space water surfaces. Order is the physical direction of flow. */
export const ISLAND_WATER_PATH:readonly WaterPoint[]=[
 node(-23.35,6.85,-28.7,.49),node(-23.16,6.73,-27.4,.52),node(-23.5,6.49,-25.8,.42),node(-23.18,6.22,-24.0,.53),
 node(-22.77,5.93,-22.4,.51),node(-22.74,5.73,-21.15,.60,.10),
 node(-22.72,5.66,-20.56,.68,.46),node(-22.70,5.46,-20.31,.71,.82),
 node(-22.64,3.60,-19.99,.72,1),node(-22.60,1.46,-19.59,.79,1),node(-22.47,1.15,-19.12,.93,.78),
 node(-22.16,1.10,-18.20,1.30,.48),node(-21.66,1.01,-17.31,1.27,.25),
 node(-21.0,.77,-15.91,.83),node(-20.76,.50,-14.50,.68),node(-20.51,.27,-12.80,.71),
 node(-20.88,.11,-11.02,.75),node(-21.62,.057,-9.10,.68),node(-21.98,.042,-7.35,.72),node(-21.66,.039,-5.30,.60),
 node(-21.4,.036,-3.10,.68),node(-21.31,.025,-1.47,.77),node(-21.40,-.14,-.18,.94,.46),
 node(-21.49,-.40,1.24,1.20,.33),node(-21.0,-.50,3.08,1.22,.18),
 node(-19.05,-.511,5.0,2.21),node(-16.6,-.518,5.52,2.99),node(-10,-.520,5.50,3.05),
 node(-2,-.523,5.50,3.04),node(7,-.525,5.50,3.04),node(14,-.527,5.50,3.04),
 node(21,-.535,5.55,3.10),node(26,-.542,5.67,3.38),node(29.25,-.553,5.75,4.03),
 node(33,-.565,5.46,4.90),node(37,-.579,4.80,5.85),node(39,-.591,4.10,6.40),
];
export const ISLAND_WATERFALL={x:-22.68,z:-20.12,lip:5.66,pool:1.10};
export const ISLAND_MOUTH={x:35,z:5.1,sea:-.58};
export const ISLAND_RIDGE={x:-22.72,z:-27.2};
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
export function nearestHeadwater(x:number,z:number){
 let best={distance:Infinity,y:0,width:0,segment:0};
 for(let i=0;i<22;i++){
  const a=ISLAND_WATER_PATH[i],b=ISLAND_WATER_PATH[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz));
  const dist=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);
  if(dist<best.distance)best={distance:dist,y:a.y+(b.y-a.y)*t,width:a.halfWidth+(b.halfWidth-a.halfWidth)*t,segment:i};
 }
 return best;
}
export function watershedHeight(x:number,z:number,oldHill:number){
 // Broad granite shoulders around the spring; the east-facing path keeps its walkable slope.
 const ridgeDist=Math.hypot((x-ISLAND_RIDGE.x)/7.7,(z-ISLAND_RIDGE.z)/10.7);
 const shoulder=8.6*smooth((1-ridgeDist)/.77);
 const left=6.1*smooth((1-Math.hypot((x+26.9)/4.8,(z+23.9)/8.2))/.30);
 const base=Math.max(oldHill,shoulder,left);
 if(x>-18.5||x< -30.5||z< -30.1||z>-.05)return base;
 const r=nearestHeadwater(x,z),extent=r.width+1.9;
 if(r.distance>extent)return base;
 const blend=smooth((r.distance-r.width*.72)/(extent-r.width*.72));
 const channelHeight=r.y-.32;
 return Math.max(-.24,channelHeight*(1-blend)+base*blend);
}
