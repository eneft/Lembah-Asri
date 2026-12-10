import type * as THREE from 'three';
import {riverAt} from './masterplanLayout.ts';

/** Raycast the same visible geometry the brush can paint, not the lower base of the bank. */
export function studioPaintHit(ray:THREE.Raycaster,ground:THREE.Mesh,bank?:THREE.Mesh,bankOnly=false){
 const hit=(bank?ray.intersectObjects([ground,bank],false):ray.intersectObject(ground,false))[0];
 if(!hit||(bankOnly&&hit.object!==bank))return;
 if(bank){
  const {x,y,z}=hit.point,r=riverAt(x,z);
  if((hit.object===bank||r.distance<r.half+.18)&&y<r.water+.015)return;
 }
 return hit.point;
}
