import * as THREE from 'three';
export type StudioAxis='xz'|'x'|'y'|'z';

/** Screen pixels per world unit along a single selected axis. */
export function projectStudioAxis(axis:Exclude<StudioAxis,'xz'>,origin:THREE.Vector3,camera:THREE.Camera,width:number,height:number){
 const unit=origin.clone();unit[axis]+=1;
 const p=origin.clone().project(camera),q=unit.project(camera);
 return new THREE.Vector2((q.x-p.x)*width/2,(p.y-q.y)*height/2);
}

export function studioAxisDistance(dx:number,dy:number,projected:THREE.Vector2,axis:Exclude<StudioAxis,'xz'>){
 const lengthSq=projected.lengthSq();
 if(lengthSq>=4)return (dx*projected.x+dy*projected.y)/lengthSq;
 // Maintain a usable control when the camera looks almost directly along that axis.
 return axis==='y'?-dy*.04:dx*.04;
}
