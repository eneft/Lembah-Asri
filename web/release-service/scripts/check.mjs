import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import service,{emptyRelease,validateGameRelease} from '../dist/server/index.js';
test('public reads do not grant writes; owner can publish and roll back without Git',async()=>{
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(await readFile('drizzle/0000_release.sql','utf8'));
 const env={PUBLISH_OWNER_EMAIL:'owner@example.invalid',DB:{prepare(sql){let args=[];const st=sqlite.prepare(sql);return {bind(...v){args=v;return this;},first(){return st.get(...args);},run(){return {meta:{changes:st.run(...args).changes}};}};}}};
 const ORIGIN='https://release.example.invalid';
 const call=(path,body,who,origin=ORIGIN)=>service.fetch(new Request(ORIGIN+path,{
  method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
  headers:{'Content-Type':'application/json',Origin:origin,...(who?{'oai-authenticated-user-id':'123','oai-authenticated-user-email':who}:{})}
 }),env);
 const original=await (await call('/api/live')).json();assert.equal(original.version,'base');
 const data=emptyRelease();data.objects.well={x:-23,z:2,yaw:0,scale:1};
 const copy='copy:0123456789abcdef:well';data.objects[copy]={x:-27,y:2,z:2,yaw:30,scale:1};
 assert.equal((await call('/api/publish',{base:'base',data})).status,403);
 assert.equal((await call('/api/publish',{base:'base',data},'stranger@example.invalid')).status,403);
 assert.equal((await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL,'https://other.example.invalid')).status,403);
 assert.equal((await call('/api/publish',{base:'base',data:{schema:1,objects:{well:{x:999,z:2,yaw:0,scale:1}},clips:{}}},env.PUBLISH_OWNER_EMAIL)).status,400);
 const pushed=await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL);assert.equal(pushed.status,201);
 const {version}=await pushed.json();const live=await call('/api/live');
 assert.equal(live.headers.get('access-control-allow-origin'),'https://eneft.github.io');
 const active=(await live.json()).data;assert.equal(active.objects.well.x,-23);assert.equal(active.objects[copy].y,2);
 assert.equal((await call('/api/publish',{base:'base',data},env.PUBLISH_OWNER_EMAIL)).status,409);
 assert.equal((await call('/api/rollback',{base:version},env.PUBLISH_OWNER_EMAIL)).status,201);
 assert.deepEqual((await (await call('/api/live')).json()).data,emptyRelease());
 sqlite.close();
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
test('paint and contour publish atomically, survive older drafts, and roll back',async()=>{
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
  const first=await post('base',{...emptyRelease(),terrain,contour});
  assert.deepEqual((await live()).data.terrain,terrain);
  const older=await post(first,emptyRelease());
  assert.deepEqual((await live()).data.terrain,terrain);
  assert.deepEqual((await live()).data.contour,contour);
  const cleared=await post(older,{...emptyRelease(),terrain:null,contour:null});
  assert.equal((await live()).data.terrain,null);
  assert.equal((await live()).data.contour,null);
  assert.equal((await call('/api/rollback',{base:cleared})).status,201);
  assert.deepEqual((await live()).data.terrain,terrain);
  assert.deepEqual((await live()).data.contour,contour);
 }finally{sqlite.close();}
});
