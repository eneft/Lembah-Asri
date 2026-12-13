import * as T from 'three';
import {batch,type HitBox} from './duplicateConceptDressing.ts';
import {ISLAND_COAST,ISLAND_DOCK,ISLAND_HILL,ISLAND_RICE,ISLAND_ZONES,hillHeight,islandLandContains} from './duplicateIslandLayout.ts';

const hex=(c:string)=>new T.Color(c);
const noise=(i:number)=>{const a=Math.sin(i*73.79+2.15)*13817.673;return a-Math.floor(a);};
const box=new T.BoxGeometry(1,1,1);
const post=new T.CylinderGeometry(.46,.52,1,6);
const stone=new T.DodecahedronGeometry(.60);
const leaf=new T.IcosahedronGeometry(.57,0);
const planks=['#9f734b','#b08a57','#ac7b4e','#b99563','#886540'];
const rockColors=['#8c9082','#7e897d','#a19b81','#757c71','#a4a294'];
const greens=['#597c34','#6d8f39','#7a973f','#87a044','#9da748'];

export function islandSurfaceGeometry(){
 const shape=new T.Shape(ISLAND_COAST.map(([x,z])=>new T.Vector2(x,-z)));
 return new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
}
export function islandHillGeometry(){
 const g=new T.PlaneGeometry(26.5,35.2,111,146).rotateX(-Math.PI/2).translate(-18.45,0,-17.95);
 const p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,islandLandContains(x,z)?hillHeight(x,z)+.006:-.61);}
 g.computeVertexNormals();return g;
}
export function riceFootpathGeometry(){
 const verts:number[]=[],faces:number[]=[];
 for(let i=0;i<=32;i++){
  const z=-10.5-i*.49;
  const x=18.70+Math.sin(i*.22)*.23;
  const y=Math.min(1.59,Math.max(0,(i-1)*.052));
  verts.push(x-.74,y,z,x+.74,y,z);
  if(i){const a=i*2-2;faces.push(a,a+1,a+2,a+1,a+3,a+2);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals();return g;
}
function colorLand(g:T.BufferGeometry,kind:'land'|'hill'){
 const p=g.attributes.position,arr:number[]=[];
 const base=hex(kind==='hill'?'#829952':'#8caa58'),low=hex('#667d44'),high=hex('#a9a45b'),c=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  const v=Math.sin(x*.18+Math.cos(z*.22))+Math.cos(z*.27-x*.13);
  c.copy(base).lerp(v>0?high:low,Math.abs(v)*.17).multiplyScalar(1-Math.min(.095,y*.015));
  arr.push(c.r,c.g,c.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(arr,3));
}
export function mountIsland(scene:T.Scene,texture?:T.Texture){
 const hit:HitBox[]=[];
 const colliders=[islandSurfaceGeometry(),islandHillGeometry(),riceFootpathGeometry()];
 const staticMesh=batch(scene),details=batch(scene,false);
 // Coast meets lagoon: sand on the bay and stacked volcanic rocks on steeper edges.
 const sea=new T.Mesh(new T.PlaneGeometry(330,330).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#438e90',roughness:.65,metalness:.035}));
 sea.name='Laut sekitar pulau';sea.position.y=-.58;scene.add(sea);
 const edgeMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide});
 const edgePts:number[]=[],edgeColors:number[]=[],edgeIdx:number[]=[];
 const normals=ISLAND_COAST.map(([x,z],j)=>{
  const n=ISLAND_COAST.length,[a,b]=ISLAND_COAST[(j+n-1)%n],[c,d]=ISLAND_COAST[(j+1)%n];
  const dx=c-a,dz=d-b,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
  const dir=islandLandContains(x+nx*.15,z+nz*.15)?1:-1;return [nx*dir,nz*dir];
 });
 for(let j=0;j<ISLAND_COAST.length;j++){
  const [ax,az]=ISLAND_COAST[j],[bx,bz]=ISLAND_COAST[(j+1)%ISLAND_COAST.length];
  const dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz),cx=(ax+bx)*.5,cz=(az+bz)*.5;
  const nx=-dz/l,nz=dx/l,dir=islandLandContains(cx+nx*.15,cz+nz*.15)?1:-1;
  const ux=nx*dir,uz=nz*dir;const aa=normals[j],bb=normals[(j+1)%normals.length];
  if((az===2.5&&bz===2.5)||(az===8.5&&bz===8.5)||(cx>-25&&cx< -17&&cz>-1&&cz<8.5)||(cx>24&&cz>=1.60&&cz<10))continue;
  const beach=(cz>19&&cx>15)||(cz>29&&cx>-4&&cx<17);
  const count=Math.max(2,Math.ceil(l/.53)),first=edgePts.length/3;
  for(let k=0;k<=count;k++){
   const t=k/count,x=ax+dx*t,z=az+dz*t,seed=j*31+k,v=noise(seed);
   const sandy=(z>20&&x>16)||(z>29&&x>-5&&x<18);
   const grass='#8eaa5f',wet='#77a79d';
   const rows=sandy?[[1.6,.008,grass],[.10,.006,'#d7bd8e'],[-.59,-.407,'#c1ab83'],[-1.67,-.543,wet]]:[[.63,.008,grass],[0,-.012,'#9a9d81'],[-.35,-.46,'#789489'],[-1.67,-.548,wet]];
   for(const [s,y,c] of rows as [number,number,string][]){
    edgePts.push(x+(aa[0]+(bb[0]-aa[0])*t)*s,y,z+(aa[1]+(bb[1]-aa[1])*t)*s);const col=hex(c).multiplyScalar(.98+.04*Math.sin(x*1.2+z*.6));edgeColors.push(col.r,col.g,col.b);
   }
   if(k>0)for(let q=0;q<3;q++){const a=first+(k-1)*4+q,b=a+4;edgeIdx.push(a,b,a+1,a+1,b,b+1);}
   if(!beach&&k<count&&(k%2===0||v>.76))details.add(stone,x-ux*.16,-.17+(v-.5)*.25,z-uz*.16,.58+v*.56,.45+v*.59,.53+v*.39,v*6.28,rockColors[seed%5],v*.55);
   if(k%3===1)details.add(leaf,x-ux*(beach?1.48:.94),-.555,z-uz*(beach?1.48:.94),.50+v*.89,.01,.14,z*Math.PI*.2,'#c4daca');
  }
 }
 const eg=new T.BufferGeometry();eg.setAttribute('position',new T.Float32BufferAttribute(edgePts,3));eg.setAttribute('color',new T.Float32BufferAttribute(edgeColors,3));eg.setIndex(edgeIdx);eg.computeVertexNormals();
 const coastMesh=new T.Mesh(eg,edgeMat);coastMesh.name='Pesisir berpasir dan berbatu';coastMesh.receiveShadow=true;scene.add(coastMesh);

 for(let i=0;i<colliders.length;i++){
  const g=colliders[i].clone(),p=g.attributes.position;
  if(i===0)g.translate(0,-.019,0);
  if(i===2)g.translate(0,.009,0);
  if(i<2){
   colorLand(g,i===0?'land':'hill');
   const uv=g.getAttribute('uv');if(texture&&uv)for(let j=0;j<p.count;j++)uv.setXY(j,p.getX(j)/4.8,p.getZ(j)/4.8);
  }
  const mat=new T.MeshStandardMaterial({color:i===2?'#a9925a':'#ffffff',vertexColors:i<2,roughness:1,map:i<2?texture??null:null});
  if(mat.map){
   mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace('diffuseColor *= sampledDiffuseColor;','diffuseColor *= vec4(mix(vec3(1.0), sampledDiffuseColor.rgb, 0.20), sampledDiffuseColor.a);'));};
   mat.customProgramCacheKey=()=> 'island-painted-land-v1';
  }
  const m=new T.Mesh(g,mat);
  m.name=['Daratan pulau','Bukit hutan yang dapat didaki','Pematang naik ke sawah'][i];
  m.receiveShadow=true;scene.add(m);
 }
 // Docks are scenery and walkable platforms; no new boating system.
 const {x,shoreZ,endZ}=ISLAND_DOCK;
 const len=endZ-shoreZ+.38,start=shoreZ-.38;
 for(let z=start;z<endZ;z+=.245)staticMesh.add(box,x,.175,z,2.4,.14,.234,0,planks[Math.round(z*100)%5]);
 hit.push({x,y:.172,z:(start+endZ)/2,hx:1.18,hy:.072,hz:len/2,yaw:0});
 for(const sx of [-1,1])for(const z of [shoreZ+.35,shoreZ+2.2,shoreZ+4.6,endZ-.17]){
  const X=x+sx*1.135;staticMesh.add(post,X,-.096,z,.20,1.13,.20,0,'#84603e');
  for(let k=0;k<3;k++)details.add(post,X,.385+k*.041,z,.224,.022,.224,0,'#caab74');
 }
 for(const sx of [-1,1])staticMesh.add(box,x+sx*.91,-.035,(start+endZ)*.5,.15,.21,len,0,'#745333');
 for(const [X,Z,yaw,red] of [[10.35,36.25,.13,true],[25.85,22,1.04,false]] as const){
  const y=red?-.49:.08;
  const hull=new T.Group();hull.position.set(X,y,Z);hull.rotation.y=yaw;hull.name='Perahu nelayan';scene.add(hull);
  const boat=batch(hull);
  for(let i=0;i<12;i++){
   const a=i/11,z=(a-.5)*3.3,w=.74*Math.sin(Math.PI*(.06+.88*a));
   for(const s of [-1,1]){
    boat.add(box,s*w*.48,.055,z,.105,.255,.306,0,red?'#a15b3b':'#986641',s*.31);
    boat.add(box,s*w*.44,.188,z,.071,.052,.31,0,'#e0ba77');
   }
   boat.add(box,0,-.035,z,w*.87,.09,.30,0,'#815638');
  }
  for(const z of [-.77,.01,.74])boat.add(box,0,.125,z,.58,.07,.18,0,'#c69558');
  if(red)for(const s of [-1,1]){
   boat.add(box,s*.93,-.03,0,.112,.112,2.38,0,'#b59056');
   for(const z of [-.67,.67])boat.add(box,s*.51,.045,z,.90,.08,.09,0,'#9e7449');
  }
  boat.flush('Badan dan cadik perahu');
 }
 // Terraced rice paddies, articulated grass bunds and unhurried rows of seedlings.
 for(let k=0;k<ISLAND_RICE.count;k++){
  const X=ISLAND_RICE.x+Math.sin(k*.85)*.62,Z=-12.8-k*2.7;
  const h=.30+k*.29,W=7.2-k*.18,D=2.61;
  staticMesh.add(box,X,h*.5,Z,W,h,D,0,['#8a8451','#938850','#807a49'][k%3]);
  details.add(box,X,h+.016,Z,W-.42,.035,D-.42,0,['#86a169','#899b5c','#82965b'][k%3]);
  for(const s of [-1,1]){
   details.add(box,X+s*(W*.5-.12),h+.048,Z,.22,.115,D,0,'#728c4b');
   details.add(box,X,h+.051,Z+s*(D*.5-.12),W-.32,.117,.22,0,'#79934c');
  }
  hit.push({x:X,y:h/2,z:Z,hx:W/2,hy:h/2,hz:D/2,yaw:0});
  for(let row=0;row<4;row++)for(let col=0;col<15-k;col++){
   const j=col+k*62+row*15,px=X-W*.43+col*.43+(noise(j)-.5)*.072,pz=Z-.839+row*.54+(noise(j+40)-.5)*.08;
   for(let b=0;b<3;b++)details.add(leaf,px+(b-1)*.041,h+.13+noise(j+b)*.068,pz,.074,.26,.045,b*2+j*.14,greens[(j+b)%5],(b-1)*.28);
  }
 }
 // Open-sided wooden lookout, placed just off the traversable hilltop.
 const hx=ISLAND_HILL.x+.95,hz=ISLAND_HILL.z-.73,hy=hillHeight(hx,hz);
 staticMesh.add(box,hx,hy+.1,hz,3.05,.20,2.8,0,'#9c734e');
 hit.push({x:hx,y:hy+.1,z:hz,hx:1.525,hy:.10,hz:1.4,yaw:0});
 const approachX=hx+2.78,deckX=hx+1.51,approachZ=hz+.65;
 const slope=new T.BufferGeometry();
 const foot=hillHeight(approachX,approachZ)+.011;
 slope.setAttribute('position',new T.Float32BufferAttribute([
  approachX,foot,approachZ+.65,deckX,hy+.204,approachZ+.65,
  approachX,foot,approachZ-.65,deckX,hy+.204,approachZ-.65,
 ],3));slope.setIndex([0,2,1,1,2,3]);slope.computeVertexNormals();
 colliders.push(slope);
 const ramp=new T.Mesh(slope.clone(),new T.MeshStandardMaterial({color:'#a78b5a',roughness:.99,side:T.DoubleSide}));
 ramp.name='Pijakan masuk saung';ramp.receiveShadow=true;scene.add(ramp);
 
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=hx+sx*1.33,z=hz+sz*1.18,base=Math.min(hy,hillHeight(x,z))-.10,top=hy+2.26;
  staticMesh.add(post,x,(top+base)/2,z,.158,top-base,.159,0,'#87613e');
 }
 const roof=new T.CylinderGeometry(.09,.71,.95,4);roof.rotateY(Math.PI/4);
 staticMesh.add(roof,hx,hy+2.63,hz,3.6,1.02,3.4,0,'#a8553c');roof.dispose();
 staticMesh.add(box,hx-1.05,hy+.50,hz, .56,.12,1.6,0,'#ae8654');
 for(const zone of ISLAND_ZONES){
  // Small posts at new areas only; don't obstruct the central access lane.
  if(zone.id!==1&&zone.id!==5&&zone.id!==6)continue;
  const px=zone.x-1.32,pz=zone.z+(.25),Y=zone.id===6?hillHeight(px,pz):zone.id===5?1.12:.23;
  details.add(post,px,Y+.45,pz,.094,.90,.094,0,'#826342');
  details.add(box,px,Y+.77,pz,.43,.24,.06,0,'#b89259');
 }
 staticMesh.flush('Dermaga, teras sawah, dan saung bukit');
 details.flush('Batu pantai, padi, dan perabot pulau');
 return {hit,colliders};
}
