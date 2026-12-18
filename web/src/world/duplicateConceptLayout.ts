import type {DuplicatePlacement} from './duplicateSceneLayout.ts';

export const CONCEPT_BRIDGE_X=7;
// Both inland banks, excluding the bridge abutments and open-water coast.
export const CONCEPT_NATURAL_BANK={start:-17,end:25.8,bridgeGap:1.33} as const;
export function usesNaturalVillageBank(x:number,z:number){
 const {start,end,bridgeGap}=CONCEPT_NATURAL_BANK;
 return x>=start&&x<=end&&Math.abs(x-CONCEPT_BRIDGE_X)>=bridgeGap&&((z>=2.45&&z<=2.65)||(z>=8.35&&z<=8.60));
}
export const CONCEPT_SPAWN={x:CONCEPT_BRIDGE_X,z:12.8};
export const CONCEPT_HOUSE={x:-7.5,z:10.8};
// Area 2–4 of the island plan. Keep 1, 5 and 6 outside this build-out.
export const CONCEPT_MARKET=[
 {x:3.65,z:-.55,yaw:Math.PI/2},{x:10.35,z:-.55,yaw:-Math.PI/2},
 {x:3.65,z:-4.3,yaw:Math.PI/2},{x:10.35,z:-4.3,yaw:-Math.PI/2},
];
// Open the market around a shared dirt court. Classic layouts keep their original stalls.
export const ISLAND_MARKET_REVISION='konsep-lama-pasar-akses-lapak-v4';
export const ISLAND_VILLAGE_MARKET=[
 {x:2.9,z:-.9,yaw:Math.PI*.53,goods:'ikan',short:false},
 {x:11.1,z:-1.03,yaw:-Math.PI*.53,goods:'sayur',short:false},
 {x:2.6,z:-4.67,yaw:Math.PI*.44,goods:'buah',short:false},
 {x:11.45,z:-4.53,yaw:-Math.PI*.45,goods:'telur',short:false},
 {x:-1.42,z:-3.86,yaw:Math.PI*.13,goods:'bumbu',short:true},
 {x:13.86,z:-3.33,yaw:-Math.PI*.13,goods:'jajanan',short:true},
 // Smaller family vendors sit in the two wings rather than across the thoroughfare.
 {x:-2.65,z:-1.18,yaw:Math.PI*.35,goods:'tempe',short:true},
 {x:-3.61,z:1.15,yaw:Math.PI*.57,goods:'beras',short:true},
 {x:9.56,z:-8.04,yaw:-Math.PI*.22,goods:'kelapa',short:true},
 {x:12.33,z:-8.06,yaw:Math.PI*.04,goods:'jamu',short:true},
 {x:15.65,z:-5.58,yaw:-Math.PI*.30,goods:'gerabah',short:true},
 {x:15.24,z:-.80,yaw:-Math.PI*.37,goods:'kerupuk',short:true},
] as const;
type MarketPoint=[number,number];
type MarketGoods=(typeof ISLAND_VILLAGE_MARKET)[number]['goods'];
const westGate:MarketPoint[]=[[7,1.45],[4.1,1.45],[1.77,1.44],[-.32,.79]];
const eastGate:MarketPoint[]=[[7,1.45],[10.29,1.46],[12.10,1.52],[13.24,.10]];
const eastBack:MarketPoint[]=[[7,-5.35],[8.2,-6.50],[8.88,-6.86]];
// Start on the open central lane; branches face outside the shop footprints.
const frontBranches:Record<MarketGoods,{via:MarketPoint[];spurFrom:number}> = {
 ikan:{via:[[7,-.92],[5.86,-.97]],spurFrom:1},
 sayur:{via:[[7,-1.13],[8.18,-1.25]],spurFrom:1},
 buah:{via:[[7,-4.50],[5.82,-4.39]],spurFrom:1},
 telur:{via:[[7,-4.27],[8.65,-4.25]],spurFrom:1},
 bumbu:{via:[...westGate,[-.73,-1.23]],spurFrom:4},
 jajanan:{via:[...eastGate,[13.41,-1.13]],spurFrom:4},
 tempe:{via:[...westGate,[-1.30,.19]],spurFrom:4},
 beras:{via:[...westGate,[-1.38,.91]],spurFrom:4},
 kelapa:{via:[[7,-5.35],[8.20,-6.42]],spurFrom:1},
 jamu:{via:[...eastBack,[10.92,-6.88]],spurFrom:3},
 gerabah:{via:[...eastBack,[11.08,-6.88],[13.72,-6.89],[14.07,-5.45]],spurFrom:5},
 kerupuk:{via:[...eastGate],spurFrom:3},
};
export const ISLAND_MARKET_ACCESS=ISLAND_VILLAGE_MARKET.map(shop=>{
 const {via,spurFrom}=frontBranches[shop.goods],distance=shop.short?1.52:1.58;
 const counter:MarketPoint=[shop.x+Math.sin(shop.yaw)*distance,shop.z+Math.cos(shop.yaw)*distance];
 return {goods:shop.goods,points:[...via,counter],counter,spurFrom};
});
export const ISLAND_MARKET_COURT={points:[[7,1.25],[6.91,.24],[6.95,-2.16],[7.02,-4.63],[7,-5.8]] as [number,number][],width:4.17,level:.012};
export const CONCEPT_MOSQUE={x:7,z:-14.6};
// The hill-side civic precinct is separate from the river market, with its own yard.
export const ISLAND_MOSQUE_REVISION='konsep-lama-masjid-terpisah-v1';
export const ISLAND_MOSQUE={x:-2.0,z:-18.35};
export const ISLAND_MOSQUE_ACCESS:[number,number][]=[[3.45,-14.28],[1.94,-13.75],[.18,-13.94],[-1.35,-14.39],[-2,-15.16]];
export const ISLAND_MOSQUE_COURT:[number,number][]=[[-2,-13.25],[-2,-14.19],[-2,-15.31]];
export const CONCEPT_PEN={x:11.15,z:14.05};
export const CONCEPT_VILLAGE_HOMES=[
 {x:1.75,z:-7.65,yaw:.80,scale:1.07},{x:12.5,z:-7.6,yaw:-.79,scale:.98},
 {x:.95,z:-12.7,yaw:1.26,scale:1.04},{x:13.4,z:-12.4,yaw:-1.29,scale:1.09},
 {x:-3.65,z:-10.25,yaw:.37,scale:.92},{x:17.5,z:-11.55,yaw:-.42,scale:.94},
];
export const CONCEPT_LANES:{points:[number,number][];width:number;level?:number}[]=[
 {points:[[7,8.49],[6.98,10.72],[6.89,12.4],[5.5,14.7],[1.2,15.2],[-2.6,15.4],[-6.35,15.07],[-7.5,14.39]],width:1.38},
 {points:[[6.9,12.2],[7.05,15.5],[7.35,17.8],[7.0,22.8]],width:1.38},
 {points:[[-2.63,15.39],[-3.3,17.25],[-3.25,20.59],[-2.79,22.8]],width:.99},
 {points:[[7,2.55],[7,1.22],[7,-.6],[7,-3],[7,-5.45],[7,-8.27],[7,-10.15],[7,-11.62]],width:1.32},
 {points:[[7,1.25],[7,.40],[7,-2.55],[7,-4.78],[7,-5.8]],width:3.16,level:.012},
 {points:[[7,-8.55],[5.15,-8.50],[2.95,-6.55]],width:.91},
 {points:[[7,-8.55],[9.04,-8.52],[11.33,-6.5]],width:.91},
 {points:[[7,-10.3],[4.65,-10.75],[3.02,-11.99]],width:.72},
 {points:[[7,-10.5],[9.52,-11.02],[11.28,-11.75]],width:.72},
 {points:[[4.9,-6.2],[2,-8],[-2.6,-12.26],[-5.9,-14],[-11.68,-14.8]],width:1.06},
];
// Preserve the old scene; replace its short house spurs only on the expanded island.
export const ISLAND_VILLAGE_LANES=[
 ...CONCEPT_LANES.slice(0,3),
 {points:[[7,2.55],[7,1.22],[7,-.6],[7,-3],[7,-5.45],[6.99,-7.98],[6.18,-9.20],[5.35,-10.43]] as [number,number][],width:1.32},
 ISLAND_MARKET_COURT,
 {points:[[4.1,1.44],[1.77,1.44],[-.32,.79],[-1.06,-2.70]] as [number,number][],width:.94,level:.012},
 {points:[[10.29,1.46],[12.10,1.52],[13.24,.10],[13.49,-2.25]] as [number,number][],width:.94,level:.012},
 {points:[[-.32,.79],[-1.49,.24],[-2.45,.51],[-2.83,.18]] as [number,number][],width:.77,level:.012},
 {points:[[7,-5.54],[8.64,-6.87],[11.62,-6.86],[13.78,-6.89],[14.58,-5.18]] as [number,number][],width:.89,level:.012},
 ...ISLAND_MARKET_ACCESS.map((a,i)=>({points:a.points.slice(a.spurFrom),width:i<4?.93:.78,level:.015+i*.00018})),
];
export const ISLAND_KAMPUNG_REVISION='konsep-lama-pasar-permukiman-terpisah-v1';
export const ISLAND_KAMPUNG_LANES:{points:[number,number][];width:number;hill?:boolean}[]=[
 {points:[[-5.7,-6.3],[-8.1,-6.8],[-11.2,-6.4],[-14.55,-6.05],[-17.35,-6.4],[-20.55,-5.6],[-23.75,-4.65]],width:.94,hill:true},
 {points:[[-14.55,-6.05],[-14.9,-8.40],[-16.08,-10.03],[-17.8,-10.65]],width:.73,hill:true},
 {points:[[17.97,-4.89],[20.3,-4.7],[23.1,-4.53],[25.42,-4.95],[28.02,-5.35],[29.4,-6.52],[29.81,-9.7],[29.75,-11.35]],width:.94,hill:true},
];
export const ISLAND_KAMPUNG_HOMES=[
 // Four west-side yards beside the hill road; no roofs overlook the market court.
 {x:-9.65,z:-3.55,yaw:Math.PI-.21,scale:1.05,zone:'barat'},
 {x:-15.65,z:-2.56,yaw:Math.PI+.16,scale:.94,zone:'barat'},
 {x:-11.14,z:-9.84,yaw:.19,scale:.99,zone:'barat'},
 {x:-17.95,z:-8.82,yaw:Math.PI-.26,scale:.93,zone:'barat'},
 {x:-23.60,z:-7.45,yaw:-.23,scale:.91,zone:'barat'},
 {x:-18.15,z:-13.56,yaw:.11,scale:.83,zone:'barat'},
 // Three homes flank a lane on the seaward side of the rice route.
 {x:22.75,z:-7.78,yaw:.14,scale:1.03,zone:'timur'},
 {x:25.85,z:-1.53,yaw:Math.PI+.12,scale:.97,zone:'timur'},
 {x:27.55,z:-8.75,yaw:.19,scale:.93,zone:'timur'},
] as const;
export const CONCEPT_WORLD={halfX:26,minZ:-25,maxZ:24};
export const CONCEPT_RIVER={z:5.5,half:3};
export const CONCEPT_STONE_ZONE={x:12.8,z:0};
export const classicPlacements:DuplicatePlacement[]=[];
const P=classicPlacements;
const put=(asset:string,x:number,z:number,y=0,yaw=0,scale=1,sx=1,sz=1)=>P.push({asset,x,y,z,yaw,scale,sx,sz});
const random=(n:number)=>{const a=Math.sin(n*69.218+17.13)*17219.183;return a-Math.floor(a);};
const {x:hx,z:hz}=CONCEPT_HOUSE;
put('Rumah_Limasan',hx,hz);
put('Jembatan_Bambu',CONCEPT_BRIDGE_X,5.5);
put('Gudang_Kebun',12.22,12.15,0,-.10,1.12);
put('Sumur',-3.0,11.7);
put('Pohon_Besar',-12.4,9.1,0,.29,1.08);
put('Pohon_Besar',-16.8,14,0,2,.85);
put('Pohon_Besar',22,-2,0,1.9,.87);
for(const [x,z,a,scale] of [[-10.9,12.1,.6,.9],[-4.75,8.75,.4,1],[-15.1,16.6,.92,.85],[13.55,12.5,.78,1],[17.5,-7,1.8,1],[-15,-6,1.7,1]])put('Pohon_Pisang_Tanpa_Buah',x,z,0,a,scale);
// Two independent yards with unobstructed entrances on the central lane.
for(const [x,z,s,a] of [
 [-13,18.65,1,Math.PI/2],[-13,15.25,1,Math.PI/2],[-13,11.86,1,Math.PI/2],
 [-11.3,21.1,1,0],[-7.9,21.1,1,0],[-4.5,21.1,1,0],[-1.1,21.1,1,0],[2.3,21.1,1,0],[4.78,21.1,.45,0],
 [5.55,19.35,1,Math.PI/2],[5.55,16.96,.39,Math.PI/2],
 [9.78,11.21,1,0],[13.17,11.21,1,0],[14.85,12.89,1,Math.PI/2],[14.85,16.26,1,Math.PI/2],
 [13.16,17.94,1,0],[9.77,17.94,1,0],[8.08,12.06,.50,Math.PI/2],[8.08,16.8,.67,Math.PI/2],
])put('Pagar_Bambu',x,z,0,a,s);
for(const [dx,dz,a] of [[-2.8,2.09,.08],[2.68,2.09,-.24],[-2.94,1.2,0],[2.82,1.03,.23]])put('Pot_Tanaman',hx+dx,hz+dz,.536,a,1);
put('Bangku_Kayu',hx-1.65,hz+1.8,.535,.10);
put('Keranjang_Bambu',hx+2,hz+1.75,.536,.27);
put('Bangku_Kayu',-3.7,14.2,0,Math.PI*.46,.9);
put('Keranjang_Bambu',13.27,13.34,.005,.21);
put('Gembor',-3.25,12.67);
put('Cangkul',-4.68,13.2,0,.39,.95);
put('Sekop',12.98,13.84,0,-.75);
for(const [x,z,a] of [[-10.12,17.7,.02],[-6.42,17.55,-.03],[-10.12,20.0,.02],[-6.42,19.95,-.035],[-.1,17.7,-.03],[3.65,17.7,.03],[-.1,20.0,.05],[3.65,20.02,.02]])put('Bedengan_Sayur',x,z,.035,a,.81);
put('Lahan_Kebun_Kosong',-8.55,17.7,-.006,0,1,1.87,1.48);
put('Lahan_Kebun_Kosong',1.7,18.0,-.006,0,1,1.95,1.62);
put('Jalan_Tanah',6.85,10.4,.018,.0,.82,.85,1.14);
put('Jalan_Tanah',7,-2.78,.018,0,.96,1.8,1.38);
put('Jalan_Tanah',1.1,15.38,.018,-1.57,.77,.85,1.15);
put('Jalur_Bukit',-11.7,-17.5,0,0,.90);
for(const [x,z,yaw,s] of [[-24,-24,-.18,1.10],[0,-33,.07,1.29],[24,-28,.17,1.05],[-30,-13,.16,.90]])put('Bukit_Latar',x,z,-.27,yaw,s);
for(const p of CONCEPT_VILLAGE_HOMES)put('Rumah_Desa_Latar',p.x,p.z,.01,p.yaw,p.scale);
for(const [x,z,yaw,s] of [[-17,-12.8,.4,.82],[-19,-4.9,-.3,1.0],[21,-17.5,.29,1.0]])put('Rumah_Desa_Latar',x,z,.01,yaw,s);
for(const [x,z,yaw] of [[3.47,-6.76,.3],[10.76,-6.58,-.3],[2.74,-12.16,.08],[11.71,-11.84,.31]])put('Pot_Tanaman',x,z,0,yaw,.84);
put('Bangku_Kayu',5.0,-7.6,.008,Math.PI/2,.87);
put('Bangku_Kayu',9.0,-7.56,.008,-Math.PI/2,.87);
for(const [x,z,yaw,s] of [[-19,-2,.3,1.02],[-16,-9,.1,.83],[-22,-18,.8,1],[17,-18,.35,.97],[23,-10,1,.95],[-3,-19,.1,.94],[24,13,.9,.98],[-16,23,0,.86],[1,-27,1,1.3],[19,-27,1.8,1.12],[-19,-29,1.92,1.1]])put('Kelompok_Pohon_Jauh',x,z,0,yaw,s);
for(let i=-7;i<=7;i++){
 const x=i*4+3;
 put('Permukaan_Air',x,5.5,-.51,0,1,1,1.55);
 for(const z of [2.55,8.45]){
  if(Math.abs(x-CONCEPT_BRIDGE_X)<2.45)continue;
  put('Tebing_Tepian',x,z,-.97,z>=5?Math.PI:0,1.0,1.06,.83);
 }
}
for(let i=0;i<23;i++){const x=-25+2.3*i;if(Math.abs(x-CONCEPT_BRIDGE_X)<2.6)continue;put('Batu_Sungai',x,i%2?4.03:6.95,-.84,1.48*random(i+10),.48+random(i)*.38);}
for(const [x,z,a,s] of [[-10.7,11.7,.7,.47],[-13.0,18.07,.2,.61],[9.26,16.6,.8,.52],[16,9.65,.39,.62],[3.9,2,.01,.57],[2.63,10.66,.45,.39],[-12.7,1.82,.3,.93]]){
 put('Batu_Darat',x,z,.02,a,s);put('Lumut',x+.17,z+.09,s*.24,a,s*.48);
}
const beds=[[-12.15,21.1,.82,.72],[4.4,18.95,.62,.64],[-12.3,14.5,.38,1.04],[-1.67,13.28,.56,.43],[13.9,21.18,.59,.29],[16.47,14.,.5,.8],[10,8.8,.68,.36],[20.6,1.88,.78,.25],[-16.1,8.91,.96,.58],[-10.7,15.15,3.5,.38],[-10.4,20.6,3.44,.27],[-6.95,15.50,1.35,.31],[-13,17.0,.53,3.45],[-13.2,13,.47,1.98],[-12,9.02,1.63,.85],[-9,8.95,1.55,.42],[-5.49,9.0,1.11,.49],[-2.6,9.12,1.38,.45],[1.7,8.86,1.14,.40],[4.03,8.89,.90,.30],[11.2,9.03,2.4,.55],[16.1,10.95,1.0,.78],[13.99,18.3,.81,2.53],[7.85,18.29,1.08,1.63],[10.18,20.87,3.85,.21],[3.34,21.5,1.31,.36],[-8.97,21.5,4.25,.45],[-5.2,18.85,.41,1.55],[-2.05,18.71,.44,1.5],[-3.18,1.76,2.83,.3],[1.6,2.07,.8,.38],[11.72,1.79,1.32,.31],[15.5,2.12,2.2,.24],[20.6,1.75,2.05,.24],[17.9,-2.95,1.2,.36],[2.2,-5.15,.53,.38],[11.8,-5.51,.48,.42],[3.4,-9.5,.82,.5],[10.5,-9.4,.81,.5]] as const;
for(let j=0;j<beds.length;j++){
 const [x,z,sx,sz]=beds[j];
 put('Semak',x+(random(j+10)-.5)*sx*.5,z,0,random(j+120)*6,.82+random(j)*.50);
 if(j%3!==1)put('Semak',x-sx*.51,z-sz*.15,0,random(j+220)*6,.70+random(j+81)*.55);
 for(let k=0;k<10;k++){
  const l=j*10+k;
  const X=x+(random(l+100)-.5)*sx*2,Z=z+(random(l+400)-.5)*sz*2;
  put(k%3===0?'Bunga_Liar':'Rumpun_Rumput',X,Z,.004,random(l+500)*6,.58+random(l+30)*.60);
 }
}
for(const [x,z,s] of [[-16,-7,2],[-11,-9.3,2],[18,-14,2.4],[-16,5,1.14],[17,17,1.7],[19,11,1.4]])if(Math.abs(z-5.5)>3.2)put('Rumput_Padang',x,z,-.063,0,1,s,s);
for(const [x,z,y,s] of [[-24,-42,12,2.8],[-8,-42,14,2.2],[9,-48,13,2.7],[28,-39,12,2.6]])put('Awan',x,z,y,0,s);
