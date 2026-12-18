import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import {ISLAND_VILLAGE_LANES} from './duplicateConceptLayout.ts';
import {hillHeight,islandLandContains,islandPlacements,ISLAND_LAKE_TRAIL,ISLAND_NORTH_PATH,ISLAND_TRAILS} from './duplicateIslandLayout.ts';
import {lakeRadius,ISLAND_LAKE} from './duplicateIslandLake.ts';
import {ISLAND_WATER_PATH} from './duplicateIslandWatershed.ts';

export const ISLAND_TREE_ZONES_REVISION='konsep-lama-zonasi-pohon-v1';
// The authored root footprint of the uploaded banana GLB at its reference scene scale.
export const ISLAND_UPLOADED_BANANA_ROOT={type:'cylinder',center:[.075,.64,.008],radius:.30,height:1.25};
export const ISLAND_SPECIES={
 randu:{label:'Pohon Randu',r:.51},mangga:{label:'Pohon Mangga',r:.23},nangka:{label:'Pohon Nangka',r:.19},
 pisang:{label:'Rumpun Pisang',r:.24},bambu:{label:'Rumpun Bambu',r:.42},elo:{label:'Pohon Elo',r:.28},
 beringin:{label:'Pohon Beringin',r:.53},jati:{label:'Pohon Jati',r:.23},ketapang:{label:'Pohon Ketapang',r:.26},
} as const;
export type IslandSpecies=keyof typeof ISLAND_SPECIES;
type Zone='pekarangan'|'bantaran'|'pasar'|'sawah'|'bukit'|'telaga'|'pesisir';
type Row=readonly [IslandSpecies,number,number,number?];
const palette={
 // Pair and cluster useful trees by farm and homestead, not in the crop beds.
 pekarangan:[['randu',-12.4,9.1],['mangga',-16.8,14],['mangga',-14.9,18.9,.86],['nangka',-16,23],['nangka',-13.5,24.0,.88],['mangga',-8,27],['mangga',-20.5,27.9],['nangka',-12.5,31.4],['mangga',-9.3,35.2],['pisang',-10.9,12.1],['pisang',-15.1,16.6],['pisang',-9,22],['pisang',-6,28],['pisang',13.55,12.5]],
 // Upstream bank/dry side of the levee; don't plant across either bridge ramp.
 bantaran:[['elo',22,-2],['bambu',-14,1.1,.91],['bambu',-16,1.35,.82],['elo',-19,-2],['bambu',-19,-4,.9],['bambu',-18.6,-2.7,.8],['elo',-25,-11],['elo',-17,-16]],
 pasar:[['beringin',.65,-3.95,1.02],['mangga',-1.55,-7.25,.86],['nangka',-3,-19,.83],['pisang',17.5,-7],['mangga',-1.15,-39.3,.88],['mangga',10.75,-41,.94],['nangka',22.5,-40.5,.85]],
 sawah:[['randu',30,-13,.79]],
 // Randu only at the open foot of the ridge. Jati gather on the dry outer rim.
 bukit:[['randu',-12,-29],['randu',-8.2,-25],['jati',-54,-42,.89],['jati',-54.4,-47,.96],['jati',-54,-51,.80],['jati',-44,-58],['jati',-48,-59.9,.91],['jati',-38,-60],['jati',-39,-64,.97],['jati',-24,-55],['jati',-22.1,-58.4,.96],['jati',-17,-46],['jati',-16.2,-49.6,.96],['jati',-16,-53,.87]],
 // Outlet margins and the existing islet, not a closed ring around the viewpoint.
 telaga:[['elo',-27,-27],['elo',-28,-26],['elo',-21,-29],['elo',-39.1,-46.7],['elo',-37.4,-46],['elo',-38.2,-44.7]],
 // The existing 18 fishing palms are separate and deliberately unchanged.
 pesisir:[['ketapang',-36.4,43.8,.76],['ketapang',-22,44.1,.73]],
} as const satisfies Record<Zone,readonly Row[]>;

export type ZonedTree={species:IslandSpecies;zone:Zone;placement:DuplicatePlacement};
const isOldTree=(p:DuplicatePlacement)=>p.asset==='Pohon_Besar'||p.asset==='Kelompok_Pohon_Jauh'||p.asset==='Pohon_Pisang_Tanpa_Buah';
const key=(x:number,z:number)=>x+':'+z;
const oldTrees=new Map(islandPlacements.filter(isOldTree).map(p=>[key(p.x,p.z),p]));
export const islandZonedTrees:ZonedTree[]=Object.entries(palette).flatMap(([zone,rows])=>(rows as readonly Row[]).map(([species,x,z,scale])=>{
 const old=oldTrees.get(key(x,z));
 const placement:DuplicatePlacement=old?(scale===undefined?old:{...old,scale}):{asset:species==='pisang'?'Pohon_Pisang_Tanpa_Buah':'Pohon_'+ISLAND_SPECIES[species].label.split(' ').at(-1),x,z,y:hillHeight(x,z),yaw:(x*1.725+z*.86)%6.283,scale:scale??1,sx:1,sz:1};
 return {species,zone:zone as Zone,placement};
}));
export const islandZonedPlacementInfo=new Map(islandZonedTrees.map(t=>[t.placement,t]));
export const islandZonedPlacements=[...islandPlacements.filter(p=>!isOldTree(p)),...islandZonedTrees.map(t=>t.placement)];
export function needsZonedTreeKit(p:DuplicatePlacement){
 const species=islandZonedPlacementInfo.get(p)?.species;
 return !species||species==='randu'||species==='pisang';
}
export function islandTreeSite(t:ZonedTree){
 const {x,z,y,scale}=t.placement;
 const r=ISLAND_SPECIES[t.species].r*scale;
 const sample=(points:readonly (readonly number[])[],width:number)=>{
  let min=Infinity;
  for(let i=1;i<points.length;i++){
   const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az;
   const u=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
   min=Math.min(min,Math.hypot(x-ax-u*dx,z-az-u*dz)-width);
  }
  return min;
 };
 const trail=Math.min(...[...ISLAND_VILLAGE_LANES,...ISLAND_TRAILS,{points:ISLAND_NORTH_PATH,width:.72},{points:ISLAND_LAKE_TRAIL,width:.71}].map(p=>sample(p.points,p.width)));
 const water=Math.min(...ISLAND_WATER_PATH.slice(1).map((b,i)=>{
  const a=ISLAND_WATER_PATH[i];return sample([[a.x,a.z],[b.x,b.z]],Math.max(a.halfWidth,b.halfWidth));
 }));
 return {onLand:islandLandContains(x,z)&&(lakeRadius(x,z)>1.012||y>ISLAND_LAKE.y+.55),trail:trail-r,water:water-r};
}
