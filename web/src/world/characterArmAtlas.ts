import * as THREE from 'three';

// The uploaded 4K character has hundreds of very small UV islands even on
// smooth forearms. At a distant/mobile camera, coarse mips mix neighboring
// islands with unrelated dark hair and clothing. Keep fine mip sampling
// only on arm-influenced triangles; do not rewrite the atlas or skin weights.
export const ARM_ATLAS_ATTRIBUTE='armAtlasProtection';
export const ARM_ATLAS_MAX_FOOTPRINT=4;
export function markCharacterArms(mesh:THREE.SkinnedMesh){
 const geometry=mesh.geometry,indices=geometry.getAttribute('skinIndex'),weights=geometry.getAttribute('skinWeight');
 const position=geometry.getAttribute('position');
 if(!indices||!weights||!position||indices.count!==position.count||weights.count!==position.count)return false;
 const arms=mesh.skeleton.bones.map(b=>/mixamorig:?(Left|Right)(Arm|ForeArm|Hand.*)$/i.test(b.name));
 const mask=new Float32Array(position.count);
 let count=0;
 for(let i=0;i<mask.length;i++){
  const w=(arms[indices.getX(i)]?weights.getX(i):0)+(arms[indices.getY(i)]?weights.getY(i):0)+(arms[indices.getZ(i)]?weights.getZ(i):0)+(arms[indices.getW(i)]?weights.getW(i):0);
  mask[i]=THREE.MathUtils.smoothstep(w,.22,.85);
  if(mask[i]>.01)count++;
 }
 if(!count)return false;
 geometry.setAttribute(ARM_ATLAS_ATTRIBUTE,new THREE.BufferAttribute(mask,1));
 mesh.userData.armAtlasProtection={revision:1,vertices:count,maxFootprint:ARM_ATLAS_MAX_FOOTPRINT};
 return true;
}
export function protectCharacterArmAtlas(material:THREE.MeshBasicMaterial){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);
  shader.vertexShader='attribute float armAtlasProtection;\nvarying float vArmAtlasProtection;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArmAtlasProtection = armAtlasProtection;');
  // Retain the Three.js map chunk (including color decoding). Only choose
  // a finer mip for the arm, with derivatives evaluated outside any branch.
  const map=THREE.ShaderChunk.map_fragment.replace(/texture2D\s*\(\s*map\s*,\s*vMapUv\s*\)/,
   'mix(texture2D(map,vMapUv), textureGrad(map,vMapUv,armDx*armScale,armDy*armScale), vArmAtlasProtection)');
  if(map===THREE.ShaderChunk.map_fragment)throw Error('Unsupported character map shader chunk');
  shader.fragmentShader='varying float vArmAtlasProtection;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
#ifdef USE_MAP
 vec2 armDx=dFdx(vMapUv), armDy=dFdy(vMapUv);
 vec2 armSize=vec2(textureSize(map,0));
 float armFootprint=max(length(armDx*armSize),length(armDy*armSize));
 float armScale=min(1.0, ${ARM_ATLAS_MAX_FOOTPRINT.toFixed(1)} / max(armFootprint,0.0001));
#endif
${map}`);
 };
 material.customProgramCacheKey=()=>key+'|character-arm-atlas-v1';
 material.userData.armAtlasProtection='fine-mip-1024';
 return material;
}


type UVSample={u:number;v:number};
type RGB=[number,number,number];
type SampleAtlas=(points:UVSample[])=>RGB[];
/** Reconstruct continuous skin shading from the original atlas, not a flat
 * substitute skin color. FBX duplicates corners at UV seams; group by bind
 * position, average interior texels, and gently smooth along mesh edges.
 * No position, index, UV, normal, bone or weight is changed. */
export function bakeArmSeamColors(mesh:THREE.SkinnedMesh,sampleAtlas:SampleAtlas){
 const g=mesh.geometry,p=g.getAttribute('position'),uv=g.getAttribute('uv'),arm=g.getAttribute(ARM_ATLAS_ATTRIBUTE);
 if(!p||!uv||!arm||p.count!==uv.count)return false;
 g.computeBoundingBox();const box=g.boundingBox!;
 const width=box.max.x-box.min.x,center=(box.min.x+box.max.x)*.5;
 if(width<=0)return false;
 const eps=width*1e-5;
 type Weld={ids:number[];sampleIds:number[];neighbors:Set<Weld>;mask:number;rgb:RGB};
 const welds=new Map<string,Weld>(),groups:(Weld|undefined)[]=Array(p.count);
 // The verified T-pose has exposed arm skin beyond 46% of half-width.
 // Fade out before the fingertip details; retain cuff and clothing atlas.
 for(let i=0;i<p.count;i++){
  const reach=Math.abs(p.getX(i)-center)/(width*.5);
  const mask=THREE.MathUtils.smoothstep(reach,.435,.465)*(1-THREE.MathUtils.smoothstep(reach,.84,.94))*arm.getX(i);
  if(mask<=.001)continue;
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v/eps)).join(',');
  let group=welds.get(key);if(!group){group={ids:[],sampleIds:[],neighbors:new Set(),mask:1,rgb:[0,0,0]};welds.set(key,group);}
  group.ids.push(i);group.mask=Math.min(group.mask,mask);groups[i]=group;
 }
 const points:UVSample[]=[];
 const n=g.index?.count??p.count;
 for(let i=0;i+2<n;i+=3){
  const ids=[0,1,2].map(k=>g.index?g.index.getX(i+k):i+k);
  const centerU=ids.reduce((sum,j)=>sum+uv.getX(j),0)/3,centerV=ids.reduce((sum,j)=>sum+uv.getY(j),0)/3;
  for(const j of ids){
   const w=groups[j];if(!w)continue;
   // Sample inside the owning UV triangle instead of its contaminated edge.
   w.sampleIds.push(points.length);points.push({u:.78*uv.getX(j)+.22*centerU,v:.78*uv.getY(j)+.22*centerV});
   for(const k of ids){const other=groups[k];if(other&&other!==w)w.neighbors.add(other);}
  }
 }
 if(!points.length)return false;
 const pixels=sampleAtlas(points);if(pixels.length!==points.length)return false;
 const valid=new Set<Weld>();
 const median=(v:number[])=>{v.sort((a,b)=>a-b);const i=Math.floor(v.length/2);return v.length%2?v[i]:(v[i-1]+v[i])/2;};
 for(const w of welds.values()){
  // Original exposed skin is warm orange, unlike the cream shirt or dark sash.
  const colors=w.sampleIds.map(i=>pixels[i]).filter(([r,g,b])=>r>145&&r-g>44&&g-b>25&&g>65);
  if(!colors.length||colors.length<w.sampleIds.length*.5)continue;
  w.rgb=[0,1,2].map(k=>median(colors.map(c=>c[k]))) as RGB;valid.add(w);
 }
 if(!valid.size)return false;
 const smooth=new Map<Weld,RGB>();
 for(const w of valid){
  const neighbors=[...w.neighbors].filter(o=>valid.has(o));
  const rgb=neighbors.length?w.rgb.map((v,k)=>v*.82+.18*neighbors.reduce((sum,o)=>sum+o.rgb[k],0)/neighbors.length) as RGB:w.rgb;
  smooth.set(w,rgb);
 }
 const colors=new Float32Array(p.count*3),mask=new Float32Array(p.count),color=new THREE.Color();
 let repaired=0,fullyWelded=0;
 for(const w of valid){
  const rgb=smooth.get(w)!;color.setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,THREE.SRGBColorSpace);
  if(w.ids.length>1&&w.mask>.99)fullyWelded++;
  for(const i of w.ids){colors.set([color.r,color.g,color.b],i*3);mask[i]=w.mask;repaired++;}
 }
 g.setAttribute('armSeamColor',new THREE.BufferAttribute(colors,3));g.setAttribute('armSeamMask',new THREE.BufferAttribute(mask,1));
 mesh.userData.armSeamRepair={revision:2,vertices:repaired,welds:valid.size,fullyWelded,source:'original-atlas-interior'};
 return true;
}

/** Compact one-time pixel gather: a tiny temporary canvas instead of a
 * second 4096x4096 bitmap. Source remains unmodified and no extra GPU map. */
export function prepareArmSeamRepair(mesh:THREE.SkinnedMesh,atlas:THREE.Texture){
 if(typeof document==='undefined'||!atlas.image)return false;
 const image=atlas.image as HTMLImageElement,width=image.naturalWidth||image.width,height=image.naturalHeight||image.height;
 if(!width||!height)return false;
 const canvas=document.createElement('canvas');
 try{
  return bakeArmSeamColors(mesh,points=>{
   canvas.width=256;canvas.height=Math.ceil(points.length/256);
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return [];
   ctx.imageSmoothingEnabled=false;
   points.forEach(({u,v},i)=>{
    const x=THREE.MathUtils.clamp(Math.floor(u*width),0,width-1),y=THREE.MathUtils.clamp(Math.floor((atlas.flipY?1-v:v)*height),0,height-1);
    ctx.drawImage(image,x,y,1,1,i%256,Math.floor(i/256),1,1);
   });
   const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   return points.map((_,i)=>[pixels[i*4],pixels[i*4+1],pixels[i*4+2]]);
  });
 }finally{canvas.width=canvas.height=1;}
}
export function applyArmSeamRepair(material:THREE.MeshBasicMaterial){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  previous.call(material,shader,renderer);
  shader.vertexShader='attribute vec3 armSeamColor;\nattribute float armSeamMask;\nvarying vec3 vArmSeamColor;\nvarying float vArmSeamMask;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvArmSeamColor=armSeamColor;\nvArmSeamMask=armSeamMask;');
  shader.fragmentShader='varying vec3 vArmSeamColor;\nvarying float vArmSeamMask;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vArmSeamColor,vArmSeamMask);');
 };
 material.customProgramCacheKey=()=>key+'|character-arm-seam-v2';
 material.userData.armAtlasProtection='welded-original-skin';
 return material;
}
