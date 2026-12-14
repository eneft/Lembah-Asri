import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {IslandSpecies} from './duplicateIslandTreeZones.ts';

type Crafted=Exclude<IslandSpecies,'randu'|'pisang'>;
const profile={
 mangga:{wood:'#826044',colors:['#4f7839','#638d44','#7b9949'],h:4.15,w:2.35,leaf:0},
 nangka:{wood:'#8c6545',colors:['#466e3b','#598547','#77924e'],h:4.3,w:1.60,leaf:1},
 bambu:{wood:'#829453',colors:['#668b46','#81a455','#a7b669'],h:4.5,w:1.55,leaf:3},
 elo:{wood:'#7e6b51',colors:['#4b7e52','#64955d','#7da15f'],h:4.45,w:2.1,leaf:1},
 beringin:{wood:'#786a53',colors:['#436f47','#55834e','#6b9955'],h:5.05,w:3.32,leaf:1},
 jati:{wood:'#916a4d',colors:['#718748','#879655','#a5a261'],h:5.7,w:1.78,leaf:2},
 ketapang:{wood:'#8f6a50',colors:['#668750','#7b9958','#a49e62'],h:4.68,w:2.45,leaf:2},
} as const;
const noise=(x:number)=>{const n=Math.sin(x*73.17+1.47)*22791.932;return n-Math.floor(n);};
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const cylinder=new T.CylinderGeometry(.80,1,1,8,1).toNonIndexed();
const blob=new T.IcosahedronGeometry(1,1);
const fruit=new T.IcosahedronGeometry(1,0);
const up=v(0,1,0);
const mat=(kind:'wood'|'leaf',map?:T.Texture)=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,map:map??null,side:kind==='leaf'?T.DoubleSide:T.FrontSide,alphaTest:kind==='leaf'&&map ? .43 : 0});
function createLeafAtlas(){
 const c=document.createElement('canvas');c.width=c.height=256;
 const g=c.getContext('2d');if(!g)throw Error('Atlas daun tidak tersedia.');
 for(let tile=0;tile<4;tile++){
  const ox=(tile%2)*128,oy=Math.floor(tile/2)*128;
  g.save();g.translate(ox,oy);
  // Repeated leaf outlines overlap like one painted bough; edge is a real alpha cutout.
  for(let i=0;i<38;i++){
   const a=i*2.39996,d=Math.sqrt((i+.2)/38),k=12.3*tile+i;
   const x=64+Math.cos(a)*d*48,y=64+Math.sin(a)*d*48;
   const h=(tile===3?17:13)+noise(k+.75)*8,b=h*[.31,.51,.65,.21][tile];
   g.save();g.translate(x,y);g.rotate(a+noise(k+8)*1.7);
   g.beginPath();g.moveTo(-h,0);
   g.bezierCurveTo(-h*.42,-b,h*.48,-b*.82,h,0);
   g.bezierCurveTo(h*.39,b*.86,-h*.55,b,-h,0);g.closePath();
   const p=185+Math.floor(noise(k+11)*63);
   const paint=g.createLinearGradient(0,-b,0,b);paint.addColorStop(0,'rgb('+[p,p,p].join(',')+')');paint.addColorStop(1,'#ffffff');
   g.fillStyle=paint;g.fill();
   g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=.8;g.beginPath();g.moveTo(-h*.81,0);g.lineTo(h*.72,0);g.stroke();
   g.restore();
  }
  g.restore();
 }
 const atlas=new T.CanvasTexture(c);atlas.colorSpace=T.SRGBColorSpace;atlas.name='Konsep Lama • atlas cat daun 4 bentuk';
 atlas.anisotropy=4;return atlas;
}
function createBarkAtlas(){
 const c=document.createElement('canvas');c.width=128;c.height=256;
 const g=c.getContext('2d');if(!g)return;
 g.fillStyle='#e8e1d5';g.fillRect(0,0,128,256);
 for(let j=0;j<72;j++){
  const x=noise(j*9.21+1)*128,w=.35+noise(j*5.02+7)*1.55,y=noise(j*5.22+11)*194-13;
  const reach=33+noise(j*11.222+19)*121;
  g.strokeStyle=j%4===0?'rgba(255,248,226,.40)':'rgba(75,49,38,.16)';g.lineWidth=w;
  g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x-2.8,y+reach*.34,x+3.4,y+reach*.68,x+.55,y+reach);g.stroke();
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;tex.name='Konsep Lama • gurat batang';
 return tex;
}
export function createIslandZonedTreeFactory(){
 const atlas=createLeafAtlas(),bark=mat('wood',createBarkAtlas()),solidLeaves=mat('leaf'),cards=mat('leaf',atlas);
 bark.name='Kulit batang';solidLeaves.name='Tajuk';cards.name='Daun cutout';
 const templates=new Map<string,T.Group>();
 function build(species:Crafted,form:number){
  const p=profile[species],h=p.h*(.91+form*.058),w=p.w*(1.07-form*.048),seed=p.h*21+form*7.19;
  const root=new T.Group(),trunk:T.BufferGeometry[]=[],mass:T.BufferGeometry[]=[],alpha:T.BufferGeometry[]=[];
  const trunkColor=new T.Color(p.wood);
  const stemX=(form-1)*.27+(species==='elo'?-.18:.10),stemZ=.20*Math.sin(seed);
  const at=(y:number)=>v(stemX*y*y,h*y,stemZ*Math.sin(y*1.6));
  function paint(g:T.BufferGeometry,color:T.Color,matrix:T.Matrix4,shade:number,tiles?:number){
   const b=(g.index?g.toNonIndexed():g.clone()).applyMatrix4(matrix),pos=b.getAttribute('position'),uv=b.getAttribute('uv'),normal=b.getAttribute('normal');
   const ca=new Float32Array(pos.count*3);
   for(let i=0;i<pos.count;i++){
    const directional=Math.max(0,normal.getY(i)*.72-normal.getX(i)*.51+normal.getZ(i)*.33);
    const q=shade*(.84+directional*.24+.065*noise(i+seed));
    ca.set([color.r*q,color.g*q,color.b*q],i*3);
    if(tiles!==undefined)uv.setXY(i,((tiles%2)+.022+uv.getX(i)*.956)*.5,(1-Math.floor(tiles/2)+.022+uv.getY(i)*.956)*.5);
   }
   b.setAttribute('color',new T.BufferAttribute(ca,3));return b;
  }
  function wood(a:T.Vector3,b:T.Vector3,r:number,shade=1){
   const dir=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(up,dir.clone().normalize());
   trunk.push(paint(cylinder,trunkColor,new T.Matrix4().compose(a.clone().lerp(b,.5),q,v(r,dir.length()+r*.23,r)),shade));
  }
  function patch(center:T.Vector3,r:number,d:number,tall:number,s:number){
   const a=noise(seed+s*10)*Math.PI*2,c=new T.Color(p.colors[s%3]),size=v(r,tall,d);
   const scale=species==='bambu'?.61:.72;
   mass.push(paint(blob,c,new T.Matrix4().compose(center,new T.Quaternion().setFromAxisAngle(up,a),size.multiplyScalar(scale)),.89));
   for(let n=0;n<3;n++){
    const axis=new T.Euler(-Math.PI*.38+n*.29,a+n*2.31,(noise(s+n+78)-.5)*.9,'YXZ');
    const g=new T.PlaneGeometry(1,1);
    const offset=center.clone().add(v(Math.cos(a+n*2.2)*r*.22,tall*(.14+n*.09),Math.sin(a+n*2.2)*d*.22));
    alpha.push(paint(g,c,new T.Matrix4().compose(offset,new T.Quaternion().setFromEuler(axis),v(r*1.66,d*1.81,1)),1.10+n*.05,p.leaf));
    g.dispose();
   }
  }
  if(species==='bambu'){
   for(let i=0;i<9;i++){
    const a=i*2.39996+form,r=.12+noise(seed+i)*.46,k=h*(.72+noise(i+seed+1)*.29);
    const base=v(Math.cos(a)*r,-.10,Math.sin(a)*r),middle=base.clone().add(v(Math.cos(a)*.20,k*.65,Math.sin(a)*.20)),tip=base.clone().add(v(Math.cos(a)*(.49+r*.64),k,Math.sin(a)*(.49+r*.64)));
    for(let seg=0;seg<8;seg++){
     const t=seg/8,u=(seg+1)/8,point=(f:number)=>f<.65?base.clone().lerp(middle,f/.65):middle.clone().lerp(tip,(f-.65)/.35);
     const rr=.047*(1-t*.45);
     wood(point(t),point(u),rr,seg%2?.98:1.08);if(seg>0)wood(point(t),point(Math.min(1,t+.012)),rr*1.27,.73);
    }
    patch(tip,.57,.56,.19,i);
    if(i%2===0)patch(middle.clone().lerp(tip,.54).add(v(Math.cos(a)*.24,0,Math.sin(a)*.24)),.60,.38,.16,i+11);
   }
  }else{
   const radius={mangga:.24,nangka:.21,elo:.29,beringin:.50,jati:.24,ketapang:.28}[species];
   const stem=[v(0,-.16,0),at(.27),at(.51),at(.75),at(.97)];
   for(let i=1;i<stem.length;i++)wood(stem[i-1],stem[i],radius*(1-(i-1)*.22),.96+i*.027);
   for(let i=0;i<5;i++){
    const a=i*1.256+seed,d=radius*(1.8+noise(i+seed)*1.1);
    wood(v(0,radius*.86,0),v(Math.cos(a)*d,-.12,Math.sin(a)*d),radius*.49,.91);
   }
   if(species==='ketapang'){
    for(let tier=0;tier<3;tier++)for(let i=0;i<4;i++){
     const a=i*1.5708+tier*.72+form,r=w*(.63-tier*.13);
     const start=at(.49+tier*.17),end=start.clone().add(v(Math.cos(a)*r,.19,Math.sin(a)*r));
     wood(start,end,radius*(.49-tier*.092),.96);
     patch(end,.98-tier*.11,.91-tier*.095,.27,i+tier*4);
    }
    patch(at(.97),.80,.74,.31,13);
   }else{
    const fork=species==='beringin'?9:species==='nangka'?6:7;
    for(let i=0;i<fork;i++){
     const a=i*2.39996+form,upper=(i%3)*.075,reach=w*(.46+noise(i+seed)*.30);
     const start=at((species==='jati'?.60:.43)+upper*.68);
     const mid=start.clone().add(v(Math.cos(a)*reach*.48,h*.12,Math.sin(a)*reach*.48));
     const end=at((species==='jati'?.79:species==='nangka'?.65:.67)+upper).add(v(Math.cos(a)*reach,h*.015,Math.sin(a)*reach));
     wood(start,mid,radius*.49,.94);wood(mid,end,radius*.28,1.03);
     const r=species==='beringin'?1.18:species==='mangga'?1.04:species==='nangka'?.73:species==='jati'?.81:.93;
     patch(end,r*(.88+noise(i+.2)*.30),r*.86,r*(species==='jati'?.40:species==='nangka'?.74:.48),i);
     if(i%2===0)patch(end.clone().lerp(at(.9),.44).add(v(.03,.22,.09)),r*.78,r*.75,r*.44,i+9);
     if(species==='beringin'&&i%2===0){
      const top=mid.clone().lerp(end,.78),foot=top.clone().add(v((noise(i+20)-.5)*.22,-top.y+.11,(noise(i+21)-.5)*.17));
      wood(top,foot,.035,.77);
     }
     if(species==='nangka'&&i<4){
      const f=start.clone().lerp(mid,.32);f.y-=.14;
      mass.push(paint(fruit,new T.Color('#a4a052'),new T.Matrix4().makeScale(.105,.23,.108).setPosition(f),.91));
     }
    }
    patch(at(species==='nangka'?.995:.96),w*.61,w*.54,species==='nangka'?.65:.47,17);
   }
  }
  for(const [chunks,material,name] of [[trunk,bark,'Batang dan akar'],[mass,solidLeaves,'Volume tajuk'],[alpha,cards,'Siluet daun']] as const){
   if(!chunks.length)continue;
   const g=mergeGeometries(chunks);for(const chunk of chunks)chunk.dispose();
   const m=new T.Mesh(g,material);m.name=name;m.castShadow=true;m.receiveShadow=false;root.add(m);
  }
  return root;
 }
 return {get(species:Crafted,x:number,z:number){
  const form=Math.floor(noise(x*2.03+z*3.71)*3);
  const key=species+':'+form;
  let tree=templates.get(key);if(!tree){tree=build(species,form);templates.set(key,tree);}
  return tree;
 }};
}
