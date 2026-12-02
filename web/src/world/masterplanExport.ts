import * as THREE from 'three';
import {createWorldExportSnapshot,serializeWorldScene} from './worldExport.ts';
import {PLAN} from './masterplanLayout.ts';
import {masterplanBladeGeometry} from './masterplanMeadow.ts';

type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
export function masterplanExportUV(x:number,z:number,b:Bounds){
 return [(x-b.minX)/(b.maxX-b.minX), (b.maxZ-z)/(b.maxZ-b.minZ)] as const;
}
export function exportSurfaceGeometry(source:THREE.BufferGeometry,b:Bounds){
 const geometry=new THREE.BufferGeometry().copy(source);
 const p=geometry.getAttribute('position'),uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++)uv.set(masterplanExportUV(p.getX(i),p.getZ(i),b),i*2);
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));return geometry;
}
/** Render the actual shader from directly above, then embed its pixels as
 * a portable sRGB canvas texture. No mutation of the gameplay mesh/material. */
export function bakeMasterplanSurface(renderer:THREE.WebGLRenderer,source:THREE.Mesh,b:Bounds,size:number){
 const width=size,height=Math.max(1,Math.round(size*(b.maxZ-b.minZ)/(b.maxX-b.minX)));
 const target=new THREE.WebGLRenderTarget(width,height,{depthBuffer:true,stencilBuffer:false});
 target.texture.colorSpace=THREE.SRGBColorSpace;
 const camera=new THREE.OrthographicCamera(-(b.maxX-b.minX)/2,(b.maxX-b.minX)/2,(b.maxZ-b.minZ)/2,-(b.maxZ-b.minZ)/2,.1,200);
 camera.position.set((b.minX+b.maxX)/2,100,(b.minZ+b.maxZ)/2);camera.up.set(0,0,-1);camera.lookAt(camera.position.x,0,camera.position.z);
 const bakeScene=new THREE.Scene();bakeScene.add(source.clone(false));
 const previous=renderer.getRenderTarget(),color=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
 const viewport=renderer.getViewport(new THREE.Vector4()),scissor=renderer.getScissor(new THREE.Vector4()),scissorTest=renderer.getScissorTest(),xr=renderer.xr.enabled;
 const bytes=new Uint8Array(width*height*4);
 try{renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.setClearColor(0,1);renderer.clear();renderer.render(bakeScene,camera);renderer.readRenderTargetPixels(target,0,0,width,height,bytes)}
 finally{renderer.setRenderTarget(previous);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);renderer.xr.enabled=xr;renderer.setClearColor(color,alpha);target.dispose()}
 let colored=0;for(let i=0;i<bytes.length;i+=4*113){if(bytes[i]+bytes[i+1]+bytes[i+2]>12&&bytes[i+3]===255)colored++}
 if(colored===0)throw new Error('Empty baked surface: '+source.name);
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas atlas tidak tersedia');
 const image=ctx.createImageData(width,height);
 for(let y=0;y<height;y++)image.data.set(bytes.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);
 ctx.putImageData(image,0,0);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.name=source.name+' baked albedo';
 map.userData.worldAtlasRevision='masterplan-v1-baked';
 const geometry=exportSurfaceGeometry(source.geometry,b);
 const material=new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(geometry,material);mesh.name=source.name;return {mesh,map,canvas};
}
function meshBounds(mesh:THREE.Mesh):Bounds{
 const b=new THREE.Box3().setFromObject(mesh);return {minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z};
}
export async function exportMasterplan(renderer:THREE.WebGLRenderer,scene:THREE.Scene,ground:THREE.Mesh,water:THREE.Mesh,garden:THREE.Mesh,excluded:ReadonlySet<THREE.Object3D>,kind:'png'|'json'|'glb'){
 // The stage-5 live terrain already owns a portable, globally mapped atlas.
 // Export that very texture instead of re-rendering/recompressing it.
 const native=ground.material instanceof THREE.MeshBasicMaterial&&
  ground.material.map instanceof THREE.CanvasTexture&&
  ground.material.userData.worldTerrainUV&&
  ground.material.map.userData.worldAtlasRevision===ground.material.userData.worldTerrainUV
  ?ground.material.map:undefined;
 const terrain=native?undefined:bakeMasterplanSurface(renderer,ground,PLAN.bounds,2048);
 const canvas=native?native.image as HTMLCanvasElement:terrain!.canvas;
 const baked=terrain?[terrain]:[];const exportGrass=new Map<number,THREE.BufferGeometry>();
 try{
  if(kind==='png')return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG atlas gagal')),'image/png'));
  baked.push(bakeMasterplanSurface(renderer,water,meshBounds(water),1024),bakeMasterplanSurface(renderer,garden,meshBounds(garden),512));
  const omit=new Set([...excluded,water,garden]);if(!native)omit.add(ground);
  // Static scene omits transient sprites and runtime-only shader helpers;
  // the three real surfaces are reinserted with portable UVs and textures.
  const {snapshot}=createWorldExportSnapshot(scene,omit,true);
  for(const b of baked)snapshot.add(b.mesh);
  snapshot.traverse(o=>{if(o instanceof THREE.InstancedMesh&&o.userData.masterplanMeadow){const v=Number(o.userData.variant);let g=exportGrass.get(v);if(!g){g=masterplanBladeGeometry(v,1);exportGrass.set(v,g)}o.geometry=g;o.userData.lod=1;}});
  if(kind==='json')return new Blob([serializeWorldScene(snapshot)],{type:'application/json'});
  const {exportWorldGLB}=await import('./worldGlbExport.ts');
  return new Blob([await exportWorldGLB(snapshot)],{type:'model/gltf-binary'});
 }finally{for(const g of exportGrass.values())g.dispose();for(const b of baked){b.mesh.geometry.dispose();b.mesh.material.dispose();b.map.dispose();b.canvas.width=b.canvas.height=0}}
}
