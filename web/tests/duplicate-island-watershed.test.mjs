import {ISLAND_LAKE,LAKE_ISLET,lakeRadius,lakePoint,inLakeDeepWater} from '../src/world/duplicateIslandLake.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ISLAND_MOUTH,ISLAND_WATER_PATH,ISLAND_WATERFALL,ISLAND_UPPER_POOL,nearestHeadwater} from '../src/world/duplicateIslandWatershed.ts';
import {hillHeight,islandLandContains,islandPlacements,ISLAND_LAKE_TRAIL} from '../src/world/duplicateIslandLayout.ts';
import {islandHillGeometry} from '../src/world/duplicateIsland.ts';
import {watershedGeometry,mountIslandWatershed,islandLakeGeometry} from '../src/world/duplicateIslandWater.ts';

test('one descending watershed connects the northwest lake, pool, bridge, and east estuary',()=>{
 const pts=ISLAND_WATER_PATH;
 assert.ok(pts[0].y>6.5);
 assert.ok(ISLAND_WATERFALL.lip-ISLAND_WATERFALL.pool>4);
 assert.ok(pts.slice(1).every((p,i)=>p.y<=pts[i].y&&Math.hypot(p.x-pts[i].x,p.z-pts[i].z)<10));
 assert.ok(pts.some(p=>p.x===7&&p.z===5.5&&p.y<0));
 assert.ok(!islandLandContains(ISLAND_MOUTH.x,ISLAND_MOUTH.z));
 assert.ok(pts.filter(p=>p.y<=0).every(p=>!islandLandContains(p.x,p.z)),'the base terrain never covers the submerged channel');
 assert.ok(pts.at(-1).y<ISLAND_MOUTH.sea);
 assert.equal(islandPlacements.filter(p=>p.asset==='Jembatan_Bambu').length,1);
 assert.equal(islandPlacements.some(p=>p.asset==='Permukaan_Air'),false);
 const g=watershedGeometry(),ph=g.getAttribute('position');
 assert.ok(ph.count>700&&ph.count%6===0);
 // Every adjacent row shares triangles: only one connected ribbon, including the fall face.
 assert.equal(g.index.count,(ph.count/6-1)*5*6);
 assert.ok(Array.from(ph.array).every(Number.isFinite));
 g.dispose();
});
test('the ridge banks stand above the outlet and the waterfall lip is not buried',()=>{
 const ground=islandHillGeometry();
 const mesh=new T.Mesh(ground,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 assert.ok(hillHeight(-21.1,-29.6)>7);
 for(const i of [0,2,4,6,8,9,11,13,15,17,20]){
  const p=ISLAND_WATER_PATH[i];
  cast.ray.origin.set(p.x,20,p.z);
  const hit=cast.intersectObject(mesh)[0];
  assert.ok(hit&&hit.point.y<p.y-.028,`channel point ${i}: water ${p.y}, terrain ${hit?.point.y}`);
 }
 ground.dispose();mesh.material.dispose();
});

test('a single broad lake drains downhill without changing the waterfall or bridge river',()=>{
 const path=ISLAND_WATER_PATH,p=path[0];
 assert.ok(lakeRadius(p.x,p.z)<.94 && p.y===ISLAND_LAKE.y);
 assert.ok(path.some(q=>q.z<-26&&lakeRadius(q.x,q.z)>1.02&&q.y<ISLAND_LAKE.y));
 const lip=path.find(q=>q.y===ISLAND_WATERFALL.lip),deck=path.find(q=>q.x===7);
 assert.ok(lip.halfWidth*2>=1.25&&lip.halfWidth*2<1.8);
 assert.equal(deck.halfWidth,3.04);
 assert.ok(ISLAND_UPPER_POOL.y>ISLAND_WATERFALL.lip&&ISLAND_UPPER_POOL.halfWidth>lip.halfWidth);
 const scene=new T.Scene();mountIslandWatershed(scene)(4.2);
 assert.ok(scene.getObjectByName('Danau Bukit Pandang'));
 assert.equal(scene.getObjectByName('Mata air dari celah batu'),undefined);
 for(const [x,z] of [[-25.15,-17.45],[-17.72,-16.4]])assert.ok(nearestHeadwater(x,z).distance>3);
});
test('lake holds a flat 32m-wide water surface below its rim and above the lakebed',()=>{
 const g=islandLakeGeometry(),p=g.getAttribute('position');
 g.computeBoundingBox();
 assert.ok(g.boundingBox.max.x-g.boundingBox.min.x>=32);
 assert.ok(g.boundingBox.max.z-g.boundingBox.min.z>=32);
 assert.ok(Array.from({length:p.count},(_,i)=>p.getY(i)).every(y=>Math.abs(y-ISLAND_LAKE.y)<.00001));
 assert.ok(inLakeDeepWater(ISLAND_LAKE.x,hillHeight(ISLAND_LAKE.x,ISLAND_LAKE.z),ISLAND_LAKE.z));
 assert.ok(hillHeight(LAKE_ISLET.x,LAKE_ISLET.z)>ISLAND_LAKE.y+1);
 for(let i=0;i<24;i++){
  const [x,z]=lakePoint(i*Math.PI/12,1.09);
  assert.ok(islandLandContains(x,z));
  if(Math.hypot(x+24.5,z+29.5)>4.1)assert.ok(hillHeight(x,z)>ISLAND_LAKE.y, `rim ${i}: ${hillHeight(x,z)}`);
 }
 for(const [x,z] of ISLAND_LAKE_TRAIL)assert.ok(islandLandContains(x,z)&&lakeRadius(x,z)>1.0);
 g.dispose();
});
