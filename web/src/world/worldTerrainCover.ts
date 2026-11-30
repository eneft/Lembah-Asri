import * as THREE from 'three';
import { sampleWorldTerrain, worldTerrainUV } from './worldTerrainMasks.ts';
import { isCustomAtlasDirt } from './worldTerrainAtlas.ts';

export const UNIFIED_GRASS_PALETTE=Object.freeze({green:'#8fa65f',dry:'#aaa269'});
/** Both sides of the fence read the same ground paint. Preserve original
 * seeded placements, rejecting only tufts on the new painted walking route.
 * No new draw calls, geometry, foliage shader or colliders. */
export function conformWorldGrass(root:THREE.Object3D,atlas:THREE.DataTexture){
  const {data,width,height}=atlas.image;
  if(!(data instanceof Uint8Array)||data.length!==width*height*4)
    throw new Error('Missing atlas pixel data for vegetation');
  root.updateWorldMatrix(true,true);
  let count=0,removed=0;
  const matrix=new THREE.Matrix4(),world=new THREE.Vector3(),color=new THREE.Color();
  root.traverse(part=>{
    if(!(part instanceof THREE.InstancedMesh)||!(part.material instanceof THREE.MeshBasicMaterial)||
      !/grass clumps|grass tufts/i.test(part.name))return;
    const dry=/dry/i.test(part.name);
    part.material.color.set(dry?UNIFIED_GRASS_PALETTE.dry:UNIFIED_GRASS_PALETTE.green);
    const original=part.count;
    let next=0;
    for(let i=0;i<original;i++){
      part.getMatrixAt(i,matrix);
      world.setFromMatrixPosition(matrix).applyMatrix4(part.matrixWorld);
      const weights=sampleWorldTerrain(world.x,world.z);
      if(weights.dirt>=.38||weights.roots>=.48||isCustomAtlasDirt(atlas,world.x,world.z))continue;
      const {u,v}=worldTerrainUV(world.x,world.z);
      if(u<0||u>1||v<0||v>1)continue;
      const ix=Math.min(width-1,Math.floor(u*width)),iy=Math.min(height-1,Math.floor(v*height));
      const k=(iy*width+ix)*4;
      // Gentle atlas-driven value variation; retain the authored blade
      // vertex colors and shared olive palette rather than repainting them.
      const value=(.23*data[k]+.65*data[k+1]+.12*data[k+2])/255;
      const tint=THREE.MathUtils.clamp(.80+value*.24,.80,1);
      color.setRGB(tint,tint,tint);
      part.setMatrixAt(next,matrix);part.setColorAt(next,color);next++;
    }
    part.count=next;part.instanceMatrix.needsUpdate=true;
    if(part.instanceColor)part.instanceColor.needsUpdate=true;
    part.computeBoundingSphere();
    part.userData.worldGrassPaint='one-atlas-ground-cover-v1';
    count+=next;removed+=original-next;
  });
  return {count,removed};
}
