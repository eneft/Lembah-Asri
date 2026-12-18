import {maskMeadowMaterial,type StudioTerrainLayer} from './studioTerrainLayer.ts';
import {inVillagePlazaHardscape} from './duplicateIslandPlazaLayout.ts';
import * as T from 'three';
import {accentGeometry,createMeadowBladeMaterial,masterplanBladeGeometry} from './masterplanMeadow.ts';
import {islandMeadowPatch,islandMeadowPigment} from './duplicateIslandSurfaceArt.ts';
import {ISLAND_VILLAGE_LANES,CONCEPT_HOUSE,CONCEPT_PEN} from './duplicateConceptLayout.ts';
import {ISLAND_NORTH_PATH,ISLAND_NORTH_PATH_WIDTH,ISLAND_LAKE_TRAIL,ISLAND_LAKE_TRAIL_WIDTH,ISLAND_TRAILS,ISLAND_WORLD,fishingBeach,islandLandContains} from './duplicateIslandLayout.ts';
import {lakeRadius} from './duplicateIslandLake.ts';
import {nearestHeadwater} from './duplicateIslandWatershed.ts';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import type {IslandRootGrass} from './duplicateIslandVegetation.ts';

type Point=[number,number];
const tracks=[...ISLAND_VILLAGE_LANES,...ISLAND_TRAILS,{points:ISLAND_NORTH_PATH,width:ISLAND_NORTH_PATH_WIDTH},{points:ISLAND_LAKE_TRAIL,width:ISLAND_LAKE_TRAIL_WIDTH}]
 .flatMap(({points,width})=>points.slice(1).map((end,i)=>({start:points[i],end,width})));
function lineDistance(x:number,z:number,a:Point,b:Point){
 const vx=b[0]-a[0],vz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/Math.max(.001,vx*vx+vz*vz)));
 return Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t);
}
const noise=(i:number)=>{const v=Math.sin(i*73.79+2.15)*13817.673;return v-Math.floor(v);};
const square=(x:number,z:number,cx:number,cz:number,hx:number,hz:number)=>Math.abs(x-cx)<hx&&Math.abs(z-cz)<hz;
export function islandMeadowClear(x:number,z:number){
 if(![[0,0],[-.59,0],[.59,0],[0,-.59],[0,.59]].every(([dx,dz])=>islandLandContains(x+dx,z+dz)))return false;
 if(lakeRadius(x,z)<1.035||fishingBeach(x,z)||(z>20&&x>16)||(z>28&&x>-5&&x<18))return false;
 if(inVillagePlazaHardscape(x,z))return false;
 if(tracks.some(t=>lineDistance(x,z,t.start,t.end)<t.width+.34))return false;
 if(square(x,z,CONCEPT_HOUSE.x,CONCEPT_HOUSE.z,4.85,4.65)||square(x,z,CONCEPT_PEN.x,CONCEPT_PEN.z,4.4,4.35))return false;
 if((x>-13.55&&x<6.05&&z>16&&z<22)||(x>13.5&&z< -9.7&&z> -29.7)||square(x,z,7,-5.4,4.1,7.7)||square(x,z,-30.4,43.7,8.8,3.4)||square(x,z,3.25,27.9,2.6,2.2))return false;
 if(x< -16&&z> -35.2&&z<.1){const w=nearestHeadwater(x,z);if(w.distance<w.width+.76)return false;}
 return true;
}
type ArtRoot={x:number;y:number;z:number;height:number;width:number;yaw:number};
export function islandMeadowRoots(surface:(x:number,z:number)=>number,painted:readonly (DuplicatePlacement|IslandRootGrass)[]){
 const result:ArtRoot[]=[];
 const add=(x:number,z:number,i:number,scale=1)=>{
  if(!islandMeadowClear(x,z))return;
  const y=surface(x,z),dx=surface(x+.28,z)-surface(x-.28,z),dz=surface(x,z+.28)-surface(x,z-.28);
  if(Math.hypot(dx,dz)>.38)return;
  const p=islandMeadowPatch(x,z),h=(.115+.24*noise(i+101))*(.72+.45*p);
  result.push({x,y:y-(y<.015?.018:.020),z,height:Math.min(.52,h*scale),width:.72+.48*noise(i+403),yaw:noise(i+75)*Math.PI*2});
 };
 const stride=.50;
 for(let z=ISLAND_WORLD.minZ+1,i=0;z<ISLAND_WORLD.maxZ;z+=stride)for(let x=-ISLAND_WORLD.halfX+1;x<34;x+=stride,i++){
  const px=x+(noise(i+11)-.5)*stride,pz=z+(noise(i+321)-.5)*stride;
  if(noise(i+791)<.23+.36*islandMeadowPatch(px,pz))add(px,pz,i);
 }
 painted.forEach((p,i)=>add(p.x,p.z,i+21000,Math.min(1.55,.82+p.scale*.28)));
 return result;
}
export const ISLAND_GRASS_FRINGE='konsep-lama-grass-fringe-v1';
/** Place sparse tufts just outside the masked walkable center, and on shelves
 * above the cliff rather than dripping down the rock or floating into the lake. */
export function islandGrassFringe(surface:(x:number,z:number)=>number){
 const roots:ArtRoot[]=[];
 const slope=(x:number,z:number,r:number)=>{
  return Math.hypot(surface(x+r,z)-surface(x-r,z),surface(x,z+r)-surface(x,z-r))/(2*r);
 };
 const limits={cliff:164,road:124,yard:56};
 const used={cliff:0,road:0,yard:0};
 const occupied=new Set<string>();
 function candidate(x:number,z:number,i:number){
  if(!islandMeadowClear(x,z))return;
  const y=surface(x,z),grade=slope(x,z,.25);
  if(y<-.07||grade>.83)return;
  const yardDist=Math.hypot((x-CONCEPT_HOUSE.x)/1.26,z-CONCEPT_HOUSE.z);
  const bank=y>1.25&&(grade>.35||[[-.74,0],[.74,0],[0,-.74],[0,.74]].some(([dx,dz])=>y-surface(x+dx,z+dz)>.67));
  const verge=tracks.some(t=>{const d=lineDistance(x,z,t.start,t.end)-t.width;return d>.34&&d<1.07;});
  const type=bank?'cliff':yardDist>5.35&&yardDist<9.5?'yard':verge?'road':undefined;
  if(!type||used[type]>=limits[type])return;
  const key=Math.floor(x*2)+':'+Math.floor(z*2);
  if(occupied.has(key))return;occupied.add(key);used[type]++;
  const tall=type==='cliff'?.30+noise(i+563)*.32:.13+noise(i+563)*.14;
  const height=tall*(.83+.23*islandMeadowPatch(x,z));
  roots.push({x,y:y-.038,z,height,width:.75+.63*noise(i+446),yaw:noise(i+91)*Math.PI*2});
 }
 // Multi-pass deterministic scattering avoids regularly spaced rows along the verge.
 const step=.79;
 for(let row=0,z=ISLAND_WORLD.minZ+.9;z<ISLAND_WORLD.maxZ-.5;z+=step,row++){
  for(let col=0,x=-ISLAND_WORLD.halfX+1;x<33;x+=step,col++){
   const seed=row*977+col*43;
   if(noise(seed+8)>.73)continue;
   const px=x+(noise(seed+29)-.5)*step,pz=z+(noise(seed+37)-.5)*step;
   candidate(px,pz,seed);
   if(noise(seed+750)>.59)candidate(px+(noise(seed+63)-.5)*.67,pz+(noise(seed+64)-.5)*.63,seed+997);
  }
 }
 return roots;
}
export function islandLushGrass(surface:(x:number,z:number)=>number){
 const out:ArtRoot[]=[];
 const domains=[{x0:CONCEPT_HOUSE.x-10,x1:CONCEPT_HOUSE.x+3,z0:CONCEPT_HOUSE.z-12,z1:CONCEPT_HOUSE.z-4.6,max:134,stride:.48},
  {x0:-35,x1:-17,z0:-28,z1:-10,max:150,stride:.60},
  {x0:-57,x1:-13,z0:-60,z1:-28,max:350,stride:.75}];
 for(const [zone,d] of domains.entries()){
  let count=0;
  for(let z=d.z0,j=0;z<d.z1&&count<d.max;z+=d.stride)for(let x=d.x0;x<d.x1&&count<d.max;x+=d.stride,j++){
   const seed=j+zone*4409,px=x+(noise(seed+7)-.5)*d.stride,pz=z+(noise(seed+43)-.5)*d.stride;
   const patch=islandMeadowPatch(px*.92,pz*.88);
   if(noise(seed+41)>.16+patch*.42||!islandMeadowClear(px,pz))continue;
   const w=nearestHeadwater(px,pz),y=surface(px,pz);
   if(y<-.045||zone>0&&y<1.35||w.distance<w.width+.9&&y<w.y+.13)continue;
   if(Math.hypot(surface(px+.30,pz)-surface(px-.30,pz),surface(px,pz+.30)-surface(px,pz-.30))>.46)continue;
   const yaw=.49+.50*Math.sin(px*.16+pz*.18)+.54*(noise(seed+79)-.5);
   out.push({x:px,y:y-.023,z:pz,height:.57+.41*noise(seed+88),width:.84+.54*noise(seed+114),yaw});
   count++;
  }
 }
 return out;
}
export function islandTrailFlowers(surface:(x:number,z:number)=>number){
 const bunches:DuplicatePlacement[]=[];
 const hills=[...ISLAND_TRAILS.filter(t=>t.hill),{points:ISLAND_NORTH_PATH,width:ISLAND_NORTH_PATH_WIDTH},{points:ISLAND_LAKE_TRAIL,width:ISLAND_LAKE_TRAIL_WIDTH}];
 for(const [line,{points,width}] of hills.entries()){
  for(let j=1;j<points.length&&bunches.length<48;j++){
   const [ax,az]=points[j-1],[bx,bz]=points[j],dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
   const seed=line*281+j*41;
   if(len<1.35||noise(seed+2)<.54)continue;
   const t=.30+.43*noise(seed+11),side=noise(seed+3)>.5?1:-1;
   const offset=side*(width+.72+.18*noise(seed+72));
   const x=ax+t*dx-offset*dz/len,z=az+t*dz+offset*dx/len;
   for(let k=0;k<3&&bunches.length<48;k++){
    const px=x+(noise(seed+80+k)-.5)*.85,pz=z+(noise(seed+70+k)-.5)*.85;
    if(!islandMeadowClear(px,pz))continue;
    const y=surface(px,pz),w=nearestHeadwater(px,pz);
    if(y<.10||w.distance<w.width+.8||Math.abs(y-surface(px+.20,pz+.20))>.26)continue;
    bunches.push({asset:'Bunga_Liar',x:px,y,z:pz,yaw:noise(seed+91+k)*6.28,scale:.51+.21*noise(seed+81+k),sx:1,sz:1});
   }
  }
 }
 return bunches;
}
export function mountIslandMeadow(scene:T.Scene,surface:(x:number,z:number)=>number,grass:readonly (DuplicatePlacement|IslandRootGrass)[],flowers:readonly DuplicatePlacement[],shrubs:readonly DuplicatePlacement[],withFringe=false,paint?:StudioTerrainLayer){
 const group=new T.Group();group.name='Konsep Lama • rumput Map Baru';scene.add(group);
 const fringe=withFringe?islandGrassFringe(surface):[];
 const lush=withFringe?islandLushGrass(surface):[];
 const roots=[...islandMeadowRoots(surface,grass),...fringe,...lush];
 const {material,wind}=createMeadowBladeMaterial(),dummy=new T.Object3D(),color=new T.Color(),tile=13;
 if(paint)maskMeadowMaterial(material,paint);
 const geom=Array.from({length:4},(_,v)=>[masterplanBladeGeometry(v,0),masterplanBladeGeometry(v,2)]);
 const bins=new Map<string,{x:number;z:number;items:ArtRoot[];variant:number}>();
 for(const p of roots){
  const ix=Math.floor(p.x/tile),iz=Math.floor(p.z/tile),key=ix+':'+iz;
  let b=bins.get(key);if(!b){b={x:(ix+.5)*tile,z:(iz+.5)*tile,items:[],variant:Math.abs(ix*7+iz*13)%4};bins.set(key,b);}b.items.push(p);
 }
 const chunks=[...bins.values()].map(b=>{
  const mesh=new T.InstancedMesh(geom[b.variant][1],material,b.items.length);mesh.position.set(b.x,0,b.z);
  b.items.forEach((p,i)=>{
   dummy.position.set(p.x-b.x,p.y,p.z-b.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(p.width,p.height,p.width);dummy.updateMatrix();
   mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,islandMeadowPigment(p.x,p.z,color));
  });
  mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=.66;
  mesh.name='Island matched meadow chunk';group.add(mesh);
  return {mesh,b,near:false};
 });
 const trailFlowers=withFringe?islandTrailFlowers(surface):[];
 const accents=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 for(const [kind,list] of [['flower',[...flowers,...trailFlowers]],['leaf',shrubs]] as const){
  const count=kind==='flower'?6:1;
  const items=list.filter(p=>islandLandContains(p.x,p.z)&&lakeRadius(p.x,p.z)>1.035);
  for(let v=0;v<count;v++){
   const entries=items.filter((_,i)=>i%count===v);
   if(!entries.length)continue;
   const mesh=new T.InstancedMesh(accentGeometry(kind==='flower',v),accents,entries.length);
   mesh.name='Island matched '+kind;
   entries.forEach((p,i)=>{
    const y=surface(p.x,p.z),scale=p.scale*(kind==='flower'?.88:2);
    dummy.position.set(p.x,y-.013,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(scale*p.sx,scale,scale*p.sz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
   });
   mesh.computeBoundingSphere();group.add(mesh);
  }
 }
 return {roots:roots.length,fringe:fringe.length,lush:lush.length,trailFlowers:trailFlowers.length,update(camera:T.Camera,time:number){
  wind.value=time;
  for(const c of chunks){
   const near=Math.hypot(camera.position.x-c.b.x,camera.position.z-c.b.z,camera.position.y*.8)<(c.near?29:25);
   if(c.near!==near){c.near=near;c.mesh.geometry=geom[c.b.variant][near?0:1];}
  }
 }};
}
