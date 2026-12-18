import {addMarketVendor,addTraditionalStall,addMarketTradDetails,addMarketGateway,addMarketSign,marketGoods} from './duplicateMarketVendors.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CONCEPT_BRIDGE_X,CONCEPT_MARKET,ISLAND_VILLAGE_MARKET,ISLAND_MOSQUE,CONCEPT_MOSQUE,CONCEPT_PEN,usesNaturalVillageBank} from './duplicateConceptLayout.ts';

export type HitBox={x:number;y:number;z:number;hx:number;hy:number;hz:number;yaw:number};
function hash(i:number){const v=Math.sin(31.879*i+.89)*28119.813;return v-Math.floor(v);}
const C=(x:string)=>new T.Color(x);
const palette={
 wood:['#9f7143','#825735','#ba8b56','#694c33'],
 stone:['#969588','#b8b1a0','#878a80','#b4a992','#a29b83','#8f9687'],
 crop:['#648d35','#9eac46','#55783d','#a3a449','#446f32','#6e9443'],
 flowers:['#edd768','#fbf2cf','#df8a88','#efab64','#eccf5c']
};
export function batch(parent:T.Object3D,cast=true){
 const buff:T.BufferGeometry[]=[];
 function add(g:T.BufferGeometry,x:number,y:number,z:number,sx:number,sy:number,sz:number,ay:number,col:string,az=0,ax=0){
  const b=g.index?g.toNonIndexed():g.clone(),p=b.getAttribute('position'),colors:number[]=[];
  const c=C(col);
  for(let i=0;i<p.count;i++){const shade=.95+.08*Math.min(1,Math.max(0,p.getY(i)*.73+.5)); colors.push(c.r*shade,c.g*shade,c.b*shade);}
  b.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  b.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(ax,ay,az)),new T.Vector3(sx,sy,sz)));
  buff.push(b);
 }
 function flush(name:string){
  if(!buff.length)return;
  const mesh=new T.Mesh(mergeGeometries(buff),new T.MeshStandardMaterial({color:'#ffffff',vertexColors:true,roughness:.99,side:T.DoubleSide}));mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;parent.add(mesh);
  for(const g of buff)g.dispose();
  return mesh;
 }
 return {add,flush};
}
const box=new T.BoxGeometry(1,1,1),rock=new T.DodecahedronGeometry(.62,0),sphere=new T.IcosahedronGeometry(.58,1),fruit=new T.IcosahedronGeometry(.52,0);
const reed=new T.CylinderGeometry(.45,.48,1,6),taper=new T.CylinderGeometry(.31,.49,1,6);
function topCloth(span:number,depth:number,sag:number){
 const g=new T.PlaneGeometry(span,depth,1,5);g.rotateX(-Math.PI/2);
 const p=g.getAttribute('position');for(let i=0;i<p.count;i++){
  const t=(p.getZ(i)+depth/2)/depth;p.setY(i,.2-t*.38-Math.sin(Math.PI*t)*sag);
 }
 g.computeVertexNormals();return g;
}

export function mountDuplicateConceptDressing(scene:T.Scene,fullIsland=false,softStones=false,rockArt?:T.Texture,naturalVillageBank=false):HitBox[]{
 const hit:HitBox[]=[];
 const stat=batch(scene),light=batch(scene,false),plants=batch(scene,false);
 const stones=softStones?batch(scene,false):light;
 const shape=(seed:number)=>softStones?roundedIslandStone(seed,true):rock;
 // Stone revetments with individual staggered caps. The bridge opening remains clear.
 for(const z of [2.6,8.39])for(let i=0;i<94;i++){
  const x=-24.8+.54*i;if((naturalVillageBank&&usesNaturalVillageBank(x,z))||Math.abs(x-7)<1.33||(fullIsland&&(x< -17||x>24)))continue;
  for(let row=0;row<2;row++){
   const k=i+row*97,X=x+(row===0?.14:0)+(hash(k)-.5)*.083;
   stones.add(shape(k),X,-.44+.31*row+(hash(k+77)-.5)*.072,z+(hash(k+209)-.5)*.17,.58+hash(k+6)*.10,.32+hash(k+69)*.08,.51,hash(k+22)*7,palette.stone[k%6],(hash(k+32)-.5)*.4);
  }
  if(i%2===0)stones.add(shape(i),x,-.018,z+(z<5?-.205:.204),.69,.17,.49,hash(i)*6,palette.stone[(i+2)%6]);
 }
 for(const [X,Z,W,L] of [[6.95,.68,1.09,.58],[3.75,-2.39,1.15,.48],[10.3,-2.39,1.15,.48],[-7.5,14.20,1.36,.55],[.6,14.95,2.0,.56],[5.45,13.52,.77,1.02],[7,9.90,1.09,.55],[7,-5.8,1.22,.62],[fullIsland?ISLAND_MOSQUE.x:7,fullIsland?ISLAND_MOSQUE.z+4.1:-10.55,1.86,.89]]){
  for(let a=-W;a<=W;a+=.43)for(let b=-L;b<=L;b+=.36){
   const k=Math.round((a+W)*100+(b+L)*33+X*13);
   const feathered=fullIsland&&Z>8.5;
   const atEdge=Math.max(Math.abs(a)/(W||1),Math.abs(b)/(L||1));
   if(hash(k+25)<(feathered?.14+atEdge*.27:.08))continue;
   const jitter=feathered?.18:.10,turn=feathered?.39:.17;
   light.add(box,X+a+(hash(k)-.5)*jitter,feathered?.009:.019,Z+b+(hash(k+90)-.5)*jitter,.32+hash(k+4)*.10,.046,.27+hash(k+13)*.10,(hash(k+65)-.5)*turn,palette.stone[Math.floor(hash(k)*6)]);
  }
 }
 // Two raised stone abutments frame the bamboo deck without narrowing its ramp.
 for(const z of [2.43,8.56])for(const side of [-1,1]){
  const x=CONCEPT_BRIDGE_X+side*1.49;
  stat.add(box,x,-.22,z,.62,.74,.95,0,'#928b7d');
  for(let i=0;i<3;i++)stones.add(shape(i),x+(i-1)*.14,.12,z+(i-1)*.29,.49,.20,.42,hash(i)*6,palette.stone[(i+4)%6]);
  stat.add(reed,x,.55,z,.135,.94,.135,0,'#a87b42');
  for(let i=0;i<3;i++)stat.add(reed,x,.81+i*.055,z,.165,.025,.165,0,'#6f5035');
  hit.push({x,y:.44,z,hx:.25,hy:.44,hz:.39,yaw:0});
 }
 // Simple unlatched gateway into the empty livestock yard.
 for(const z of [13.17,15.54]){
  stat.add(box,8.08,.61,z,.17,1.22,.18,0,'#9c7044');
  stat.add(box,8.08,1.24,z,.24,.14,.24,0,'#825533');
  hit.push({x:8.08,y:.6,z,hx:.095,hy:.60,hz:.1,yaw:0});
 }
 const {x:penX,z:penZ}=CONCEPT_PEN;
 for(const [x,z] of [[13.46,14.81],[13.57,15.64],[13.57,16.47]]){
  stat.add(box,x,.30,z,.89,.60,.74,.06,'#bc944d',.04);
  for(let k=0;k<8;k++)light.add(box,x+(k-3.5)*.065,.605,z,.023,.018,.70,.08,k%2?'#d1b573':'#a17a41');
  hit.push({x,y:.30,z,hx:.43,hy:.30,hz:.35,yaw:.06});
 }
 for(const x of [penX-.92,penX+.92]){
  stat.add(box,x,.14,penZ+2.7,.109,.29,.29,0,'#6f5035');
  stat.add(box,x,.413,penZ+2.7,.105,.33,.34,0,'#aa7844');
 }
 for(const z of [penZ+2.50,penZ+2.90])stat.add(box,penX,.43,z,1.94,.29,.10,0,'#a67945');
 stat.add(box,penX,.32,penZ+2.7,1.94,.09,.39,0,'#6b5136');
 hit.push({x:penX,y:.26,z:penZ+2.7,hx:.96,hy:.26,hz:.25,yaw:0});
 // The lane between garden and pen stays clear of fences, posts and props.
 for(const [x,z] of [[5.55,14.98],[5.55,12.92]]){
  stat.add(box,x,.47,z,.13,.94,.13,0,'#ab8150');
  stat.add(box,x,.96,z,.18,.078,.18,0,'#785234');
  hit.push({x,y:.47,z,hx:.075,hy:.47,hz:.075,yaw:0});
 }
 // Market awnings, raised boards, produce crates and fabric-valance silhouette.
 if(fullIsland){
  const gate=new T.Group();gate.name='Gerbang bambu Pasar Desa';gate.position.set(7,0,1.97);scene.add(gate);
  const b=batch(gate);addMarketGateway(b.add);b.flush('Palang dan tiang Pasar Desa');
  addMarketSign(gate,'pasar',2.51,.115);
  for(const x of [4.68,9.32]) hit.push({x,y:1.43,z:1.97,hx:.086,hy:1.43,hz:.086,yaw:0});
 }
 const market=fullIsland?ISLAND_VILLAGE_MARKET:CONCEPT_MARKET;
 for(let n=0;n<market.length;n++){
  const p=market[n],goods='goods' in p?p.goods:undefined,short='short' in p&&p.short;
  const g=new T.Group();g.name='Los pasar '+(goods?marketGoods[goods].label:n+1);
  g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;scene.add(g);
  const m=batch(g);const nWood=palette.wood[n%4],cream='#f0d6a5',stripe=goods?marketGoods[goods].awning:['#c97557','#4d7893','#b96048','#739052'][n];
  if(goods)addTraditionalStall(m.add,goods,short);
  else{
  for(const x of [-1.42,1.42])for(const z of [-.81,.67])m.add(box,x,1.18,z,.125,2.36,.125,0,nWood);
  for(const z of [-.81,.67])m.add(box,0,2.25,z,3.02,.15,.16,0,'#7f5736');
  for(const x of [-1.44,1.44])m.add(box,x,2.25,-.06,.11,.13,1.66,0,nWood);
  m.add(box,0,.79,.25,2.77,.16,1.04,0,'#c19153');
  for(let i=0;i<12;i++)m.add(box,(i-5.5)*.223,.33,.70,.219,.67,.051,0,palette.wood[(i+n)%4]);
  for(const x of [-1.43,1.43])m.add(box,x,.32,.12,.103,.60,1,0,nWood);
  for(let i=0;i<10;i++){
   const x=(i-4.5)*.344,c=i%2?stripe:cream;
   const cloth=topCloth(.347,1.98,.095);m.add(cloth,x,2.35,-.02,1,1,1,0,c);cloth.dispose();
   m.add(box,x,2.061,.942,.347,.20,.024,0,c);
  }
  }
  if(goods){
   addMarketVendor(m.add,goods,short);
   addMarketTradDetails(m.add,goods,short);
   addMarketSign(g,goods,goods==='bumbu'?1.99:goods==='jajanan'?2.055:goods==='buah'?2.24:2.13,short?.745:1.15);
  }else for(let j=0;j<3;j++){
   const x=(j-1)*.83, color=['#d78f44','#9cae53','#bd5d46','#d0aa57'][(j+n)%4];
   m.add(box,x,.91,.24,.72,.14,.59,0,'#a67945');
   for(let i=0;i<12;i++){const k=i+n*31+j*9;
    m.add(fruit,x+(hash(k)-.5)*.59,.995+hash(k+92)*.073,.24+(hash(k+20)-.5)*.48,.098+hash(k+87)*.045,.103,.103,hash(k+7)*6,color);
   }
  }
  m.flush('Meja dan kanopi los pasar');
  hit.push({x:p.x-.13*Math.sin(p.yaw),y:.45,z:p.z+.17*Math.cos(p.yaw),hx:short?.94:1.40,hy:.45,hz:.50,yaw:p.yaw});
 }
 // Near crop plots: thin supports plus two color-coded produce beds. Decoration only.
 for(const [X,Z,type] of [[-10.12,17.7,0],[.0,17.7,1]]){
  for(let i=0;i<16;i++){
   const x=X+(i%4-1.5)*.58,z=Z+(Math.floor(i/4)-1.5)*.43;
   const h=.61+hash(i+77)*.24;
   stat.add(reed,x,h*.51+.14,z,.034,h,.034,0,'#86663e',.06);
   light.add(taper,x,h*.56+.10,z,.032,h*.90,.032,i*.59,'#5b7839');
   for(let k=0;k<4;k++){
    plants.add(fruit,x+Math.cos(k*2.39+i)*.18,.24+k*.12,z+Math.sin(k*2.39+i)*.16,.34,.155,.27,k*1.9,palette.crop[(k+i)%6],.24);
    if(k>0&&k<3)plants.add(sphere,x+Math.cos(k*2.39+i)*.18,.24+k*.13,z+Math.sin(k*2.39+i)*.17,.092,type?.174:.091,.10,k,type?'#6c497a':'#c55337',.15);
   }
  }
 }
 // Kampung focal point: a Javanese tiered prayer hall around a shared forecourt.
 const {x:mx,z:mz}=fullIsland?ISLAND_MOSQUE:CONCEPT_MOSQUE;
 const mosque=new T.Group();mosque.name='Masjid kampung';mosque.position.set(mx,0,mz);scene.add(mosque);
 const b=batch(mosque);
 b.add(box,0,.105,0,5.84,.21,4.94,0,'#9e9584');
 b.add(box,0,1.30,-.3,4.98,2.28,3.76,0,'#ecdcb7');
 b.add(box,0,.29,2.1,4.98,.29,1.17,0,'#b4a690');
 b.add(box,0,.078,2.86,2.27,.156,.49,0,'#a99c83');
 b.add(box,0,.148,2.63,2.22,.151,.38,0,'#c0b199');
 for(const x of [-2.2,2.2])for(const z of [1.8,2.55])b.add(box,x,1.32,z,.144,2.18,.145,0,'#a08557');
 b.add(box,0,1.24,1.586,.95,1.74,.053,0,'#536d57');
 for(const x of [-1.69,1.69])b.add(box,x,1.33,1.587,.59,.83,.05,0,'#699079');
 const roof=new T.CylinderGeometry(.24,.72,1,4,1,false);roof.rotateY(Math.PI/4);
 for(const [y,sx,sy,sz,col] of [[2.78,5.66,.73,5.03,0],[3.41,3.56,.80,3.23,1],[4.05,1.98,.75,1.82,2]]){
  b.add(roof,0,y,.035,sx,sy,sz,0,['#a5523c','#b66142','#be6949'][col]);
  b.add(box,0,y-sy*.49,.035,sx*1.024,.095,sz*1.022,0,'#8e4638');
 }
 roof.dispose();
 const dome=new T.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2);
 b.add(dome,0,4.45,0,.31,.40,.31,0,'#5a8e69');
 b.add(taper,0,4.9,0,.08,.27,.08,0,'#caad64');
 b.add(reed,3.46,2.24,-1.06,.71,4.48,.71,0,'#eadab1');
 b.add(reed,3.46,4.35,-1.06,.93,.22,.93,0,'#b59b6c');
 b.add(reed,3.46,4.88,-1.06,.54,.94,.54,0,'#e3d4ab');
 b.add(dome,3.46,5.39,-1.06,.34,.53,.34,0,'#699875');
 b.add(taper,3.46,5.98,-1.06,.09,.24,.09,0,'#d6b46a');
 b.flush('Masjid tumpang dan menara');
 dome.dispose();
 hit.push({x:mx,y:1.27,z:mz-.3,hx:2.49,hy:1.27,hz:1.88,yaw:0});
 hit.push({x:mx+3.46,y:2.22,z:mz-1.06,hx:.37,hy:2.22,hz:.37,yaw:0});
 // Stony forecourt edges, potted flowers, and two shade posts by the plaza.
 for(const side of [-1,1]){
  const x=mx+side*2.65;
  for(let k=0;k<10;k++){
   const z=mz+(fullIsland?4.95:6.05)-k*.24;
   stones.add(shape(k),x+(hash(k+17)-.5)*.16,.052,z,.27,.14,.34,hash(k)*6,palette.stone[k%6]);
  }
  const X=mx+side*2.09,Z=mz+(fullIsland?4.75:8.56);
  stat.add(reed,X,.99,Z,.11,1.98,.11,0,'#805632');
  stat.add(box,X,1.85,Z,.28,.29,.28,0,'#dec67f');
  stat.add(box,X,2.02,Z,.37,.09,.37,Math.PI/4,'#734a31');
  hit.push({x:X,y:.99,z:Z,hx:.067,hy:.99,hz:.067,yaw:0});
 }
 // Small terraces, subtle ridges, and lime-green seedlings behind the market.
 for(let tier=0;!fullIsland&&tier<6;tier++){
  const X=10.4+(tier%2)*.62,Z=-21.5+tier*1.22;
  const t=(6-tier)*.055;
  light.add(box,X,t*.5,Z,8.4-t*.3,t,.99,0,['#919653','#9aa15d','#8a9554'][tier%3]);
  for(let j=0;j<16;j++)light.add(fruit,X-4+j*.50,t+.065,Z,.43,.17,.39,0,palette.crop[(j+tier)%6]);
 }
 // Color flecks dot the most visible flower masses, not the walking lanes.
 const pockets=[[-11.4,14.9,1.28,.33],[-13,18,.62,2.1],[-9.2,21.45,3.40,.27],[-2.1,18.7,.34,1.63],[8.19,18.05,.56,1.03],[14.1,20.72,1.04,.33],[9.7,8.95,1.06,.24],[15.2,9.10,2.10,.30],[13.5,2.0,2.3,.31],[.6,8.93,2.21,.23],[-11.1,9.2,1.46,.31]];
 for(let p=0;p<pockets.length;p++){
  const [x,z,w,l]=pockets[p];
  for(let k=0;k<20;k++){
   const id=p*37+k,X=x+(hash(id+4)-.5)*2*w,Z=z+(hash(id+69)-.5)*2*l,Y=.22+hash(id+75)*.37;
   plants.add(taper,X,Y*.5,Z,.018,Y,.018,0,'#7d8948');
   if(k%2===0)for(let j=0;j<3;j++){
    const a=j*2.39+id;plants.add(fruit,X+Math.sin(a)*.09,Y*.24+j*.022,Z+Math.cos(a)*.09,.24,.088,.14,a,palette.crop[(j+k)%6],.22);
   }
   const col=palette.flowers[(p+k)%5];
   for(let i=0;i<5;i++){const ang=i*Math.PI*.4;plants.add(fruit,X+Math.cos(ang)*.055,Y+.005,Z+Math.sin(ang)*.055,.105,.040,.059,-ang,col);}
   plants.add(fruit,X,Y+.031,Z,.059,.037,.059,0,'#d79e4d');
  }
 }
 if(softStones){const m=stones.flush('Batu bantaran dan jembatan Konsep Lama');if(m&&rockArt)applyIslandRockArt(m.material,rockArt,true,true);}
 stat.flush('Struktur dan pagar konsep');light.flush('Tebing batu dan halaman');plants.flush('Warna kebun dan bunga tepian');
 return hit;
}
