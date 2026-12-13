import type {DuplicatePlacement} from './duplicateSceneLayout.ts';

export const CONCEPT_BRIDGE_X=7;
export const CONCEPT_SPAWN={x:CONCEPT_BRIDGE_X,z:12.8};
export const CONCEPT_HOUSE={x:-7.5,z:10.8};
export const CONCEPT_MARKET=[{x:9.5,z:.45,yaw:-.22},{x:13.5,z:.7,yaw:-.12},{x:17.25,z:.37,yaw:.15},{x:11.4,z:-4.1,yaw:Math.PI+.08}];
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
put('Gudang_Kebun',1.25,11.05,0,-.18,1.12);
put('Sumur',-3.0,11.7);
put('Pohon_Besar',-12.4,9.1,0,.29,1.08);
put('Pohon_Besar',-16.8,14,0,2,.85);
put('Pohon_Besar',22,-2,0,1.9,.87);
for(const [x,z,a,scale] of [[-10.9,12.1,.6,.9],[-4.75,8.75,.4,1],[-15.1,16.6,.92,.85],[13.55,12.5,.78,1],[17.5,-7,1.8,1],[-15,-6,1.7,1]])put('Pohon_Pisang_Tanpa_Buah',x,z,0,a,scale);
for(const [x,z,s,a] of [[-13,18,1.09,Math.PI/2],[-13,14.55,1.04,Math.PI/2],[-13,11.28,.98,Math.PI/2],[-11.2,21.05,1.03,.03],[-7.8,21.11,1.0,.02],[-4.45,21.15,1.04,.06],[-1.15,21.25,.93,.08],[5.25,21.1,1,.02],[8.5,21.17,.93,.02],[11.55,21.2,.91,.02],[14.45,21.16,.89,-.04],[14.6,18.13,.92,Math.PI/2],[14.6,12.62,.92,Math.PI/2],[12.95,10.9,1,0],[9.7,10.9,.92,0],[9,15.9,1.01,0],[12.45,15.9,1.02,0],[7.75,14.2,.98,Math.PI/2],[7.75,11.51,.56,Math.PI/2]])put('Pagar_Bambu',x,z,0,a,s);
for(const [dx,dz,a] of [[-2.8,2.09,.08],[2.68,2.09,-.24],[-2.94,1.2,0],[2.82,1.03,.23]])put('Pot_Tanaman',hx+dx,hz+dz,.536,a,1);
put('Bangku_Kayu',hx-1.65,hz+1.8,.535,.10);
put('Keranjang_Bambu',hx+2,hz+1.75,.536,.27);
put('Bangku_Kayu',-3.7,14.2,0,Math.PI*.46,.9);
put('Keranjang_Bambu',2.01,12.38,.005,.21);
put('Gembor',1.3,12.39);
put('Cangkul',.10,11.95,0,.39,.95);
put('Sekop',1.9,11.9,0,-.75);
for(const [x,z,a] of [[-10.12,17.7,.02],[-6.42,17.55,-.03],[-10.12,20.0,.02],[-6.42,19.95,-.035],[-.1,17.7,-.03],[3.65,17.7,.03],[-.1,20.0,.05],[3.65,20.02,.02]])put('Bedengan_Sayur',x,z,.035,a,.81);
put('Lahan_Kebun_Kosong',-8.55,17.7,-.006,0,1,1.87,1.48);
put('Lahan_Kebun_Kosong',1.7,18.0,-.006,0,1,1.95,1.62);
put('Jalan_Tanah',6.85,10.4,.018,.0,.82,.85,1.14);
put('Jalan_Tanah',6.6,.15,.018,.02,.89,.82,1.1);
put('Jalan_Tanah',1.1,15.38,.018,-1.57,.77,.85,1.15);
put('Jalur_Bukit',-11.7,-17.5,0,0,.90);
for(const [x,z,yaw,s] of [[-24,-24,-.18,1.10],[0,-33,.07,1.29],[24,-28,.17,1.05],[-30,-13,.16,.90]])put('Bukit_Latar',x,z,-.27,yaw,s);
for(const [x,z,yaw,s] of [[-4,-5,.13,1.1],[4.1,-7.7,-.26,.97],[6,-13,.12,1.15],[18.5,-7,-.27,.98],[16,-10,.15,.93],[10,-17.9,-.2,.96],[-3,-14.3,.11,1.06],[-17,-12.8,.4,.82],[-19,-4.9,-.3,1.0],[21,-17.5,.29,1.0]])put('Rumah_Desa_Latar',x,z,.01,yaw,s);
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
const beds=[[-12.15,21.1,.82,.72],[4.4,18.95,.62,.64],[-12.3,14.5,.38,1.04],[-1.67,13.28,.56,.43],[13.9,21.18,.59,.29],[16.47,14.,.5,.8],[10,8.8,.68,.36],[20.6,1.88,.78,.25],[-16.1,8.91,.96,.58],[-10.7,15.15,3.5,.38],[-10.4,20.6,3.44,.27],[-6.95,15.50,1.35,.31],[-13,17.0,.53,3.45],[-13.2,13,.47,1.98],[-12,9.02,1.63,.85],[-9,8.95,1.55,.42],[-5.49,9.0,1.11,.49],[-2.6,9.12,1.38,.45],[1.7,8.86,1.14,.40],[4.03,8.89,.90,.30],[11.2,9.03,2.4,.55],[16.1,10.95,1.0,.78],[13.99,18.3,.81,2.53],[7.85,18.29,1.08,1.63],[10.18,20.87,3.85,.21],[3.34,21.5,1.31,.36],[-8.97,21.5,4.25,.45],[-5.2,18.85,.41,1.55],[-2.05,18.71,.44,1.5],[-3.18,1.76,2.83,.3],[1.6,2.07,.8,.38],[10.02,2.14,1.32,.31],[15.5,2.12,2.2,.24],[20.6,1.75,2.05,.24],[17.9,-2.95,1.2,.36],[5.7,-4.2,1.23,.38]] as const;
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
