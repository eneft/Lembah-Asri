import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {embedCatTexture,catTextureMime} from '../src/world/studioCatTexture.ts';
import {inspectStudioGlb} from '../src/world/studioAssetData.ts';
import {emptyRelease,studioCopySource,validateGameRelease} from '../src/world/studioReleaseData.ts';

test('new color texture does not rewrite bones, geometry, animation or UV buffers',async()=>{
 const source=await readFile(new URL('../public/models/environment/kucing_npc.glb',import.meta.url));
 const base=Uint8Array.from(source).buffer;
 const color=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
 const next=embedCatTexture(base,color),a=inspectStudioGlb(base),b=inspectStudioGlb(next);
 for(const k of ['nodes','skins','meshes','animations','accessors','textures','materials'])assert.deepEqual(a[k],b[k],k);
 const bin=(u)=>28+new DataView(u).getUint32(12,true);
 assert.deepEqual(new Uint8Array(next,bin(next),a.buffers[0].byteLength),new Uint8Array(base,bin(base),a.buffers[0].byteLength));
 const view=b.bufferViews[b.images[0].bufferView];assert.equal(b.images[0].mimeType,'image/png');
 assert.deepEqual(Buffer.from(next,bin(next)+view.byteOffset,view.byteLength),color);
 assert.throws(()=>catTextureMime(new Uint8Array(16)),/valid/);
 const oversize=Buffer.from(color);oversize.writeUInt32BE(4096,16);
 assert.throws(()=>catTextureMime(oversize),/2048/);
 const originalView=a.bufferViews[a.images[0].bufferView];
 assert.equal(catTextureMime(new Uint8Array(base,bin(base)+originalView.byteOffset,originalView.byteLength)),'image/jpeg');
});
test('cat appearance serializes without allowing removal or animation replacement',()=>{
 const data={...emptyRelease(),objects:{cat:{x:-35.5,z:8,yaw:42,scale:1,materialMode:'matte',model:'a'.repeat(64)}}};
 const cat=validateGameRelease(data).objects.cat;
 assert.equal(cat.model,data.objects.cat.model);assert.equal(cat.materialMode,'matte');
 assert.equal(studioCopySource('copy:0000000000000000:cat'),undefined);
 assert.throws(()=>validateGameRelease({...data,objects:{cat:{...cat,deleted:true}}}),/tampilan/);
 assert.throws(()=>validateGameRelease({...data,objects:{cat:{...cat,clip:'1'}}}),/tampilan/);
});
