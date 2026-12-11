import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import service,{emptyRelease,inspectStudioGlb,studioGlbHash,validateGameRelease} from '../dist/server/index.js';
test('public reads do not grant writes; owner can publish and roll back without Git',async()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile('drizzle/0000_release.sql','utf8'));
 const env={PUBLISH_OWNER_EMAIL:'owner@example.invalid',DB:{prepare(sql){let args=[];const st=sqlite.prepare(sql);return {bind(...v){args=v;return this;},first(){return st.get(...args);},run(){return {meta:{changes:st.run(...args).changes}};}};}}};
 const ORIGIN='https://release.example.invalid';
 const call=(path,body,who,origin=ORIGIN)=>service.fetch(new Request(ORIGIN+path,{
  method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
  headers:{'Content-Type':'application/json',Origin:origin,...(who?{'oai-authenticated-user-id':'123','oai-authenticated-user-email':who}:{})}
 }),env);
 const original=await (await call('/api/live')).json();assert.equal(original.version,'base');assert.equal(original.structureMoves,true);assert.equal(original.objectMaterials,true);assert.equal(original.catAppearance,true);
 const data=emptyRelease();data.objects.cat={x:-35.5,z:8,yaw:42,scale:1,materialMode:'glossy'};data.objects.well={x:-23,z:2,yaw:0,scale:1,label:'Sumur Nenek'};
 data.objects.house={x:-28,z:-10,yaw:25,scale:1,materialMode:'satin'};data.objects.bridge={x:-20,z:24.65,y:.12,yaw:0,scale:1};
 const copy='copy:0123456789abcdef:well';data.objects[copy]={x:-27,y:2,z:2,yaw:30,scale:1};
 assert.equal((await call('/api/publish',{base:'base',data})).status,403);
 assert.equal((await call('/api/publish',{base:'base',data},'stranger@example.invalid')).status,403);
 assert.equal((await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL,'https://other.example.invalid')).status,403);
 assert.equal((await call('/api/publish',{base:'base',data:{schema:1,objects:{well:{x:999,z:2,yaw:0,scale:1}},clips:{}}},env.PUBLISH_OWNER_EMAIL)).status,400);
 const pushed=await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL);assert.equal(pushed.status,201);
 const {version}=await pushed.json();const live=await call('/api/live');
 assert.equal(live.headers.get('access-control-allow-origin'),'https://eneft.github.io');
 const active=(await live.json()).data;assert.equal(active.objects.well.x,-23);assert.equal(active.objects.house.x,-28);assert.equal(active.objects.bridge.x,-20);assert.equal(active.objects.well.label,'Sumur Nenek');assert.equal(active.objects[copy].y,2);assert.equal(active.objects.house.materialMode,'satin');assert.equal(active.objects.cat.materialMode,'glossy');
 assert.equal((await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL)).status,409);
 const plain=structuredClone(data);delete plain.objects.house.materialMode;
 const oldResp=await call('/api/publish',{base:version,data:plain,versionFormat:2},env.PUBLISH_OWNER_EMAIL);
 assert.equal(oldResp.status,201);const oldVersion=(await oldResp.json()).version;
 assert.equal((await (await call('/api/live')).json()).data.objects.house.materialMode,'satin');
 const newResp=await call('/api/publish',{base:oldVersion,data:plain,versionFormat:3},env.PUBLISH_OWNER_EMAIL);
 assert.equal(newResp.status,201);const newVersion=(await newResp.json()).version;
 assert.equal((await (await call('/api/live')).json()).data.objects.house.materialMode,undefined);
 assert.equal((await call('/api/rollback',{base:newVersion},env.PUBLISH_OWNER_EMAIL)).status,201);
 assert.equal((await (await call('/api/live')).json()).data.objects.house.materialMode,'satin');
 sqlite.close();
});
test('empty baseline remains deterministic',()=>{
 assert.deepEqual(emptyRelease(),{schema:1,objects:{},clips:{}});
});
test('same-rig quaternion data round-trips and unrecognized file payloads are not published',()=>{
 const c={name:'Siram',duration:.5,tracks:['Hip','Arm','Leg'].map(j=>({name:j+'.quaternion',type:'quaternion',times:[0,.5],values:[0,0,0,1,0,0,0,1]}))};
 const validated=validateGameRelease({schema:1,objects:{well:{x:3,z:3,yaw:0,scale:1,asset:'data:'}},clips:{water:c}});
 assert.equal(validated.clips.water.tracks.length,3);
 assert.equal('asset' in validated.objects.well,false);
 assert.throws(()=>validateGameRelease({schema:1,objects:JSON.parse('{"__proto__":{"x":0}}'),clips:{}}),/Posisi/);
 c.tracks[0].values[3]=0;
 assert.throws(()=>validateGameRelease({schema:1,objects:{},clips:{water:c}}),/Rotasi/);
});
test('terrain paint, bank materials and contour publish atomically, survive older drafts, and roll back',async()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile('drizzle/0000_release.sql','utf8'));
 try{
  const email='owner@example.invalid',origin='https://tests.example.invalid';
  const DB={prepare(sql){let args=[];const s=sqlite.prepare(sql);return {bind(...v){args=v;return this;},first(){return s.get(...args);},run(){return {meta:{changes:s.run(...args).changes}};}};}};
  const call=(path,body)=>service.fetch(new Request(origin+path,{method:body?'POST':'GET',body:body&&JSON.stringify(body),
   headers:{'Content-Type':'application/json',origin,'oai-authenticated-user-id':'test','oai-authenticated-user-email':email}}),{PUBLISH_OWNER_EMAIL:email,DB});
  const live=async()=>await (await call('/api/live')).json();
  const post=async(base,data)=>{
   const resp=await call('/api/publish',{base,data});
   assert.equal(resp.status,201);return (await resp.json()).version;
  };
  const terrain={x:80,z:100,w:2,h:2,pixels:btoa(String.fromCharCode(255,128,1,200))};
  const contour={x:50,z:57,w:1,h:2,pixels:btoa(String.fromCharCode(149,98))};
  const riverPaint={x:80,z:100,w:1,h:2,pixels:btoa(String.fromCharCode(1,255))};
  const first=await post('base',{...emptyRelease(),terrain,contour,riverPaint});
  assert.deepEqual((await live()).data.terrain,terrain);
  const older=await post(first,emptyRelease());
  assert.deepEqual((await live()).data.terrain,terrain);
  assert.deepEqual((await live()).data.contour,contour);
  assert.deepEqual((await live()).data.riverPaint,riverPaint);
  const cleared=await post(older,{...emptyRelease(),terrain:null,contour:null,riverPaint:null});
  assert.equal((await live()).data.terrain,null);
  assert.equal((await live()).data.contour,null);
  assert.equal((await live()).data.riverPaint,null);
  assert.equal((await call('/api/rollback',{base:cleared})).status,201);
  assert.deepEqual((await live()).data.terrain,terrain);
  assert.deepEqual((await live()).data.contour,contour);
  assert.deepEqual((await live()).data.riverPaint,riverPaint);
 }finally{sqlite.close();}
});

test('owner stages self-contained GLBs; public only sees active assets; rollback retains bytes',async()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile('drizzle/0000_release.sql','utf8'));
 const origin='https://release.example.invalid',email='owner@example.invalid';
 const models=new Map();
 const env={PUBLISH_OWNER_EMAIL:email,DB:{prepare(sql){const st=sqlite.prepare(sql);let args=[];return {bind(...v){args=v;return this;},first(){return st.get(...args);},run(){return {meta:{changes:st.run(...args).changes}};}};}},STUDIO_MODELS:{
  async put(key,bytes){models.set(key,bytes.slice(0));},
  async head(key){return models.has(key)?{size:models.get(key).byteLength}:null;},
  async get(key){const b=models.get(key);return b?{size:b.byteLength,body:b.slice(0)}:null;}
 }};
 const bytes=await readFile(process.env.STUDIO_TEST_GLB??'../public/models/environment/bridge_user_reference_wood_v2.glb');
 const body=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 inspectStudioGlb(body);
 const hash=await studioGlbHash(body),url='/api/model/'+hash;
 const call=(path,data,auth=true,when=origin)=>service.fetch(new Request(origin+path,{
  method:data?'POST':'GET',body:data instanceof ArrayBuffer?data:data?JSON.stringify(data):undefined,
  headers:{Origin:when,'Content-Type':data instanceof ArrayBuffer?'model/gltf-binary':'application/json',...(auth?{'oai-authenticated-user-id':'123','oai-authenticated-user-email':email}:{})}
 }),env);
 const make=(base,data,versionFormat=1)=>({base,data,versionFormat});
 const layout={x:-28,z:2,yaw:0,scale:12,model:hash,label:'Jembatan bambu',materialMode:'hand-painted'};
 const prop='prop:0123456789abcdef',data={...emptyRelease(),objects:{well:layout,[prop]:{...layout,scale:25,height:.376}}};
 const initialLive=await call('/api/live');assert.equal(initialLive.status,200);assert.equal((await initialLive.json()).glbScaleMax,25);
 assert.throws(()=>validateGameRelease({...data,objects:{well:{...layout,scale:26}}}),/Posisi/);
 assert.throws(()=>validateGameRelease({...data,objects:{well:{...layout,model:undefined,scale:5.1}}}),/Posisi/);
 assert.equal((await call(url,body,false)).status,403);
 assert.equal((await call(url,body,true,'https://wrong.example.invalid')).status,403);
 assert.equal((await call('/api/model/'+'0'.repeat(64),body)).status,400);
 assert.equal((await call('/api/publish',make('base',data))).status,400);
 assert.equal((await call(url,body)).status,201);
 assert.equal((await call(url,undefined,false)).status,404);
 const activated=await call('/api/publish',make('base',data));assert.equal(activated.status,201);
 const active=(await activated.json()).version;
 const current=await (await call('/api/live')).json();
 assert.equal(current.materialModes,true);assert.equal(current.glbScaleMax,25);
 assert.equal(current.data.objects.well.scale,12);assert.equal(current.data.objects[prop].scale,25);assert.equal(current.data.objects.well.materialMode,'hand-painted');
 const modelResponse=await call(url,undefined,false);
 assert.equal(modelResponse.headers.get('access-control-allow-origin'),'https://eneft.github.io');
 assert.equal(await studioGlbHash(await modelResponse.arrayBuffer()),hash);
 const original=structuredClone(data);delete original.objects.well.materialMode;
 const oldEditor=await call('/api/publish',make(active,original,1));assert.equal(oldEditor.status,201);
 let state=await (await call('/api/live')).json();assert.equal(state.data.objects.well.materialMode,'hand-painted');
 const newEditor=await call('/api/publish',make(state.version,original,2));assert.equal(newEditor.status,201);
 state=await (await call('/api/live')).json();assert.equal(state.data.objects.well.materialMode,undefined);
 const legacy=await call('/api/publish',{base:state.version,data:emptyRelease()});assert.equal(legacy.status,201);
 assert.equal((await call(url,undefined,false)).status,200);
 const clear=await call('/api/publish',make((await legacy.json()).version,emptyRelease()));
 assert.equal(clear.status,201);assert.equal((await call(url,undefined,false)).status,404);
 assert.equal((await call('/api/rollback',{base:(await clear.json()).version})).status,201);
 assert.equal((await call(url,undefined,false)).status,200);
 const restored=(await (await call('/api/live')).json()).data.objects[prop];
 assert.equal(restored.height,.376);assert.equal(restored.scale,25);
 sqlite.close();
});
