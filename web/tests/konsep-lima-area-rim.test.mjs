import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaAt,walkSurface,LAKE_RIM_ROUTES,riverX} from '../src/world/konsepLimaAreaLayout.ts';
test('both rim branches have a continuous dry corridor two metres wide',()=>{
 for(const {name,points} of LAKE_RIM_ROUTES) {
  let grade=0,where='';
  for(let i=1;i<points.length;i++){
   const [a,b]=[points[i-1],points[i]],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),n=Math.ceil(l/.12);
   for(const v of [-1.03,0,1.03]){
    let last=null;
    for(let j=0;j<=n;j++){
     const t=j/n,x=a[0]+dx*t-dz/l*v,z=a[1]+dz*t+dx/l*v,h=walkSurface(x,z);
     assert(areaAt(x,z)===4&&h!==null&&h>13.55,`${name} blocked/wet at ${x} ${z} ${h}`);
     if(last!==null){const g=Math.abs(h-last)/(l/n);if(g>grade){grade=g;where=[x,z].toString()}}
     last=h;
    }
   }
  }
  assert(grade<1.65,`${name} grade ${grade} at ${where}`);
 }
 assert.equal(walkSurface(riverX(-17),-17),null);
});
