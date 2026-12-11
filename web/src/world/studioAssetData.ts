// Shared with the owner-only release service. Model bytes are separate from layout JSON.
export const STUDIO_MODEL_BYTES = 8 * 1024 * 1024;
export const STUDIO_MODEL_LIMIT = 12;
export const STUDIO_MODEL_TOTAL_BYTES = 32 * 1024 * 1024;
export const STUDIO_PROP_LIMIT = 40;
export const STUDIO_SCALE_LIMIT = 5;
export const STUDIO_GLB_SCALE_LIMIT = 25;
export const STUDIO_HASH = /^[0-9a-f]{64}$/;
export const studioPropId = (id: string) => /^prop:[0-9a-f]{16}$/.test(id);

export function inspectStudioGlb(buffer: ArrayBuffer) {
 if(buffer.byteLength<28||buffer.byteLength>STUDIO_MODEL_BYTES)throw Error('GLB harus berukuran maksimal 8 MiB.');
 const view=new DataView(buffer);
 if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||view.getUint32(8,true)!==buffer.byteLength)throw Error('Gunakan GLB v2 yang valid.');
 const length=view.getUint32(12,true),bin=20+length;
 if(!length||length%4||length>1_000_000||bin+8>buffer.byteLength||view.getUint32(16,true)!==0x4e4f534a||view.getUint32(bin+4,true)!==0x004e4942||bin+8+view.getUint32(bin,true)!==buffer.byteLength)throw Error('Struktur GLB tidak valid.');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,length)));
 const bytes=view.getUint32(bin,true);
 const list=(key:string,max:number):Record<string,any>[]=>{
  const values=json?.[key]??[];
  if(!Array.isArray(values)||values.length>max||values.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('GLB terlalu kompleks untuk Studio.');
  return values;
 };
 if(json?.asset?.version!=='2.0'||!list('scenes',32).length||!list('meshes',512).length)throw Error('GLB harus punya scene dan mesh.');
 const buffers=list('buffers',2), images=list('images',32), views=list('bufferViews',4096), accessors=list('accessors',4096), nodes=list('nodes',1024);
 const fallback=buffers[1];
 if(!buffers.length||buffers.some(b=>b.uri!==undefined||!Number.isSafeInteger(b.byteLength)||b.byteLength<0)||buffers[0].byteLength>bytes||buffers[0].byteLength<bytes-3
  ||(fallback&&(fallback.extensions?.EXT_meshopt_compression?.fallback!==true||fallback.byteLength>24_000_000||!json.extensionsRequired?.includes('EXT_meshopt_compression')))
  ||images.some(v=>v.uri!==undefined||!Number.isInteger(v.bufferView)||views[v.bufferView]?.buffer!==0))throw Error('Semua tekstur dan mesh harus tertanam dalam GLB.');
 const inRange=(offset:number,length:number,limit:number)=>Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(length)&&length>=0&&offset+length<=limit;
 let unpacked=0;
 for(const v of views){
  const meshopt=v.extensions?.EXT_meshopt_compression;
  if((v.buffer!==0&&(v.buffer!==1||!fallback||!meshopt))||!inRange(v.byteOffset??0,v.byteLength,buffers[v.buffer]?.byteLength))throw Error('Buffer GLB tidak valid.');
  if(meshopt){
   const expanded=meshopt.count*meshopt.byteStride;
   if(!Number.isSafeInteger(meshopt.count)||meshopt.count<0||!Number.isSafeInteger(meshopt.byteStride)||meshopt.byteStride<1||expanded!==v.byteLength
    ||meshopt.buffer!==0||!inRange(meshopt.byteOffset??0,meshopt.byteLength,bytes))throw Error('Data mesh terkompresi tidak valid.');
   unpacked+=expanded;
  }
 }
 if(unpacked>24_000_000)throw Error('Data mesh terkompresi terlalu besar.');
 let total=0;
 for(const a of accessors){
  if(!Number.isSafeInteger(a.count)||a.count<0)throw Error('Data geometri GLB tidak valid.');
  total+=a.count;
 }
 if(total>3_000_000)throw Error('Geometri GLB terlalu berat.');
 const parents=new Set<number>(),visited=new Set<number>(),visiting=new Set<number>();
 for(const node of nodes){
  if(node.children!==undefined&&!Array.isArray(node.children))throw Error('Struktur node GLB tidak valid.');
  for(const i of node.children??[]){
   if(!Number.isInteger(i)||!nodes[i]||parents.has(i))throw Error('Struktur node GLB tidak valid.');
   parents.add(i);
  }
 }
 function visit(i:number){
  if(visiting.has(i))throw Error('Struktur node GLB melingkar.');
  if(visited.has(i))return;
  visiting.add(i);for(const k of nodes[i].children??[])visit(k);visiting.delete(i);visited.add(i);
 }
 nodes.forEach((_,i)=>visit(i));
 return json;
}
export async function studioGlbHash(buffer:ArrayBuffer){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),n=>n.toString(16).padStart(2,'0')).join('');
}
