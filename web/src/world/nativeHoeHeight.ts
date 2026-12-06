import * as THREE from 'three';

/** Measure the authored, undeformed mesh in the requested coordinate space.
 * Ignore animation pose, bones, helpers and props. This is the neutral body
 * height, not the changing height of a crouch or an airborne pose. */
export function characterBindBounds(root:THREE.Object3D,space?:THREE.Object3D){
 root.updateWorldMatrix(true,true);
 space?.updateWorldMatrix(true,false);
 const inverse=space?space.matrixWorld.clone().invert():new THREE.Matrix4();
 const bounds=new THREE.Box3(),point=new THREE.Vector3(),matrix=new THREE.Matrix4();
 const skins:THREE.Mesh[]=[];
 root.traverse(o=>{if(o instanceof THREE.SkinnedMesh)skins.push(o)});
 if(!skins.length)throw Error('Character has no skinned mesh');
 for(const mesh of skins){
  const p=mesh.geometry.getAttribute('position');
  matrix.multiplyMatrices(inverse,mesh.matrixWorld);
  for(let i=0;i<p.count;i++)bounds.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(matrix));
 }
 const height=bounds.max.y-bounds.min.y;
 if(!Number.isFinite(height)||height<=.001)throw Error('Invalid character bind height');
 return bounds;
}

/** Fit only the outer wrapper, preserving the imported FBX root, bones,
 * geometry, skin weights, UVs and every original animation track. */
export function fitActionCharacter(actor:THREE.Group,reference:THREE.Group,source:THREE.Group){
 const target=characterBindBounds(reference,actor),authored=characterBindBounds(source);
 const height=target.max.y-target.min.y,sourceHeight=authored.max.y-authored.min.y;
 const scale=height/sourceHeight;
 const wrapper=new THREE.Group();wrapper.name='Native hoe height alignment';
 wrapper.scale.setScalar(scale);wrapper.position.y=target.min.y-authored.min.y*scale;
 wrapper.add(source);actor.add(wrapper);
 const fitted=characterBindBounds(source,actor),fittedHeight=fitted.max.y-fitted.min.y;
 if(Math.abs(fittedHeight-height)>1e-5||Math.abs(fitted.min.y-target.min.y)>1e-5)throw Error('Native hoe height alignment failed');
 return {wrapper,height,fittedHeight,scale,floor:target.min.y,fittedFloor:fitted.min.y};
}
