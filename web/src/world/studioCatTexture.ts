import {inspectStudioGlb,STUDIO_MODEL_BYTES} from './studioAssetData.ts';

export const CAT_MODEL_URL='./models/environment/kucing_npc.glb?v=rear-weights-1';
export const CAT_TEXTURE_LIMIT=4*1024*1024;
export const CAT_TEXTURE_SIDE=2048;
const JSON_CHUNK=0x4e4f534a,BIN_CHUNK=0x004e4942;
const aligned=(n:number)=>(n+3)&~3;

export function catTextureMime(image:Uint8Array):'image/png'|'image/jpeg'{
 if(image.byteLength>CAT_TEXTURE_LIMIT)throw Error('Tekstur kucing maksimal 4 MiB.');
 if(image.length>=33&&image[0]===137&&image[1]===80&&image[2]===78&&image[3]===71&&image[4]===13&&image[5]===10&&image[6]===26&&image[7]===10){
  const data=new DataView(image.buffer,image.byteOffset,image.byteLength);
  const w=data.getUint32(16),h=data.getUint32(20);
  if(w<1||h<1||w>CAT_TEXTURE_SIDE||h>CAT_TEXTURE_SIDE)throw Error('Resolusi tekstur maksimal 2048 × 2048 piksel.');
  return 'image/png';
 }
 if(image.length>=16&&image[0]===255&&image[1]===216&&image[2]===255){
  const data=new DataView(image.buffer,image.byteOffset,image.byteLength);
  for(let i=2;i+8<image.length;){
   if(image[i++]!==255)break;while(image[i]===255)i++;
   const mark=image[i++];if(mark===0xda||mark===0xd9||i+2>image.length)break;
   const len=data.getUint16(i);if(len<2||i+len>image.length)break;
   if([0xc0,0xc1,0xc2].includes(mark)&&len>=8){
    const h=data.getUint16(i+3),w=data.getUint16(i+5);
    if(w<1||h<1||w>CAT_TEXTURE_SIDE||h>CAT_TEXTURE_SIDE)throw Error('Resolusi tekstur maksimal 2048 × 2048 piksel.');
    return 'image/jpeg';
   }
   i+=len;
  }
 }
 throw Error('Gunakan gambar PNG atau JPG yang valid.');
}

/** Always derive from the authored rig; only the albedo's buffer view changes. */
export function embedCatTexture(base:ArrayBuffer,image:Uint8Array):ArrayBuffer{
 const mimeType=catTextureMime(image),json=inspectStudioGlb(base);
 const source=json.materials?.[0]?.pbrMetallicRoughness?.baseColorTexture?.index;
 const imageIndex=json.textures?.[source]?.source;
 if(!Number.isInteger(imageIndex)||!json.images?.[imageIndex]||json.skins?.length!==1||
    !json.animations?.some((a:{name:string})=>a.name==='Cat_Idle')||!json.animations?.some((a:{name:string})=>a.name==='Cat_Trot'))
  throw Error('Aset dasar kucing atau rig tidak tersedia.');
 const oldHeader=new DataView(base),jsonSize=oldHeader.getUint32(12,true),binOffset=20+jsonSize+8;
 const pixelOffset=aligned(json.buffers[0].byteLength),bufferLength=aligned(pixelOffset+image.length);
 json.images[imageIndex]={...json.images[imageIndex],bufferView:json.bufferViews.length,mimeType};
 json.bufferViews.push({buffer:0,byteOffset:pixelOffset,byteLength:image.length});
 json.buffers[0].byteLength=bufferLength;
 const encoded=new TextEncoder().encode(JSON.stringify(json)),headLength=aligned(encoded.length);
 const total=28+headLength+bufferLength;
 if(total>STUDIO_MODEL_BYTES)throw Error('Ukuran GLB hasil melebihi 8 MiB.');
 const result=new ArrayBuffer(total),bytes=new Uint8Array(result),header=new DataView(result),bin=20+headLength;
 [[0,0x46546c67],[4,2],[8,total],[12,headLength],[16,JSON_CHUNK],[bin,bufferLength],[bin+4,BIN_CHUNK]].forEach(([offset,value])=>header.setUint32(offset,value,true));
 bytes.fill(32,20,bin);bytes.set(encoded,20);bytes.set(new Uint8Array(base,binOffset),bin+8);bytes.set(image,bin+8+pixelOffset);
 inspectStudioGlb(result);
 return result;
}

export async function makeStudioCatTexture(file:File):Promise<File>{
 if(file.size>CAT_TEXTURE_LIMIT)throw Error('Tekstur kucing maksimal 4 MiB.');
 const pixels=new Uint8Array(await file.arrayBuffer()),type=catTextureMime(pixels);
 const bitmap=await createImageBitmap(new Blob([pixels],{type}));
 bitmap.close(); // Fail visibly on corrupted image bytes before updating the draft.
 const base=await fetch(CAT_MODEL_URL);
 if(!base.ok)throw Error('GLB bawaan kucing gagal dimuat.');
 return new File([embedCatTexture(await base.arrayBuffer(),pixels)],'Kucing_Tekstur.glb',{type:'model/gltf-binary'});
}
