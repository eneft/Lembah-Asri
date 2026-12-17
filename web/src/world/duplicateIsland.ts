import {usesNaturalVillageBank} from './duplicateConceptLayout.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import {mountVillageClinic} from './duplicateIslandClinic.ts';
import {mountVillagePlaza} from './duplicateIslandPlaza.ts';
import {makeIslandSurfaceMaterial,type IslandGroundTiles} from './duplicateIslandSurfaceArt.ts';
import * as T from 'three';
import {mountFishingVillage} from './duplicateFishingVillage.ts';
import {lakeRadius} from './duplicateIslandLake.ts';
import {batch,type HitBox} from './duplicateConceptDressing.ts';
import {fishingBeach,ISLAND_COAST,ISLAND_DOCK,ISLAND_HILL,ISLAND_NORTH_RAMP,ISLAND_RICE,riceLaneSection,hillHeight,islandLandContains} from './duplicateIslandLayout.ts';

const hex=(c:string)=>new T.Color(c);
const noise=(i:number)=>{const a=Math.sin(i*73.79+2.15)*13817.673;return a-Math.floor(a);};
const box=new T.BoxGeometry(1,1,1);
const post=new T.CylinderGeometry(.46,.52,1,6);
const stone=new T.DodecahedronGeometry(.60);
const leaf=new T.IcosahedronGeometry(.57,0);
const planks=['#9f734b','#b08a57','#ac7b4e','#b99563','#886540'];
const dampCoastColors=['#757d78','#687475','#848078','#606c6c','#8d8980'];
const rockColors=['#8c9082','#7e897d','#a19b81','#757c71','#a4a294'];
const greens=['#597c34','#6d8f39','#7a973f','#87a044','#9da748'];

export function islandSurfaceGeometry(){
 const shape=new T.Shape(ISLAND_COAST.map(([x,z])=>new T.Vector2(x,-z)));
 return new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
}
const hillXs=[...Array.from({length:17},(_,i)=>-66.97+i*.55),...Array.from({length:48},(_,i)=>-57.62+i*.55),...Array.from({length:112},(_,i)=>-31.70+26.5*i/111)];
const hillZs=[...Array.from({length:16},(_,i)=>-76.25+i*.55),...Array.from({length:58},(_,i)=>-67.45+i*.55),...Array.from({length:147},(_,i)=>-35.55+35.2*i/146)];
export function sampleIslandHill(geometry:T.BufferGeometry){
 const p=geometry.getAttribute('position'),width=hillXs.length;
 const locate=(arr:number[],v:number)=>{
  let lo=0,hi=arr.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(arr[mid]>v)hi=mid;else lo=mid;}
  return lo;
 };
 return (x:number,z:number)=>{
  if(x<hillXs[0]||x>hillXs[width-1]||z<hillZs[0]||z>hillZs[hillZs.length-1])return Math.max(0,hillHeight(x,z));
  const i=locate(hillXs,x),j=locate(hillZs,z),k=j*width+i;
  const u=(x-hillXs[i])/(hillXs[i+1]-hillXs[i]),v=(z-hillZs[j])/(hillZs[j+1]-hillZs[j]);
  const tl=p.getY(k),tr=p.getY(k+1),bl=p.getY(k+width),br=p.getY(k+width+1);
  // The mesh uses the bottom-left to top-right diagonal in every cell.
  return Math.max(0,u+v<=1?tl+(tr-tl)*u+(bl-tl)*v:br+(bl-br)*(1-u)+(tr-br)*(1-v));
 };
}
export function islandHillGeometry(){
 // Preserve the original sampling grid at the waterfall and existing path.
 // Further west/north the wider land uses coarser, stitched columns and rows.
 const xs=hillXs,zs=hillZs;
 // Keep the boundary samples that precede the original grid in ascending order.
 const pos:number[]=[],uv:number[]=[],idx:number[]=[];
 for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
  const x=xs[i],z=zs[j],k=j*xs.length+i;
  pos.push(x,islandLandContains(x,z)?hillHeight(x,z)+.006:-.61,z);uv.push(x/4.8,z/4.8);
  if(i&&j)idx.push(k-xs.length-1,k-1,k-xs.length,k-xs.length,k-1,k);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();return g;
}
export function riceFootpathGeometry(){
 const verts:number[]=[],faces:number[]=[];
 for(let i=0;i<=32;i++){
  const z=-10.5-i*.49;
  const {x,y}=riceLaneSection(z);
  verts.push(x-.74,y,z,x+.74,y,z);
  if(i){const a=i*2-2;faces.push(a,a+1,a+2,a+1,a+3,a+2);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);g.computeVertexNormals();return g;
}
export function northRiceRampGeometry(){
 const {x,z,halfWidth}=ISLAND_NORTH_RAMP;
 const positions:number[]=[],indices:number[]=[],n=16;
 for(let i=0;i<=n;i++){
  const u=i/n;
  for(const side of [-1,1]){
   const zSide=z+side*halfWidth,top=riceLaneSection(zSide);
   const X=x+(top.x-.37-x)*u;
   positions.push(X,top.y*u,zSide);
  }
  if(i){const a=(i-1)*2,b=a+2;indices.push(a,a+1,b,b,a+1,b+1);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();
 return g;
}
function northRampSides(top:T.BufferGeometry){
 const v=top.attributes.position,p:number[]=[],idx:number[]=[];
 for(let side=0;side<2;side++)for(let i=side;i<v.count;i+=2){
  const x=v.getX(i),z=v.getZ(i),y=v.getY(i),o=p.length/3;
  p.push(x,0,z,x,y,z);
  if(i>1)idx.push(o-2,o,o-1,o-1,o,o+1);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
 return g;
}

const wayfinding=[
 {x:5.30,z:11.82,y:0,rows:['← Rumah & Kebun','↑ Pasar','↓ Dermaga']},
 {x:5.79,z:24.96,y:0,rows:['← Kampung Nelayan','Dermaga Lama →']},
 {x:-28.7,z:43.95,y:0,rows:['↓ Dermaga Nelayan','↑ Rumah & Kebun']},
 {x:8.92,z:1.53,y:0,rows:['← Bukit Pandang','Sawah →']},
 {x:-12.75,z:-21.76,rows:['Jalur Utara','Sawah →']},
 {x:12.46,z:-21.08,y:0,rows:['← Bukit Pandang','Sawah →']},
] as const;
function mountIslandWayfinding(scene:T.Scene){
 const group=new T.Group();group.name='Penunjuk arah Jalur Utara';scene.add(group);
 const board=new T.MeshStandardMaterial({color:'#825b39',roughness:.9});
 const timber=new T.MeshStandardMaterial({color:'#6c4d33',roughness:.95});
 for(const sign of wayfinding){
  const root=new T.Group();root.name=sign.rows.join(' / ');root.position.set(sign.x,'y' in sign?sign.y:hillHeight(sign.x,sign.z),sign.z);group.add(root);
  const width=1.55,height=sign.rows.length===3?.82:.62;
  const panel=new T.Mesh(new T.BoxGeometry(width,height,.107),board);panel.position.y=1.24;panel.castShadow=true;root.add(panel);
  for(const side of [-1,1]){
   const support=new T.Mesh(new T.BoxGeometry(.10,1.1,.13),timber);
   support.position.set(side*.54,.52,0);support.castShadow=true;root.add(support);
  }
  if(typeof document==='undefined')continue;
  const c=document.createElement('canvas');c.width=512;c.height=sign.rows.length===3?264:200;
  const ctx=c.getContext('2d');if(!ctx)continue;
  ctx.fillStyle='#795132';ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle='#c79c63';ctx.lineWidth=9;ctx.strokeRect(9,9,c.width-18,c.height-18);
  ctx.fillStyle='#fae5b9';ctx.font='700 51px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  sign.rows.forEach((row,i)=>ctx.fillText(row,c.width/2,(i+.5)*c.height/sign.rows.length+3,c.width-42));
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const face=new T.Mesh(new T.PlaneGeometry(width-.035,height-.033),new T.MeshBasicMaterial({map}));
  face.position.set(0,1.24,.056);root.add(face);
 }
}
function colorLand(g:T.BufferGeometry,kind:'land'|'hill'){
 const p=g.attributes.position,n=g.attributes.normal,arr:number[]=[];
 const base=hex(kind==='hill'?'#829952':'#8caa58'),low=hex('#667d44'),high=hex('#a9a45b'),
  wet=hex('#8f9875'),ridge=hex('#727e58'),rock=hex('#8e8e71'),c=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
  const v=Math.sin(x*.18+Math.cos(z*.22))+Math.cos(z*.27-x*.13);
  c.copy(base).lerp(v>0?high:low,Math.abs(v)*.17).multiplyScalar(1-Math.min(.095,y*.015));
  if(kind==='hill'&&y>5){const r=lakeRadius(x,z);if(r>.94&&r<1.11)c.lerp(wet,Math.max(0,1-Math.abs(r-1)*10)*.58);if(y>8.8)c.lerp(ridge,Math.min(.64,(y-8.8)*.18));}
  if(kind==='hill'&&y>.55&&y<9.8){
   const r=lakeRadius(x,z);
   if(r>1.21&&r<1.78){
    const slope=Math.max(0,.91-n.getY(i))/.48;
    const mottling=.61+.21*Math.sin(x*.79+z*.39)+.14*Math.cos(z*.91-x*.37);
    c.lerp(rock,Math.min(.48,slope*mottling)*Math.min(1,(r-1.21)*7,(1.78-r)*8));
   }
  }
  arr.push(c.r,c.g,c.b);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(arr,3));
}
export function mountIsland(scene:T.Scene,texture?:T.Texture,tiles?:IslandGroundTiles,referencePaint=false,rockArt?:T.Texture,softStones=false,naturalVillageBank=false){
 const hit:HitBox[]=[],groundMeshes:T.Mesh[]=[];
 const colliders=[islandSurfaceGeometry(),islandHillGeometry(),riceFootpathGeometry()];
 const staticMesh=batch(scene),details=batch(scene,false);
 const coastRock=rockArt?batch(scene,false):details,fieldRock=rockArt?batch(scene,false):details;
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
  // The stepped segment near the mouth is covered by the sculpted bank, too.
  if(naturalVillageBank&&usesNaturalVillageBank(ax,az)&&usesNaturalVillageBank(bx,bz))continue;
  if((az===2.5&&bz===2.5)||(az===8.5&&bz===8.5)||(cx>-25&&cx< -17&&cz>-1&&cz<8.5)||(cx>24&&cz>=1.60&&cz<10))continue;
  const beach=fishingBeach(cx,cz)||(cz>19&&cx>15)||(cz>29&&cx>-4&&cx<17);
  const count=Math.max(2,Math.ceil(l/.53)),first=edgePts.length/3;
  for(let k=0;k<=count;k++){
   const t=k/count,x=ax+dx*t,z=az+dz*t,seed=j*31+k,v=noise(seed);
   const sandy=fishingBeach(x,z)||(z>20&&x>16)||(z>29&&x>-5&&x<18);
   const grass='#8eaa5f',wet='#77a79d';
   const rows=sandy?[[1.6,.008,grass],[.10,.006,'#d7bd8e'],[-.59,-.407,'#c1ab83'],[-1.67,-.543,wet]]:[[.63,.008,grass],[0,-.012,'#9a9d81'],[-.35,-.46,'#789489'],[-1.67,-.548,wet]];
   for(const [s,y,c] of rows as [number,number,string][]){
    edgePts.push(x+(aa[0]+(bb[0]-aa[0])*t)*s,y,z+(aa[1]+(bb[1]-aa[1])*t)*s);const col=hex(c).multiplyScalar(.98+.04*Math.sin(x*1.2+z*.6));edgeColors.push(col.r,col.g,col.b);
   }
   if(k>0)for(let q=0;q<3;q++){const a=first+(k-1)*4+q,b=a+4;edgeIdx.push(a,b,a+1,a+1,b,b+1);}
   if(!beach&&k<count&&(k%2===0||v>.76))coastRock.add(softStones?roundedIslandStone(seed):stone,x-ux*.16,-.17+(v-.5)*.25,z-uz*.16,.58+v*.56,.45+v*.59,.53+v*.39,v*6.28,(referencePaint?dampCoastColors:rockColors)[seed%5],v*.55);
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
  const m=new T.Mesh(g,tiles?makeIslandSurfaceMaterial(tiles,i===2?'earth':'turf',referencePaint):mat);
  m.name=['Daratan pulau','Tepian telaga tebal keliling','Pematang naik ke sawah'][i];
  m.receiveShadow=true;scene.add(m);if(i<2)groundMeshes.push(m);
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
 const ramp=new T.Mesh(slope.clone(),tiles?makeIslandSurfaceMaterial(tiles,'earth',referencePaint):new T.MeshStandardMaterial({color:'#a78b5a',roughness:.99,side:T.DoubleSide}));
 ramp.name='Pijakan masuk saung';ramp.receiveShadow=true;scene.add(ramp);
 
 for(const sx of [-1,1])for(const sz of [-1,1]){
  const x=hx+sx*1.33,z=hz+sz*1.18,base=Math.min(hy,hillHeight(x,z))-.10,top=hy+2.26;
  staticMesh.add(post,x,(top+base)/2,z,.158,top-base,.159,0,'#87613e');
 }
 const roof=new T.CylinderGeometry(.09,.71,.95,4);roof.rotateY(Math.PI/4);
 staticMesh.add(roof,hx,hy+2.63,hz,3.6,1.02,3.4,0,'#a8553c');roof.dispose();
 staticMesh.add(box,hx-1.05,hy+.50,hz, .56,.12,1.6,0,'#ae8654');
 const northRamp=northRiceRampGeometry();
 colliders.push(northRamp);
 const rampTop=new T.Mesh(northRamp.clone(),tiles?makeIslandSurfaceMaterial(tiles,'earth',referencePaint):new T.MeshStandardMaterial({color:'#a88d5a',roughness:.98,side:T.DoubleSide}));
 rampTop.name='Ramp tanah penghubung Bukit–Sawah';rampTop.position.y=.013;rampTop.receiveShadow=true;scene.add(rampTop);
 const banks=new T.Mesh(northRampSides(northRamp),new T.MeshStandardMaterial({color:'#8c8f50',roughness:.99,side:T.DoubleSide}));
 banks.name='Tanggul ramp Jalur Utara';banks.receiveShadow=true;scene.add(banks);
 // Simple west-facing bench and low side rails keep the lake view unobstructed.
 const lx=-14.50,lz=-39.48,ly=sampleIslandHill(colliders[1])(lx+.70,lz);
 for(const side of [-1,1]){
  staticMesh.add(box,lx+.70,ly+.24,lz+side*.54,.37,.49,.11,0,'#755637');
  const z=lz+side*.91,x=lx-.59,y=hillHeight(x,z);
  staticMesh.add(post,x,y+.39,z,.14,.79,.14,0,'#795837');
 }
 staticMesh.add(box,lx+.70,ly+.51,lz,.45,.10,1.44,0,'#a78050');
 staticMesh.add(box,lx+.87,ly+.78,lz,.11,.35,1.44,0,'#966e43');
 hit.push({x:lx+.70,y:ly+.46,z:lz,hx:.24,hy:.45,hz:.72,yaw:0});
 for(const [dx,dz,s] of [[-.42,-1.2,.65],[-.88,1.22,.61],[.85,-.97,.46]]){
  const x=lx+dx,z=lz+dz;
  fieldRock.add(softStones?roundedIslandStone(Math.round(x*11)):stone,x,hillHeight(x,z)-.09,z,s,.48,s*.83,.63,'#919482');
 }
 mountIslandWayfinding(scene);
 const fishing=mountFishingVillage(scene);
 const plaza=mountVillagePlaza(scene,softStones,rockArt,tiles?.plazaArt);
 const clinic=mountVillageClinic(scene,tiles?.plazaArt);
 hit.push(...fishing.hit,...plaza.hit,...plaza.houseHit,...clinic.hits);
 staticMesh.flush('Dermaga, teras sawah, dan saung bukit');
 details.flush('Batu pantai, padi, dan perabot pulau');
 if(rockArt){
  const coast=coastRock.flush('Batu basah pesisir Konsep Lama'),field=fieldRock.flush('Batu darat Konsep Lama');
  if(coast)applyIslandRockArt(coast.material,rockArt,true,softStones);
  if(field)applyIslandRockArt(field.material,rockArt,false,softStones);
 }
 return {hit,colliders,groundMeshes,sea,plaza,clinic,fishingHouses:fishing.houses,tickFishing:fishing.tick};
}
