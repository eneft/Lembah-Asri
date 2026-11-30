import * as THREE from 'three';
import {homeBoundaryTrees} from './homeLandscape.ts';
import {WORLD_TERRAIN,worldTerrainXZ} from './worldTerrainMasks.ts';

// Use surveyed tree positions, not painted circular decals or new colliders.
const anchors=[...homeBoundaryTrees(),{x:-19.5,z:10.8,height:6.5},{x:-40,z:8.3,height:3.65}];
export function sampleMeadowShade(x:number,z:number){
  let darkness=0;
  for(const p of anchors){
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx)>7||Math.abs(dz)>7)continue;
    const radius=p.height*.33;
    const canopy=Math.exp(-((dx+.65)**2+(dz-1.15)**2)/(radius*radius))*.20;
    const root=Math.exp(-(dx*dx+dz*dz)/.66)*.21;
    darkness=Math.max(darkness,Math.min(.40,canopy+root));
  }
  return 1-darkness;
}
export function makeMeadowDepthMap(size=256){
  const data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const {x,z}=worldTerrainXZ((i+.5)/size,(j+.5)/size);
    const k=(j*size+i)*4,v=Math.round(sampleMeadowShade(x,z)*255);
    data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
  }
  const t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  t.name='Meadow soft tree contact depth';t.colorSpace=THREE.NoColorSpace;
  t.flipY=false;t.wrapS=t.wrapT=THREE.ClampToEdgeWrapping;
  t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;
  return t;
}
