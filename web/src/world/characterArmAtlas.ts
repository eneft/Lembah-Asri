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
