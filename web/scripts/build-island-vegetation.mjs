import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

export const ISLAND_VEGETATION_NAMES=[
  'Pohon_Besar','Pohon_Pisang_Tanpa_Buah','Kelompok_Pohon_Jauh','Semak','Rumpun_Rumput','Bunga_Liar',
];
const pad=n=>(4-n%4)%4;
export function readGLB(file){
  const size=file.readUInt32LE(12),binHeader=20+size;
  if(file.readUInt32LE(0)!==0x46546c67||file.readUInt32LE(4)!==2||
     file.readUInt32LE(16)!==0x4e4f534a||file.readUInt32LE(binHeader+4)!==0x004e4942)
    throw Error('Expected a GLB v2 with JSON and BIN chunks');
  return {glTF:JSON.parse(file.toString('utf8',20,binHeader)),bin:file.subarray(binHeader+8)};
}
function packGLB(glTF,bin){
  const raw=Buffer.from(JSON.stringify(glTF)),json=Buffer.concat([raw,Buffer.alloc(pad(raw.length),32)]);
  const head=Buffer.alloc(20),tail=Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+bin.length,8);
  head.writeUInt32LE(json.length,12);head.writeUInt32LE(0x4e4f534a,16);
  tail.writeUInt32LE(bin.length,0);tail.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([head,json,tail,bin]);
}

/** Only game copies change. Source GLBs keep their embedded alpha-cutout textures. */
export function buildIslandVegetation(source,output){
  mkdirSync(output,{recursive:true});
  const atlases=new Set();
  for(const name of ISLAND_VEGETATION_NAMES){
    const {glTF,bin}=readGLB(readFileSync(join(source,name+'.glb')));
    if(glTF.buffers.length!==1||!glTF.images?.length||glTF.bufferViews.some(v=>v.buffer!==0||v.extensions))
      throw Error('Unexpected vegetation GLB layout: '+name);
    const skipped=new Set();
    for(const img of glTF.images){
      if(!Number.isInteger(img.bufferView)||img.mimeType!=='image/png')throw Error('Expected embedded PNG: '+name);
      const view=glTF.bufferViews[img.bufferView],off=view.byteOffset??0;
      const bytes=bin.subarray(off,off+view.byteLength);
      const file='atlas-'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.png';
      if(!atlases.has(file)){writeFileSync(join(output,file),bytes);atlases.add(file);}
      skipped.add(img.bufferView);
      delete img.bufferView;
      img.uri=file;
    }
    const oldViews=glTF.bufferViews,views=[],indices=new Map(),chunks=[];
    let offset=0;
    for(const [i,view] of oldViews.entries()){
      if(skipped.has(i))continue;
      const from=view.byteOffset??0,bytes=bin.subarray(from,from+view.byteLength);
      indices.set(i,views.length);views.push({...view,byteOffset:offset});
      chunks.push(bytes,Buffer.alloc(pad(bytes.length)));offset+=bytes.length+pad(bytes.length);
    }
    const remap=value=>{
      if(!value||typeof value!=='object')return;
      if(Number.isInteger(value.bufferView)){
        if(!indices.has(value.bufferView))throw Error('Unexpected shared image buffer view: '+name);
        value.bufferView=indices.get(value.bufferView);
      }
      for(const child of Object.values(value))remap(child);
    };
    glTF.bufferViews=views;
    remap(glTF);
    glTF.buffers[0].byteLength=offset;
    writeFileSync(join(output,name+'.glb'),packGLB(glTF,Buffer.concat(chunks,offset)));
  }
}
