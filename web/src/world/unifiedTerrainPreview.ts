import * as THREE from 'three';
import { createUnifiedWorldTerrain,worldTerrainGrassAllowed } from './worldTerrain.ts';
import { bakeWorldAlbedo,worldAtlasSize,stampWorldAtlasUV,worldAtlasMap,markWorldAtlas } from './worldTerrainAtlas.ts';
import { loadUnifiedHomeGrass } from './unifiedHomeGrass.ts';
import { loadHomeFootpathPaint } from './homeFootpathPaint.ts';
import { carveVisualCreek } from './homeCreek.ts';
import { createInstancedGrass } from './lowPolyGrass.ts';
import { conformWorldGrass } from './worldTerrainCover.ts';
import { homeLandscapeHeight } from './homeLandscape.ts';
import { HOME_AREA,inHomeArea } from './sceneAreas.ts';
import type { HomeStage } from './homeStage.ts';

export const RETIRED_TERRAIN_OVERLAYS=[
  'Worn central courtyard','Path from the house gate to the village',
  'Worn earth connection from yard to outside gate','House entrance footpath',
  'Seamless house footing soil-to-terrain transition'
] as const;
const SHOULDERS=['West bank sculpted meadow terrain','East bank sculpted meadow terrain'];
const BANKS=['Soft west creek bank','Soft east creek bank'];
export function isUnifiedTerrainPreview(search:string){
  const q=new URLSearchParams(search);
  return q.get('terrain')==='unified'&&q.get('scene')!=='legacy'&&q.get('bab')!=='pulang';
}
type BasicMesh=THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
function basicMesh(root:THREE.Object3D,name:string):BasicMesh|undefined{
  const mesh=root.getObjectByName(name);
  return mesh instanceof THREE.Mesh&&mesh.material instanceof THREE.MeshBasicMaterial
    ?mesh as BasicMesh:undefined;
}

/** Atomic opt-in visual migration. All source assets and required nodes must
 * exist before ANY existing surface is hidden. Collision is never replaced.
 */
export async function activateUnifiedHomeTerrain(scene:THREE.Scene,home:HomeStage,
  oldGround:THREE.Mesh,oldGrass:THREE.Group,renderer:THREE.WebGLRenderer,lowMemory:boolean){
  const [grass,dirt]=await Promise.all([loadUnifiedHomeGrass(),loadHomeFootpathPaint()]);
  if(!grass||!dirt)return false;
  const clearing=basicMesh(home.root,'Childhood courtyard - earth clearing');
  const painted=basicMesh(home.root,'Painted childhood courtyard');
  const garden=painted??clearing;
  const shoulders=SHOULDERS.map(name=>basicMesh(home.root,name));
  const banks=BANKS.map(name=>basicMesh(home.root,name));
  const retired=RETIRED_TERRAIN_OVERLAYS.map(name=>home.root.getObjectByName(name));
  if(!garden?.geometry.getAttribute('gardenPaint')||!clearing||
    shoulders.some(x=>!x)||banks.some(x=>!x)||retired.some(x=>!x))return false;

  const size=worldAtlasSize(renderer.capabilities.maxTextureSize,lowMemory);
  const atlas=bakeWorldAlbedo(renderer,{grass,dirt},size);
  // Create ONLY a native texture-backed terrain material in the game.
  const ground=createUnifiedWorldTerrain({grass,dirt},512,undefined,atlas);
  const secondary=worldAtlasMap(atlas,1);
  ground.material.addEventListener('dispose',()=>{secondary.dispose();atlas.dispose();});
  // Preserve geometry and garden state; the new base is drawn before garden
  // pigment. Keep the garden's own local UVs for planting and watering.
  const gardenMat=new THREE.MeshBasicMaterial({color:0xffffff,map:secondary,transparent:false,
    depthWrite:true,toneMapped:false,side:garden.material.side});
  home.garden.bind(gardenMat);
  const farmShader=gardenMat.onBeforeCompile;
  gardenMat.onBeforeCompile=(shader,render)=>{
    farmShader.call(gardenMat,shader,render);
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',
      '#include <alphamap_fragment>\nif(vPlotPaint.z<=.00001)discard;');
  };
  markWorldAtlas(gardenMat,atlas,'garden');
  const shoulderMats=shoulders.map(mesh=>{
    const old=mesh!.material;
    const mat=new THREE.MeshBasicMaterial({
      color:0xffffff,map:secondary,toneMapped:false,alphaMap:old.alphaMap,
      transparent:old.transparent,depthWrite:old.depthWrite,side:old.side,
      polygonOffset:old.polygonOffset,polygonOffsetFactor:old.polygonOffsetFactor,
      polygonOffsetUnits:old.polygonOffsetUnits
    });
    markWorldAtlas(mat,atlas,'shoulder');
    return mat;
  });
  const cover=createInstancedGrass(73137,(x,z)=>
    inHomeArea(x,z,HOME_AREA.scenicGrassPadding)&&worldTerrainGrassAllowed(x,z),
    homeLandscapeHeight);
  // Commit prepared visual objects together; no frame has missing terrain.
  stampWorldAtlasUV(garden);
  garden.material=gardenMat;
  garden.visible=true;
  carveVisualCreek(garden);
  if(clearing!==garden)clearing.visible=false;
  shoulders.forEach((mesh,i)=>{stampWorldAtlasUV(mesh!);mesh!.material=shoulderMats[i];});
  // Keep original wet bank/stone textures below the waterline; blend the
  // very same baked atlas onto the upper lip without replacing its UVs.
  banks.forEach(mesh=>{
    const mat=mesh!.material;
    const previous=mat.onBeforeCompile;
    const oldKey=mat.customProgramCacheKey();
    mat.onBeforeCompile=(shader,render)=>{
      previous.call(mat,shader,render);
      shader.uniforms.uBakedWorldAlbedo={value:atlas};
      shader.vertexShader='varying vec3 vBakedBankWorld;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nvBakedBankWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader='varying vec3 vBakedBankWorld;\nuniform sampler2D uBakedWorldAlbedo;\n'+
        shader.fragmentShader.replace('#include <color_fragment>',[
          '#include <color_fragment>',
          'vec2 bankAtlasUV=(vBakedBankWorld.xz-vec2(-79.,-48.))/vec2(88.,94.);',
          'diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(uBakedWorldAlbedo,bankAtlasUV).rgb,smoothstep(-.15,.055,vBakedBankWorld.y));'
        ].join('\n'));
    };
    mat.customProgramCacheKey=()=>oldKey+'|baked-world-bank-v1';
    markWorldAtlas(mat,atlas,'bank');
  });
  retired.forEach(mesh=>{mesh!.visible=false;});
  oldGround.visible=false;
  oldGrass.visible=false;
  const yardCover=home.root.getObjectByName('Childhood home organic ground details');
  const exteriorCover=conformWorldGrass(cover,atlas);
  const courtyardCover=yardCover?conformWorldGrass(yardCover,atlas):{count:0,removed:0};
  ground.userData.worldGroundCover={exterior:exteriorCover,courtyard:courtyardCover};
  scene.add(ground,cover);
  return true;
}
