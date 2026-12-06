import * as THREE from 'three';
import {PLAN,PLAN_WALK} from './masterplanLayout.ts';

/** Bake the approved deck's actual paint, not a substitute wood texture.
 * The two ramps retain their existing vertices and collision. A short
 * painted soil transition at the outer ends joins the existing footpath. */
export function createBridgeApproachMaterial(renderer:THREE.WebGLRenderer,bridge:THREE.Object3D,geometry:THREE.BufferGeometry,terrain:THREE.CanvasTexture){
 const b=PLAN.bridge,w=PLAN_WALK,span=w.ramp;
 const size=256,target=new THREE.WebGLRenderTarget(size,size,{depthBuffer:true});
 target.texture.colorSpace=THREE.SRGBColorSpace;
 const camera=new THREE.OrthographicCamera(-.78,.78,span/2,-span/2,.1,30);
 camera.position.set(b.x,10,b.z);camera.up.set(0,0,-1);camera.lookAt(b.x,0,b.z);
 const bake=new THREE.Scene();bake.add(bridge.clone(true));
 const previous=renderer.getRenderTarget(),color=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
 const viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest(),xr=renderer.xr.enabled;
 const bytes=new Uint8Array(size*size*4);
 try{
  renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setScissorTest(false);
  renderer.setClearColor(0,0);renderer.clear();renderer.render(bake,camera);
  renderer.readRenderTargetPixels(target,0,0,size,size,bytes);
 }finally{renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.xr.enabled=xr;renderer.setClearColor(color,alpha);target.dispose()}
 const wood=document.createElement('canvas');wood.width=wood.height=size;
 const wc=wood.getContext('2d')!,im=wc.createImageData(size,size);
 let covered=0;for(let y=0;y<size;y++){
  im.data.set(bytes.subarray((size-1-y)*size*4,(size-y)*size*4),y*size*4);
 }
 for(let i=3;i<im.data.length;i+=4)if(im.data[i]>200)covered++;
 if(covered<size*size*.7)throw Error('Bridge deck texture bake incomplete');
 wc.putImageData(im,0,0);
 const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size*2;
 const ctx=canvas.getContext('2d')!;const land=terrain.image as HTMLCanvasElement;
 const bounds=PLAN.bounds;
 // The two halves each use a complete local wood patch. At the outer end
 // mix the already baked terrain pigments (same coordinates as the path).
 for(const side of [-1,1]){
  const top=side<0?0:size;
  ctx.fillStyle='#956d48';ctx.fillRect(0,top,size,size);ctx.drawImage(wood,0,top,size,size);
  const z0=b.z+side*b.length/2,z1=z0+side*span;
  const sx=(b.x-b.width/2-bounds.minX)/(bounds.maxX-bounds.minX)*land.width;
  const sw=b.width/(bounds.maxX-bounds.minX)*land.width;
  for(let row=0;row<size;row++){
   const t=side<0?1-(row+.5)/size:(row+.5)/size;
   const fade=THREE.MathUtils.smoothstep(t,.78,1);
   if(fade===0)continue;
   const z=z0+(z1-z0)*t;
   const sy=(z-bounds.minZ)/(bounds.maxZ-bounds.minZ)*land.height;
   ctx.globalAlpha=fade;ctx.drawImage(land,sx,sy,sw,1,0,top+row,size,1);
  }
  ctx.globalAlpha=1;
 }
 const pos=geometry.getAttribute('position'),uv=new Float32Array(pos.count*2);
 for(let i=0;i<pos.count;i++){
  const z=pos.getZ(i),side=z<b.z?-1:1;
  const t=THREE.MathUtils.clamp((Math.abs(z-b.z)-b.length/2)/span,0,1);
  const row=side<0?(1-t)*(size-1):size+t*(size-1);
  uv.set([THREE.MathUtils.clamp((pos.getX(i)-b.x)/b.width+.5,0,1),1-(row+.5)/(size*2)],i*2);
 }
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 map.name='Original bridge deck paint and footpath transition';
 const mat=new THREE.MeshBasicMaterial({map,toneMapped:false});mat.userData.bridgeFinish='original-deck-footpath-v1';return mat;
}
