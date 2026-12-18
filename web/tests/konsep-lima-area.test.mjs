import {test} from 'node:test';
import assert from 'node:assert/strict';
import {AREA_GATES,areaAt,requestAreaEntry,BRIDGE,FIVE_AREAS,LAKE,MOUTH_Z,ROUTES,STALLS,riverX,walkSurface,waterY,pathDistance,lakeRadius} from '../src/world/konsepLimaAreaLayout.ts';
test('all five field starts and every walking lane have a continuous dry route',()=>{
 assert.equal(FIVE_AREAS.length,5);
 for(const {at} of FIVE_AREAS)assert.notEqual(walkSurface(...at),null);
 for(const {name,points} of ROUTES){
  let prev=null;
  for(let i=1;i<points.length;i++){
   const [a,b]=[points[i-1],points[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.20);
   for(let j=0;j<=n;j++){
    const t=j/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,y=walkSurface(x,z);
    assert.notEqual(y,null,`${name}: ${x},${z}`);
    if(prev!==null)assert.ok(Math.abs(y-prev)<.53,`${name}: ledge at ${x},${z}`);
    prev=y;
   }
  }
 }
});
test('river has one source and a downhill profile to the sea; bridge crosses its middle',()=>{
 assert.ok(waterY(-25)>14);
 assert.ok(lakeRadius(riverX(-25),-25)<1);
 for(let z=-25;z<MOUTH_Z;z+=.1)assert.ok(waterY(z+.1)<=waterY(z)+1e-8);
 assert.equal(waterY(MOUTH_Z),0);
 assert.equal(walkSurface(BRIDGE.x,BRIDGE.z),BRIDGE.y);
 assert.equal(walkSurface(riverX(BRIDGE.z+2),BRIDGE.z+2),null);
 assert.equal(walkSurface(...LAKE),null);
});
test('all twelve fronts face a walking aisle without overlapping stall footprints',()=>{
 assert.equal(new Set(STALLS.map(s=>s.goods)).size,12);
 const lanes=ROUTES.slice(2,4);
 for(const {goods,counter} of STALLS){
  assert.ok(lanes.some(r=>pathDistance(...counter,r.points)<r.half),goods);
  assert.notEqual(walkSurface(...counter),null,goods);
  assert.ok(STALLS.every(s=>Math.abs(counter[0]-s.x)>1.90||Math.abs(counter[1]-s.z)>1.30),goods);
 }
});
test('reference contour preserves the platform, a tall fall, and visible river bends',()=>{
 assert.ok(waterY(-18)-waterY(-14)>12);
 assert.ok((walkSurface(27,-30)??0)-(walkSurface(26,10)??0)>12);
 assert.ok(riverX(-6)-riverX(15)>8,'S bend around the bridge');
 assert.ok(riverX(35)-riverX(21)>7,'lower bend approaching the mouth');
 assert.equal(riverX(10),BRIDGE.x);
});
test('all four region gates require explicit input, work both ways, and land on walkable ground',()=>{
 for(const g of AREA_GATES){
  assert.equal(areaAt(...g.insideFrom),g.from);
  assert.equal(areaAt(...g.insideTo),g.to);
  assert.notEqual(walkSurface(...g.insideFrom),null);
  assert.notEqual(walkSurface(...g.insideTo),null);
  assert.equal(requestAreaEntry(g.from,...g.insideFrom,false),undefined);
  assert.deepEqual(requestAreaEntry(g.from,...g.insideFrom,true),{area:g.to,point:g.insideTo});
  assert.deepEqual(requestAreaEntry(g.to,...g.insideTo,true),{area:g.from,point:g.insideFrom});
 }
 assert.equal(requestAreaEntry(1,-35,-22,true),undefined);
});
test('the eastern hillside route climbs through successive shelves without sudden drops',()=>{
 const path=ROUTES[6].points;
 let last=walkSurface(...path[0]);
 for(const point of path.slice(1)){
  const h=walkSurface(...point);
  assert.notEqual(h,null);
  assert.ok(h>last&&h-last<2.05,`${point} height ${h} after ${last}`);
  last=h;
 }
});
