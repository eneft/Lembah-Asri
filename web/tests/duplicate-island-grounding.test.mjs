import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {islandHillGeometry,sampleIslandHill} from '../src/world/duplicateIsland.ts';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {isLakeRootTree,fitIslandLakeRoots,lakeTreeVisualAsset} from '../src/world/duplicateIslandVegetation.ts';

test('tree support samples the same triangles as the visible lake hill',()=>{
 const geometry=islandHillGeometry();
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 const surface=sampleIslandHill(geometry),trees=islandPlacements.filter(isLakeRootTree);
 assert.ok(trees.some(p=>p.x<=-44&&p.z<-36));
 for(const p of trees)for(const [dx,dz] of [[0,0],[.17,.29],[-.67,.51],[.63,-.34]]){
  ray.ray.origin.set(p.x+dx,30,p.z+dz);
  const hit=ray.intersectObject(mesh)[0];
  assert.ok(hit);
  assert.ok(Math.abs(Math.max(0,hit.point.y)-surface(p.x+dx,p.z+dz))<.0003);
 }
 geometry.dispose();mesh.material.dispose();
});
test('low root geometry conforms to the slope without moving bark above it or the crown',()=>{
 const surface=(x,z)=>6+.48*(x+38)-.29*(z+43);
 const tree=new T.Group();tree.position.set(-38,5.89,-43);tree.scale.setScalar(.9);tree.rotation.y=.6;
 const positions=new T.BufferGeometry();
 positions.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,2,0],3));
 const bark=new T.Mesh(positions,new T.MeshStandardMaterial());
 const crown=new T.Mesh(positions,new T.MeshStandardMaterial({alphaTest:.5}));
 tree.add(bark,crown);
 fitIslandLakeRoots(tree,surface);
 const result=bark.geometry.getAttribute('position');
 for(const i of [0,1]){
  const v=new T.Vector3().fromBufferAttribute(result,i).applyMatrix4(bark.matrixWorld);
  assert.ok(Math.abs(v.y-surface(v.x,v.z)+.11)<.00001);
 }
 assert.equal(result.getY(2),2);
 assert.equal(crown.geometry,positions);
 assert.equal(positions.getAttribute('position').getY(0),0);
});

test('real game tree root tips meet the ground at all selected lake placements',()=>{
 const terrain=islandHillGeometry(),surface=sampleIslandHill(terrain);
 const bytes=readFileSync(new URL('../art/island-branches/Pohon_Besar-cabang-v4.glb',import.meta.url));
 const length=bytes.readUInt32LE(12),json=JSON.parse(bytes.subarray(20,20+length));
 const a=json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
 const start=28+length+(json.bufferViews[a.bufferView].byteOffset??0)+(a.byteOffset??0);
 const coords=Float32Array.from({length:a.count*3},(_,i)=>bytes.readFloatLE(start+i*4));
 const v=new T.Vector3();
 for(const p of islandPlacements.filter(isLakeRootTree)){
  assert.equal(lakeTreeVisualAsset(p),'Pohon_Besar');
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(coords,3));
  const root=new T.Group(),wood=new T.Mesh(geo,new T.MeshStandardMaterial());root.add(wood);
  root.scale.set(p.scale*p.sx,p.scale,p.scale*p.sz);root.rotation.y=p.yaw;
  root.position.set(p.x,surface(p.x,p.z)-.11,p.z);
  fitIslandLakeRoots(root,surface);
  const out=wood.geometry.getAttribute('position');
  for(let i=0;i<out.count;i++){
   if(coords[i*3+1]>.07)continue;
   v.fromBufferAttribute(out,i).applyMatrix4(wood.matrixWorld);
   assert.ok(v.y-surface(v.x,v.z)<.06,`root visible above ground at ${p.x},${p.z}`);
  }
  geo.dispose();wood.geometry.dispose();wood.material.dispose();
 }
 terrain.dispose();
});
