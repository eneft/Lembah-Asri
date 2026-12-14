import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readGLB} from '../scripts/build-island-vegetation.mjs';
const load=(folder,name)=>readGLB(readFileSync(new URL('../'+folder+'/'+name+'.glb',import.meta.url)));
const read=(m,i)=>{const v=m.glTF.bufferViews[m.glTF.accessors[i].bufferView],o=v.byteOffset??0;return m.bin.subarray(o,o+v.byteLength);};
test('curved island tree variants change only wood geometry, keeping crown, bark and colliders',()=>{
 for(const [name,max] of [['Pohon_Besar',4300],['Kelompok_Pohon_Jauh',2550]]){
  const before=load('public/models/duplicate-scene',name),after=load('art/island-branches',name+'-cabang-v4');
  const [wood,leaves]=before.glTF.meshes[0].primitives,[newWood,newLeaves]=after.glTF.meshes[0].primitives;
  assert.notDeepEqual(read(before,wood.attributes.POSITION),read(after,newWood.attributes.POSITION));
  for(const k of Object.keys(leaves.attributes)) assert.deepEqual(read(before,leaves.attributes[k]),read(after,newLeaves.attributes[k]));
  assert.deepEqual(read(before,leaves.indices),read(after,newLeaves.indices));
  assert.deepEqual(after.glTF.materials,before.glTF.materials);
  assert.deepEqual(after.glTF.nodes,before.glTF.nodes);
  assert.ok((after.glTF.accessors[newWood.indices].count+after.glTF.accessors[newLeaves.indices].count)/3<=max);
  assert.deepEqual(after.glTF.images.map(i=>i.uri),['atlas-670c967892045c49.png','atlas-9a6efc0f0a2b0b9d.png']);
 }
});
