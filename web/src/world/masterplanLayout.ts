/** Masterplan v1: user-approved concept direction, dimensions are a proposed
 * blockout in metres. +Z faces the village; north is -Z. One coordinate
 * authority for the visual preview; gameplay migration follows approval. */
export type Point=readonly [number,number];
export const PLAN=Object.freeze({
  bounds:{minX:-80,maxX:40,minZ:-65,maxZ:45},
  house:{x:-32.5,z:-8.45,width:12,depth:12,height:7.3125},
  well:{x:-40,z:5},shed:{x:-17,z:-10.4},
  garden:{x:-17,z:2,width:9.1,depth:9.8},
  futureGarden:{minX:-43,maxX:-16,minZ:-40,maxZ:-16},
  bridge:{x:-30,z:24.5,length:6.4,width:2.4},
  hill:{x:7,z:-46,height:4.6},
  spawn:{x:-32,z:9},
});
export const RIVER_ANCHORS:readonly Point[]=[
 [-66,-65],[-58,-46],[-53,-28],[-52,-9],[-51,7],[-46,17],[-38,23],
 [-30,24.5],[-16,24],[0,22],[15,24],[28,30],[40,35]
];
export const VILLAGE_PATH:readonly Point[]=[[-32.5,-2.4],[-32,5],[-30,15],[-30,24.5],[-29,33],[-23,45]];
export const WELL_PATH:readonly Point[]=[[-40,5],[-36,7],[-32,5]];
export const GARDEN_PATH:readonly Point[]=[[-32,5],[-25,7],[-17,7]];
export const HILL_PATH:readonly Point[]=[[-30,15],[-21,13],[-12,10],[-7.5,10],[-3,10],[-3,-2],[-4,-12],[-8,-23],[-1,-33],[7,-46]];
export const FENCE_RUNS:readonly (readonly Point[])[]=[
 [[-45,-16],[-47,-7],[-47,4],[-45,12],[-40,17],[-35,20],[-31.5,20.5]],
 [[-28.5,20.5],[-22,20],[-15,18],[-10,15],[-8,12]],
 [[-7,8],[-7,0],[-9,-9],[-10,-16]]
];
export const TREES:readonly (readonly [number,number,number])[]=[
 [-45,-12,6.5],[-43,9,6.5],[-11,-12,5.5],[-12,16,4.7],
 [-50,-43,6.8],[-67,-32,6.2],[-69,3,6.8],[-64,18,5.6],[-50,34,6],
 [-37,38,5.5],[-8,36,6.2],[20,32,6.2],[28,11,7.5],
 [26,-10,6.5],[20,-30,7.3],[-3,-51,6.2],[-33,-49,6.6],[-47,-50,5.8]
];
export function clamp(x:number,a=0,b=1){return Math.max(a,Math.min(b,x))}
export function smooth(a:number,b:number,x:number){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function futureFarm(x:number,z:number){
 const b=PLAN.futureGarden;return x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;
}
function interpolate(a:number,b:number,c:number,d:number,t:number){
 return .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
}
export function curve(points:readonly Point[],subdivisions=7):Point[]{
 const out:Point[]=[];
 for(let i=0;i<points.length-1;i++){
  const a=points[Math.max(0,i-1)],b=points[i],c=points[i+1],d=points[Math.min(points.length-1,i+2)];
  for(let j=0;j<subdivisions;j++){const t=j/subdivisions;out.push([interpolate(a[0],b[0],c[0],d[0],t),interpolate(a[1],b[1],c[1],d[1],t)])}
 }out.push(points[points.length-1]);return out;
}
export const RIVER=curve(RIVER_ANCHORS,8);
const riverLengths=RIVER.map((p,i)=>i?Math.hypot(p[0]-RIVER[i-1][0],p[1]-RIVER[i-1][1]):0);
const cumulative:number[]=[];riverLengths.reduce((s,n,i)=>(cumulative[i]=s+n,s+n),0);
export function nearest(x:number,z:number,points:readonly Point[]){
 let distance=Infinity,index=0,t=0;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
  const u=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz));
  const d=Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz);
  if(d<distance){distance=d;index=i;t=u}
 }return {distance,index,t};
}
export function riverLevel(progress:number){return -.32-.55*clamp(progress)}
export function riverAt(x:number,z:number){
 const n=nearest(x,z,RIVER),progress=(cumulative[n.index-1]+riverLengths[n.index]*n.t)/cumulative[cumulative.length-1];
 const half=1.5+.42*progress+.12*Math.sin(progress*23);
 return {...n,progress,half,water:riverLevel(progress)};
}
export function planHeight(x:number,z:number){
 const h=PLAN.hill;
 const hill= h.height*Math.exp(-(((x-h.x)/23)**2+((z-h.z)/24)**2));
 const rear=2.8*Math.exp(-(((x+56)/26)**2+((z+53)/19)**2));
 // Flat reserve and dwelling footprint taper gently into scenic hills.
 const flat=1-smooth(0,5,Math.hypot(Math.max(-48-x,x+12,0),Math.max(-41-z,z-20,0)));
 const base=(hill+rear+.16*Math.sin(x*.22)*Math.cos(z*.23))*(1-flat);
 const r=riverAt(x,z);
 // Restore the original bed depth. Full water coverage comes from the continuous bank profile, not an excavated trench.
 const bankBlend=smooth(r.half-.25,r.half+1.5,r.distance);
 return (r.water-.48)*(1-bankBlend)+base*bankBlend;
}
const routes=[{points:curve(VILLAGE_PATH),width:1.5},{points:curve(WELL_PATH),width:.85},{points:curve(GARDEN_PATH),width:.85},{points:curve(HILL_PATH),width:1.0}];
export function earthWeight(x:number,z:number){
 if(futureFarm(x,z))return 0;
 let earth=0;
 for(const route of routes){const d=nearest(x,z,route.points).distance;earth=Math.max(earth,1-smooth(route.width*.76,route.width+.45,d))}
 const yard=Math.hypot((x+33)/9,(z-5)/7);
 earth=Math.max(earth,1-smooth(.78,1.07,yard));
 // The raised beds supply their own soil. Keep the continuous meadow underneath.
 const r=riverAt(x,z);return earth*smooth(r.half,r.half+.5,r.distance);
}
export function grassZone(x:number,z:number){
 const r=riverAt(x,z);
 if(r.distance<r.half+.45||earthWeight(x,z)>.18)return 'none';
 const house=PLAN.house,shed=PLAN.shed,well=PLAN.well,g=PLAN.garden;
 if(Math.abs(x-house.x)<6.5&&Math.abs(z-house.z)<6.5)return 'none';
 if(Math.abs(x-shed.x)<2.6&&Math.abs(z-shed.z)<2.2)return 'none';
 if(Math.hypot(x-well.x,z-well.z)<1.4)return 'none';
 if(Math.abs(x-g.x)<g.width*.42&&Math.abs(z-g.z)<g.depth*.42)return 'none';
 if(futureFarm(x,z))return 'reserve';
 if(TREES.some(([tx,tz])=>Math.hypot(x-tx,z-tz)<.7))return 'none';
 return x>-48&&x<-9&&z>-16&&z<20?'yard':'meadow';
}

/** Shared crossing and walkable approach surfaces. All dimensions in metres. */
export const PLAN_WALK=Object.freeze({radius:.28,halfHeight:.56,deckTop:.323,ramp:1.35});
export type BridgePlacement={x:number;z:number;deckTop:number};
export const DEFAULT_BRIDGE:Readonly<BridgePlacement>={x:PLAN.bridge.x,z:PLAN.bridge.z,deckTop:PLAN_WALK.deckTop};
export function bridgeHeight(x:number,z:number,placement:Readonly<BridgePlacement>=DEFAULT_BRIDGE,surface=planHeight){
 const b={...PLAN.bridge,...placement},w=PLAN_WALK,dz=Math.abs(z-b.z),edge=b.length/2;
 if(Math.abs(x-b.x)>b.width/2+1e-8||dz>edge+w.ramp+1e-8)return undefined;
 if(dz<=edge)return b.deckTop;
 const endZ=b.z+Math.sign(z-b.z)*(edge+w.ramp);
 const t=Math.min(1,(dz-edge)/w.ramp);
 return b.deckTop*(1-t)+surface(x,endZ)*t;
}
export function walkForbidden(x:number,z:number,placement:Readonly<BridgePlacement>=DEFAULT_BRIDGE){
 const b=PLAN.bounds,r=PLAN_WALK.radius,bridge={...PLAN.bridge,...placement};
 if(x<b.minX+r||x>b.maxX-r||z<b.minZ+r||z>b.maxZ-r)return true;
 const channel=riverAt(x,z);
 const crossing=Math.abs(x-bridge.x)<=bridge.width/2-r && Math.abs(z-bridge.z)<=bridge.length/2+PLAN_WALK.ramp;
 return channel.distance<channel.half+r&&!crossing;
}
/** Swept check prevents stepping across a narrow stream or escaping at the map edge. */
export function guardWalk(from:Point,to:Point,placement:Readonly<BridgePlacement>=DEFAULT_BRIDGE):Point{
 const dx=to[0]-from[0],dz=to[1]-from[1],n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));
 let last:Point=from;
 for(let i=1;i<=n;i++){const next:Point=[from[0]+dx*i/n,from[1]+dz*i/n];if(walkForbidden(...next,placement))return last;last=next}
 return last;
}

export function bridgePlacementProblem(p:Readonly<BridgePlacement>,surface=planHeight){
 const {length,width}=PLAN.bridge,{ramp}=PLAN_WALK,b=PLAN.bounds;
 if(Math.abs(p.x-DEFAULT_BRIDGE.x)+Math.abs(p.z-DEFAULT_BRIDGE.z)+Math.abs(p.deckTop-DEFAULT_BRIDGE.deckTop)<1e-5)return;
 const middle=riverAt(p.x,p.z);
 if(middle.distance>middle.half||p.deckTop<middle.water+.13)return 'Pindahkan jembatan melintasi sungai, dengan dek di atas air.';
 for(const side of [-1,1])for(const dx of [-width/2,0,width/2]){
  const x=p.x+dx,z=p.z+side*(length/2+ramp),bank=riverAt(x,z);
  if(x<b.minX+.3||x>b.maxX-.3||z<b.minZ+.3||z>b.maxZ-.3||bank.distance<bank.half+.28)
   return 'Ujung ramp jembatan harus sampai ke daratan di kedua sisi.';
  if(Math.abs(surface(x,z)-p.deckTop)>ramp*.95)return 'Ramp jembatan terlalu curam. Sesuaikan posisi atau tinggi jembatan.';
 }
}
