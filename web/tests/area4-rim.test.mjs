import {test} from 'node:test';
import assert from 'node:assert/strict';
import {areaAt,faultDepth,LAKE_Y,riverX,terrainHeight,waterY,rimPoint,rimStart,rimEnd,walkSurface} from '../src/world/konsepLimaAreaLayout.ts';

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

test('the plunge pool widens on both sides and excludes submerged ground from walking',()=>{
 for(const side of [-1,1])for(const z of [-13,-12]){
  const center=riverX(z);
  const depth=waterY(z)-terrainHeight(center+side*3,z);
  assert.ok(depth>.4);
  assert.equal(walkSurface(center+side*3,z),null);
  const bank=walkSurface(center+side*5,z);
  assert.ok(bank!==null&&bank>waterY(z)&&bank<3);
 }
});

test('lower spurs have a steep rock face on each side of the cascade',()=>{
 for(const [x,start,end] of [[0,-10,-4],[8,-10,-4],[35,-4,3],[44,-4,3]]){
  let rise=0;
  for(let z=start;z<=end-.3;z+=.1){
   rise=Math.max(rise,terrainHeight(x,z)-terrainHeight(x,z+.3));
  }
  assert.ok(rise>.75,`missing face at x=${x}, rise=${rise}`);
 }
});

test('both rock steps below the western trees have steep faces',()=>{
 for(const x of [-19,-16,-14])for(const start of [-25,-20]){
  let rise=0;
  for(let i=0;i<=47;i++){
   const z=start+i*.1;
   rise=Math.max(rise,terrainHeight(x,z)-terrainHeight(x,z+.3));
  }
  assert.ok(rise>.8,`missing western step at x=${x}, z near ${start}`);
 }
});
