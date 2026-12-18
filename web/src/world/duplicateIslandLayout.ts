import {ISLAND_PLAZA_COAST,ISLAND_PLAZA_TRAILS} from './duplicateIslandPlazaLayout.ts';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import {classicPlacements,ISLAND_KAMPUNG_HOMES,ISLAND_KAMPUNG_LANES,ISLAND_MOSQUE,ISLAND_MOSQUE_ACCESS,ISLAND_MOSQUE_COURT} from './duplicateConceptLayout.ts';
import {lakeRadius} from './duplicateIslandLake.ts';
import {nearestHeadwater,watershedHeight} from './duplicateIslandWatershed.ts';

type Point=[number,number];
export const ISLAND_WORLD={halfX:69,minZ:-78,maxZ:59};
export const FISHING_VILLAGE={x:-30.4,z:43,shoreZ:48.30,endZ:54.8} as const;
export const FISHING_VILLAGE_START={x:-29.8,z:42} as const;
export const FISHING_TRAILS:{points:Point[];width:number}[]=[
 {points:[[7.2,26.4],[3.1,25.8],[-1.5,25.65],[-6.9,24.1],[-11.4,27.2],[-17,30.7],[-22.7,34.7],[-26.5,38.15],[FISHING_VILLAGE_START.x,FISHING_VILLAGE_START.z],[-30.4,45.75],[-30.4,48.31]],width:1.20},
 {points:[[-36.85,45.6],[-34,45.1],[-30.4,44.9],[-26.9,45.85],[-22.8,46.3]],width:.78},
];
export function fishingBeach(x:number,z:number){return x<-16&&x>-44&&z>43.6;}
export const ISLAND_DOCK={x:7,shoreZ:30.95,endZ:38.2};
export const ISLAND_HILL={x:-17.6,z:-24.5,top:4.7};
export const ISLAND_RICE={x:23.5,z:-18.5,count:5};
export const ISLAND_ZONES=[
 {id:1,name:'Dermaga Selatan & Kampung Nelayan',x:7,z:37.1},
 {id:2,name:'Rumah, Kebun & Kandang',x:-4,z:15.2},
 {id:3,name:'Jembatan Bambu',x:7,z:5.5},
 {id:4,name:'Pasar, Kampung & Alun-alun',x:7,z:-5.1},
 {id:5,name:'Sawah Terasering',x:23.5,z:-22},
 {id:6,name:'Bukit Pandang',x:ISLAND_HILL.x,z:ISLAND_HILL.z},
] as const;
// A concave coast: the two river banks meet at the inland head, not in the sea.
export const ISLAND_COAST:Point[]=[
 [-1,31.1],[-3.8,35.3],[-6.1,40.8],[-11,46.3],[-17,48.9],[-23,49.4],[-29,48.8],[-34,47],[-40,45.8],[-45,42.6],[-47,37.1],[-47.2,31.4],[-45,25.6],[-42,20.4],[-38,16],[-36,10.1],[-33,4.2],[-31.3,-1.7],
 [-31.8,-8.4],[-34.3,-12.9],[-43.8,-16.8],[-50.5,-19.9],[-56.7,-23.8],[-61.4,-28.3],[-64.9,-35.1],[-65.3,-42.3],[-63.2,-50.7],[-61.4,-57.9],
 [-57.4,-64.6],[-51.6,-70.7],[-44.4,-74.0],[-37.4,-75.1],[-30.2,-74.3],[-22.7,-71.8],[-17.3,-67.5],[-12.8,-62.9],[-9.3,-57.6],[-7.4,-52.8],
 [-7.05,-48.8],[-7.3,-44.4],[-7.1,-42.5],[-7.25,-38.9],[-8.4,-35.0],[-4.98,-32.8],...ISLAND_PLAZA_COAST,
 [24.9,-31.4],[29.1,-26.9],[32.9,-20.7],[34.1,-14.9],[32.6,-8.1],[33.8,-3.4],[31.5,-.1],[29.9,1.65],[25,2.5],[18,2.5],
 [12,2.5],[7,2.5],[1.7,2.5],[-6,2.5],[-13,2.5],[-17.3,2.42],[-18.7,1.05],[-20.20,-.45],[-20.44,-1.80],[-22.19,-1.77],[-22.52,-.04],[-22.9,2.51],[-22.2,5.75],[-20.6,7.58],
 [-17,8.48],[-11,8.5],[-4,8.5],[3,8.5],[7,8.5],[12,8.5],[18,8.5],[24,8.56],[28.4,9.16],[30.2,10.8],[32.4,14.2],[31.3,18.3],[29.8,22],[27,24.9],
 [22.8,24.6],[18.8,26.1],[15.9,29.4],[12.5,31.15],[8.6,31.12],[5.5,30.97],[2.9,30.43],
];
export function islandLandContains(x:number,z:number){
 let hit=false;
 for(let i=0,j=ISLAND_COAST.length-1;i<ISLAND_COAST.length;j=i++){
  const a=ISLAND_COAST[i],b=ISLAND_COAST[j];
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;
 }
 return hit;
}
export function hillHeight(x:number,z:number){
 const r=Math.hypot((x-ISLAND_HILL.x)/11.5,(z-ISLAND_HILL.z)/10.3);
 const t=Math.max(0,Math.min(1,(1-r)/.82));
 const base=watershedHeight(x,z,ISLAND_HILL.top*t*t*(3-2*t));
 const shoulder=eastLakeShoulder(x,z,base);
 return lakeTrailProfile(x,z,eastApproachProfile(x,z,shoulder));
}
// Landings before the turn and longer runs between them; the lake and waterfall
// are outside these corridors, with their shorelines and water levels unchanged.
const LAKE_ASCENT=[[-17.6,-24.5,4.70],[-17.70,-26.9,5.18],[-16.85,-30.0,6.34],[-16.85,-32.65,7.46],[-17,-35,8.47],[-16.2,-37.25,9.02],[-16.05,-39.7,9.16]];
const EAST_ASCENT=[
 [[-16.2,-24.4,4.38],[-14.2,-24.2,3.53],[-12.1,-22.7,2.55],[-11.9,-20.3,1.53],[-11.93,-18.3,.67]],
 [[-12.1,-22.7,2.55],[-9,-22,1.23],[-6.2,-22.0,.28],[-3,-22.15,.02]],
] as const;
const ease=(n:number)=>{const u=Math.min(1,Math.max(0,n));return u*u*(3-2*u);};
function eastApproachProfile(x:number,z:number,ground:number){
 if(x< -17.6||x>-.2||z< -27.4||z> -16.2)return ground;
 let nearest=Infinity,target=ground;
 for(const run of EAST_ASCENT)for(let j=1;j<run.length;j++){
  const [ax,az,ay]=run[j-1],[bx,bz,by]=run[j],dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
  const d=Math.hypot(x-ax-t*dx,z-az-t*dz);
  if(d<nearest){nearest=d;target=ay+(by-ay)*t;}
 }
 const end=ease((x+17.6)/1.5)*ease((-z-16.2)/1.8);
 return ground+(target-ground)*(1-ease((nearest-1.00)/1.67))*end;
}
export const ISLAND_LAKE_TRAIL_WIDTH=1.04;
export const ISLAND_LAKE_TRAIL:Point[]=LAKE_ASCENT.map(([x,z])=>[x,z]);
function lakeTrailProfile(x:number,z:number,ground:number){
 if(z>-25.15||z< -42.1||x< -20.5||x> -13.8||lakeRadius(x,z)<1.028)return ground;
 let near=Infinity,y=ground;
 for(let i=1;i<LAKE_ASCENT.length;i++){
  const [ax,az,ay]=LAKE_ASCENT[i-1],[bx,bz,by]=LAKE_ASCENT[i],vx=bx-ax,vz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*vx+(z-az)*vz)/(vx*vx+vz*vz)));
  const d=Math.hypot(x-ax-t*vx,z-az-t*vz);
  if(d<near){near=d;y=ay+(by-ay)*t;}
 }
 const t=Math.max(0,Math.min(1,(near-1.06)/1.75));
 const start=Math.max(0,Math.min(1,(-z-25.15)/1.65));
 return ground+(y-ground)*(1-t*t*(3-2*t))*start;
}
// Widen the outside of the east rim without advancing into the lake or altering its outlet.
function eastLakeShoulder(x:number,z:number,original:number){
 if(x<=-17.22||x>=-7||z>=-29.2||z<=-57||lakeRadius(x,z)<1.03)return original;
 const smooth=(n:number)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
 const south=smooth((-z-29.2)/9),north=smooth((z+57)/10);
 const outer=-7.6-.65*Math.sin((z+42)*.33);
 const plateau=8.87+.24*Math.cos((z+41)*.29);
 const longSlope=plateau*smooth((outer-x)/4.6);
 return original+(longSlope-original)*south*north*smooth((x+17.22)/1.85);
}
export const ISLAND_NORTH_PATH_WIDTH=1.10;
export const ISLAND_NORTH_PATH:[number,number][]=[
 [-12.1,-22.7],[-9,-22],[-3,-22.15],[3,-22.10],[9.4,-22],[12.9,-22],[13.5,-22],
];
export const ISLAND_NORTH_RAMP={x:13.5,z:-22,halfWidth:.70};
export function riceLaneSection(z:number){
 const f=Math.min(32,Math.max(0,(-10.5-z)/.49)),i=Math.floor(f),j=Math.min(32,i+1),t=f-i;
 const x=(k:number)=>18.70+Math.sin(k*.22)*.23;
 const y=(k:number)=>Math.min(1.59,Math.max(0,(k-1)*.052));
 return {x:x(i)+(x(j)-x(i))*t,y:y(i)+(y(j)-y(i))*t};
}
export const ISLAND_TRAILS:{points:Point[];width:number;hill?:boolean}[]=[
 ...FISHING_TRAILS,...ISLAND_PLAZA_TRAILS,...ISLAND_KAMPUNG_LANES,
 {points:ISLAND_MOSQUE_ACCESS,width:.86,hill:true},
 {points:ISLAND_MOSQUE_COURT,width:2.0,hill:true},
 {points:[[7,21.8],[7.35,25],[7.0,28.1],[7,30.96]],width:1.55},
 {points:[[7,24],[12.1,23.25],[17,22.45],[21.6,21.6],[25.3,21.03]],width:1.05},
 {points:[[7,.95],[10.4,1.61],[15.4,.66],[16.8,-3.1],[18.65,-5.9],[19.85,-8.08],[18.70,-10.5]],width:1.05},
 {points:[[7,1.45],[3.8,1.55],[.5,.86],[-2.7,-2.5],[-5.7,-6.3],[-7.3,-10.9],[-8.25,-13.6],[-11.8,-13.83],[-13.55,-16.25],[-11.9,-19.1],[-12.1,-22.7],[-14.2,-24.2],[-17.6,-24.5]],width:1.24,hill:true},
];
export const islandPlacements:DuplicatePlacement[]=classicPlacements.filter(p=>{
 if(['Bukit_Latar','Jalur_Bukit','Awan'].includes(p.asset))return false;
 if(p.asset==='Jembatan_Bambu')return true;
 if(p.asset==='Rumah_Desa_Latar')return false; // Move all nine authored houses to the two residential lanes.
 if(p.asset==='Pot_Tanaman'&&p.z<0)return false; // Former front doors around the market.
 // The two start-area tiles had rectangular edges over the continuous painted trail.
 if(p.asset==='Jalan_Tanah')return false; // Painted lanes cover all three old rectangular ground tiles.
 if(p.asset==='Permukaan_Air')return false;
 if(p.asset==='Tebing_Tepian')return p.x>=-17&&p.x<=23;
 if(p.asset==='Batu_Sungai')return p.x>=-17;
 if(p.z<-16&&p.x>=14&&p.x<=27&&p.z>=-26&&['Pohon_Besar','Kelompok_Pohon_Jauh'].includes(p.asset))return false;
 return islandLandContains(p.x,p.z)&&clearHeadwater(p.x,p.z);
}).map(p=>{
 // Keep the grove beside the mosque, not intersecting the roof.
 if(p.asset==='Bangku_Kayu'&&p.z< -7&&p.z> -8){
  // Retain the seats, but clear the queue/crossing in front of the rear stalls.
  const x=p.x<7?4.48:11.65,z=p.x<7?-8.83:-10.16;
  return {...p,x,z,y:p.y+hillHeight(x,z)};
 }
 if(p.asset==='Kelompok_Pohon_Jauh'&&p.x===-3&&p.z===-19){
  const x=ISLAND_MOSQUE.x-4.9,z=ISLAND_MOSQUE.z+.28;return {...p,x,z,y:p.y+hillHeight(x,z)};
 }
 return {...p,y:p.y+hillHeight(p.x,p.z)};
});
function clearHeadwater(x:number,z:number){
 if(lakeRadius(x,z)<1.025)return false;
 if(x>-16.6||z< -35.2||z>-.4)return true;
 const r=nearestHeadwater(x,z);
 return r.distance>r.width+(r.tributary?.24:z>-21.1&&z<-17?.87:.47);
}
const add=(asset:string,x:number,z:number,scale=1,yaw=0)=>{if(islandLandContains(x,z)&&clearHeadwater(x,z))islandPlacements.push({asset,x,z,y:hillHeight(x,z),yaw,scale,sx:1,sz:1});};
for(const h of ISLAND_KAMPUNG_HOMES){
 add('Rumah_Desa_Latar',h.x,h.z,h.scale,h.yaw);
 // A small pot on the outside of the doorway, not in the walking lane.
 const dx=1.42*h.scale,dz=1.66*h.scale,c=Math.cos(h.yaw),s=Math.sin(h.yaw);
 add('Pot_Tanaman',h.x+dx*c+dz*s,h.z-dx*s+dz*c,.73,h.yaw+.21);
}
add('Gudang_Kebun',3.25,27.9,1.22,.28);
add('Keranjang_Bambu',4.55,29.09,.99,.7);
add('Keranjang_Bambu',2.42,29.0,.83,1);
add('Gudang_Kebun',26,-11.5,.94,-.3);
for(const [x,z,s] of [[-24,-21,.9],[-23,-25,1],[-21,-29,.92],[-17,-31,1.07],[-12,-29,.92],[-8.2,-25,.93],[-26,-17,.9],[-17,-16,.92],[-25.4,-14.2,.8],[-18,-29,.74],[-9,-21,.85],[-28,-26,.75],[3,-29,.94],[8,-30,.88],[15,-30,.88],[-22,23,.94],[-15,27,.9],[-8,27,.97],[18,23,.78],[28,15,.84],[30,-13,.77]])add('Pohon_Besar',x,z,s,x*.42);
for(const [x,z,s] of [[-26,-10,.88],[-27,-19,1.12],[-21,-32,.8],[-11,-32,.9],[-3,-28,1.09],[11,-28,.9],[27,-25,.78],[-25,14,.92],[-25,22,.94],[-12,27,.98],[13,25,.87],[25,17,.74]])add('Kelompok_Pohon_Jauh',x,z,s,z*.32);
for(const [x,z,s] of [[-9,22,1.25],[-6,28,.98],[1.2,29,.93],[11.5,26,1.28],[16,24,1.08],[27,18,1.04],[27,-4,1.04],[28,-15,.98],[-19,-4,1],[-25,-11,.95],[-19,-16,1.14],[-18.5,-29.7,.86]])add('Pohon_Pisang_Tanpa_Buah',x,z,s,x*.92);
for(let i=0;i<135;i++){
 const a=i*2.39996,x=Math.cos(a)*(10+i%19)+2,z=Math.sin(a)*(16+i%21)-2;
 if((x>14&&z<-10&&z>-26)||(x>3.8&&x<9.5&&z>20)||(x>-15&&x<-10&&z<-12&&z>-24)||Math.abs(x-7)<1.5||i%3===0&&Math.abs(z-5.5)<3.1)continue;
 add(i%7===0?'Bunga_Liar':i%3===0?'Semak':'Rumpun_Rumput',x,z,.58+(i%11)*.047,a);
}

// Highlands dressing uses existing art, with the path and lake surface left clear.
for(const [x,z,s] of [[-50,-40,.79],[-49,-49,.93],[-44,-58,.88],[-38,-60,.88],[-31,-58,.81],[-24,-55,.83],[-20,-49,.70],[-17,-46,.67],[-19,-37,.67],[-19,-30,.76],[-27,-27,.80],[-33,-30,.9],[-40,-32,.81],[ -39.1,-46.7,.69],[-37.4,-46,.54],[-38.2,-44.7,.48]]){
 if(lakeRadius(x,z)<1.025&&hillHeight(x,z)>7.19)islandPlacements.push({asset:'Pohon_Besar',x,z,y:hillHeight(x,z),yaw:x*.53,scale:s,sx:1,sz:1});
 else add('Pohon_Besar',x,z,s,x*.31);
}
// Thin the old forest where the new east-rim footpath runs; retain trees set back from it.
for(let i=islandPlacements.length-1;i>=0;i--){
 const p=islandPlacements[i];
 if(p.z>-26||p.z<-41.1||!['Pohon_Besar','Kelompok_Pohon_Jauh','Pohon_Pisang_Tanpa_Buah','Batu_Darat'].includes(p.asset))continue;
 for(let j=2;j<LAKE_ASCENT.length;j++){
  const [ax,az]=LAKE_ASCENT[j-1],[bx,bz]=LAKE_ASCENT[j],dx=bx-ax,dz=bz-az;
  const u=Math.max(0,Math.min(1,((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz)));
  if(Math.hypot(p.x-ax-dx*u,p.z-az-dz*u)<1.55){islandPlacements.splice(i,1);break;}
 }
}

// Only small vegetation on the new shoulder, clear of the footpath and viewing area.
for(const [x,z,scale] of [[-12.9,-36.9,.75],[-11.3,-39.2,.94],[-11.8,-42.8,1],[-12.9,-46.3,.82],[-10,-45.2,.63],[-13.8,-48,.78],[-13.6,-38.2,.51],[-12.4,-39.8,.58],[-13.3,-42.2,.54],[-12.3,-45.5,.69],[-14.2,-43.5,.58],[-11.8,-47.3,.69]])add(scale>.70?'Semak':'Rumpun_Rumput',x,z,scale,z*.49);

// Orchard and meadow separate the character's yard from the fishing hamlet.
for(const [x,z,scale] of [[-12.5,31.4,.98],[-17.9,34.4,.84],[-20.5,27.9,.87],[-27.2,27.8,.92],[-34.8,29.3,.89],[-9.3,35.2,.72]])add('Pohon_Besar',x,z,scale,x*.27);
for(const [x,z,scale] of [[-14,32,.70],[-18.4,33,.61],[-20.3,28.93,.85],[-28.4,28.8,.75],[-30,31,.65],[-10.7,35.2,.53],[-15,35,.65],[-11.3,38,.67],[-38.3,34.1,.77],[-20,38,.59]])add(scale>.7?'Semak':'Rumpun_Rumput',x,z,scale,x*.70);
