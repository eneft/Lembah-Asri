import * as THREE from 'three';
import {PLAN} from './masterplanLayout.ts';
export const MEADOW_PIGMENT='atlas-matched-grass-v1';
// Linear RGB multipliers, applied to the actual atlas pigment. Keep root
// value near the ground and the blade average darker than the atlas.
export const BLADE_PIGMENT=Object.freeze({root:[.93,.95,.92],mid:[.49,.62,.42],tip:[.78,.84,.66]});
export function meadowAtlasPixel(x:number,z:number,width:number,height:number){
 const b=PLAN.bounds;
 return [Math.min(width-1,Math.max(0,Math.round((x-b.minX)/(b.maxX-b.minX)*(width-1)))),Math.min(height-1,Math.max(0,Math.round((z-b.minZ)/(b.maxZ-b.minZ)*(height-1))))] as const;
}
export function atlasGrassPigment(data:Uint8ClampedArray,width:number,height:number,x:number,z:number,tint:number,out=new THREE.Color()){
 const [px,py]=meadowAtlasPixel(x,z,width,height),i=(py*width+px)*4;
 return out.setRGB(data[i]/255,data[i+1]/255,data[i+2]/255,THREE.SRGBColorSpace).multiplyScalar(.93+.06*tint);
}
/** One readback, at low resolution, not one canvas read per instance.
 * The existing atlas is never altered; colors survive ordinary GLB export. */
export function makeMeadowPigmentSampler(atlas:THREE.CanvasTexture){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=Math.round(512*atlas.image.height/atlas.image.width);
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('Meadow pigment canvas unavailable');
 ctx.drawImage(atlas.image,0,0,canvas.width,canvas.height);
 const w=canvas.width,h=canvas.height,data=ctx.getImageData(0,0,w,h).data;
 canvas.width=canvas.height=0;
 return (x:number,z:number,tint:number,out:THREE.Color)=>atlasGrassPigment(data,w,h,x,z,tint,out);
}
