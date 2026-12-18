import * as T from 'three';

type Add=(g:T.BufferGeometry,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,col:string,roll?:number,pitch?:number)=>void;
export const marketGoods={
 ikan:{label:'IKAN SEGAR',awning:'#477d89',shirt:'#567286'},
 sayur:{label:'SAYUR',awning:'#76904f',shirt:'#758744'},
 buah:{label:'BUAH',awning:'#bd7254',shirt:'#a85f48'},
 telur:{label:'TELUR',awning:'#ac8649',shirt:'#986d4f'},
 bumbu:{label:'BUMBU',awning:'#a55a48',shirt:'#a67250'},
 jajanan:{label:'JAJAN PASAR',awning:'#66867b',shirt:'#547a68'},
} as const;
type Goods=keyof typeof marketGoods;
const box=new T.BoxGeometry(1,1,1),oval=new T.IcosahedronGeometry(.51,0);
const smooth=new T.SphereGeometry(.5,8,6),round=new T.CylinderGeometry(.46,.42,1,8);
const tail=new T.ConeGeometry(.5,1,3);
const tone=(i:number)=>((Math.sin(i*91.399+1.5)*42313.83)%1+1)%1;

// A single reusable sign atlas. Tests and headless loaders can omit the DOM decoration.
let signs:T.CanvasTexture|undefined;
export function addMarketSign(group:T.Group,goods:Goods,y:number,z:number){
 if(typeof document==='undefined')return;
 if(!signs){
  const c=document.createElement('canvas');c.width=256;c.height=384;
  const ctx=c.getContext('2d');if(!ctx)return;
  Object.values(marketGoods).forEach(({label},i)=>{
   const top=i*64;
   ctx.fillStyle='#633f2b';ctx.fillRect(0,top,256,64);
   ctx.fillStyle='#ecd5a5';ctx.fillRect(6,top+6,244,52);
   ctx.fillStyle='#523620';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(label,128,top+33,226);
  });
  signs=new T.CanvasTexture(c);signs.colorSpace=T.SRGBColorSpace;signs.anisotropy=4;
 }
 const i=Object.keys(marketGoods).indexOf(goods),g=new T.PlaneGeometry(1.20,.30);
 const uv=g.getAttribute('uv');for(let j=0;j<uv.count;j++)uv.setY(j,1-(i+1)/6+uv.getY(j)/6);
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:signs,toneMapped:false}));
 mesh.name='Papan '+marketGoods[goods].label;mesh.position.set(0,y,z);group.add(mesh);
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
  for(let i=0;i<8;i++){
   const X=u+(i%4-1.5)*.150+(tone(i+j*11)-.5)*.045,Z=.28+(Math.floor(i/4)-.5)*.215;
   if(goods==='sayur'){
    const col=['#547842','#748c43','#a1a653'][j];
    add(oval,X,.98,Z,.16,.12,.15,0,col);
    for(let k=0;k<3;k++)add(oval,X+(k-1)*.026,1.029,Z+(k-1)*.016,.095,.063,.126,k*1.85,['#8fa650','#b2b961','#6d934c'][k],.33);
   }else if(goods==='buah'){
    add(smooth,X,.995,Z,.153,.135,.15,i*.83,['#dfa045','#bd554b','#a8a245'][j]);
    add(oval,X,1.06,Z,.058,.026,.052,i*.83,'#587e40');
   }else if(goods==='bumbu'){
    add(oval,X,.975,Z,.123,.074,.17,(i%3-1)*.55,j?'#b95843':'#d1ab6d',.14);
   }else{
    add(oval,X,.975,Z,.135,.084,.143,i*.72,j?'#988f54':'#bc8245');
    add(oval,X,1.011,Z,.07,.017,.058,0,j?'#e2cc9e':'#e9b962');
   }
  }
 }
}

export function addMarketShortStall(add:Add,goods:Goods){
 for(const x of [-.87,.87])for(const z of [-.70,.47])add(box,x,1.06,z,.09,2.12,.09,0,'#896043');
 add(box,0,.82,.24,1.84,.14,.88,0,'#b48754');
 add(box,0,.40,.65,1.68,.69,.075,0,'#a2734b');
 for(const z of [-.44,.25])add(box,0,2.12,z,2.12,.048,.75,0,marketGoods[goods].awning,0,-.12);
 add(box,0,2.03,.66,2.11,.17,.045,0,'#e0c294');
}
