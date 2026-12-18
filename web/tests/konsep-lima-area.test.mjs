import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BRIDGE,FIVE_AREAS,LAKE,MOUTH_Z,ROUTES,STALLS,riverX,walkSurface,waterY,pathDistance,lakeRadius} from '../src/world/konsepLimaAreaLayout.ts';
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
 assert.equal(waterY(-25),9.4);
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
