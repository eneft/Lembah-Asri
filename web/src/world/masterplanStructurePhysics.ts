import * as THREE from 'three';
import type {BufferGeometry,Object3D} from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import {makeHouseCollisionMesh} from './houseCollision.ts';
import {PLAN,PLAN_WALK,DEFAULT_BRIDGE,planHeight,bridgeHeight,type BridgePlacement} from './masterplanLayout.ts';

// Both are authoritative walk colliders. Rebuild only when their actual geometry
// or transforms change, not on every frame. Never leave the old location solid.
export function createMasterplanStructurePhysics(api:typeof RAPIER,world:RAPIER.World,fixed:RAPIER.RigidBody,
 house:Object3D,ramp:BufferGeometry,bridgePlacement:()=>Readonly<BridgePlacement>){
 let houseCollider:RAPIER.Collider|undefined,houseKey='',bridgeKey='',bridgeColliders:RAPIER.Collider[]=[];
 return {
  has(c:RAPIER.Collider){return c.handle===houseCollider?.handle||bridgeColliders.some(b=>b.handle===c.handle);},
  refresh(){
   let changed=false;
   house.updateWorldMatrix(true,false);
   const hKey=[...house.matrixWorld.elements,...house.children.map(o=>o.uuid)].join(':');
   if(hKey!==houseKey){
    const h=makeHouseCollisionMesh(house);
    const next=world.createCollider(api.ColliderDesc.trimesh(h.vertices,h.indices,api.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
    if(houseCollider)world.removeCollider(houseCollider,true);
    houseCollider=next;houseKey=hKey;changed=true;
   }
   const p=bridgePlacement(),positions=ramp.getAttribute('position').array,key=Array.from(positions).join(':');
   if(key!==bridgeKey){
    const {width,length}=PLAN.bridge;
    const deck=world.createCollider(api.ColliderDesc.trimesh(new Float32Array(positions),new Uint32Array(ramp.index!.array),api.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
    for(const c of bridgeColliders)world.removeCollider(c,true);
    bridgeColliders=[deck,...[-1,1].map(side=>world.createCollider(
     api.ColliderDesc.cuboid(.11,.65,length/2).setTranslation(p.x+side*width/2,p.deckTop+.65,p.z),fixed))];
    bridgeKey=key;changed=true;
   }
   return changed;
  },
 };
}

export function masterplanRampGeometry(placement:Readonly<BridgePlacement>=DEFAULT_BRIDGE,surface=planHeight){
 const b={...PLAN.bridge,...placement},w=PLAN_WALK;
 const vertices:number[]=[],indices:number[]=[];
 for(const dz of [-b.length/2-w.ramp,-b.length/2,b.length/2,b.length/2+w.ramp]){
  for(const dx of [-b.width/2,b.width/2]){const x=b.x+dx,z=b.z+dz;vertices.push(x,bridgeHeight(x,z,placement,surface)!,z)}
 }
 for(let i=0;i<3;i++){const a=i*2,c=a+2;indices.push(a,c,a+1,a+1,c,c+1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
