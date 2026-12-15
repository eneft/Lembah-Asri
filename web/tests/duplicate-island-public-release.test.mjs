import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {applyIslandPublicRelease} from '../src/world/duplicateIslandPublicRelease.ts';
import {islandSlotSolids} from '../src/world/duplicateIslandStudio.ts';

const bounds={minX:-62,maxX:42,minZ:-70,maxZ:43};
const ground=(x,z)=>x/10;
const make=(id,x,z,essential=false)=>{
 const anchor=new T.Group();anchor.position.set(x,ground(x,z)+.19,z);
 anchor.add(new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial()));
 return {id,label:id,anchor,height:1,essential,
  authoredSolids:(key,o)=>islandSlotSolids(key,o,[1,1,1],[{type:'box',center:[0,.5,0],halfExtents:[.5,.5,.5]}])};
};
test('Konsep Lama public objects move, duplicate, label, delete and collide with the terrain offset',async()=>{
 const scene=new T.Scene(),house=make('old:house',3,2),tree=make('old:tree',9,4),bridge={...make('old:bridge',-4,5,true),fixedSpan:{x:2,z:5}};
 scene.add(house.anchor,tree.anchor,bridge.anchor);
 const copy='copy:0123456789abcdef:old:house';
 const data=await applyIslandPublicRelease(scene,[house,tree,bridge],{
  'old:house':{x:13,z:9,y:.25,yaw:45,scale:1.4,label:'Rumah Eyang'},
  'old:tree':{x:9,z:4,yaw:0,scale:1,deleted:true},
  'old:bridge':{x:22,z:8,yaw:40,scale:1.2},
  [copy]:{x:15,z:9,yaw:0,scale:1},
  'old:missing':{x:15,z:9,yaw:0,scale:1},
 },ground,bounds,()=>{throw Error('should not load models')});
 assert.equal(data.changed,3);assert.equal(data.skipped,1);
 assert.equal(house.anchor.name,'Rumah Eyang');assert.equal(house.anchor.position.x,13);
 assert.ok(Math.abs(house.anchor.position.y-1.74)<1e-8);
 assert.equal(tree.anchor.visible,false);
 assert.equal(bridge.anchor.position.x,-4);
 assert.equal(data.solids.length,3);
 assert.ok(data.solids.some(s=>s.id===copy+'#0'&&s.x===15));
 assert.ok(!data.solids.some(s=>s.id.startsWith('old:tree')));
});
test('failed or missing GLBs do not partially move originals, good props get render geometry and colliders',async()=>{
 const scene=new T.Scene(),house=make('old:house',3,2);scene.add(house.anchor);
 const good='a'.repeat(64),bad='b'.repeat(64),prop='prop:0123456789abcdef';
 const result=await applyIslandPublicRelease(scene,[house],{
  'old:house':{x:15,z:9,yaw:0,scale:1,model:bad},
  [prop]:{x:6,z:5,yaw:10,scale:2,model:good,height:.8},
 },ground,bounds,async hash=>{
  if(hash===bad)throw Error('fixture missing');
  const root=new T.Group();root.add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()));
  return {root,clips:[],bounds:new T.Box3().setFromObject(root)};
 });
 assert.equal(house.anchor.position.x,3);assert.equal(result.skipped,1);
 assert.equal(result.changed,1);assert.ok(result.solids.some(s=>s.id===prop&&s.halfY===.8));
});
