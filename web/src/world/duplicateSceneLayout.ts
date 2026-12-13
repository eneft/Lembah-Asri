export type DuplicatePlacement={asset:string,x:number,y:number,z:number,yaw:number,scale:number,sx:number,sz:number};
export const DUPLICATE_SPAWN={x:4,z:12};
export const DUPLICATE_RIVER={z:5.5,half:3};
export const DUPLICATE_WORLD={halfX:23,minZ:-21,maxZ:21};
const P:DuplicatePlacement[]=[];
function put(asset:string,x:number,z:number,y=0,yaw=0,scale=1,sx=1,sz=1){P.push({asset,x,y,z,yaw,scale,sx,sz});}
put('Rumah_Limasan',-4,-5);
put('Jembatan_Bambu',4,5.5);
put('Gudang_Kebun',4.6,-8,0,-.17,1.13);
put('Rumah_Desa_Latar',-9,15,0,-.28,1.02);
put('Rumah_Desa_Latar',12.8,14,0,.5,.78);
put('Sumur',-9,-1.4);
put('Pohon_Besar',-10.3,-4.8);
put('Pohon_Pisang_Tanpa_Buah',-8.1,-8.7,0,.32,.87);
put('Pohon_Pisang_Tanpa_Buah',-9.2,-9.8,0,2.4,.69);
put('Pohon_Pisang_Tanpa_Buah',8.6,-7.1,0,-.4,.86);
for(const [x,z,yaw,s] of [[-13,-9,Math.PI/2,.86],[-13,-6,Math.PI/2,.9],[-13,-3,Math.PI/2,.86],[-11.4,.9,.24,.87],[-8.6,1.55,.11,.81],[-5.83,1.62,0,.81],[-.75,1.62,0,.73]])put('Pagar_Bambu',x,z,0,yaw,s);
for(const [x,z,y,yaw] of [[-6.25,-3.28,.538,0],[-2,-3.31,.538,0],[3.23,-7.2,0,.4],[-9.4,-2.7,0,-.25]])put('Pot_Tanaman',x,z,y,yaw,.92);
put('Bangku_Kayu',-5.8,-2.93,.538,.02);
put('Keranjang_Bambu',-6.7,-2.83,.538,.7);
put('Cangkul',5.43,-6.82,0,.2);
put('Gembor',4.93,-6.52,.015,-.34);
put('Sekop',6,-7.3,0,.45);
for(const [x,z,yaw] of [[4,10,0],[4,13.8,0],[4,17.6,0],[4,.57,0],[1.62,-.40,-1.08],[-1.45,-.50,-1.48],[-4,-.31,0],[5.8,-4.6,.36],[5.6,-12.0,.05],[6.2,-15.8,-.2]])put('Jalan_Tanah',x,z,.026,yaw,1,.68,1);
for(const [x,z,yaw] of [[7,-6,.04],[10.4,-6,.04],[7,-9.4,.04],[10.4,-9.4,.04]])put('Bedengan_Sayur',x,z,0,yaw,.88);
put('Lahan_Kebun_Kosong',-2.9,-10.7,0,.16,1.04);
put('Jalur_Bukit',5.95,-16.2,0,0,.98);
put('Bukit_Latar',0,-30,-.7,0,1.23);
put('Bukit_Latar',-27,-20,-.74,.26,.85);
put('Bukit_Latar',29,-24,-.73,-.45,.83);
for(const [x,z,yaw,s] of [[-16,-13,.3,1.03],[-8,-17,.8,.86],[15,-13,-.18,.85],[19,-3,.25,.77],[-18,14,.4,.86],[14,18,.1,.71],[-19,-20,.3,1.12],[18,-19,.1,1.04]])put('Kelompok_Pohon_Jauh',x,z,0,yaw,s);
for(const [x,z,yaw,s] of [[-14,-2,.2,1.22],[-9.9,-5.4,1.3,.83],[-10.7,-5.51,-.6,.85],[-7.3,-8.9,.3,.95],[-5,-8.8,.8,.78],[8.2,-7.8,1,.78],[8,-1.8,-1,.8],[10.5,9.7,1,.85],[-12,12,.8,1.14],[13.8,10,-.4,.95],[-17,9.7,.36,.84],[13.3,-11,1,.85],[-13,1.2,1,.85]])put('Semak',x,z,0,yaw,s);
for(const [x,z] of [[-16,-8],[-16,-1],[-10,-8],[-6.5,-9.4],[-12,-11],[-10.4,1.7],[-1,-7],[10,-13],[12,-2],[16,-7],[13,0],[-4,10.7],[-11,10.3],[-17,15],[13,13],[17,11],[10,17],[-5,16]])put('Rumput_Padang',x,z,-.050,0,1,1.45,1.25);
for(let i=0;i<125;i++){
 const f=(n:number)=>{const a=Math.sin(n*81.1+17.5)*19837.23;return a-Math.floor(a);};
 let x=(f(i+51)*2-1)*20.5,z=(f(i)*39)-19;
 if(Math.abs(z-5.5)<3.11||Math.abs(x-4)<1.68&&z>=-.1||x>-8&&x<.4&&z>-8.2&&z<1.8||x>4&&x<12.2&&z>-11.6&&z<-4.2||Math.abs(x-6)<2.8&&z<-12.7)continue;
 const s=.56+f(i+207)*.72;
 put(i%6===0?'Bunga_Liar':'Rumpun_Rumput',x,z,0,f(i+102)*Math.PI*2,s);
}
for(let i=-6;i<=6;i++){
 const x=i*4;
 put('Permukaan_Air',x,5.5,-.48,0,1,1,1.505);
 for(const z of [2.55,8.45]){
  if(Math.abs(x-4)<.1)continue;
  put('Tebing_Tepian',x,z,-.92,z>5?Math.PI:0,1,1.05,.87);
 }
}
for(const [x,z,s,yaw] of [[-12,4.3,.66,1],[-16,6.7,.9,.3],[-7.5,6.8,.82,-.5],[-1.5,4.4,.72,.3],[9,6.65,.67,.6],[14,4.8,.82,1],[18,7,.95,2]])put('Batu_Sungai',x,z,-.75,yaw,s);
for(const [x,z,s] of [[-13,-.5,.64],[-16,10,.87],[10.1,0,.85],[9,10.2,.63],[11,-1,.38]]){put('Batu_Darat',x,z,0,.56,s);if(s>.65)put('Lumut',x,z,s*.24,.56,s*.70);}
for(const [x,z,y,s] of [[-20,-35,9,2.7],[-6,-39,11,2.0],[11,-34,10,2.6],[27,-36,10.5,2.1],[-31,-10,9,2]])put('Awan',x,z,y,0,s);
export const duplicatePlacements:readonly DuplicatePlacement[]=P;
export const duplicateAssetNames=[...new Set(P.map(x=>x.asset))].sort();
