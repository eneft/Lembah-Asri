import {inVillagePlazaHardscape} from './duplicateIslandPlazaLayout.ts';
import * as T from 'three';
import {accentGeometry,createMeadowBladeMaterial,masterplanBladeGeometry} from './masterplanMeadow.ts';
import {islandMeadowPatch,islandMeadowPigment} from './duplicateIslandSurfaceArt.ts';
import {CONCEPT_LANES,CONCEPT_HOUSE,CONCEPT_PEN} from './duplicateConceptLayout.ts';
import {ISLAND_NORTH_PATH,ISLAND_LAKE_TRAIL,ISLAND_TRAILS,ISLAND_WORLD,fishingBeach,islandLandContains} from './duplicateIslandLayout.ts';
import {lakeRadius} from './duplicateIslandLake.ts';
import {nearestHeadwater} from './duplicateIslandWatershed.ts';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import type {IslandRootGrass} from './duplicateIslandVegetation.ts';

type Point=[number,number];
const tracks=[...CONCEPT_LANES.slice(0,-1),...ISLAND_TRAILS,{points:ISLAND_NORTH_PATH,width:.72},{points:ISLAND_LAKE_TRAIL,width:.71}]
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
export function mountIslandMeadow(scene:T.Scene,surface:(x:number,z:number)=>number,grass:readonly (DuplicatePlacement|IslandRootGrass)[],flowers:readonly DuplicatePlacement[],shrubs:readonly DuplicatePlacement[]){
 const group=new T.Group();group.name='Konsep Lama • rumput Map Baru';scene.add(group);
 const roots=islandMeadowRoots(surface,grass);
 const {material,wind}=createMeadowBladeMaterial(),dummy=new T.Object3D(),color=new T.Color(),tile=13;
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
  mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=.49;
  mesh.name='Island matched meadow chunk';group.add(mesh);
  return {mesh,b,near:false};
 });
 const accents=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
 for(const [kind,list] of [['flower',flowers],['leaf',shrubs]] as const){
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
 return {roots:roots.length,update(camera:T.Camera,time:number){
  wind.value=time;
  for(const c of chunks){
   const near=Math.hypot(camera.position.x-c.b.x,camera.position.z-c.b.z,camera.position.y*.8)<(c.near?29:25);
   if(c.near!==near){c.near=near;c.mesh.geometry=geom[c.b.variant][near?0:1];}
  }
 }};
}
