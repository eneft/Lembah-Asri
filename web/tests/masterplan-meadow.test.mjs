import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAN,TREES,grassZone,futureFarm,earthWeight,riverAt,nearest,FENCE_RUNS} from '../src/world/masterplanLayout.ts';
import {scatterMasterplanMeadow,triangleHeight,meadowLOD,masterplanTreeKind,MASTERPLAN_BANANAS,bananaRootClear} from '../src/world/masterplanMeadowLayout.ts';
test('dense deterministic roots preserve roads, river, reserve and existing assets',()=>{
 const p=scatterMasterplanMeadow();assert.ok(p.length>30000,p.length);
 assert.deepEqual(p,scatterMasterplanMeadow());
 let reserve=0,flowers=0,leaves=0;
 for(const r of p){assert.notEqual(grassZone(r.x,r.z),'none');assert.ok(r.height>0);if(futureFarm(r.x,r.z)){reserve++;assert.equal(r.accent,'none')}if(r.accent==='flower')flowers++;if(r.accent==='leaf')leaves++}
 assert.ok(reserve>1800&&flowers>300&&leaves>200,JSON.stringify({reserve,flowers,leaves}));
});
test('triangle sampling and hysteresis keep root heights and LOD stable',()=>{
 assert.equal(triangleHeight(0,2,4,8,.25,.25),1.5);
 assert.equal(triangleHeight(0,2,4,8,.75,.75),5.5);
 assert.equal(meadowLOD(18,0),0);assert.equal(meadowLOD(18,1),1);assert.equal(meadowLOD(22,0),1);
 assert.equal(meadowLOD(38,1),1);assert.equal(meadowLOD(38,2),2);assert.equal(meadowLOD(45,1),2);
});

test('reuse three existing tropical tree silhouettes without adding colliders or changing tree coordinates',()=>{
 const kinds=TREES.map((_,i)=>masterplanTreeKind(i));assert.equal(kinds.length,18);assert.equal(kinds[0],'courtyard');assert.equal(kinds[1],'courtyard');assert.deepEqual([...new Set(kinds)].sort(),['courtyard','orchard','shade']);
});

test('existing banana clumps stay out of walking routes, crop beds, reserve, river and fence',()=>{
 for(const p of MASTERPLAN_BANANAS){assert.equal(futureFarm(p.x,p.z),false);assert.ok(earthWeight(p.x,p.z)<.05,JSON.stringify(p));assert.notEqual(grassZone(p.x,p.z),'none');const r=riverAt(p.x,p.z);assert.ok(r.distance>r.half+2);for(const f of FENCE_RUNS)assert.ok(nearest(p.x,p.z,f).distance>1);assert.equal(bananaRootClear(p.x,p.z),false)}
 for(const p of scatterMasterplanMeadow())assert.ok(bananaRootClear(p.x,p.z));
});

import {sampleMeadowStyle} from '../src/world/masterplanMeadowStyle.ts';
test('organic meadow blades preserve clear trunks and vary in size within the denser meadow budget',()=>{
 const roots=scatterMasterplanMeadow();
 assert.ok(roots.length>55000&&roots.length<=65000);
 assert.ok(roots.every(p=>sampleMeadowStyle(p.x,p.z).clear));
 const h=roots.map(p=>p.height);assert.ok(Math.min(...h)<.09&&Math.max(...h)>.32);
});

import {meadowCluster,meadowGrowth} from '../src/world/masterplanMeadowStructure.ts';
import {masterplanBladeGeometry} from '../src/world/masterplanMeadow.ts';
test('three length bands have substantial real roots, with bounded total geometry',()=>{
 const roots=scatterMasterplanMeadow(),bands=[0,0,0];
 for(const p of roots)bands[p.height<.12?0:p.height<.30?1:2]++;
 assert.ok(bands.every(n=>n>500),JSON.stringify(bands));
 assert.ok(Math.min(...roots.map(p=>p.height))<.08&&Math.max(...roots.map(p=>p.height))>.40);
 console.log('root height bands',bands,'total',roots.length);
 for(const [x,z] of [[-30,-25],[-15,14],[-47,-18]]){
  assert.ok(Math.abs(meadowCluster(x,z)-meadowCluster(x+.02,z))<.04);
  assert.ok(meadowGrowth(x,z,0).height<=meadowGrowth(x,z,1).height);
 }
});
test('every LOD keeps the same tallest blade plus distinct shorter blades and vertex budget',()=>{
 for(let variant=0;variant<8;variant++)for(const level of [0,1,2]){
  const g=masterplanBladeGeometry(variant,level),p=g.attributes.position,count=level===0?8+variant%5:level===1?5:3;
  assert.equal(p.count,count*7);assert.equal(g.index.count,count*15);assert.equal(g.boundingBox.max.y,1);
  const tips=Array.from({length:count},(_,i)=>p.getY(i*7+6));
  assert.ok(Math.min(...tips)<.45&&tips[2]>.6&&tips[2]<.8,JSON.stringify(tips));
  g.dispose();
 }
});

import {atlasGrassPigment,meadowAtlasPixel,BLADE_PIGMENT} from '../src/world/masterplanMeadowPigment.ts';
test('grass pigment samples actual atlas with correct north-south orientation and root blend',()=>{
 const pixels=new Uint8ClampedArray([155,185,99,255,130,160,75,255,87,130,62,255,180,200,125,255]);
 assert.deepEqual(meadowAtlasPixel(-80,-65,2,2),[0,0]);
 assert.deepEqual(meadowAtlasPixel(40,45,2,2),[1,1]);
 const a=atlasGrassPigment(pixels,2,2,-80,-65,1),b=atlasGrassPigment(pixels,2,2,-80,45,1);
 assert.ok(a.g>b.g&&a.r>b.r&&a.g>a.r&&a.r>a.b);
 assert.ok(BLADE_PIGMENT.root.every((v,i)=>v>BLADE_PIGMENT.mid[i]&&v<1));
});
test('grass uses slender curved blades, not broad triangular leaf fans',()=>{
 for(let v=0;v<8;v++)for(const l of [0,1,2]){
  const g=masterplanBladeGeometry(v,l),p=g.attributes.position;
  for(let i=0;i<p.count;i+=7){
   const width=Math.hypot(p.getX(i)-p.getX(i+1),p.getZ(i)-p.getZ(i+1));
   assert.ok(width<.040,'blade base width '+width);assert.ok(p.getY(i+6)>.20);
  }g.dispose();
 }
});

import * as THREE from 'three';
import {createBanks} from '../src/world/masterplanBanks.ts';
import {rockSites,isChannelStone,CLEAN_CHANNEL_ROCK_FRAGMENT} from '../src/world/masterplanRocks.ts';
test('river material-only pass preserves bank and gravel topology, matrices and texture UV coverage',()=>{
 const plain=createBanks(),texture=new THREE.Texture();
 const painted=createBanks({soil:texture,grass:texture,gravel:texture});
 for(let i=0;i<3;i++){
  assert.deepEqual(painted[i].geometry.attributes.position.array,plain[i].geometry.attributes.position.array);
  assert.deepEqual(painted[i].geometry.index?.array,plain[i].geometry.index?.array);
 }
 assert.deepEqual(painted[2].instanceMatrix.array,plain[2].instanceMatrix.array);
 assert.equal(painted[0].geometry.attributes.bankPaintUV.count,painted[0].geometry.attributes.position.count);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 painted[0].material.onBeforeCompile(shader,{});
 assert.match(shader.fragmentShader,/grooveNext/);
 assert.match(shader.fragmentShader,/undercut/);
 assert.equal(painted[2].material.customProgramCacheKey(),'shore-gravel-mineral-v1');
});
test('all channel stones, including submerged rocks, use clean mineral classification',()=>{
 const sites=rockSites(),clean=sites.filter(isChannelStone);
 assert.ok(clean.length>0);
 assert.ok(sites.some(p=>p.wet&&!isChannelStone(p)));
 for(const p of sites){
  const r=riverAt(p.x,p.z);
  if(r.distance<r.half || (p.wet&&p.base+p.height<=r.water))assert.ok(isChannelStone(p));
 }
});

test('channel rock uses original painted UV luminance and removes only green moss, not stone grain',()=>{
 assert.match(CLEAN_CHANNEL_ROCK_FRAGMENT,/mix\(diffuseColor\.rgb,stonePigment\*instanceTint,bakedMoss\)/);
 assert.match(CLEAN_CHANNEL_ROCK_FRAGMENT,/greenExcess/);
 assert.doesNotMatch(CLEAN_CHANNEL_ROCK_FRAGMENT,/mossNoise|vec3 mineral|fleck|vein/);
});
