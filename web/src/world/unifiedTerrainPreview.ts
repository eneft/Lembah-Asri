import * as THREE from 'three';
import { createUnifiedWorldTerrain,worldTerrainGrassAllowed } from './worldTerrain.ts';
import { bindWorldTerrainPaint,createWorldTerrainPaint,disposeWorldTerrainPaint } from './worldTerrainMaterial.ts';
import { loadUnifiedHomeGrass } from './unifiedHomeGrass.ts';
import { loadHomeFootpathPaint } from './homeFootpathPaint.ts';
import { carveVisualCreek } from './homeCreek.ts';
import { createInstancedGrass } from './lowPolyGrass.ts';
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
  oldGround:THREE.Mesh,oldGrass:THREE.Group){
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

  const paint=createWorldTerrainPaint({grass,dirt});
  const ground=createUnifiedWorldTerrain({grass,dirt},512,paint);
  ground.material.addEventListener('dispose',()=>disposeWorldTerrainPaint(paint));
  // Preserve geometry and garden state; the new base is drawn before garden
  // pigment. Keep the garden's own local UVs for planting and watering.
  const gardenMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:false,
    depthWrite:true,toneMapped:false,side:garden.material.side});
  home.garden.bind(gardenMat);
  bindWorldTerrainPaint(gardenMat,paint,'garden');
  const shoulderMats=shoulders.map(mesh=>{
    const old=mesh!.material;
    return bindWorldTerrainPaint(new THREE.MeshBasicMaterial({
      color:0xffffff,toneMapped:false,alphaMap:old.alphaMap,
      transparent:old.transparent,depthWrite:old.depthWrite,side:old.side,
      polygonOffset:old.polygonOffset,polygonOffsetFactor:old.polygonOffsetFactor,
      polygonOffsetUnits:old.polygonOffsetUnits
    }),paint,'shoulder');
  });
  const cover=createInstancedGrass(73137,(x,z)=>
    inHomeArea(x,z,HOME_AREA.scenicGrassPadding)&&worldTerrainGrassAllowed(x,z),
    homeLandscapeHeight);
  // Commit prepared visual objects together; no frame has missing terrain.
  garden.material=gardenMat;
  garden.visible=true;
  carveVisualCreek(garden);
  if(clearing!==garden)clearing.visible=false;
  shoulders.forEach((mesh,i)=>{mesh!.material=shoulderMats[i];});
  banks.forEach(mesh=>bindWorldTerrainPaint(mesh!.material,paint,'bank'));
  retired.forEach(mesh=>{mesh!.visible=false;});
  oldGround.visible=false;
  oldGrass.visible=false;
  scene.add(ground,cover);
  return true;
}
