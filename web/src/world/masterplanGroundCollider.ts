import type {BufferGeometry} from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';

export function groundMeshBuffers(geometry:BufferGeometry){
 return {vertices:new Float32Array(geometry.getAttribute('position').array),indices:new Uint32Array(geometry.index!.array)};
}
export function createMasterplanGroundCollider(rapier:typeof RAPIER,world:RAPIER.World,fixed:RAPIER.RigidBody,geometry:BufferGeometry){
 const initial=groundMeshBuffers(geometry),flags=rapier.TriMeshFlags.FIX_INTERNAL_EDGES;
 const collider=world.createCollider(rapier.ColliderDesc.trimesh(initial.vertices,initial.indices,flags),fixed);
 return {collider,refresh(){
  const {vertices}=groundMeshBuffers(geometry);
  collider.setShape(new rapier.TriMesh(vertices,initial.indices,flags));
  world.step();
 }};
}
