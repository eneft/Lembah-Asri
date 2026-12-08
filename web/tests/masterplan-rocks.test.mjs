import test from 'node:test';
import assert from 'node:assert/strict';
import {rockSites,originalRockSites,isChannelStone} from '../src/world/masterplanRocks.ts';
import {PLAN,planHeight,riverAt,futureFarm,grassZone} from '../src/world/masterplanLayout.ts';

test('stable original rock groups emerge above water and leave the crossing and farm clear',()=>{
 const sites=rockSites();
 assert.deepEqual(sites,rockSites());
 assert.ok(sites.some(p=>p.wet&&p.size>1&&p.base+p.height>riverAt(p.x,p.z).water));
 assert.ok(sites.some(p=>p.wet&&p.base+p.height<riverAt(p.x,p.z).water),'preserve actual submerged stones');
 assert.ok(sites.some(p=>!p.wet&&Math.hypot(p.x-PLAN.well.x,p.z-PLAN.well.z)<4));
 for(const p of sites){
  assert.ok(p.base<planHeight(p.x,p.z));
  if(p.wet)assert.ok(Number.isFinite(p.base+p.height));
  assert.ok(Math.abs(p.x-PLAN.bridge.x)>1.2+p.size/2||Math.abs(p.z-PLAN.bridge.z)>5);
  assert.equal(futureFarm(p.x,p.z),false);
 }
});

test('sparser rock layout retains original transforms and zone budgets',()=>{
 const original=originalRockSites(),sites=rockSites();
 assert.equal(original.length,455);assert.equal(sites.length,185);
 const known=new Set(original.map(p=>JSON.stringify(p)));
 assert.ok(sites.every(p=>known.has(JSON.stringify(p))));
 const channel=sites.filter(isChannelStone),bank=sites.filter(p=>p.wet&&!isChannelStone(p));
 const dry=sites.filter(p=>!p.wet&&!isChannelStone(p));
 assert.equal(channel.length,65);
 assert.equal(channel.filter(p=>p.base+p.height<riverAt(p.x,p.z).water).length,35);
 assert.equal(bank.length,20);
 assert.equal(dry.filter(p=>grassZone(p.x,p.z)==='yard').length,15);
 assert.equal(dry.filter(p=>grassZone(p.x,p.z)==='meadow').length,85);
});

import * as THREE from 'three';
import {largestPaintSquare,projectRockExportUV,rasterizeRockUV} from '../src/world/masterplanRockPaint.ts';
test('paint crop never samples UV padding',()=>{const mask=new Uint8Array(64);for(let y=2;y<6;y++)for(let x=1;x<5;x++)mask[y*8+x]=1;assert.deepEqual(largestPaintSquare(mask,8),{x:1,y:2,size:4});});
test('paint UV projection leaves original geometry untouched',()=>{const g=new THREE.BoxGeometry(2,3,4);const p=g.attributes.position.array.slice(),ix=g.index.array.slice();projectRockExportUV(g);assert.deepEqual(g.attributes.position.array,p);assert.deepEqual(g.index.array,ix);assert.equal(g.attributes.uv.count,g.attributes.position.count);});

test('shared UV triangle edges do not fragment a continuous paint island',()=>{
 const uv=new THREE.Float32BufferAttribute([.25,.25,.75,.25,.75,.75,.25,.75],2);
 const index=new THREE.Uint16BufferAttribute([0,1,2,0,2,3],1);
 assert.deepEqual(largestPaintSquare(rasterizeRockUV(uv,index,16),16),{x:4,y:4,size:8});
});

import {readFileSync} from 'node:fs';
test('original land rock 02 GLB contains a usable paint crop without canvas antialias gaps',()=>{
 const glb=readFileSync(new URL('../public/models/environment/lembah_asri_rocks_original_16.glb',import.meta.url));
 const jsonLength=glb.readUInt32LE(12),doc=JSON.parse(glb.toString('utf8',20,20+jsonLength)),bin=28+jsonLength;
 const mesh=doc.meshes.find(m=>m.name==='LA Rock 02');
 assert.ok(mesh,'original variant 02 is present');
 const p=mesh.primitives[0],uv=doc.accessors[p.attributes.TEXCOORD_0],ix=doc.accessors[p.indices];
 const u=doc.bufferViews[uv.bufferView],i=doc.bufferViews[ix.bufferView];
 assert.equal(uv.componentType,5126);assert.equal(ix.componentType,5123);
 const coords=new Float32Array(uv.count*2),indices=new Uint16Array(ix.count);
 for(let k=0;k<coords.length;k++)coords[k]=glb.readFloatLE(bin+(u.byteOffset??0)+(uv.byteOffset??0)+4*k);
 for(let k=0;k<indices.length;k++)indices[k]=glb.readUInt16LE(bin+(i.byteOffset??0)+(ix.byteOffset??0)+2*k);
 const crop=largestPaintSquare(rasterizeRockUV(new THREE.BufferAttribute(coords,2),new THREE.BufferAttribute(indices,1),512),512);
 assert.ok(crop.size>=12,'The original asset must provide a usable UV island: '+JSON.stringify(crop));
 assert.equal(crop.size,67);
});
