import * as THREE from 'three';
import {PLAN} from './masterplanLayout.ts';
import {bakeMasterplanSurface,masterplanExportUV} from './masterplanExport.ts';

const bounds=PLAN.bounds;
export const MASTERPLAN_ATLAS_SIZE=2048;
export const TERRAIN_UV_REVISION='masterplan-global-uv-v2';
// Same paint function for the global atlas and live detail. The coordinate
// blend is continuous across the entire world, including inside/outside fences.
// Lift only meadow albedo towards sunlit yellow-green, in linear RGB.
// The original texture detail remains in every channel; avoid hard clipping.
// Applied before the earth mask, so paths and garden remain unchanged.
export const MEADOW_ATLAS_LIFT=[.40,.35,.045] as const;
const paint=`
uniform sampler2D grass,earth;
vec3 terrainPaint(vec2 q,float dirt,vec3 n){
 vec2 rotated=mat2(.81,-.39,.39,.81)*q;
 float meadowVariation=.5+.5*sin(q.x*.087+sin(q.y*.105)*1.7)*cos(q.y*.091-q.x*.047);
 vec3 a=mix(texture2D(grass,q*.25).rgb,texture2D(grass,rotated*.61).rgb,.26+.16*meadowVariation);
 a=mix(a,texture2D(grass,mat2(.56,.83,-.83,.56)*q*.115+vec2(.23,.47)).rgb,.13);
 a*=vec3(.86,1.03,.84)*mix(.95,1.035,meadowVariation);
 a=mix(a,vec3(1.),vec3(${MEADOW_ATLAS_LIFT.join(',')}));
 vec3 b=mix(texture2D(earth,q*.40).rgb,texture2D(earth,q*.83+vec2(.41,.17)).rgb,.32);
 vec3 c=mix(a,b,smoothstep(.06,.94,dirt));
 float slope=.85+.15*max(0.,dot(normalize(n),normalize(vec3(-.35,1.,.22))));
 return c*slope;
}
`;
export function createMasterplanTerrain(renderer:THREE.WebGLRenderer,geometry:THREE.BufferGeometry,grass:THREE.Texture,earth:THREE.Texture){
 // Stamp only UV; no copy of the full physical terrain or its index buffer.
 const positions=geometry.getAttribute('position'),uv=new Float32Array(positions.count*2);
 for(let i=0;i<positions.count;i++)uv.set(masterplanExportUV(positions.getX(i),positions.getZ(i),bounds),i*2);
 geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 const uniforms={grass:{value:grass},earth:{value:earth}};
 const sourceMat=new THREE.ShaderMaterial({uniforms,toneMapped:false,vertexShader:`
 attribute float earthWeight;varying vec2 worldXZ;varying float dirt;varying vec3 n;
 void main(){worldXZ=position.xz;dirt=earthWeight;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,fragmentShader:paint+`
 varying vec2 worldXZ;varying float dirt;varying vec3 n;
 void main(){gl_FragColor=vec4(terrainPaint(worldXZ,dirt,n),1.);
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
 material.userData.meadowPalette='sunlit-atlas-dark-blades-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.grass=uniforms.grass;shader.uniforms.earth=uniforms.earth;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   attribute float earthWeight;varying vec2 planXZ;varying vec3 planNormal;varying float planDirt;varying vec3 planWorld;
  `).replace('#include <begin_vertex>',`#include <begin_vertex>
   planXZ=position.xz;planNormal=normal;planDirt=earthWeight;planWorld=(modelMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 planXZ;varying vec3 planNormal;varying float planDirt;varying vec3 planWorld;
   `+paint).replace('#include <map_fragment>',`#include <map_fragment>
   float nearDetail=1.-smoothstep(14.,48.,distance(cameraPosition,planWorld));
   diffuseColor.rgb=mix(diffuseColor.rgb,terrainPaint(planXZ,planDirt,planNormal),nearDetail);
  `);
 };
 material.customProgramCacheKey=()=>TERRAIN_UV_REVISION;
 material.addEventListener('dispose',()=>{map.dispose();baked.canvas.width=baked.canvas.height=0});
 const ground=new THREE.Mesh(geometry,material);ground.name=source.name;
 return ground;
}
