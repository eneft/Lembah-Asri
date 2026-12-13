import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ISLAND_MOUTH,ISLAND_WATER_PATH,ISLAND_WATERFALL,ISLAND_SPRING,ISLAND_UPPER_POOL,ISLAND_UPPER_FEEDERS,nearestHeadwater} from '../src/world/duplicateIslandWatershed.ts';
import {hillHeight,islandLandContains,islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {islandHillGeometry} from '../src/world/duplicateIsland.ts';
import {watershedGeometry,mountIslandWatershed} from '../src/world/duplicateIslandWater.ts';

test('one descending watershed connects the northwest spring, pool, bridge, and east estuary',()=>{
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
test('the ridge banks stand above the spring channel and the waterfall lip is not buried',()=>{
 const ground=islandHillGeometry();
 const mesh=new T.Mesh(ground,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const cast=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 assert.ok(hillHeight(-22.2,-30.0)>7);
 for(const i of [0,2,4,6,8,9,11,13,15,17,20]){
  const p=ISLAND_WATER_PATH[i];
  cast.ray.origin.set(p.x,20,p.z);
  const hit=cast.intersectObject(mesh)[0];
  assert.ok(hit&&hit.point.y<p.y-.028,`channel point ${i}: water ${p.y}, terrain ${hit?.point.y}`);
 }
 ground.dispose();mesh.material.dispose();
});

test('three upper sources converge before the wide fall without changing the river below',()=>{
 const p=ISLAND_WATER_PATH;
 assert.deepEqual([p[0].x,p[0].y,p[0].z],[ISLAND_SPRING.x,ISLAND_SPRING.y,ISLAND_SPRING.z]);
 assert.ok(p[0].halfWidth<=.06,'water emerges as seepage');
 const lip=p.find(q=>q.y===ISLAND_WATERFALL.lip);
 const deck=p.find(q=>q.x===7);
 assert.ok(lip.halfWidth*2>=1.25&&lip.halfWidth*2<1.8,'fall returns to the wide version');
 assert.equal(deck.halfWidth,3.04,'the established river keeps its width under the bridge');
 assert.ok(ISLAND_UPPER_POOL.y>ISLAND_WATERFALL.lip&&ISLAND_UPPER_POOL.halfWidth>lip.halfWidth);
 const head=p.slice(0,p.findIndex(q=>q.x===ISLAND_UPPER_POOL.x&&q.z===ISLAND_UPPER_POOL.z)+1);
 assert.ok(head.length>1);
 for(const feeder of [head,...ISLAND_UPPER_FEEDERS]){
  const length=feeder.slice(1).reduce((sum,v,i)=>sum+Math.hypot(v.x-feeder[i].x,v.z-feeder[i].z),0);
  assert.ok(length<1.7,'only short spring mouths are exposed above the pool');
  assert.ok(feeder.slice(1).every((v,i)=>v.y<feeder[i].y),'feeder only flows downhill');
  const end=feeder.at(-1),pool=ISLAND_UPPER_POOL;
  assert.ok(end.x===pool.x&&end.z===pool.z&&Math.abs(end.y-pool.y)<.004);
 }
 const scene=new T.Scene(),tick=mountIslandWatershed(scene);
 tick(4.2);
 assert.ok(scene.getObjectByName('Mata air dari celah batu'));
 assert.equal(scene.getObjectByName('Anak aliran dari lereng'),undefined);
 assert.equal(scene.getObjectByName('Titik rembesan lereng'),undefined);
 for(const [x,z] of [[-25.15,-17.45],[-17.72,-16.4]]){
  const nearest=nearestHeadwater(x,z);
  assert.ok(!nearest.tributary&&nearest.distance>3,'old lower cuts are restored to hillside');
 }
 assert.equal(scene.getObjectByName('Kolam hulu tiga aliran').children.filter(o=>o.name==='Anak sungai bukit menuju kolam hulu').length,2);
});
