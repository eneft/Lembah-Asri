import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {studioInstance} from '../src/world/masterplanStudioSlots.ts';
import {applyReleasedObjects} from '../src/world/studioReleaseClient.ts';
import {emptyRelease,validateGameRelease,STUDIO_COPY_LIMIT} from '../src/world/studioReleaseData.ts';
import {studioAxisDistance,projectStudioAxis} from '../src/world/studioDragAxis.ts';

const wellCopy='copy:0123456789abcdef:well';
const rockId='rock:1.00000:3.00000';
const rockCopy='copy:fedcba9876543210:'+rockId;
const layout={x:2,y:3,z:4,yaw:45,scale:2};

test('schema preserves Y and valid copies and still accepts old releases',()=>{
 const ready=validateGameRelease({...emptyRelease(),objects:{[wellCopy]:layout,well:{x:1,z:2,yaw:0,scale:1}}});
 assert.equal(ready.objects[wellCopy].y,3);assert.equal(ready.objects.well.y,undefined);
 for(const id of ['copy:0123456789abcdef:actor','copy:0123456789abcdef:'+wellCopy,'copy:e:well']){
  assert.throws(()=>validateGameRelease({...emptyRelease(),objects:{[id]:layout}}),/Posisi/);
 }
 assert.throws(()=>validateGameRelease({...emptyRelease(),objects:{well:{...layout,y:31}}}),/Posisi/);
 const objects=Object.fromEntries(Array.from({length:STUDIO_COPY_LIMIT+1},(_,i)=>['copy:'+i.toString(16).padStart(16,'0')+':well',layout]));
 assert.throws(()=>validateGameRelease({...emptyRelease(),objects}),/duplikat/);
});

test('public duplicate has independent geometry transform and solid, even if original is deleted',()=>{
 const scene=new THREE.Scene(),anchor=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry());
 anchor.add(mesh);anchor.position.set(1,2.5,1);scene.add(anchor);
 const surface=(x,z)=>x+z;
 const data=validateGameRelease({...emptyRelease(),objects:{[wellCopy]:layout,well:{...layout,x:1,z:1,y:0,deleted:true}}});
 const physics=applyReleasedObjects([{id:'well',label:'Sumur',anchor,height:3}],surface,data,scene);
 const copied=scene.children[1];
 assert.equal(anchor.visible,false);assert.equal(copied.visible,true);
 assert.equal(copied.children[0].geometry,mesh.geometry);
 assert.notEqual(copied.children[0],mesh);
 assert.deepEqual(copied.position.toArray(),[2,9.5,4]);
 assert.equal(physics.length,1);assert.equal(physics[0].id,wellCopy);assert.equal(physics[0].y,12.1);
});

test('copy of batched stone preserves tint, residual and the correct per-instance attribute',()=>{
 const scene=new THREE.Scene(),geo=new THREE.BoxGeometry();
 geo.setAttribute('rockWaterY',new THREE.InstancedBufferAttribute(new Float32Array([9,11]),1));
 const batch=new THREE.InstancedMesh(geo,new THREE.MeshBasicMaterial(),2);batch.setMatrixAt(0,new THREE.Matrix4());
 batch.setMatrixAt(1,new THREE.Matrix4().compose(new THREE.Vector3(1,2,3),new THREE.Quaternion().setFromEuler(new THREE.Euler(.3,0,0)),new THREE.Vector3(1,2,3)));
 batch.setColorAt(1,new THREE.Color(.3,.4,.5));scene.add(batch);
 const slot=studioInstance(batch,1,{id:rockId,label:'Batu',height:2,footprint:{halfX:1,halfY:1,halfZ:1}});
 const physics=applyReleasedObjects([slot],()=>0,{...emptyRelease(),objects:{[rockCopy]:layout}},scene);
 const copy=scene.children[1].children[0],mat=new THREE.Matrix4();
 assert.equal(copy.count,1);assert.equal(copy.geometry.getAttribute('rockWaterY').getX(0),11);assert.equal(batch.geometry.getAttribute('rockWaterY').getX(0),9);
 assert.deepEqual(Array.from(copy.instanceColor.array),Array.from(batch.instanceColor.array).slice(3));
 copy.getMatrixAt(0,mat);assert.ok(Math.abs(mat.elements[6])>.1);
 assert.equal(physics[1].y,7);
});

test('single-axis drag follows the screen projection, ignores perpendicular motion',()=>{
 const camera=new THREE.PerspectiveCamera(55,2,.1,1000),origin=new THREE.Vector3();
 camera.position.set(8,6,10);camera.lookAt(origin);camera.updateMatrixWorld();
 for(const axis of ['x','y','z']){
  const p=projectStudioAxis(axis,origin,camera,800,400);
  assert.ok(Math.abs(studioAxisDistance(p.x*2,p.y*2,p,axis)-2)<1e-8);
  assert.ok(Math.abs(studioAxisDistance(-p.y,p.x,p,axis))<1e-8);
 }
 assert.equal(studioAxisDistance(0,-50,new THREE.Vector2(),'y'),2);
});
