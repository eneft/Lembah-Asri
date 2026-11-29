import * as THREE from 'three';
import { HOME_LANDSCAPE,homeLandscapeHeight } from './homeLandscape.ts';
import { carveVisualCreek } from './homeCreek.ts';
import { WORLD_TERRAIN,worldTerrainUV,sampleWorldTerrain } from './worldTerrainMasks.ts';
import { createWorldTerrainMaterial,type WorldTerrainAlbedos,type WorldTerrainPaint } from './worldTerrainMaterial.ts';
import { markWorldAtlas } from './worldTerrainAtlas.ts';
import { loadUnifiedHomeGrass } from './unifiedHomeGrass.ts';
import { loadHomeFootpathPaint } from './homeFootpathPaint.ts';

/** Draft ground factory. Explicit opt-in only; Game.ts is not switched yet.
 * Reuses the exact existing scenic height and creek cutout. The cultivated
 * bed's detailed sculpted geometry and Rapier colliders remain separate.
 */
export function createUnifiedWorldTerrain(albedo:WorldTerrainAlbedos,
  maskSize:number=WORLD_TERRAIN.maskSize,shared?:WorldTerrainPaint,atlas?:THREE.Texture){
  const {x,z,width,depth}=HOME_LANDSCAPE;
  const geometry=new THREE.PlaneGeometry(width,depth,88,94);
  const p=geometry.getAttribute('position'),uv=geometry.getAttribute('uv');
  for(let i=0;i<p.count;i++){
    const wx=x+p.getX(i),wz=z-p.getY(i);
    const {u,v}=worldTerrainUV(wx,wz);
    p.setZ(i,homeLandscapeHeight(wx,wz));
    uv.setXY(i,u,v);
  }
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=atlas
    ?new THREE.MeshBasicMaterial({map:atlas,color:0xffffff,toneMapped:false})
    :createWorldTerrainMaterial(albedo,maskSize,shared);
  if(atlas)markWorldAtlas(material,atlas,'ground');
  const ground=new THREE.Mesh(geometry,material);
  ground.name='Unified home world terrain';
  ground.position.set(x,0,z);
  ground.rotation.x=-Math.PI/2;
  ground.userData.worldTerrainRevision=WORLD_TERRAIN.revision;
  return carveVisualCreek(ground);
}
/** Existing game-ready sources are used for the prototype. Higher-resolution
 * final artwork can be swapped without changing the UV or mask data.
 */
export async function loadUnifiedWorldTerrain(){
  const [grass,dirt]=await Promise.all([loadUnifiedHomeGrass(),loadHomeFootpathPaint()]);
  return grass&&dirt?createUnifiedWorldTerrain({grass,dirt}):undefined;
}
/** Shared mask filter for future instanced cover; AND with existing
 * isGrassAllowed to protect farm, buildings, water and bridges.
 */
export function worldTerrainGrassAllowed(x:number,z:number){
  const w=sampleWorldTerrain(x,z);
  return w.dirt<.38&&w.roots<.48;
}
