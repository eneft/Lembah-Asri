import * as T from 'three';
import {createMeadowBladeMaterial,masterplanBladeGeometry} from './masterplanMeadow.ts';
import {islandMeadowClear} from './duplicateIslandMeadow.ts';
import {islandMeadowPigment} from './duplicateIslandSurfaceArt.ts';
import {TERRAIN_PAINT_SIZE as N,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {packTerrainMask,readTerrainMask,type PaintBounds,TERRAIN_NEUTRAL as empty} from './studioTerrainMask.ts';

export const STUDIO_GRASS_BRUSH='konsep-lama-grass-brush-v1', GRASS_ROOT_LIMIT=1800;
export const MIN_GRASS_CM=15,MAX_GRASS_CM=120;
const noise=(n:number)=>{const r=Math.sin(n*17.291+2.13)*14671.93;return r-Math.floor(r);};

export function createGrassBrushLayer(bounds:PaintBounds,surface:(x:number,z:number)=>number,allowed=islandMeadowClear,data?:ReleaseTerrainPaint|null){
 const sx=(bounds.maxX-bounds.minX)/N,sz=(bounds.maxZ-bounds.minZ)/N;
 const roots=new Map<number,number>();
 const position=(i:number)=>[bounds.minX+(i%N+.27+.46*noise(i))*sx,bounds.minZ+(Math.floor(i/N)+.27+.46*noise(i+813))*sz] as const;
 const valid=(x:number,z:number)=>{
  if(!allowed(x,z))return false;
  const d=.22;
  return Math.hypot(surface(x+d,z)-surface(x-d,z),surface(x,z+d)-surface(x,z-d))<.51;
 };
 let revision=0;
 function apply(mask?:ReleaseTerrainPaint|null){
  const bytes=readTerrainMask(mask);roots.clear();
  for(let i=0;i<bytes.length&&roots.size<GRASS_ROOT_LIMIT;i++){
   const h=bytes[i];if(h>=MIN_GRASS_CM&&h<=MAX_GRASS_CM&&valid(...position(i)))roots.set(i,h);
  }
  revision++;
 }
 apply(data);
 return {
  revision:()=>revision,count:()=>roots.size,apply,
  encode(){
   const bytes=new Uint8Array(N*N).fill(empty);
   for(const [i,h] of roots)bytes[i]=h;
   return packTerrainMask(bytes);
  },
  *placements(){for(const [i,h] of roots){const [x,z]=position(i);yield {x,y:surface(x,z)-.015,z,height:h*.01,seed:i};}},
  stamp(x:number,z:number,radius:number,cm:number,erase:boolean){
   if(!Number.isFinite(radius)||radius<=0||!Number.isFinite(cm))return false;
   const i0=Math.max(0,Math.floor((x-radius-bounds.minX)/sx)),i1=Math.min(N-1,Math.floor((x+radius-bounds.minX)/sx));
   const j0=Math.max(0,Math.floor((z-radius-bounds.minZ)/sz)),j1=Math.min(N-1,Math.floor((z+radius-bounds.minZ)/sz));
   const height=Math.max(MIN_GRASS_CM,Math.min(MAX_GRASS_CM,Math.round(cm)));
   let changed=false;
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const index=j*N+i,[rx,rz]=position(index),d=Math.hypot(rx-x,rz-z)/radius;
    if(d>1)continue;
    if(erase){changed=roots.delete(index)||changed;continue;}
    if(d>.77+.23*noise(index+92)||roots.get(index)===height||(!roots.has(index)&&roots.size>=GRASS_ROOT_LIMIT)||!valid(rx,rz))continue;
    roots.set(index,height);changed=true;
   }
   if(changed)revision++;
   return changed;
  }
 };
}
export type StudioGrassLayer=ReturnType<typeof createGrassBrushLayer>;
export function mountStudioGrass(scene:T.Scene,layer:StudioGrassLayer,host:HTMLElement){
 const {material,wind}=createMeadowBladeMaterial(),shape=masterplanBladeGeometry(1,1);
 const mesh=new T.InstancedMesh(shape,material,GRASS_ROOT_LIMIT),temp=new T.Object3D(),color=new T.Color();
 mesh.name='Rumput 3D hasil kuas Studio';mesh.userData.masterplanRuntimeOnly=true;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.count=0;scene.add(mesh);
 let previous=-1;
 return (time:number)=>{
  wind.value=time;
  const rev=layer.revision();if(rev===previous)return;
  previous=rev;let i=0;
  for(const p of layer.placements()){
   const w=.86+.42*noise(p.seed+6);
   temp.position.set(p.x,p.y,p.z);temp.rotation.y=noise(p.seed+83)*Math.PI*2;temp.scale.set(w,p.height,w);temp.updateMatrix();
   mesh.setMatrixAt(i,temp.matrix);mesh.setColorAt(i,islandMeadowPigment(p.x,p.z,color));i++;
  }
  mesh.count=i;mesh.visible=i>0;
  if(i){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=.5;}
  host.dataset.islandGrassBrush=STUDIO_GRASS_BRUSH;host.dataset.islandGrassBrushRoots=String(i);
 };
}
