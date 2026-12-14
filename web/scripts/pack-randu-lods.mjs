import fs from 'node:fs';
import {MeshoptEncoder} from 'meshoptimizer';
import assert from 'node:assert/strict';
await MeshoptEncoder.ready;
const names=['RanduNear','RanduFar'],paths=process.argv.slice(2);
assert.equal(paths.length,2);
const dst={asset:{version:'2.0',generator:'Lembah Asri Randu V3 LOD • shared atlas from existing tree'},scene:0,scenes:[{nodes:[0,1]}],nodes:[],meshes:[],
 materials:[{name:'RanduBark'},{name:'RanduLeaves',doubleSided:true},{name:'RanduFlowers',doubleSided:true}],buffers:[],bufferViews:[],accessors:[],
 extensionsUsed:['EXT_meshopt_compression'],extensionsRequired:['EXT_meshopt_compression']};
const chunks=[];let offset=0,fallback=0;
const typeSize={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function compress(data,count,byteStride,mode,target){
 const packed=Buffer.from(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(data.buffer,data.byteOffset,data.byteLength),count,byteStride,mode));
 if(offset%4){const pad=4-offset%4;chunks.push(Buffer.alloc(pad));offset+=pad;}
 if(fallback%4)fallback+=4-fallback%4;
 const v={buffer:1,byteOffset:fallback,byteLength:data.byteLength,target,
 extensions:{EXT_meshopt_compression:{buffer:0,byteOffset:offset,byteLength:packed.length,byteStride,count,mode}}};
 if(mode==='ATTRIBUTES')v.byteStride=byteStride;
 dst.bufferViews.push(v);fallback+=data.byteLength;chunks.push(packed);offset+=packed.length;return dst.bufferViews.length-1;
}
for(const [i,file] of paths.entries()){
 const source=fs.readFileSync(file),jl=source.readUInt32LE(12),j=JSON.parse(source.subarray(20,20+jl)),base=jl+28;
 const prims=[];let tris=0;
 for(const p of j.meshes[0].primitives){
  const insert=(id,key)=>{
   const a=j.accessors[id],v=j.bufferViews[a.bufferView],start=base+(v.byteOffset??0)+(a.byteOffset??0);
   const size=({5126:4,5123:2,5125:4})[a.componentType]*typeSize[a.type];
   assert.ok(!v.byteStride||v.byteStride===size);
   let buf=source.subarray(start,start+a.count*size);
   // Snap floating attributes below a visible pixel to improve compression;
   // normalized unsigned UVs and all topology remain unchanged.
   if(!['INDEX','TEXCOORD_0'].includes(key)&&a.componentType===5126){
    const copy=Buffer.from(buf);const steps=key==='POSITION'?16384:4096;
    for(let k=0;k<copy.length;k+=4)copy.writeFloatLE(Math.round(copy.readFloatLE(k)*steps)/steps,k);
    buf=copy;
   }
   const index=key==='INDEX';
   const accessor={...a,bufferView:compress(buf,a.count,size,index?'TRIANGLES':'ATTRIBUTES',index?34963:34962),byteOffset:0};
   dst.accessors.push(accessor);return dst.accessors.length-1;
  };
  const attributes=Object.fromEntries(Object.entries(p.attributes).map(([k,id])=>[k,insert(id,k)]));
  prims.push({attributes,indices:insert(p.indices,'INDEX'),mode:4,material:p.material});
  tris+=j.accessors[p.indices].count/3;
 }
 dst.nodes.push({name:names[i],mesh:i});dst.meshes.push({name:names[i],primitives:prims});console.log(names[i],tris);
 assert.equal(tris,[11417,4547][i]);
}
if(offset%4){const pad=4-offset%4;chunks.push(Buffer.alloc(pad));offset+=pad;}
dst.buffers=[{byteLength:offset},{byteLength:fallback,extensions:{EXT_meshopt_compression:{fallback:true}}}];
const raw=Buffer.from(JSON.stringify(dst)),json=Buffer.concat([raw,Buffer.alloc((4-raw.length%4)%4,32)]);
const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+json.length+offset,8);h.writeUInt32LE(json.length,12);h.write('JSON',16);
const bh=Buffer.alloc(8);bh.writeUInt32LE(offset);bh.write('BIN',4);
const out=Buffer.concat([h,json,bh,...chunks]);
fs.writeFileSync(new URL('../public/models/environment/randu_v3_shared_atlas_lods.glb',import.meta.url),out);
console.log('shared-atlas GLB bytes',out.length);
