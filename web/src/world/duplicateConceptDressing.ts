import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CONCEPT_MARKET} from './duplicateConceptLayout.ts';

type HitBox={x:number;y:number;z:number;hx:number;hy:number;hz:number;yaw:number};
function hash(i:number){const v=Math.sin(31.879*i+.89)*28119.813;return v-Math.floor(v);}
const C=(x:string)=>new T.Color(x);
const palette={
 wood:['#9f7143','#825735','#ba8b56','#694c33'],
 stone:['#969588','#b8b1a0','#878a80','#b4a992','#a29b83','#8f9687'],
 crop:['#648d35','#9eac46','#55783d','#a3a449','#446f32','#6e9443'],
 flowers:['#edd768','#fbf2cf','#df8a88','#efab64','#eccf5c']
};
function batch(parent:T.Object3D,cast=true){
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
const clay=['#ba654b','#a95c48','#ba684e','#b44c36'];
export function mountDuplicateConceptDressing(scene:T.Scene):HitBox[]{
 const hit:HitBox[]=[];
 const stat=batch(scene),light=batch(scene,false),plants=batch(scene,false);
 // Stone revetments with individual staggered caps. The bridge opening remains clear.
 for(const z of [2.6,8.39])for(let i=0;i<94;i++){
  const x=-24.8+.54*i;if(Math.abs(x-7)<1.33)continue;
  for(let row=0;row<2;row++){
   const k=i+row*97,X=x+(row===0?.14:0)+(hash(k)-.5)*.083;
   light.add(rock,X,-.44+.31*row+(hash(k+77)-.5)*.072,z+(hash(k+209)-.5)*.17,.58+hash(k+6)*.10,.32+hash(k+69)*.08,.51,hash(k+22)*7,palette.stone[k%6],(hash(k+32)-.5)*.4);
  }
  if(i%2===0)light.add(rock,x,-.018,z+(z<5?-.205:.204),.69,.17,.49,hash(i)*6,palette.stone[(i+2)%6]);
 }
 for(const [X,Z,W,L] of [[6.95,1.32,1.0,1.1],[10.4,1.14,2.25,.98],[15,1.0,2.43,1.02],[-7.5,14.20,1.36,.55],[.6,14.95,2.0,.56],[5.45,13.52,.77,1.02]]){
  for(let a=-W;a<=W;a+=.43)for(let b=-L;b<=L;b+=.36){
   const k=Math.round((a+W)*100+(b+L)*33+X*13);
   if(hash(k+25)<.08)continue;
   light.add(box,X+a+(hash(k)-.5)*.10,.019,Z+b+(hash(k+90)-.5)*.08,.32+hash(k+4)*.10,.046,.27+hash(k+13)*.10,(hash(k+65)-.5)*.17,palette.stone[Math.floor(hash(k)*6)]);
  }
 }
 // Empty livestock enclosure: low trough, hay and a little lean-to, no animals.
 const penX=11.5,penZ=13.0;
 for(const [x,z] of [[10.5,12.85],[11.0,12.55],[12,12.24],[12.46,12.66]]){
  stat.add(box,x,.31,z,.99,.61,.73,.06,'#bc944d',.04);
  for(let k=0;k<8;k++){const shift=(k-3.5)*.065;light.add(box,x+shift,.625,z,.025,.016,.66,.08,k%2?'#caad62':'#a97f41');}
  hit.push({x,y:.30,z,hx:.46,hy:.30,hz:.34,yaw:.06});
 }
 for(const x of [penX-1,penX+1])for(const z of [penZ-1.4,penZ-2.4])stat.add(box,x,.94,z,.103,1.88,.105,0,'#865c38');
 for(let i=0;i<11;i++)stat.add(box,penX+(i-5)*.206,1.72,penZ-1.92,.219,.08,1.32,0,clay[i%4],0,-.25);
 for(let i=0;i<4;i++)stat.add(box,penX+1.15,.12+i*.095,penZ+1,.85,i===0?.19:.045,.15,0,palette.wood[i%4]);
 stat.add(box,penX+1.15,.112,penZ+.8,.87,.15,.56,0,'#684d36');
 hit.push({x:penX+1.15,y:.22,z:penZ+.8,hx:.45,hy:.22,hz:.28,yaw:0});
 // Market awnings, raised boards, produce crates and fabric-valance silhouette.
 for(let n=0;n<CONCEPT_MARKET.length;n++){
  const p=CONCEPT_MARKET[n],g=new T.Group();g.name='Los pasar '+(n+1);g.position.set(p.x,0,p.z);g.rotation.y=p.yaw;scene.add(g);
  const m=batch(g);const nWood=palette.wood[n%4],cream='#f0d6a5',stripe=['#c97557','#4d7893','#b96048','#739052'][n];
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
  for(let j=0;j<3;j++){
   const x=(j-1)*.83, color=['#d78f44','#9cae53','#bd5d46','#d0aa57'][(j+n)%4];
   m.add(box,x,.91,.24,.72,.14,.59,0,'#a67945');
   for(let i=0;i<12;i++){const k=i+n*31+j*9;
    m.add(fruit,x+(hash(k)-.5)*.59,.995+hash(k+92)*.073,.24+(hash(k+20)-.5)*.48,.098+hash(k+87)*.045,.103,.103,hash(k+7)*6,color);
   }
  }
  m.flush('Meja dan kanopi los pasar');
  hit.push({x:p.x-.13*Math.sin(p.yaw),y:.45,z:p.z+.17*Math.cos(p.yaw),hx:1.40,hy:.45,hz:.50,yaw:p.yaw});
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
 // Roof, prayer dome, and slim tower top establish the village silhouette in the distance.
 const mosque=new T.Group();mosque.name='Siluet masjid desa';mosque.position.set(2.3,-.04,-19.1);scene.add(mosque);
 const b=batch(mosque);
 b.add(box,0,.12,0,5.33,.24,4.47,0,'#a69b87');
 b.add(box,0,1.49,0,4.96,2.75,4.06,0,'#f0ddab');
 b.add(box,0,2.96,0,5.05,.34,4.16,0,'#cab085');
 b.add(box,0,1.46,2.037, .91,1.98,.044,0,'#807852');
 for(const x of [-1.69,1.69])b.add(box,x,1.58,2.042,.62,.98,.04,0,'#6e8564');
 const dome=new T.SphereGeometry(1,20,12,0,Math.PI*2,0,Math.PI/2);
 b.add(dome,0,3.12,0,1.55,1.33,1.55,0,'#4e8e73');
 b.add(taper,0,4.55,0,.13,.38,.13,0,'#d4b475');
 b.add(reed,3.42,1.98,-.75,.77,3.95,.77,0,'#e9d9af');
 b.add(reed,3.42,4.0,-.75,1.01,.24,1.01,0,'#c7a576');
 b.add(reed,3.42,4.52,-.75,.63,.91,.63,0,'#e8dab7');
 b.add(dome,3.42,5.02,-.75,.37,.63,.37,0,'#588c6e');
 b.add(taper,3.42,5.69,-.75,.10,.23,.10,0,'#d6b46a');b.flush('Masjid latar');
 dome.dispose();
 hit.push({x:2.3,y:1.32,z:-19.1,hx:2.65,hy:1.32,hz:2.22,yaw:0});
 // Small terraces, subtle ridges, and lime-green seedlings behind the market.
 for(let tier=0;tier<6;tier++){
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
 stat.flush('Struktur dan pagar konsep');light.flush('Tebing batu dan halaman');plants.flush('Warna kebun dan bunga tepian');
 return hit;
}
