import * as T from 'three';
import {batch,type HitBox} from './duplicateConceptDressing.ts';
import {FISHING_VILLAGE,islandLandContains} from './duplicateIslandLayout.ts';

const box=new T.BoxGeometry(1,1,1),post=new T.CylinderGeometry(.45,.53,1,7);
const nut=new T.IcosahedronGeometry(.52,1);
const wood=['#956642','#a6784e','#906144','#b1865c','#9c754e'];
const timber=['#725139','#674b34','#836044'];
const tiles=['#a96446','#9b5a41','#b57550','#aa6244'];
export const FISHING_HOUSES=[
 {x:-34.75,z:39.80,yaw:.15,s:1.05,trim:'#73827b'},
 {x:-22.50,z:39.85,yaw:-.26,s:.95,trim:'#7b9293'},
 {x:-37.65,z:42.52,yaw:-.57,s:.89,trim:'#a29770'},
 {x:-24.63,z:43.18,yaw:.27,s:.98,trim:'#978069'},
] as const;
export const FISHING_PALMS=[
 [-18.9,38.6,5.5],[-20.3,36.9,6.1],[-25.7,34.5,6.9],[-27.9,34.8,5.4],
 [-32.8,35,7.2],[-35.5,36.65,5.84],[-39.85,36.6,6.3],[-41.65,40.6,5.5],
 [-39.8,44,6.85],[-38.72,45,5.35],[-33.73,46.35,6.2],[-28.08,47.1,5.6],
 [-22.1,47.64,7],[-20.3,45.02,5.45],[-17.82,46.58,6.95],[-15.55,43.2,5.5],
 [-10.82,41.2,5.38],[-19.8,42.15,6.1],
] as const;
const noise=(i:number)=>{const n=Math.sin(i*81.17+2.31)*19871.7;return n-Math.floor(n);};

function fishingHouse(parent:T.Object3D,h:typeof FISHING_HOUSES[number],i:number){
 const g=new T.Group();g.position.set(h.x,0,h.z);g.rotation.y=h.yaw;g.scale.setScalar(h.s);parent.add(g);
 const model=batch(g),put=(x:number,y:number,z:number,w:number,b:number,d:number,c:string,az=0)=>
  model.add(box,x,y,z,w,b,d,0,c,az);
 const w=3.43+(i%2)*.24,depth=2.68+(i%3)*.17,deck=.50+(i%2)*.08;
 for(const x of [-w*.42,w*.42])for(const z of [-depth*.42,depth*.42]){
  model.add(post,x,deck*.42,z,.21,deck*1.03,.22,0,timber[i%3]);
  put(x,.035,z,.32,.08,.35,'#8f8f7b');
 }
 put(0,deck,-.03,w,.18,depth,'#855c3c');
 put(0,deck+.025,depth*.56,w+.10,.12,.76,timber[i%3]);
 for(let k=0;k<14;k++)put((k-6.5)*w/14,deck+.090,depth*.56,w/14-.004,.028,.74,wood[(i+k)%5]);
 for(let k=0;k<3;k++)put(0,(k+1)*deck*.27,depth*.81+(2-k)*.20,1.13,deck*.25,.23,wood[(i+k)%5]);
 for(let k=0;k<10;k++){
  const y=deck+.185+k*.169;
  put(0,y,-depth*.50,w,.163,.10,wood[(k+2*i)%5]);
  for(const side of [-1,1]){
   put(side*w*.49,y,-.02,.10,.163,depth,wood[(k+i+(side+1))%5]);
   if(k<3||k>7)put(side*w*.34,y,depth*.50,w*.33,.162,.1,wood[(k+i)%5]);
  }
 }
 put(0,deck+.855,depth*.5,.63,1.18,.11,timber[i%3]);
 for(const sign of [-1,1]){
  put(sign*w*.31,deck+1.16,depth*.512,.71,.57,.13,'#4c4938');
  put(sign*w*.31,deck+1.16,depth*.538,.61,.49,.10,h.trim);
  put(sign*w*.31-.12,deck+1.16,depth*.604,.018,.47,.024,timber[i%3]);
  put(sign*w*.31+.12,deck+1.16,depth*.604,.018,.47,.024,timber[i%3]);
 }
 for(const side of [-1,1]){
  put(side*(w*.5-.032),deck+.94,depth*.52,.10,1.72,.13,timber[i%3]);
  const pitch=.48+i*.035,span=w*.62,roofY=deck+1.76+Math.sin(pitch)*span*.49;
  put(side*Math.cos(pitch)*span/2,roofY,0,span,.12,depth+.52,tiles[i],-side*pitch);
  for(let k=1;k<7;k++){
   const q=k/7*span;
   put(side*Math.cos(pitch)*q,roofY+Math.sin(pitch)*(span/2-q)+.074,0,.032,.034,depth+.51,tiles[(i+k)%4],-side*pitch);
  }
  const gableHeight=Math.tan(pitch)*w/2;
  for(let k=0;k<10;k++){
   const height= k*gableHeight/10,ww=Math.max(.09,w*(1-k/10));
   put(0,deck+1.79+height,side*depth*.48,ww,gableHeight/10+.008,.08,k%3===0?wood[i]:wood[(i+1)%5]);
  }
 }
 put(0,deck+1.79+w*.62*Math.sin(.48+i*.035),0,.16,.11,depth+.55,tiles[(i+2)%4]);
 // Raised wall footprint: keep the path and porch approach clear.
 model.flush('Rumah panggung nelayan '+(i+1));
 const hit:HitBox={x:h.x,z:h.z,y:(deck+.89)*h.s,hx:(w*.52)*h.s,hy:1.03*h.s,hz:(depth*.53)*h.s,yaw:h.yaw};
 return {visual:g,hit};
}

function mountPalms(g:T.Group,hit:HitBox[]){
 const trunks=batch(g),p:number[]=[],colors:number[]=[];
 const tint=['#658a42','#52763b','#8d9c4d','#758e43','#466d3b'];
 const along=new T.Vector3(),k=new T.Vector3(),q=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
 const ring=(x:number,z:number,y:number,height:number,lean:number,az:number)=>
  k.set(x+Math.cos(az)*lean*(y/height)**2,y,z+Math.sin(az)*lean*(y/height)**2);
 const triangle=(A:T.Vector3,B:T.Vector3,C:T.Vector3,c:T.Color)=>{
  p.push(...A.toArray(),...B.toArray(),...C.toArray());
  colors.push(c.r,c.g,c.b,c.r*.94,c.g*.94,c.b*.94,c.r*.83,c.g*.83,c.b*.83);
 };
 for(const [i,[x,z,h]] of FISHING_PALMS.entries()){
  if(!islandLandContains(x,z))continue;
  const az=noise(i+86)*Math.PI*2,lean=.55+noise(i+7)*.7;
  for(let j=0;j<15;j++){
   const bottom=h*j/15,top=h*(j+1)/15;
   a.copy(ring(x,z,bottom,h,lean,az));b.copy(ring(x,z,top,h,lean,az));
   const center=a.clone().lerp(b,.5),d=b.clone().sub(a);
   trunks.add(post,center.x,center.y-.02,center.z,.28-j*.0065,d.length()+.035,.28-j*.0065,0,j%3===0?'#92856d':'#81765f',-Math.atan2(d.x,d.y),Math.atan2(d.z,d.y));
  }
  const crown=ring(x,z,h,h,lean,az).clone();
  hit.push({x,z,y:.85,hx:.16,hy:.85,hz:.16,yaw:0});
  for(let j=0;j<4;j++){
   const phase=j*Math.PI*.5;
   trunks.add(nut,crown.x+.16*Math.cos(phase),h-.24+(j%2)*.09,crown.z+.16*Math.sin(phase),.24,.29,.23,j,'#776741');
  }
  for(let j=0;j<9;j++){
   const yaw=az+j*2.39996,dx=Math.cos(yaw),dz=Math.sin(yaw);
   const reach=(1.82+noise(i*17+j)*.97)*(h/6.3)**.53;
   const rise=.59+noise(i*11+j)*.91,droop=.64+noise(i*23+j)*.89;
   const c=new T.Color(tint[(i+j)%tint.length]);
   const point=(u:number,offset:number,out:T.Vector3)=>out.set(crown.x+dx*u*reach-dz*offset,crown.y+Math.sin(Math.PI*u)*rise-u*u*droop,crown.z+dz*u*reach+dx*offset);
   for(let n=0;n<12;n++){
    const u=n/12,v=(n+1)/12;
    point(u,.035,along);point(u,-.035,a);point(v,0,b);
    triangle(along,b,a,c);
   }
   for(let n=2;n<12;n++){
    const u=n/13,w=.37*Math.sin(Math.PI*u)*(.75+.32*noise(n+i+j));
    for(const side of [-1,1]){
     point(u,0,a);point(u+.102,w*side,b);b.y-=.06;
     point(u+.070,0,q);triangle(a,b,q,c);
    }
   }
  }
 }
 trunks.flush('Batang kelapa melengkung dan buah kelapa');
 const gLeaves=new T.BufferGeometry();
 gLeaves.setAttribute('position',new T.Float32BufferAttribute(p,3));gLeaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));gLeaves.computeVertexNormals();
 const leaves=new T.Mesh(gLeaves,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.95}));
 leaves.castShadow=true;leaves.receiveShadow=true;leaves.name='Daun kelapa kampung pesisir';g.add(leaves);
}

export function mountFishingVillage(scene:T.Scene){
 const g=new T.Group();g.name='Kampung Nelayan Pesisir Barat';scene.add(g);
 const houses=FISHING_HOUSES.map((h,i)=>fishingHouse(g,h,i));
 const hit=houses.map(h=>h.hit);
 const objects=batch(g),{x,shoreZ,endZ}=FISHING_VILLAGE;
 const start=shoreZ-.83,deck=.22;
 for(let z=start;z<endZ;z+=.225)
  objects.add(box,x,deck-.072,z+.112,2.43,.144,.219,0,wood[Math.round(z*100)%5]);
 hit.push({x,z:(start+endZ)/2,y:deck-.075,hx:1.205,hy:.075,hz:(endZ-start)/2,yaw:0});
 for(const side of [-1,1])for(const z of [shoreZ-.39,shoreZ+1.61,shoreZ+3.78,endZ-.25]){
  objects.add(post,x+side*1.12,-.125,z,.22,1.26,.23,0,timber[1]);
  objects.add(post,x+side*1.12,.43,z,.245,.086,.245,0,'#b99560');
 }
 // Fish-drying tables and net racks mark the working part of the hamlet.
 const racks=[[-27.1,43.51],[-33.4,43.48]] as const;
 const lineP:number[]=[];
 for(const [rx,rz] of racks){
  for(const e of [-1,1])objects.add(post,rx+e*.82,.63,rz,.12,1.32,.12,0,timber[0]);
  objects.add(box,rx,1.22,rz,1.82,.095,.11,0,wood[2]);
  for(let i=0;i<=12;i++){const dx=(i-6)*.123;lineP.push(rx+dx,1.18,rz+.02,rx+dx,.48+.17*(dx/.83)**2,rz+.09);}
  for(let i=0;i<6;i++){const yy=.52+i*.12;lineP.push(rx-.74,yy+.08,rz+.08,rx,yy,rz+.095,rx,yy,rz+.095,rx+.74,yy+.08,rz+.08);}
  hit.push({x:rx,z:rz,y:.58,hx:.91,hy:.59,hz:.12,yaw:0});
 }
 const net=new T.BufferGeometry();net.setAttribute('position',new T.Float32BufferAttribute(lineP,3));
 const netMesh=new T.LineSegments(net,new T.LineBasicMaterial({color:'#93906f'}));netMesh.name='Jaring jemur';g.add(netMesh);
 for(const [rx,rz] of [[-27.18,44.17],[-33.4,42.75],[-31.98,46.45]]){
  for(const dx of [-.47,.47])for(const dz of [-.22,.22])objects.add(post,rx+dx,.26,rz+dz,.10,.53,.10,0,timber[2]);
  for(let k=0;k<5;k++)objects.add(box,rx,.55,rz+(k-2)*.115,1.17,.052,.103,0,wood[k]);
  for(let k=0;k<8;k++)objects.add(nut,rx+(k%4-1.5)*.23,.59,rz+(k<4?-.12:.13),.17,.04,.078,k*.68,k%2?'#c0c2ae':'#8f9d90');
  hit.push({x:rx,z:rz,y:.28,hx:.585,hy:.29,hz:.30,yaw:0});
 }
 objects.flush('Dermaga kampung dan alat nelayan');
 const afloat:((time:number)=>void)[]=[];
 const ropeMat=new T.LineBasicMaterial({color:'#846e4d'});
 for(const [i,[bx,bz,yaw]] of [[-27.3,51.22,-.57],[-34,50.9,.47]].entries()){
  const hull=new T.Group();hull.position.set(bx,-.49,bz);hull.rotation.y=yaw;hull.name='Perahu cadik kampung '+(i+1);g.add(hull);
  const boat=batch(hull);
  for(let j=0;j<11;j++){
   const t=j/10,z=(t-.5)*3.2,w=.78*Math.sin(Math.PI*(.06+.88*t));
   boat.add(box,0,.008,z,w,.08,.314,0,timber[0]);
   for(const s of [-1,1]){
    boat.add(box,s*w*.45,.138,z,.087,.26,.312,0,i?'#778b80':'#a46349',s*.25);
    boat.add(box,s*w*.48,.276,z,.079,.028,.31,0,'#e2c487');
   }
  }
  for(const s of [-1,1]){
   boat.add(box,s*.89,.008,0,.10,.083,2.62,0,'#ac8c5c');
   for(const z of [-.69,.66])boat.add(box,s*.43,.21,z,.91,.06,.09,0,'#b19a6d',s*-.18);
  }
  boat.flush('Lambung kayu dan cadik');
  hull.traverse(o=>{o.castShadow=false;});
  const anchor=new T.Vector3(x+(i===0?1:-1)*1.12,.365,shoreZ+3.78);
  const bow=new T.Vector3(),rotation=new T.Euler(0,yaw,0,'YXZ');
  const curve=new T.BufferGeometry(),samples=new T.BufferAttribute(new Float32Array(27),3).setUsage(T.DynamicDrawUsage);
  curve.setAttribute('position',samples);
  const rope=new T.Line(curve,ropeMat);rope.frustumCulled=false;rope.name='Tali tambat perahu '+(i+1);g.add(rope);
  afloat.push(time=>{
   const phase=time*1.32+i*2.5;
   hull.position.y=-.49+Math.sin(phase)*.046;
   rotation.x=Math.sin(phase*.92+.3)*.027;
   rotation.z=Math.cos(phase*.94)*.037;
   hull.rotation.copy(rotation);
   bow.set(0,.268,1.48).applyEuler(rotation).add(hull.position);
   for(let k=0;k<9;k++){
    const u=k/8;
    samples.setXYZ(k,T.MathUtils.lerp(anchor.x,bow.x,u),T.MathUtils.lerp(anchor.y,bow.y,u)-.18*4*u*(1-u),T.MathUtils.lerp(anchor.z,bow.z,u));
   }
   samples.needsUpdate=true;
  });
 }
 mountPalms(g,hit);
 const tick=(time:number)=>{for(const animate of afloat)animate(time);};
 tick(0);
 return {hit,tick,houses};
}
