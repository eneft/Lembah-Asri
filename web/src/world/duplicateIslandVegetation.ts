import {applyGreenPigment} from './grassPalette.ts';
import * as T from 'three';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import {CONCEPT_HOUSE,ISLAND_VILLAGE_LANES,CONCEPT_PEN} from './duplicateConceptLayout.ts';
import {ISLAND_TRAILS,islandLandContains} from './duplicateIslandLayout.ts';

export const islandCrownProfiles=[
 {width:1.22, depth:1.04, rise:-.44, lean:.30, foliage:'#fff3dc'}, // broad shade tree
 {width:.79, depth:.87, rise:.57, lean:-.24, foliage:'#e4eed5'}, // upright young tree
 {width:.98, depth:1.13, rise:-.08, lean:-.43, foliage:'#f4f5e9'}, // asymmetric crown
] as const;

export function islandCrownProfile(p:DuplicatePlacement){
 // Foreground silhouettes are composed for the same camera as the branch revision.
 if(p.z===27&&[ -15,-12,-8 ].includes(p.x))return p.x===-8?0:p.x===-15?1:2;
 return Math.abs(Math.round(p.x*7.17+p.z*13.71))%islandCrownProfiles.length;
}
export function isIslandCrown(asset:string){return asset==='Pohon_Besar'||asset==='Kelompok_Pohon_Jauh';}

export function createIslandCrown(base:T.Group,profileIndex:number){
 const result=base.clone(true), profile=islandCrownProfiles[profileIndex];
 const tMin=2.55,span=2.05; // preserve the solid lower trunk and exact root contact
 result.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  const geo=o.geometry.clone(), pos=geo.getAttribute('position'), normal=geo.getAttribute('normal');
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
   if(y<=tMin)continue;
   const t=T.MathUtils.clamp((y-tMin)/span,0,1),w=t*t*(3-2*t),dy=6*t*(1-t)/span;
   const sx=1+(profile.width-1)*w,sz=1+(profile.depth-1)*w;
   pos.setXYZ(i,x*sx+profile.lean*w,y+profile.rise*w,z*sz);
   if(normal){
    // Inverse transpose of the deformation; keep the original hand-painted model's normals.
    const nx=normal.getX(i)/sx,nz=normal.getZ(i)/sz;
    const ny=(normal.getY(i)-nx*dy*(x*(profile.width-1)+profile.lean)-nz*dy*z*(profile.depth-1))/(1+profile.rise*dy);
    const length=Math.hypot(nx,ny,nz)||1;
    normal.setXYZ(i,nx/length,ny/length,nz/length);
   }
  }
  geo.computeBoundingBox();geo.computeBoundingSphere();o.geometry=geo;
  const tint=(mat:T.Material)=>{
   if(!(mat instanceof T.MeshStandardMaterial)||!mat.alphaTest||!mat.map)return mat;
   const soft=mat.clone();
   soft.color.multiply(new T.Color(profile.foliage)).multiply(new T.Color('#ddecf2'));
   applyGreenPigment(soft);
   return soft;
  };
  o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);
 });
 return result;
}

export function isLakeRootTree(p:DuplicatePlacement){
 return p.x<-12.7&&p.z<-23&&(isIslandCrown(p.asset)||p.asset==='Pohon_Pisang_Tanpa_Buah');
}
// A multi-trunk clump spans opposite slopes here. Use a single root system on these steep sites.
export function lakeTreeVisualAsset(p:DuplicatePlacement){
 return p.asset==='Kelompok_Pohon_Jauh'&&isLakeRootTree(p)?'Pohon_Besar':p.asset;
}
/** Adapt only low, solid root vertices to the same height triangles the player walks on. */
export function fitIslandLakeRoots(tree:T.Group,surfaceY:(x:number,z:number)=>number){
 tree.updateMatrixWorld(true);
 const ground=surfaceY(tree.position.x,tree.position.z),v=new T.Vector3();
 tree.traverse(o=>{
  if(!(o instanceof T.Mesh)||o.userData.frontTreeFoliageLayer)return;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  if(mats.some(m=>m.alphaTest>0))return;
  const source=o.geometry.getAttribute('position'),geo=o.geometry.clone(),p=geo.getAttribute('position');
  const worldYScale=o.matrixWorld.elements[5];
  if(worldYScale<=.01)return;
  let changed=false;
  for(let i=0;i<source.count;i++){
   const x=source.getX(i),y=source.getY(i),z=source.getZ(i);
   v.set(x,y,z).applyMatrix4(o.matrixWorld);
   const h=v.y-tree.position.y;
   if(h>=.88)continue;
   const t=T.MathUtils.clamp((h-.08)/.8,0,1),w=1-t*t*(3-2*t);
   const delta=T.MathUtils.clamp(surfaceY(v.x,v.z)-ground,-1.3,1.3);
   p.setY(i,y+delta*w/worldYScale);changed=true;
  }
  if(!changed){geo.dispose();return;}
  geo.computeBoundingBox();geo.computeBoundingSphere();o.geometry=geo;
 });
}

export type IslandRootGrass=DuplicatePlacement & {sy:number};
const southernPaths=[...ISLAND_VILLAGE_LANES,...ISLAND_TRAILS];
const dist=(x:number,z:number,a:readonly number[],b:readonly number[])=>{
 const dx=b[0]-a[0],dz=b[1]-a[1];
 const t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
};
export function islandGrassClear(x:number,z:number){
 // Padding leaves space for the full card, not just its pivot, and keeps it inland.
 if(z<9.2||![[0,0],[-.68,0],[.68,0],[0,-.68],[0,.68]].every(([dx,dz])=>islandLandContains(x+dx,z+dz)))return false;
 if(southernPaths.some(t=>t.points.slice(1).some((b,i)=>dist(x,z,t.points[i],b)<t.width+.65)))return false;
 if(Math.abs(x-CONCEPT_HOUSE.x)<4.35&&Math.abs(z-CONCEPT_HOUSE.z)<4.45)return false;
 if(Math.abs(x-CONCEPT_PEN.x)<4.05&&Math.abs(z-CONCEPT_PEN.z)<4.15)return false;
 if(x>-13.55&&x<6.05&&z>16&&z<22)return false; // cultivated beds and fence entrances
 return Math.hypot(x-3.25,z-27.9)>2.55; // dock shed and apron
}
const fraction=(n:number)=>n-Math.floor(n);
const noise=(seed:number)=>fraction(Math.sin(seed*73.421+2.19)*21861.17);
export function createIslandRootGrass(placements:readonly DuplicatePlacement[]):IslandRootGrass[]{
 const grass:IslandRootGrass[]=[],trees=placements.filter(p=>p.z>=9.25&&isIslandCrown(p.asset));
 for(const [i,p] of trees.entries()){
  const seed=i*37+p.x*1.17+p.z*.71,angle=noise(seed)*Math.PI*2;
  const clusters=p.asset==='Pohon_Besar'?2:1;
  for(let c=0;c<clusters;c++){
   const a=angle+c*2.2;
   for(let j=0;j<8;j++){
    const key=seed+c*11+j+1,direction=a+(noise(key)-.5)*1.48;
    const radius=(p.asset==='Pohon_Besar'?.70:1.0)+noise(key+7)*1.8;
    const x=p.x+Math.cos(direction)*radius,z=p.z+Math.sin(direction)*radius;
    if(!islandGrassClear(x,z)||grass.some(g=>Math.hypot(g.x-x,g.z-z)<.27))continue;
    const scale=.53+noise(key+23)*.77;
    grass.push({asset:'Rumpun_Rumput',x,y:.003,z,yaw:noise(key+18)*Math.PI*2,scale,sx:.81+noise(key+21)*.44,sz:1,sy:.61+noise(key+29)*.71});
   }
  }
 }
 return grass;
}
