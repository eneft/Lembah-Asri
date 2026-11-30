import * as THREE from 'three';
import { createUnifiedWorldTerrain } from './worldTerrain.ts';
import { bakeWorldAlbedo,worldAtlasSize,stampWorldAtlasUV,worldAtlasMap,markWorldAtlas } from './worldTerrainAtlas.ts';
import { loadWorldTerrainAlbedos,createWorldTerrainPaint,bindWorldTerrainPaint,disposeWorldTerrainPaint } from './worldTerrainMaterial.ts';
import { carveVisualCreek } from './homeCreek.ts';
import { conformWorldGrass } from './worldTerrainCover.ts';
import { createSpringMeadow,springGrassAllowed } from './springMeadow.ts';
import { createSpringWildflowers } from './springWildflowers.ts';
import {createSpringUnderstory} from './springUnderstory.ts';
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
  return q.get('terrain')!=='legacy'&&q.get('scene')!=='legacy'&&q.get('bab')!=='pulang';
}
type BasicMesh=THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
function basicMesh(root:THREE.Object3D,name:string):BasicMesh|undefined{
  const mesh=root.getObjectByName(name);
  return mesh instanceof THREE.Mesh&&mesh.material instanceof THREE.MeshBasicMaterial
    ?mesh as BasicMesh:undefined;
}

/** Atomic default visual migration (legacy terrain is an explicit opt-out). All source assets and required nodes must
 * exist before ANY existing surface is hidden. Collision is never replaced.
 */
export async function activateUnifiedHomeTerrain(scene:THREE.Scene,home:HomeStage,
  oldGround:THREE.Mesh,oldGrass:THREE.Group,renderer:THREE.WebGLRenderer,lowMemory:boolean){
  const albedos=await loadWorldTerrainAlbedos();
  if(!albedos)return false;
  const clearing=basicMesh(home.root,'Childhood courtyard - earth clearing');
  const painted=basicMesh(home.root,'Painted childhood courtyard');
  const garden=painted??clearing;
  const shoulders=SHOULDERS.map(name=>basicMesh(home.root,name));
  const banks=BANKS.map(name=>basicMesh(home.root,name));
  const retired=RETIRED_TERRAIN_OVERLAYS.map(name=>home.root.getObjectByName(name));
  if(!garden?.geometry.getAttribute('gardenPaint')||!clearing||
    shoulders.some(x=>!x)||banks.some(x=>!x)||retired.some(x=>!x))return false;

  const size=worldAtlasSize(renderer.capabilities.maxTextureSize,lowMemory);
  const atlas=bakeWorldAlbedo(renderer,albedos,size);
  // Keep one baked native atlas for export and the global UV layout. The
  // runtime samples its original pigments with the SAME control map/function
  // so near-camera detail does not depend on the baked atlas pixel density.
  const ground=createUnifiedWorldTerrain(albedos,512,undefined,atlas);
  const secondary=worldAtlasMap(atlas,1);
  const paint=createWorldTerrainPaint(albedos);
  bindWorldTerrainPaint(ground.material,paint,'ground');
  ground.material.addEventListener('dispose',()=>{secondary.dispose();atlas.dispose();disposeWorldTerrainPaint(paint);});
  // Preserve geometry and garden state; the new base is drawn before garden
  // pigment. Keep the garden's own local UVs for planting and watering.
  const gardenMat=new THREE.MeshBasicMaterial({color:0xffffff,map:secondary,transparent:false,
    depthWrite:true,toneMapped:false,side:garden.material.side});
  home.garden.bind(gardenMat);
  bindWorldTerrainPaint(gardenMat,paint,'garden');
  markWorldAtlas(gardenMat,atlas,'garden');
  const shoulderMats=shoulders.map(mesh=>{
    const old=mesh!.material;
    const mat=new THREE.MeshBasicMaterial({
      color:0xffffff,map:secondary,toneMapped:false,alphaMap:old.alphaMap,
      transparent:old.transparent,depthWrite:old.depthWrite,side:old.side,
      polygonOffset:old.polygonOffset,polygonOffsetFactor:old.polygonOffsetFactor,
      polygonOffsetUnits:old.polygonOffsetUnits
    });
    bindWorldTerrainPaint(mat,paint,'shoulder');
    markWorldAtlas(mat,atlas,'shoulder');
    return mat;
  });
  // Prepare actual grass geometry before retiring any existing terrain.
  // The same coordinate mask defines visual paint and every grass/flower root.
  const allowPaintedGround=springGrassAllowed;
  const springMeadow=createSpringMeadow(lowMemory,allowPaintedGround);
  const wildflowers=createSpringWildflowers(lowMemory,allowPaintedGround);
  const understory=createSpringUnderstory(lowMemory);
  // Commit prepared visual objects together; no frame has missing terrain.
  stampWorldAtlasUV(garden);
  garden.material=gardenMat;
  garden.visible=true;
  carveVisualCreek(garden);
  if(clearing!==garden)clearing.visible=false;
  shoulders.forEach((mesh,i)=>{stampWorldAtlasUV(mesh!);mesh!.material=shoulderMats[i];});
  // Preserve wet bank/stone shaders below water; the shared live pigment
  // replaces only the upper lip, matching the adjacent unified terrain.
  banks.forEach(mesh=>{
    const mat=mesh!.material;
    bindWorldTerrainPaint(mat,paint,'bank');
    markWorldAtlas(mat,atlas,'bank');
  });
  retired.forEach(mesh=>{mesh!.visible=false;});
  oldGround.visible=false;
  const yardCover=home.root.getObjectByName('Childhood home organic ground details');
  const exteriorCover=conformWorldGrass(oldGrass,atlas);
  const courtyardCover=yardCover?conformWorldGrass(yardCover,atlas):{count:0,removed:0};
  ground.userData.worldGroundCover={exterior:exteriorCover,courtyard:courtyardCover};
  scene.add(ground,springMeadow,wildflowers,understory);
  return true;
}
