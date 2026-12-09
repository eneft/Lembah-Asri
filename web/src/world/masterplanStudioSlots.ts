import * as THREE from 'three';

export type StudioFootprint={halfX:number;halfY:number;halfZ:number;cylinder?:boolean};
export type StudioSlot={
 id:string;label:string;group?:string;anchor:THREE.Group;height:number;footprint?:StudioFootprint;trunk?:boolean;
 instance?:{mesh:THREE.InstancedMesh;index:number};
 preview?:(visible:boolean)=>void;
 settle?:()=>void;
};

// Keep the original mesh batched. An invisible editor anchor holds the editable
// transform while preserving each instance's authored pitch, roll and nonuniform scale.
export function studioInstance(mesh:THREE.InstancedMesh,index:number,info:Omit<StudioSlot,'anchor'|'instance'|'preview'>):StudioSlot{
 const original=new THREE.Matrix4();mesh.getMatrixAt(index,original);
 const anchor=new THREE.Group(),residual=original.clone(),matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
 original.decompose(p,q,scale);
 anchor.position.copy(p);anchor.rotation.y=new THREE.Euler().setFromQuaternion(q,'YXZ').y;anchor.updateMatrix();
 residual.premultiply(anchor.matrix.clone().invert());
 anchor.name='Studio instance '+info.id;anchor.userData.masterplanRuntimeOnly=true;
 return {...info,anchor,instance:{mesh,index},preview(visible){
  anchor.updateMatrix();
  // A nonsingular off-map matrix keeps instanced raycasting well-defined.
  if(visible)matrix.multiplyMatrices(anchor.matrix,residual);
  else matrix.makeTranslation(0,-1000,0);
  mesh.setMatrixAt(index,matrix);mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;
 }};
}
