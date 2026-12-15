import * as T from 'three';
import {hillHeight} from './duplicateIslandLayout.ts';
import {nearestHeadwater} from './duplicateIslandWatershed.ts';

export const ISLAND_FALL_STONES='konsep-lama-soft-fall-stones-v1';
type Row=readonly [x:number,z:number,w:number,h:number,d:number,yaw:number,shape:number,color:number];
// Three uneven layers: a few lip stones, one wider exposed shelf on the left,
// then small water-worn stones at the foot where their weight would settle.
const sites:readonly Row[]=[
 // Low rocks follow the source shelf, not the bare vertical rock face.
 [-24.18,-22.18,.91,.47,.78,-.37,0,0],[-23.83,-21.92,.43,.29,.41,.42,2,1],
 [-23.93,-21.52,.63,.34,.67,-.71,1,2],[-21.52,-21.91,.65,.42,.62,.19,2,1],
 [-21.43,-21.50,.45,.28,.48,.82,1,2],
 // Three broken clusters on the lower banks, with an open central pool.
 [-23.98,-19.03,.69,.48,.57,-.22,2,0],[-24.18,-18.62,.99,.61,.77,.22,2,0],
 [-23.86,-18.51,.49,.33,.45,.70,1,2],[-24.22,-17.99,.60,.41,.51,.54,0,1],
 [-23.91,-17.72,.35,.24,.33,-.36,2,2],
 [-20.37,-19.11,1.03,.62,.87,-.26,0,1],[-20.73,-18.89,.49,.36,.52,.57,1,2],
 [-20.21,-18.43,.67,.43,.67,-.63,2,0],[-20.39,-18.18,.31,.24,.38,.31,0,1],
 [-19.97,-17.95,.43,.28,.35,1.12,2,0],
];
export function islandFallStoneSites(surface:(x:number,z:number)=>number=hillHeight){
 return sites.flatMap(([x,z,w,h,d,yaw,shape,color])=>{
  const water=nearestHeadwater(x,z),clearance=water.distance-water.width;
  if(clearance<Math.max(w,d)*.38+.055)return [];
  // Anchor each stone on the actual triangulated rock face. The depth of the
  // root increases on steep ground so the downhill face can't appear to float.
  const ground=surface(x,z),r=Math.min(w,d)*.25;
  const lip=Math.min(ground,surface(x+r,z),surface(x-r,z),surface(x,z+r),surface(x,z-r));
  const y=ground-.11*h-Math.min(.52*h,(ground-lip)*.46);
  return [{x,y,z,w,h,d,yaw,shape,color,ground}];
 });
}
export function createIslandFallStoneShape(shape:number,detail:0|1=1){
 const g=new T.IcosahedronGeometry(.60,detail); // 80 triangles at full detail.
 const p=g.getAttribute('position'),n=g.getAttribute('normal');
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  const taper=1.+.11*Math.sin((x+z)*4.8+shape*1.7);
  const top=y>.12?y*(.89+shape*.038):y;
  p.setXYZ(i,(x+.078*y*(shape-1))*taper,Math.max(-.50,top),z*taper+(shape-1)*y*.095);
  // Smooth the bevels but preserve the broad planar silhouette.
  const normal=new T.Vector3(x*.87,y*.92,z*.87).normalize();
  n.setXYZ(i,normal.x,normal.y,normal.z);
 }
 return g;
}
export const islandFallStoneShape=Array.from({length:3},(_,shape)=>createIslandFallStoneShape(shape));
