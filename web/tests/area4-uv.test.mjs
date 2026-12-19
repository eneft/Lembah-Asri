import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mapCliffUV} from '../src/world/konsepLimaAreaUV.ts';
import {dressHill,dressRim,highlandGrid} from '../src/world/konsepLimaAreaHill.ts';
import {terrainHeight,waterY,riverX,ROUTES,pathDistance,rimDistance} from '../src/world/konsepLimaAreaLayout.ts';

function checkCharts(g,phase){
 const {position:p,uv,cliffBank:b}=g.attributes;
 assert.equal(uv.count,p.count);
 assert.equal(b.count,p.count);
 let samples=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
  if(z< -22||z> -4||x< -6||x>35)continue;
  samples++;
  assert.ok(Math.abs(uv.getX(i)-(x-15+phase))<1e-5);
  assert.ok(Math.abs(uv.getY(i)-(y-.95))<1e-5);
  assert.ok(Math.abs(b.getX(i)-(z+14.7+phase))<1e-5);
  assert.ok(Math.abs(b.getY(i)-Math.abs(x-riverX(z)))<1e-5);
  assert.ok(Math.abs(b.getZ(i)-(y-waterY(z)))<1e-5);
 }
 assert.ok(samples>1000);
}

test('crest, wall and toe share metre-scale UVs without splitting the terrain',()=>{
 const g=highlandGrid(),p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setY(i,terrainHeight(p.getX(i),p.getZ(i)));
 const positions=p.array.slice(),indices=g.index.array.slice();
 mapCliffUV(g);
 checkCharts(g,0);
 assert.deepEqual(g.attributes.position.array,positions);
 assert.deepEqual(g.index.array,indices);
});

test('cascade rocks share the wall scale and intersect both banks at the lip and the pool',()=>{
 const scene=new T.Scene(),andesite=new T.Texture();
 dressHill(scene,new T.Texture(),new T.Texture(),andesite);
 const mesh=scene.getObjectByName('Batu bibir dan kaki air terjun');
 assert.ok(mesh?.isMesh);
 const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
 mesh.material.onBeforeCompile(shader);
 assert.equal(shader.uniforms.andesite.value,andesite);
 assert.ok(shader.fragmentShader.includes("texture2D(andesite,"));
 checkCharts(mesh.geometry,2.73);
 const pos=mesh.geometry.attributes.position;
 const banks=new Set();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),y=pos.getY(i);
  if(y>terrainHeight(x,z)||z> -11.5)continue;
  banks.add((x<riverX(z)?'left':'right')+(z< -17?'Lip':'Pool'));
 }
 assert.equal(banks.size,4);
});

test('hill planting stays rooted and clear of the walking lanes',()=>{
 const scene=new T.Scene(),model=new T.Group();
 model.add(new T.Mesh(new T.BoxGeometry()));
 dressRim(scene,model,model,model);
 const batches=scene.children.filter(o=>o.isInstancedMesh);
 assert.equal(batches.length,3);
 const matrix=new T.Matrix4();
 for(const batch of batches){
  for(let i=0;i<batch.count;i++){
   batch.getMatrixAt(i,matrix);
   const [x,y,z]=matrix.elements.slice(12,15);
   const depth=terrainHeight(x,z)-y;
   assert.ok(depth>0&&depth<.25,`unseated plant at ${x},${z}`);
   assert.ok(pathDistance(x,z,ROUTES[6].points)>1.3);
   assert.ok(Math.abs(rimDistance(x,z))>1.3);
  }
 }
});

test('the planted outcrops leave the two metre ascent open',()=>{
 const scene=new T.Scene();
 dressHill(scene,new T.Texture(),new T.Texture(),new T.Texture());
 const p=scene.getObjectByName('Batu bibir dan kaki air terjun').geometry.attributes.position;
 let east=0,west=0;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  assert.ok(pathDistance(x,z,ROUTES[6].points)>1);
  if(x<-10)west++;
  if(x>30)east++;
 }
 assert.ok(east&&west);
});
