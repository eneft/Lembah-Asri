/// <reference types="vite/client" />
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';

export type ImportedBanana={geometry:THREE.BufferGeometry,material:THREE.MeshBasicMaterial};

/** Asset is optional until the original binary is uploaded. No network 404. */
export async function loadImportedBanana(loader:GLTFLoader):Promise<ImportedBanana|undefined>{
 const assets=import.meta.glob('./assets/*.glb',{eager:true,query:'?url',import:'default'}) as Record<string,string>;
 const url=assets['./assets/pohon_pisang.glb'];
 if(!url)return undefined;
 const {scene}=await loader.loadAsync(url);
 applyHandPaintedMaterials(scene,4);
 scene.updateMatrixWorld(true);
 const meshes:THREE.Mesh[]=[];
 scene.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o)});
 if(meshes.length!==1)throw Error('Expected original single-mesh banana GLB');
 const mesh=meshes[0],material=mesh.material;
 if(!(material instanceof THREE.MeshBasicMaterial)||!material.map)throw Error('Banana albedo missing');
 const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
 geometry.computeBoundingBox();
 const box=geometry.boundingBox!,height=box.max.y-box.min.y;
 if(!(height>0))throw Error('Invalid banana dimensions');
 // Keep the authored silhouette, proportions and UVs. Match old clump height.
 const center=box.getCenter(new THREE.Vector3());
 geometry.translate(-center.x,-box.min.y,-center.z);
 geometry.scale(3.1/height,3.1/height,3.1/height);
 geometry.computeBoundingBox();geometry.computeBoundingSphere();
 material.side=THREE.DoubleSide;
 return {geometry,material};
}
