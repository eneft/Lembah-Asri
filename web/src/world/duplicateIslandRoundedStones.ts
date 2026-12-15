import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createIslandFallStoneShape,islandFallStoneShape} from './duplicateIslandFallStones.ts';

export const ISLAND_ROUNDED_STONES='konsep-lama-rounded-stones-v1';
const shapes=['Batu_Sungai','Batu_Darat'] as const;
type Asset=typeof shapes[number];
type Bounds=readonly [readonly [number,number,number],readonly [number,number,number]];
// Local envelopes of each original GLB pebble. Keep the two river stones
// separate, as well as the existing ground contact and collision footprint.
const envelopes:Record<Asset,readonly Bounds[]>={
 Batu_Sungai:[[[-1.062,0,-.702],[.314,.830,.420]],[[.163,0,-.102],[1.026,.500,.622]]],
 Batu_Darat:[[[-.773,0,-.643],[.791,.970,.596]]],
};

const smallShapes=Array.from({length:3},(_,i)=>createIslandFallStoneShape(i,0));
export function roundedIslandStone(seed:number,small=false){
 return (small?smallShapes:islandFallStoneShape)[(Math.trunc(seed)%3+3)%3];
}
const fitted=new Map<Asset,T.BufferGeometry>();
export function roundedIslandKitGeometry(name:Asset){
 const cached=fitted.get(name);
 if(cached)return cached;
 const parts=envelopes[name].map(([min,max],i)=>{
  const g=roundedIslandStone(i+(name==='Batu_Darat'?2:0)).clone();
  g.computeBoundingBox();
  const box=g.boundingBox!,size=box.getSize(new T.Vector3());
  return g.translate(-box.min.x,-box.min.y,-box.min.z)
   .scale((max[0]-min[0])/size.x,(max[1]-min[1])/size.y,(max[2]-min[2])/size.z)
   .translate(...min);
 });
 const result=mergeGeometries(parts);
 for(const g of parts)g.dispose();
 fitted.set(name,result);
 return result;
}
