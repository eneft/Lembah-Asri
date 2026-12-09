export const PUBLISH_LIMIT=850_000;
export const PUBLISH_SLOTS=['idle','walk','run','jump','hoe','water','sow','harvest'] as const;
export const STUDIO_COPY_LIMIT=80;
export const STUDIO_HEIGHT_LIMIT=30;
export type ReleaseObject={x:number;y?:number;z:number;yaw:number;scale:number;deleted?:boolean};
export type ReleaseTrack={name:string;times:number[];values:number[];type:'quaternion'};
export type ReleaseClip={name:string;duration:number;tracks:ReleaseTrack[]};
export const TERRAIN_PAINT_SIZE=256;
export const TERRAIN_SCULPT_SIZE=128;
export type ReleaseTerrainPaint={x:number;z:number;w:number;h:number;pixels:string};
export type GameRelease={schema:1;terrain?:ReleaseTerrainPaint|null;contour?:ReleaseTerrainPaint|null;objects:Record<string,ReleaseObject>;clips:Partial<Record<typeof PUBLISH_SLOTS[number],ReleaseClip>>};
export const emptyRelease=():GameRelease=>({schema:1,objects:{},clips:{}});
const isObject=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const idPattern=/^(well|shed|front-tree|(?:tree|imported-tree|banana):\d{1,3}|fence:\d{1,3}:\d{1,3}:\d{1,3}|(?:rock|shore):-?\d{1,3}\.\d{5}:-?\d{1,3}\.\d{5})$/;
export function studioCopySource(id:string):string|undefined{
 const match=/^copy:[0-9a-f]{16}:(.+)$/.exec(id);
 return match&&idPattern.test(match[1])?match[1]:undefined;
}
export function validateTerrainPaint(input:unknown,size=TERRAIN_PAINT_SIZE):ReleaseTerrainPaint{
 const cell=(v:unknown,min:number,max:number):v is number=>finite(v,min,max)&&Number.isInteger(v);
 if(!isObject(input)||!cell(input.x,0,size-1)||!cell(input.z,0,size-1)||!cell(input.w,1,size-input.x)||!cell(input.h,1,size-input.z))throw Error('Area cat terrain tidak valid.');
 const {x,z,w,h,pixels}=input,n=w*h;
 if(typeof pixels!=='string'||pixels.length!==4*Math.ceil(n/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(pixels)||atob(pixels).length!==n)throw Error('Data cat terrain tidak valid.');
 return {x,z,w,h,pixels};
}
export function validateGameRelease(input:unknown):GameRelease{
 if(!isObject(input)||input.schema!==1||!isObject(input.objects)||!isObject(input.clips))throw Error('Format rilis tidak dikenal.');
 const {objects,clips}=input;
 const out=emptyRelease();
 if(input.terrain!==undefined)out.terrain=input.terrain===null?null:validateTerrainPaint(input.terrain);
 if(input.contour!==undefined)out.contour=input.contour===null?null:validateTerrainPaint(input.contour,TERRAIN_SCULPT_SIZE);
 if(Object.keys(objects).length>400)throw Error('Terlalu banyak objek.');
 let copies=0;
 for(const [id,p] of Object.entries(objects)){
  const copy=studioCopySource(id);
  if(copy&&++copies>STUDIO_COPY_LIMIT)throw Error('Terlalu banyak duplikat.');
  if((!idPattern.test(id)&&!copy)||!isObject(p)||!finite(p.x,-80,40)||!finite(p.z,-65,45)||(p.y!==undefined&&!finite(p.y,-STUDIO_HEIGHT_LIMIT,STUDIO_HEIGHT_LIMIT))||!finite(p.yaw,-180,180)||!finite(p.scale,.1,5)||(p.deleted!==undefined&&typeof p.deleted!=='boolean'))throw Error('Posisi objek tidak valid.');
  out.objects[id]={x:p.x,...(p.y===undefined?{}:{y:p.y}),z:p.z,yaw:p.yaw,scale:p.scale,deleted:p.deleted===true};
 }
 for(const [slot,c] of Object.entries(clips)){
  if(!PUBLISH_SLOTS.includes(slot as typeof PUBLISH_SLOTS[number])||!isObject(c)||typeof c.name!=='string'||c.name.length>100||!finite(c.duration,.1,60)||!Array.isArray(c.tracks)||c.tracks.length<3||c.tracks.length>100)throw Error('Klip rilis tidak valid.');
  const unique=new Set();
  const tracks:ReleaseTrack[]=c.tracks.map(t=>{
   if(!isObject(t)||t.type!=='quaternion'||typeof t.name!=='string'||!/^[a-zA-Z0-9_:\-]{1,90}\.quaternion$/.test(t.name)||unique.has(t.name)||!Array.isArray(t.times)||!Array.isArray(t.values)||!t.times.length||t.times.length>1500||t.values.length!==t.times.length*4)throw Error('Jalur tulang tidak valid.');
   unique.add(t.name);const {times,values}=t;
   if(times.some((v,i)=>!finite(v,0,Number(c.duration)+.02)||(i>0&&v<=times[i-1]))||values.some(v=>!finite(v,-1.001,1.001)))throw Error('Keyframe tidak valid.');
   for(let i=0;i<t.values.length;i+=4){const n=Math.hypot(...t.values.slice(i,i+4));if(n<.97||n>1.03)throw Error('Rotasi tulang tidak valid.');}
   return {name:t.name,times:t.times,values:t.values,type:'quaternion'};
  });
  out.clips[slot as typeof PUBLISH_SLOTS[number]]={name:c.name,duration:c.duration,tracks};
 }
 if(new TextEncoder().encode(JSON.stringify(out)).length>PUBLISH_LIMIT)throw Error('Draf rilis terlalu besar. Kurangi keyframe atau jumlah klip.');
 return out;
}
