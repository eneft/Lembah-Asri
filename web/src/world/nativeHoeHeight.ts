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

/** Match the complete neutral silhouette on all three axes. The reference
 * is the actual existing player's skinned mesh in actor space. Do not use
 * the animated pose or the hoe prop as a size reference. The outer wrapper
 * leaves the FBX hierarchy, local poses, geometry and clip data unchanged. */
export function fitActionCharacter(actor:THREE.Group,reference:THREE.Group,source:THREE.Group){
 const target=characterBindBounds(reference,actor),authored=characterBindBounds(source);
 const targetSize=target.getSize(new THREE.Vector3()),sourceSize=authored.getSize(new THREE.Vector3());
 if(Math.min(...targetSize.toArray(),...sourceSize.toArray())<=.001)throw Error('Invalid neutral character proportions');
 const axisScale=targetSize.clone().divide(sourceSize);
 const wrapper=new THREE.Group();wrapper.name='Native hoe character proportions';
 wrapper.scale.copy(axisScale);
 const targetCenter=target.getCenter(new THREE.Vector3()),sourceCenter=authored.getCenter(new THREE.Vector3());
 // Match the neutral centre and floor, keeping the shared actor/collision
 // origin unchanged. This is a fixed character-only placement, not an IK
 // or a frame-dependent correction to the supplied motion.
 wrapper.position.set(targetCenter.x-sourceCenter.x*axisScale.x,target.min.y-authored.min.y*axisScale.y,targetCenter.z-sourceCenter.z*axisScale.z);
 wrapper.add(source);actor.add(wrapper);
 const fitted=characterBindBounds(source,actor),fittedSize=fitted.getSize(new THREE.Vector3());
 if(fittedSize.distanceTo(targetSize)>1e-5||fitted.min.distanceTo(target.min)>1e-5)throw Error('Native hoe proportion alignment failed');
 return {wrapper,height:targetSize.y,fittedHeight:fittedSize.y,scale:axisScale.y,axisScale:axisScale.toArray(),targetSize:targetSize.toArray(),fittedSize:fittedSize.toArray(),floor:target.min.y,fittedFloor:fitted.min.y};
}
