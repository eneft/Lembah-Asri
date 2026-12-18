import {curvedPlazaTile} from './duplicateIslandPlazaArt.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import * as T from 'three';
import {batch,type HitBox} from './duplicateConceptDressing.ts';
import {ISLAND_HEAD_HOUSE as HOME,ISLAND_HEAD_HOUSE_FORCOURT as COURT,ISLAND_PLAZA as PLAZA,ISLAND_PLAZA_RING as RING,VILLAGE_ENTRIES} from './duplicateIslandPlazaLayout.ts';

const cube=new T.BoxGeometry(1,1,1),post=new T.CylinderGeometry(.5,.5,1,8);
const stone=new T.DodecahedronGeometry(.56);
const varnish=['#694838','#805438','#875d41','#9d734d'];
const pigment=['#b36a50','#ba7054','#ae664d','#ad654c','#b76e52','#b97053','#a9634a'];
const rock=['#877e67','#9b9076','#a29a82','#827e6c'];
const fract=(x:number)=>x-Math.floor(x);
const noise=(i:number)=>fract(Math.sin(i*71.27+2.47)*18009.177);
type Vec=[number,number,number];

function quad(a:Vec,b:Vec,c:Vec,d:Vec){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...d],3));
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return g;
}
const vlerp=(a:Vec,b:Vec,t:number)=>a.map((v,i)=>v+(b[i]-v)*t) as Vec;
function woodenSign(parent:T.Group,text:string,x:number,y:number,z:number,w:number){
 // Node-side geometry tests need no DOM; the actual browser adds the painted lettering.
 if(typeof document==='undefined')return;
 const c=document.createElement('canvas');c.width=512;c.height=120;
 const d=c.getContext('2d');if(!d)return;
 d.fillStyle='#78563b';d.fillRect(0,0,512,120);
 d.strokeStyle='#c2a27a';d.lineWidth=4;d.strokeRect(10,10,492,100);
 d.fillStyle='#fff0ce';d.textAlign='center';d.textBaseline='middle';d.font='700 38px Georgia';d.fillText(text,256,63,472);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const face=new T.Mesh(new T.PlaneGeometry(w,w*120/512),new T.MeshBasicMaterial({map,toneMapped:false}));
 face.name=text;face.position.set(x,y,z);parent.add(face);
}
export function mountVillagePlaza(scene:T.Scene,softStones=false,rockArt?:T.Texture,plazaArt=false){
 const boulders=softStones?batch(scene):undefined;
 const site=new T.Group();site.name='Alun-alun desa';scene.add(site);
 const house=new T.Group();house.name='Rumah kepala desa';house.position.set(HOME.x,0,HOME.z);scene.add(house);
 const plaza=batch(site,false),furniture=batch(site,true),wood=batch(house,true);
 const place=(x:number,y:number,z:number,w:number,h:number,d:number,col:string,yaw=0)=>wood.add(cube,x,y,z,w,h,d,yaw,col);
 const hit:HitBox[]=[],houseHit:HitBox[]=[];
 const solid=(x:number,y:number,z:number,hx:number,hy:number,hz:number)=>houseHit.push({x:HOME.x+x,y,z:HOME.z+z,hx,hy,hz,yaw:0});

 // A broad green commons; stone accents define the ring without closing entrances.
 for(let i=1;i<RING.length;i++){
  const [ax,az]=RING[i-1],[bx,bz]=RING[i],dx=bx-ax,dz=bz-az,n=Math.max(2,Math.ceil(Math.hypot(dx,dz)/.47)),yaw=Math.atan2(-dz,dx);
  for(let j=0;j<n;j++){
   const f=(j+.45)/n,x=ax+dx*f,z=az+dz*f;
   if(VILLAGE_ENTRIES.some(e=>Math.hypot(x-e.x,z-e.z)<e.r)||j%11===7)continue;
   const k=i*29+j,y=.033+.011*noise(k);
   (boulders??plaza).add(softStones?roundedIslandStone(k,true):stone,x,y,z,.37+.12*noise(k+1),.095,.22+.07*noise(k+2),yaw+.1*noise(k+3),rock[k%4]);
  }
 }
 for(const [x,z,yaw] of [[-2.55,-33.9,Math.PI/2],[-2.55,-28.4,Math.PI/2],[9.3,-36.55,0],[9.5,-26.1,Math.PI]] as const){
  furniture.add(cube,x,.48,z,1.55,.11,.43,yaw,'#9d734d');
  for(const t of [-.59,.59])furniture.add(cube,x+Math.cos(yaw)*t,.22,z-Math.sin(yaw)*t,.11,.45,.29,yaw,'#69513a');
  hit.push({x,y:.26,z,hx:.77,hy:.26,hz:.20,yaw});
 }
 for(const [x,z] of [[-3.78,-35.85],[-3.78,-26.1],[13.44,-36.6],[2.84,-24.38],[13.9,-32.07]]){
  furniture.add(post,x,1.03,z,.12,2.06,.12,0,varnish[0]);
  furniture.add(cube,x,1.96,z,.25,.31,.25,0,'#d7ad70');
  furniture.add(cube,x,2.145,z,.35,.07,.35,Math.PI*.25,'#73553d');
  hit.push({x,y:1.07,z,hx:.065,hy:1.07,hz:.065,yaw:0});
 }
 const fX=PLAZA.x,fZ=-38.45;
 plaza.add(cube,fX,.062,fZ,1.38,.13,1.30,0,'#a09577');
 furniture.add(post,fX,2.34,fZ,.092,4.54,.092,0,'#c2b5a0');
 const flag=new T.Group();flag.position.set(fX,0,fZ);site.add(flag);
 const flagParts=batch(flag,false);
 for(const [yy,color] of [[4.38,'#c15648'],[4.06,'#eee5d3']] as const){
  const g=quad([.05,yy-.16,0],[1.05,yy-.13,.10],[1.05,yy+.19,.1],[.05,yy+.16,0]);
  flagParts.add(g,0,0,0,1,1,1,0,color);g.dispose();
 }
 flagParts.flush('Bendera alun-alun');
 hit.push({x:fX,y:.065,z:fZ,hx:.69,hy:.065,hz:.65,yaw:0});
 furniture.add(cube,2.78,1.22,-24.01,1.65,.39,.10,0,'#795137');
 for(const x of [2.13,3.43])furniture.add(post,x,.63,-24.01,.09,1.26,.09,0,'#75543d');
 woodenSign(site,'ALUN-ALUN DESA',2.78,1.22,-23.953,1.57);
 // The headman's front yard and low garden boundaries are distinct from the public field.
 for(let j=0;j<14;j++)for(let i=0;i<5;i++){
  const k=i*14+j,x=COURT.x+(j-6.5)*.49,z=COURT.z+(i-2)*.45;
  plaza.add(cube,x,.013,z,.46,.027,.42,(noise(k)-.5)*.13,rock[k%4]);
 }
 for(const side of [-1,1]){
  const x=HOME.x+side*4.5;
  for(let i=0;i<10;i++){
   const z=HOME.z-2.8+i*.49;
   (boulders??furniture).add(softStones?roundedIslandStone(i+side,true):stone,x,.063,z,.36,.15,.42,noise(i+side)*.5,rock[(i+4+side)%4]);
   if(i%2===0)plaza.add(stone,x+side*.22,.24,z,.66,.48,.57,noise(i)*6.28,i%3?'#718650':'#8b9a58');
  }
 }
 const stoneMesh=boulders?.flush('Batu alun-alun Konsep Lama');
 if(stoneMesh&&rockArt)applyIslandRockArt(stoneMesh.material,rockArt,false,true);
 plaza.flush('Jalur batu dan pekarangan');
 furniture.flush('Bangku, lentera, dan penunjuk alun-alun');
 // 7.65 m limasan: masonry plinth, light plaster, dark timber, open shaded terrace.
 place(0,.17,-.36,7.65,.34,5.38,rock[0]);solid(0,.17,-.36,3.825,.17,2.69);
 place(0,1.49,-.62,7.08,2.31,4.40,'#dcc6a0');solid(0,1.49,-.62,3.54,1.155,2.2);
 place(0,.172,2.23,7.28,.342,1.60,'#a59778');solid(0,.171,2.23,3.64,.171,.8);
 place(0,.078,3.11,2.42,.153,.36,'#958a70');solid(0,.076,3.11,1.21,.076,.18);
 place(0,.119,2.93,2.42,.238,.26,'#a09275');solid(0,.119,2.93,1.21,.119,.13);
 for(const x of [-3.1,-1.82,1.82,3.1]){
  place(x,1.52,2.73,.145,2.35,.145,varnish[1]);
  place(x,.386,2.73,.22,.092,.22,varnish[2]);
  solid(x,1.52,2.73,.073,1.17,.073);
 }
 for(const z of [1.59,-2.83]){
  place(0,2.52,z,7.12,.13,.10,varnish[0]);
  place(0,.49,z,7.12,.17,.08,rock[1]);
 }
 place(0,1.40,1.61,1.25,2.00,.12,varnish[2]);
 for(const x of [-.30,.30])place(x,1.37,1.682,.49,1.79,.04,varnish[0]);
 for(const x of [-2.36,2.36]){
  place(x,1.56,1.62,1.16,1.17,.10,varnish[3]);
  for(const side of [-1,1]){
   const xx=x+side*.27;place(xx,1.56,1.69,.50,1.03,.06,'#5f7162');
   for(let i=0;i<5;i++)place(xx,1.13+i*.207,1.733,.41,.043,.027,'#7d8771');
  }
 }
 for(const side of [-1,1])for(const z of [-1.7,.35]){
  const x=side*3.56;
  place(x,1.59,z,.082,.88,.76,varnish[2]);
  place(x+side*.052,1.61,z,.041,.71,.62,'#687760');
 }
 place(0,2.63,2.73,7.77,.16,.15,varnish[0]);
 place(0,2.36,1.665,2.16,.32,.073,varnish[1]);
 woodenSign(house,'RUMAH KEPALA DESA',0,2.36,1.711,2.09);
 // Hipped clay roof with directional tile courses and a centered ridge; includes the porch.
 const A:Vec=[-4.04,2.72,-3.26],B:Vec=[4.04,2.72,-3.26],C:Vec=[4.04,2.72,3.40],D:Vec=[-4.04,2.72,3.40];
 const L:Vec=[-2.38,4.26,.08],R:Vec=[2.38,4.26,.08];
 for(const [f,[a,b,c,d,cols]] of ([[A,B,R,L,16],[C,D,L,R,16],[B,C,R,R,12],[D,A,L,L,12]] as const).entries()){
  const point=(u:number,t:number)=>vlerp(vlerp(a,b,u),vlerp(d,c,u),t);
  if(plazaArt){const under=quad(a,b,c,d);wood.add(under,0,-.012,0,1,1,1,0,'#a36346');under.dispose();}
  for(let row=0;row<10;row++)for(let j=0;j<cols;j++){
   const t=row/10,t1=Math.min(.995,(row+1)/10+.008),u=j/cols,u1=(j+1)/cols,k=f*211+row*19+j;
   const pts=[point(u,t),point(u1,t),point(u1,t1),point(u,t1)] as [Vec,Vec,Vec,Vec];
   pts[0][1]-=.015;pts[1][1]-=.015;
   const tile=plazaArt?curvedPlazaTile(point,u+.003,u1-.003,t,t1,.067):quad(...pts);wood.add(tile,0,noise(k)*.014,0,1,1,1,0,pigment[Math.floor(noise(k+75.6)*pigment.length)]);tile.dispose();
  }
 }
 if(plazaArt){
  const cap=new T.CylinderGeometry(.094,.103,1,7).rotateZ(Math.PI/2);
  for(let i=0;i<19;i++)wood.add(cap,-2.36+i*.262,4.303,.08,.284,1,1,0,pigment[(i+1)%pigment.length]);
  cap.dispose();
 }else place(0,4.27,.08,4.92,.13,.18,pigment[6]);
 for(const z of [-3.24,3.38])place(0,2.697,z,8.12,.098,.14,'#8f503b');
 for(const x of [-4.02,4.02])place(x,2.697,.065,.14,.098,6.68,'#8f503b');
 wood.flush('Rumah limasan dengan teras, genteng, dan jendela kayu');
 return {site,house,hit,houseHit};
}
