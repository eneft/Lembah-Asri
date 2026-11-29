import * as THREE from 'three';
import { WORLD_TERRAIN,worldTerrainUV } from './worldTerrainMasks.ts';
import {createWorldTerrainPaint,disposeWorldTerrainPaint,type WorldTerrainAlbedos} from './worldTerrainMaterial.ts';

export const WORLD_ATLAS_REVISION='world-albedo-baked-v1';
export function worldAtlasSize(maxTextureSize:number,lowMemory:boolean):number {
  const desired=lowMemory?2048:4096;
  return Math.min(desired,2**Math.floor(Math.log2(Math.max(1,maxTextureSize))));
}

/**
 * Render one absolute-UV albedo image offscreen. The blend is evaluated ONCE,
 * not per ground fragment every gameplay frame. Read back encoded sRGB bytes
 * so the resulting ordinary DataTexture is portable to Three.js JSON.
 */
export function bakeWorldAlbedo(renderer:THREE.WebGLRenderer,albedos:WorldTerrainAlbedos,size:number){
  if(!Number.isInteger(size)||size<64||size>renderer.capabilities.maxTextureSize)
    throw new Error('Unsupported world atlas size');
  const paint=createWorldTerrainPaint(albedos);
  const target=new THREE.WebGLRenderTarget(size,size,{
    format:THREE.RGBAFormat,type:THREE.UnsignedByteType,
    depthBuffer:false,stencilBuffer:false,generateMipmaps:false,
    minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
  });
  // Write sRGB-encoded bytes ourselves; no double transfer or tone mapping.
  target.texture.colorSpace=THREE.NoColorSpace;
  const shader=new THREE.ShaderMaterial({
    uniforms:{
      uTerrainWeights:{value:paint.mask},uWorldGrass:{value:paint.grass},uWorldDirt:{value:paint.dirt},
      uDomain:{value:new THREE.Vector4(WORLD_TERRAIN.minX,WORLD_TERRAIN.minZ,WORLD_TERRAIN.width,WORLD_TERRAIN.depth)}
    },
    vertexShader:'varying vec2 vAtlasUV; void main(){vAtlasUV=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:[
      'varying vec2 vAtlasUV;',
      'uniform sampler2D uTerrainWeights,uWorldGrass,uWorldDirt;',
      'uniform vec4 uDomain;',
      'vec3 encodeSRGB(vec3 c){c=clamp(c,0.,1.);return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}',
      'void main(){',
      'vec2 xz=uDomain.xy+vAtlasUV*uDomain.zw;',
      'vec4 w=texture2D(uTerrainWeights,vAtlasUV); w/=max(dot(w,vec4(1.)),.0001);',
      // The SAME pigments and detail scales as the approved preview.
      'vec2 q=xz*.25; vec2 wobble=.10*vec2(sin(xz.y*.34),cos(xz.x*.31));',
      'vec3 g=mix(texture2D(uWorldGrass,q+wobble).rgb,texture2D(uWorldGrass,mat2(.81,-.59,.59,.81)*q*.43+.37).rgb,.32);',
      // Atlas QA: ungraded grass measured sRGB ~156/149/38, far too ochre.
      // Grade the ORIGINAL LINEAR pigment to a calm jade-olive village meadow.
      // The same correction is applied inside/outside the bamboo fence.
      'g=g*vec3(.84,1.03,1.62)+vec3(0.,0.,.027);',
      'vec3 d=texture2D(uWorldDirt,xz*.28+wobble).rgb;',
      'd=mix(d,vec3(dot(d,vec3(.30,.59,.11))),.28)*vec3(.88,.94,.90);',
      'vec3 color=g*w.r+d*w.g+g*vec3(1.03,.98,.85)*w.b+d*vec3(.82,.84,.78)*w.a;',
      'gl_FragColor=vec4(encodeSRGB(color),1.);','}'
    ].join('\n'),
    depthTest:false,depthWrite:false,toneMapped:false
  });
  const scene=new THREE.Scene(),camera=new THREE.Camera();
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader);
  quad.frustumCulled=false;scene.add(quad);
  const prior=renderer.getRenderTarget();
  const viewport=renderer.getViewport(new THREE.Vector4());
  const scissor=renderer.getScissor(new THREE.Vector4());
  const scissorTest=renderer.getScissorTest();
  const oldXR=renderer.xr.enabled;
  const pixels=new Uint8Array(size*size*4);
  try{
    renderer.xr.enabled=false;
    renderer.setRenderTarget(target);
    renderer.setScissorTest(false);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
    // Failure must not replace the old working scene with an empty atlas.
    let nonempty=false;
    for(let i=0;i<pixels.length;i+=4*113){if(pixels[i]+pixels[i+1]+pixels[i+2]>0&&pixels[i+3]===255){nonempty=true;break;}}
    if(!nonempty)throw new Error('Empty terrain atlas readback');
  }finally{
    renderer.setRenderTarget(prior);
    renderer.setViewport(viewport);renderer.setScissor(scissor);
    renderer.setScissorTest(scissorTest);renderer.xr.enabled=oldXR;
    quad.geometry.dispose();shader.dispose();target.dispose();disposeWorldTerrainPaint(paint);
  }
  // WebGL readback starts at v=0. DataTexture flipY=false preserves this.
  const texture=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  texture.name='Lembah Asri — unified baked world albedo';
  texture.colorSpace=THREE.SRGBColorSpace;texture.flipY=false;
  texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  texture.userData.worldAtlasRevision=WORLD_ATLAS_REVISION;
  texture.needsUpdate=true;
  return texture;
}

/** Stamp a secondary global UV onto sculpted geometry; never destroy the
 * original alpha mask / garden painting UV0. The main terrain uses UV0.
 */
export function stampWorldAtlasUV(mesh:THREE.Mesh,attribute='uv1'){
  mesh.updateWorldMatrix(true,false);
  const p=mesh.geometry.getAttribute('position');
  const uv=new Float32Array(p.count*2),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
    const q=worldTerrainUV(v.x,v.z);uv[i*2]=q.u;uv[i*2+1]=q.v;
  }
  mesh.geometry.setAttribute(attribute,new THREE.BufferAttribute(uv,2));
}

/** One portable map, using the baked global UV. Alpha still uses channel 0.
 * A clone changes the sampler's UV channel, not the atlas pixel source.
 */
export function worldAtlasMap(atlas:THREE.Texture,channel:0|1=0){
  const map=channel===0?atlas:atlas.clone();
  map.channel=channel;map.needsUpdate=true;
  return map;
}
export function markWorldAtlas(material:THREE.MeshBasicMaterial,atlas:THREE.Texture,surface:string){
  material.userData.worldTerrainUV='single-global-atlas';
  material.userData.worldTerrainRevision=WORLD_TERRAIN.revision;
  material.userData.worldTerrainSurface=surface;
  material.userData.worldAtlasRevision=WORLD_ATLAS_REVISION;
  material.userData.worldAtlasSize=atlas.image.width;
  material.needsUpdate=true;
}

/** Encode the actual GPU-baked pixels, not a screenshot or a concept map.
 * PNG row zero is v=1, so standard Three.js TextureLoader flipY=true restores
 * the exact UV orientation of the runtime DataTexture (flipY=false).
 */
export function worldAtlasPNG(atlas:THREE.DataTexture):Promise<Blob>{
  const {data,width,height}=atlas.image;
  if(!(data instanceof Uint8Array)||data.length!==width*height*4)
    return Promise.reject(new Error('Invalid baked atlas pixels'));
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx)return Promise.reject(new Error('Cannot encode world atlas'));
  const image=ctx.createImageData(width,height);
  const stride=width*4;
  for(let row=0;row<height;row++){
    image.data.set(data.subarray(row*stride,(row+1)*stride),(height-1-row)*stride);
  }
  ctx.putImageData(image,0,0);
  return new Promise((resolve,reject)=>{
    canvas.toBlob(blob=>{
      canvas.width=canvas.height=0;
      if(blob)resolve(blob);else reject(new Error('Atlas PNG encoding failed'));
    },'image/png');
  });
}
