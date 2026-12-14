import {inspectStudioGlb} from './studioAssetData.ts';

export type StudioMaterialMode = 'hand-painted' | 'matte' | 'satin' | 'glossy';
export type StudioMaterialSlots=Record<string,StudioMaterialMode|'original'>;
const idPattern=/^(m|u)(0|[1-9][0-9]{0,4})$/;
const key='lembahAsriMaterialSlotsV1';
export function readStudioMaterialSlots(value:unknown):StudioMaterialSlots{
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 return Object.fromEntries(Object.entries(value).filter(([id,mode])=>
  idPattern.test(id)&&(mode==='original'||mode==='hand-painted'||mode==='matte'||mode==='satin'||mode==='glossy')).slice(0,2048)
  .sort(([a],[b])=>a.localeCompare(b)));
}
export function studioGlbMaterialSlots(json:{extras?:Record<string,unknown>}):StudioMaterialSlots{
 return readStudioMaterialSlots(json.extras?.[key]);
}
/** Keep the original material definitions and BIN chunk byte-for-byte. This lets the
 * existing model store transport per-surface settings without changing layout schema. */
export function writeStudioGlbMaterialSlots(buffer:ArrayBuffer,slots:StudioMaterialSlots){
 const doc=inspectStudioGlb(buffer);
 const old=new DataView(buffer),binOffset=20+old.getUint32(12,true);
 const normalized=readStudioMaterialSlots(slots);
 const extras=doc.extras&&typeof doc.extras==='object'&&!Array.isArray(doc.extras)?doc.extras:{};
 delete extras[key];
 if(Object.keys(normalized).length)extras[key]=normalized;
 if(Object.keys(extras).length)doc.extras=extras;else delete doc.extras;
 const json=new TextEncoder().encode(JSON.stringify(doc));
 const padded=(json.length+3)&~3,tail=new Uint8Array(buffer,binOffset);
 const output=new Uint8Array(20+padded+tail.length),view=new DataView(output.buffer);
 output.set(new Uint8Array(buffer,0,20));view.setUint32(8,output.byteLength,true);view.setUint32(12,padded,true);
 output.fill(0x20,20,20+padded);output.set(json,20);output.set(tail,20+padded);
 inspectStudioGlb(output.buffer);
 return output.buffer;
}
