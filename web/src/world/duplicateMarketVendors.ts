import * as T from 'three';

type Add=(g:T.BufferGeometry,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,col:string,roll?:number,pitch?:number)=>void;
export const marketGoods={
 ikan:{label:'IKAN SEGAR',awning:'#477d89',shirt:'#567286'},
 sayur:{label:'SAYUR',awning:'#76904f',shirt:'#758744'},
 buah:{label:'BUAH',awning:'#bd7254',shirt:'#a85f48'},
 telur:{label:'TELUR',awning:'#ac8649',shirt:'#986d4f'},
 bumbu:{label:'BUMBU',awning:'#a55a48',shirt:'#a67250'},
 jajanan:{label:'JAJAN PASAR',awning:'#66867b',shirt:'#547a68'},
 tempe:{label:'TAHU TEMPE',awning:'#ad8f59',shirt:'#9a714c'},
 beras:{label:'BERAS',awning:'#a46f4c',shirt:'#729071'},
 kelapa:{label:'KELAPA',awning:'#7b9271',shirt:'#977858'},
 jamu:{label:'JAMU',awning:'#a47f59',shirt:'#8a6b80'},
 gerabah:{label:'GERABAH',awning:'#9f674b',shirt:'#6d8292'},
 kerupuk:{label:'KERUPUK',awning:'#a28151',shirt:'#986b52'},
} as const;
type Goods=keyof typeof marketGoods;
const box=new T.BoxGeometry(1,1,1),oval=new T.IcosahedronGeometry(.51,0);
const smooth=new T.SphereGeometry(.5,8,6),round=new T.CylinderGeometry(.46,.42,1,8);
const tail=new T.ConeGeometry(.5,1,3);
const pole=new T.CylinderGeometry(.48,.55,1,6);
const basketRim=new T.TorusGeometry(.46,.047,4,10);basketRim.rotateX(Math.PI/2);
const tone=(i:number)=>((Math.sin(i*91.399+1.5)*42313.83)%1+1)%1;

// A single reusable sign atlas. Tests and headless loaders can omit the DOM decoration.
let signs:T.CanvasTexture|undefined;
const goodsKeys=Object.keys(marketGoods),signRows=goodsKeys.length+1;
export function addMarketSign(group:T.Group,goods:Goods|'pasar',y:number,z:number){
 if(typeof document==='undefined')return;
 if(!signs){
  const c=document.createElement('canvas');c.width=256;c.height=64*signRows;
  const ctx=c.getContext('2d');if(!ctx)return;
  [...Object.values(marketGoods),{label:"PASAR DESA"}].forEach(({label},i)=>{
   const top=i*64;
   ctx.fillStyle='#633f2b';ctx.fillRect(0,top,256,64);
   ctx.fillStyle=i===signRows-1?'#784f34':'#e1c195';ctx.fillRect(6,top+6,244,52);
   ctx.fillStyle=i===signRows-1?'#f5dfac':'#523620';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,128,top+33,226);
  });
  signs=new T.CanvasTexture(c);signs.colorSpace=T.SRGBColorSpace;signs.anisotropy=4;
 }
 const i=goods==='pasar'?signRows-1:goodsKeys.indexOf(goods),g=new T.PlaneGeometry(goods==='pasar'?2.08:1.20,goods==='pasar'?.52:.30);
 const uv=g.getAttribute('uv');for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1)/signRows+uv.getY(j)/signRows);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:signs,toneMapped:false}));
 mesh.name=goods==='pasar'?'Papan Pasar Desa':'Papan '+marketGoods[goods].label;mesh.position.set(0,y,z);group.add(mesh);
}

export function addMarketVendor(add:Add,goods:Goods,short:boolean){
 const shirt=marketGoods[goods].shirt, x=short?.25:-.28, z=-.44, skin=goods==='sayur'||goods==='jajanan'?'#c38760':'#b77952';
 // The seller stands inside the stall footprint, never in the player aisle.
 add(oval,x,1.20,z,.62,.74,.36,0,shirt);
 add(box,x,1.08,z+.155,.34,.49,.06,0,'#e2c39b');
 add(round,x,1.51,z,.15,.15,.15,0,skin);
 add(smooth,x,1.69,z,.38,.42,.36,0,skin);
 add(smooth,x,1.79,z-.026,.39,.24,.37,0,'#43352b');
 add(round,x,1.86,z,.40,.14,.38,.18,goods==='ikan'?'#4a6976':'#a48356');
 add(round,x,1.81,z,.50,.055,.46,.18,'#b2925e');
 for(const dx of [-.265,.265]){
  add(smooth,x+dx,1.23,z+.055,.155,.39,.17,0,shirt,dx<0?-.24:.24);
  add(smooth,x+dx,1.02,z+.15,.13,.20,.29,0,skin,0,.47);
 }
 const decks=short?[-.40,.37]:[-.86,0,.86];
 for(let j=0;j<decks.length;j++){
  const u=decks[j];
  const tray=goods==='ikan'?'#718c91':goods==='telur'?'#8d704e':'#ab7747';
  add(box,u,.895,.28,.73,.07,.54,0,tray);
  for(const dx of [-.36,.36])add(box,u+dx,.935,.28,.027,.09,.54,0,tray);
  for(const dz of [-.26,.26])add(box,u,.935,.28+dz,.73,.09,.027,0,tray);
  if(goods==='ikan'){
   for(let i=0;i<4;i++){
    const X=u-.255+i*.167,Z=.218+tone(j*9+i)*.13, col=i%2?'#7da3aa':'#b7c8cc';
    add(smooth,X,.964,Z,.095,.079,.317,.11,col);
    add(tail,X-.018,.961,Z-.164,.10,.116,.072,0,'#53828c',0,-Math.PI/2);
    add(oval,X,.996,Z+.103,.018,.020,.021,0,'#354954');
   }
   continue;
  }
  if(goods==='telur'){
   for(let i=0;i<12;i++){
    const X=u+(i%4-1.5)*.146,Z=.28+(Math.floor(i/4)-1)*.15;
    add(oval,X,.939,Z,.129,.04,.124,0,'#715840');
    add(smooth,X,.993,Z,.10,.147,.11,i*.45,['#e9cfac','#e1b78f','#f3e2c6'][i%3],(i%3-1)*.23);
   }
   continue;
  }
  if(goods==='beras'){
   for(let k=0;k<3;k++){
    const X=u+(k-1)*.19,Z=.28+(k%2-.5)*.11;
    add(smooth,X,.996,Z,.205,.179,.212,k*.19,['#bda47b','#d2bc95','#baa17a'][k],(k-1)*.22);
    add(round,X,1.082,Z,.13,.035,.143,0,'#ece2be');
   }
   continue;
  }
  if(goods==='jamu'||goods==='gerabah'){
   for(let k=0;k<5;k++){
    const X=u+(k%3-1)*.197,Z=.23+Math.floor(k/3)*.21;
    if(goods==='jamu'){
     const colors=['#9d6938','#90904a','#bf7c44'];
     add(round,X,1.043,Z,.105,.204,.105,0,colors[(k+j)%3]);
     add(round,X,1.171,Z,.062,.065,.062,0,'#ab8a59');
     add(round,X,1.213,Z,.068,.025,.069,0,'#734934');
    }else{
     const dim=.16+.044*tone(k+j*7), clay=['#aa6748','#bc7c56','#946849'][(k+j)%3];
     add(smooth,X,1.018,Z,dim,.19,dim,0,clay);
     add(round,X,1.114,Z,dim*.56,.055,dim*.56,0,clay);
     add(basketRim,X,1.143,Z,dim*.59,.16,dim*.59,0,'#c28965');
    }
   }
   continue;
  }
  for(let i=0;i<8;i++){
   const X=u+(i%4-1.5)*.150+(tone(i+j*11)-.5)*.045,Z=.28+(Math.floor(i/4)-.5)*.215;
   if(goods==='sayur'){
    const col=['#547842','#748c43','#a1a653'][j];
    add(oval,X,.98,Z,.16,.12,.15,0,col);
    for(let k=0;k<3;k++)add(oval,X+(k-1)*.026,1.029,Z+(k-1)*.016,.095,.063,.126,k*1.85,['#8fa650','#b2b961','#6d934c'][k],.33);
   }else if(goods==='buah'){
    add(smooth,X,.995,Z,.153,.135,.15,i*.83,['#dfa045','#bd554b','#a8a245'][j]);
    add(oval,X,1.06,Z,.058,.026,.052,i*.83,'#587e40');
   }else if(goods==='kelapa'){
    add(oval,X,.995,Z,.20,.16,.204,i*.81,['#768d55','#92a15d','#a0a15f'][i%3],.35);
    add(oval,X,.998,Z+.086,.064,.053,.041,0,'#71654a');
   }else if(goods==='tempe'){
    add(box,X,.988,Z,.144,.081,.166,i%2?.11:-.10,j?'#dfc796':'#e8dab7');
    add(box,X,1.029,Z,.13,.018,.14,i%2?.11:-.10,j?'#a3a16a':'#d3b97f');
   }else if(goods==='kerupuk'){
    add(oval,X,.994,Z,.137,.144,.135,i*.64,['#e8d5a8','#e6ba85','#ecd4a3'][i%3],.27);
    add(oval,X,1.055,Z,.115,.046,.104,i*.6,'#e9d2a0');
   }else if(goods==='bumbu'){
    add(oval,X,.975,Z,.123,.074,.17,(i%3-1)*.55,j?'#b95843':'#d1ab6d',.14);
   }else{
    add(oval,X,.975,Z,.135,.084,.143,i*.72,j?'#988f54':'#bc8245');
    add(oval,X,1.011,Z,.07,.017,.058,0,j?'#e2cc9e':'#e9b962');
   }
  }
 }
}

// Warped cloth set on bamboo/eaves. Each vendor uses a different silhouette and repair panels.
const roofData={
 ikan:{back:2.48,front:2.19,sag:.16,skew:.06,colors:['#65828a','#738b8b','#6a8588','#b4b2a0']},
 sayur:{back:2.53,front:2.24,sag:.09,skew:-.18,colors:['#899465','#939d6d','#a0a573','#9ba277']},
 buah:{back:2.31,front:2.34,sag:.055,skew:.10,colors:['#ad754e','#b67f52','#bb8456','#aa754c']},
 telur:{back:2.48,front:2.17,sag:.11,skew:-.06,colors:['#c39d66','#c8a475','#b79463','#cbb385']},
 bumbu:{back:2.30,front:2.05,sag:.11,skew:.12,colors:['#9c6851','#a77157','#b07a58','#a57054']},
 jajanan:{back:2.25,front:2.12,sag:.075,skew:-.15,colors:['#6c8e81','#749489','#779385','#879a87']},
 tempe:{back:2.25,front:2.03,sag:.09,skew:.04,colors:['#b39162','#b59d6a','#c0a775','#aa8d5e']},
 beras:{back:2.31,front:2.06,sag:.10,skew:-.13,colors:['#a97855','#b88762','#b78662','#ba8964']},
 kelapa:{back:2.27,front:2.14,sag:.08,skew:.07,colors:['#779168','#8e9d79','#829973','#8f9d76']},
 jamu:{back:2.34,front:2.08,sag:.14,skew:-.10,colors:['#978a72','#a5926c','#a79873','#ae9d7b']},
 gerabah:{back:2.26,front:2.11,sag:.06,skew:.10,colors:['#a57b57','#ad805b','#b18b63','#a77955']},
 kerupuk:{back:2.24,front:2.07,sag:.11,skew:-.12,colors:['#a8905e','#b69d6a','#c7af77','#bda974']},
} as const;

export function addTraditionalStall(add:Add,goods:Goods,short:boolean){
 const cfg=roofData[goods],w=short?2.03:3.26,d=short?1.57:1.98,back=-.88,front=back+d,px=short?.86:1.41;
 const woody=goods==='buah'?'#90704d':'#ad8851',tie='#6b5037';
 const weaved=goods==='sayur'||goods==='bumbu'||goods==='buah'||goods==='beras'||goods==='tempe'||goods==='kerupuk';
 const yAt=(u:number,v:number)=>cfg.back+(cfg.front-cfg.back)*v-Math.sin(v*Math.PI)*cfg.sag+cfg.skew*u;
 const xAt=(u:number,v:number)=>w*u+cfg.skew*.8*v;
 const plate=new T.PlaneGeometry(1,1,2,5);
 plate.rotateX(-Math.PI/2);
 for(let j=0;j<5;j++){
  const tile=plate.clone(),pos=tile.getAttribute('position');
  for(let i=0;i<pos.count;i++){
   const u=(j+pos.getX(i)+.5)/5-.5,v=pos.getZ(i)+.5;
   pos.setXYZ(i,xAt(u,v),yAt(u,v),back+d*v);
  }
  tile.computeVertexNormals();
  add(tile,0,0,0,1,1,1,0,cfg.colors[(j+(goods==='ikan'?1:0))%4]);tile.dispose();
 }
 plate.dispose();
 for(const x of [-px,px])for(const z of [-.73,short?.44:.69]){
  const height=yAt(x/w,(z-back)/d)-.025;
  add(pole,x,height*.5,z,.117,height,.121,0,woody,(z>0?.01:-.015)*Math.sign(x));
  for(const da of [0,.047,.082])add(pole,x,height-.065-da,z,.144,.028,.144,0,tie);
  for(const h of [.52,1.27])add(pole,x,h,z,.126,.035,.126,0,'#987341');
 }
 for(const v of [.10,.83])add(pole,cfg.skew*.8*v,yAt(0,v)-.065,back+d*v,.098,w*.94,.103,0,woody,Math.PI/2);
 for(let j=0;j<(goods==='buah'?24:9);j++){
  const u=((j+.5)/(goods==='buah'?24:9)-.5),X=xAt(u,1),Y=yAt(u,1);
  add(box,X,Y-.052,front+.005,w/(goods==='buah'?24:9)*.94,.11+.023*tone(j),.035,0,cfg.colors[j%4],cfg.skew/w);
 }
 const table=short?1.80:2.76;
 add(box,0,.79,.25,table,.16,short?.90:1.04,0,'#af8150');
 for(const x of [-table*.46,table*.46])for(const z of [-.14,.61])add(pole,x,.36,z,.112,.73,.112,0,woody);
 for(let j=0;j<13;j++)add(box,table*((j+.5)/13-.5),.42,.69,table/13*.93,.58,.043,0,weaved?'#ad824d':['#866144','#9d7449','#ae8150'][j%3]);
 if(weaved)for(let j=0;j<13;j++)add(box,0,.15+j*.042,.719,table,.024,.027,0,j%2?'#c09a5b':'#927049');
}
function basket(add:Add,x:number,y:number,z:number,w:number,h:number,depth:number){
 add(round,x,y+h*.5,z,w,h,depth,0,'#aa7848');
 for(const t of [.26,.58,.88])add(basketRim,x,y+h*t,z,w,.22,depth,0,t===.88?'#e0b978':'#c2955c');
 for(let j=0;j<8;j++){const a=j*Math.PI*.25;add(pole,x+Math.cos(a)*w*.408,y+h*.49,z+Math.sin(a)*depth*.408,.025,h*.84,.026,-a,'#98693f');}
}
export function addMarketTradDetails(add:Add,goods:Goods,short:boolean){
 const edge=short?.70:1.10;
 // Store props within the stall shadow, away from the public walkway.
 basket(add,-edge,.01,-.28,short?.42:.59,.38,.49);
 if(goods==='jajanan'||goods==='buah')basket(add,edge,.02,-.31,.46,.35,.43);
 if(goods==='ikan'){
  // Old mechanical counter scale: base, painted face and metal tray.
  add(box,1.20,.92,.65,.30,.10,.25,0,'#637b73');
  add(box,1.20,1.043,.65,.23,.15,.23,0,'#6e8173');
  add(round,1.20,1.056,.779,.132,.033,.132,0,'#ded5ac',0,Math.PI/2);
  add(round,1.20,1.166,.65,.32,.066,.27,0,'#bac2b6');
 }else if(goods==='sayur'){
  for(let j=0;j<6;j++){
   const x=.86+.35*tone(j),z=.20+.24*tone(j+9);
   add(oval,x,1.104,z,.09,.265,.099,j*.57,['#699247','#498041','#9ba94f'][j%3],.35+j*.09,.22);
  }
 }else if(goods==='buah'){
  for(let j=0;j<4;j++)add(oval,1.07+j*.066,.991,.58+j*.015,.11,.12,.30,.25,'#d6b552',.3,.20);
 }else if(goods==='bumbu'){
  for(let j=0;j<4;j++)add(oval,-.65+j*.128,.99,.45,.091,.097,.14,.2,['#ad4b3b','#c87149','#d19242','#c4a461'][j],.32);
 }else if(goods==='jajanan'){
  add(box,0,.914,.33,1.63,.019,.54,0,'#637d43');
 }
}

export function addMarketGateway(add:Add){
 for(const x of [-2.32,2.32]){
  add(pole,x,1.44,0,.145,2.88,.145,0,'#ae8953',x<0?-.022:.02);
  for(const h of [.42,1.34,2.28,2.71,2.76])add(pole,x,h,0,.168,.045,.168,0,h>2.7?'#604735':'#977044');
 }
 add(pole,0,2.77,0,.123,4.94,.124,0,'#b08b55',Math.PI/2);
 add(box,0,2.51,.064,2.13,.56,.097,0,'#795034');
 for(const x of [-.86,.86])add(pole,x,2.79,.067,.033,.37,.033,0,'#6a4e35');
}
