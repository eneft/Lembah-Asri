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

/** Match standing height without distorting the authored character.
 * Whole-mesh X/Z extents are not comparable between FBX bind poses
 * (e.g. arms down versus T-pose). Use a single world-unit scale on
 * all axes and align the neutral floor. Never flatten the mesh or
 * change any animation tracks, skeletons, or skin weights. */
export function fitActionCharacter(actor:THREE.Group,reference:THREE.Group,source:THREE.Group){
 const target=characterBindBounds(reference,actor),authored=characterBindBounds(source);
 const targetSize=target.getSize(new THREE.Vector3()),sourceSize=authored.getSize(new THREE.Vector3());
 const scale=targetSize.y/sourceSize.y;
 const wrapper=new THREE.Group();wrapper.name='Native hoe character uniform proportions';
 wrapper.scale.setScalar(scale);
 const targetCenter=target.getCenter(new THREE.Vector3()),sourceCenter=authored.getCenter(new THREE.Vector3());
 wrapper.position.set(targetCenter.x-sourceCenter.x*scale,target.min.y-authored.min.y*scale,targetCenter.z-sourceCenter.z*scale);
 wrapper.add(source);actor.add(wrapper);
 const fitted=characterBindBounds(source,actor),fittedSize=fitted.getSize(new THREE.Vector3());
 if(fittedSize.distanceTo(sourceSize.clone().multiplyScalar(scale))>1e-5||Math.abs(fittedSize.y-targetSize.y)>1e-5||Math.abs(fitted.min.y-target.min.y)>1e-5)throw Error('Native hoe uniform alignment failed');
 return {wrapper,height:targetSize.y,fittedHeight:fittedSize.y,scale,axisScale:wrapper.scale.toArray(),targetSize:targetSize.toArray(),sourceSize:sourceSize.toArray(),fittedSize:fittedSize.toArray(),floor:target.min.y,fittedFloor:fitted.min.y};
}
