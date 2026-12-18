import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaAt,faultDepth,LAKE_Y,rimPoint,rimStart,rimEnd,walkSurface} from '../src/world/konsepLimaAreaLayout.ts';

test('the hill walk stays dry across a 2 m corridor from the east lip to the west lip',()=>{
 const previous=[];
 // Sample normal to the path, including the inside of bends and the junction.
 for(let i=0;i<=640;i++){
  const a=rimStart+(rimEnd-rimStart)*i/640;
  const [x,z]=rimPoint(a),[nextX,nextZ]=rimPoint(a+.0001);
  const dx=nextX-x,dz=nextZ-z,length=Math.hypot(dx,dz);
  for(let j=0;j<=20;j++){
   const offset=(j-10)*.1;
   const px=x+dz/length*offset,pz=z-dx/length*offset;
   const y=walkSurface(px,pz);
   assert.equal(areaAt(px,pz),4);
   assert.ok(y!==null&&y>LAKE_Y+.2,`wet edge at ${px},${pz}`);
   if(i)assert.ok(Math.abs(y-previous[j])<.53,`step at ${px},${pz}`);
   previous[j]=y;
  }
 }
});

test('joints above the plunge pool close before the toe on both banks',()=>{
 for(const x of [5.4,10.15,19.9,22.4]){
  assert.ok(faultDepth(x,-15)>.35);
  assert.equal(faultDepth(x,-11.8),0);
 }
});
