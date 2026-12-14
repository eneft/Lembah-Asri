import {masterplanGroundPaint as paint} from './masterplanGroundPaint.ts';
import * as THREE from 'three';
import {terrainMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';
import {MEADOW_STYLE,sampleMeadowStyle} from './masterplanMeadowStyle.ts';
import {PLAN} from './masterplanLayout.ts';
import {bakeMasterplanSurface,masterplanExportUV} from './masterplanExport.ts';

const bounds=PLAN.bounds;
export const MASTERPLAN_ATLAS_SIZE=2048;
export const TERRAIN_UV_REVISION='masterplan-global-uv-v3';
export function createMasterplanTerrain(renderer:THREE.WebGLRenderer,geometry:THREE.BufferGeometry,grass:THREE.Texture,earth:THREE.Texture,studioPaint?:StudioTerrainLayer){
 // Stamp only UV; no copy of the full physical terrain or its index buffer.
 const positions=geometry.getAttribute('position'),uv=new Float32Array(positions.count*2);
 const meadowStyle=new Float32Array(positions.count*2);
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),s=sampleMeadowStyle(x,z);
  uv.set(masterplanExportUV(x,z,bounds),i*2);meadowStyle.set([s.patch,s.shelter],i*2);
 }
 geometry.setAttribute('meadowStyle',new THREE.BufferAttribute(meadowStyle,2));
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 const uniforms={grass:{value:grass},earth:{value:earth}};
 const sourceMat=new THREE.ShaderMaterial({uniforms,toneMapped:false,vertexShader:`
 attribute float earthWeight;attribute vec2 meadowStyle;varying vec2 worldXZ;varying vec2 vMeadowStyle;varying float dirt;varying vec3 n;
 void main(){worldXZ=position.xz;vMeadowStyle=meadowStyle;dirt=earthWeight;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:paint+`
 varying vec2 worldXZ;varying vec2 vMeadowStyle;varying float dirt;varying vec3 n;
 void main(){gl_FragColor=vec4(terrainPaint(worldXZ,dirt,n,vMeadowStyle),1.);
 #include <colorspace_fragment>
 }`});
 const source=new THREE.Mesh(geometry,sourceMat);source.name='Masterplan unified terrain';
 const baked=(()=>{try{return bakeMasterplanSurface(renderer,source,bounds,MASTERPLAN_ATLAS_SIZE)}finally{sourceMat.dispose()}})();
baked.mesh.geometry.dispose();baked.mesh.material.dispose();
 const map=baked.map;map.name='Masterplan unified terrain global albedo';map.userData.worldAtlasRevision=TERRAIN_UV_REVISION;
 map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
 material.userData.worldTerrainUV=TERRAIN_UV_REVISION;material.userData.worldAtlasRevision=TERRAIN_UV_REVISION;
 material.userData.liveDetail='same-pigment-near-far';
 material.userData.meadowPalette=MEADOW_STYLE.revision;
 material.onBeforeCompile=shader=>{
  if(studioPaint)Object.assign(shader.uniforms,studioPaint.uniforms);
  shader.uniforms.grass=uniforms.grass;shader.uniforms.earth=uniforms.earth;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute float earthWeight;attribute vec2 meadowStyle;varying vec2 vMeadowStyle;varying vec2 planXZ;varying vec3 planNormal;varying float planDirt;varying vec3 planWorld;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   planXZ=position.xz;vMeadowStyle=meadowStyle;planNormal=normal;planDirt=earthWeight;planWorld=(modelMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 vMeadowStyle;varying vec2 planXZ;varying vec3 planNormal;varying float planDirt;varying vec3 planWorld;
   `+paint+(studioPaint?terrainMaskGLSL:'')).replace('#include <map_fragment>',`#include <map_fragment>
   float nearDetail=1.-smoothstep(14.,48.,distance(cameraPosition,planWorld));
   diffuseColor.rgb=mix(diffuseColor.rgb,terrainPaint(planXZ,planDirt,planNormal,vMeadowStyle),nearDetail);
   ${studioPaint?`
    float studioPaintAmount=studioTerrainAt(planXZ);
    if(abs(studioPaintAmount)>.004){
     vec3 studioTarget=terrainPaint(planXZ,step(0.,studioPaintAmount),planNormal,vMeadowStyle);
     diffuseColor.rgb=mix(diffuseColor.rgb,studioTarget,min(1.,abs(studioPaintAmount)));
    }
   `:''}
  `);
 };
 material.customProgramCacheKey=()=>TERRAIN_UV_REVISION+(studioPaint?'-paint':'');
 material.addEventListener('dispose',()=>{map.dispose();baked.canvas.width=baked.canvas.height=0});
 const ground=new THREE.Mesh(geometry,material);ground.name=source.name;
 return ground;
}
