import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {buildIslandVegetation,ISLAND_VEGETATION_NAMES,readGLB} from '../scripts/build-island-vegetation.mjs';
import {islandPlacements} from '../src/world/duplicateIslandLayout.ts';
import {duplicateAssetNames} from '../src/world/duplicateSceneLayout.ts';

test('the island loads only assets it places, retaining the original 30-model catalog',()=>{
 const used=new Set(islandPlacements.map(p=>p.asset));
 assert.equal(duplicateAssetNames.length,30);
 assert.equal(used.size,25);
 assert.ok(ISLAND_VEGETATION_NAMES.every(n=>used.has(n)));
 assert.deepEqual(duplicateAssetNames.filter(n=>!used.has(n)).sort(),['Awan','Bukit_Latar','Jalan_Tanah','Jalur_Bukit','Permukaan_Air']);
});
test('shared game atlases preserve all six GLB meshes, samplers and alpha cutouts byte-for-byte',()=>{
 const src=fileURLToPath(new URL('../public/models/duplicate-scene/',import.meta.url));
 const out=mkdtempSync(join(tmpdir(),'island-atlases-'));
 try{
  buildIslandVegetation(src,out);
  const data=(m,i)=>{const v=m.glTF.bufferViews[i],o=v.byteOffset??0;return m.bin.subarray(o,o+v.byteLength);};
  for(const name of ISLAND_VEGETATION_NAMES){
   const old=readGLB(readFileSync(join(src,name+'.glb'))),now=readGLB(readFileSync(join(out,name+'.glb')));
   for(const key of ['materials','textures','samplers','meshes','nodes','scenes'])assert.deepEqual(now.glTF[key],old.glTF[key]);
   assert.ok(now.glTF.materials.some(m=>m.alphaMode==='MASK'));
   for(const [i,a] of old.glTF.accessors.entries()){
    const b=now.glTF.accessors[i],{bufferView:oldIndex,...oldMeta}=a,{bufferView:newIndex,...newMeta}=b;
    assert.deepEqual(newMeta,oldMeta);
    assert.deepEqual(data(now,newIndex),data(old,oldIndex));
   }
   for(const [i,img] of old.glTF.images.entries()){
    const optimized=now.glTF.images[i];
    assert.ok(!('bufferView' in optimized));
    assert.deepEqual(readFileSync(join(out,optimized.uri)),data(old,img.bufferView));
   }
  }
  const after=readdirSync(out);
  assert.equal(after.filter(n=>n.endsWith('.png')).length,2);
  const optimized=after.reduce((s,n)=>s+statSync(join(out,n)).size,0);
  const original=ISLAND_VEGETATION_NAMES.reduce((s,n)=>s+statSync(join(src,n+'.glb')).size,0);
  assert.ok(original-optimized>3300000);
 }finally{rmSync(out,{recursive:true,force:true});}
});
