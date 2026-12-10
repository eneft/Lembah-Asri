import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright-core';
import worker from '../release-service/dist/server/index.js';

const game='https://eneft.github.io/Lembah-Asri/';
const release='https://lembah-asri-rilis.nutty-mint-8593.chatgpt.site';
const db=new DatabaseSync(':memory:');db.exec(await readFile('release-service/drizzle/0000_release.sql','utf8'));
const env={PUBLISH_OWNER_EMAIL:'owner@example.invalid',DB:{prepare(sql){let a=[];const s=db.prepare(sql);return {bind(...params){a=params;return this;},first(){return s.get(...a);},run(){return {meta:{changes:s.run(...a).changes}};}};}}};
const modelStorage=new Map();env.STUDIO_MODELS={
 async put(k,b){modelStorage.set(k,b.slice(0));},async head(k){const b=modelStorage.get(k);return b?{size:b.byteLength}:null;},
 async get(k){const b=modelStorage.get(k);return b?{size:b.byteLength,body:b.slice(0)}:null;}
};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const context=await browser.newContext({viewport:{width:840,height:660},deviceScaleFactor:.67});
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.glb':'model/gltf-binary'};
 await context.route(game+'**',async route=>{
  try{const path=new URL(route.request().url()).pathname.slice('/Lembah-Asri/'.length)||'index.html';
   const file=resolve('dist',path);if(!file.startsWith(resolve('dist')+'/'))return route.abort();
   await route.fulfill({status:200,contentType:mime[extname(file)]??'application/octet-stream',body:await readFile(file)});
  }catch{await route.fulfill({status:404,body:'Not found'});}
 });
 await context.route(release+'/**',async route=>{
  const req=route.request(),headers=await req.allHeaders();
  if(req.isNavigationRequest()||!req.url().endsWith('/api/live')){
   headers['oai-authenticated-user-id']='synthetic-owner';headers['oai-authenticated-user-email']=env.PUBLISH_OWNER_EMAIL;
  }
  if(req.method()==='POST')headers.origin=release;
  const res=await worker.fetch(new Request(req.url(),{method:req.method(),headers,body:req.postDataBuffer()??undefined}),env);
  await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:Buffer.from(await res.arrayBuffer())});
 });
 await context.addInitScript(()=>{const events=new EventTarget();window.__THREE_DEVTOOLS__=events;events.addEventListener('observe',e=>{if(e.detail?.isScene)(window.releaseTestScenes??=[]).push(e.detail)})});
 const page=await context.newPage();
 await page.goto(game+'?masterplan=1&studio=1',{waitUntil:'commit',timeout:120000});
 const push=page.getByRole('button',{name:'Publish ke game',exact:true});
 await page.waitForFunction(()=>document.querySelector('[data-publish]')?.disabled===false,null,{timeout:120000});
 const x=page.getByRole('spinbutton',{name:'X',exact:true});await page.locator('[data-slot]').selectOption('well');await x.fill('-25');await x.press('Tab');
 await page.getByRole('button',{name:'Duplikat objek'}).click();
 const copyId=await page.locator('[data-slot]').inputValue();assert.match(copyId,/^copy:[a-f0-9]{16}:well$/);
 const shaderErrors=[];
 page.on('console',m=>{if(m.type()==='error'&&/shader error|validate_status/i.test(m.text()))shaderErrors.push(m.text());});
 await page.getByText('Cat tekstur terrain',{exact:true}).click();
 await page.getByLabel('Aktifkan kuas di map').check();
 await page.locator('[data-paint-layer]').selectOption('earth');
 await page.getByRole('button',{name:'Lihat objek',exact:true}).click();
 await page.mouse.move(365,355);await page.mouse.down();await page.mouse.move(465,350,{steps:10});await page.mouse.up();
 await page.locator('[data-paint-undo]').click();
 await page.locator('[data-paint-redo]').click();
 await page.getByText('Cat tekstur terrain',{exact:true}).click();
 assert.deepEqual(shaderErrors,[]);
 const currentCopyLabel=await page.locator('[data-slot] option:checked').textContent();
 const copyPose=()=>page.evaluate(label=>{
  const scene=window.releaseTestScenes.find(s=>s.getObjectByName(label)),anchor=scene.getObjectByName(label);
  return anchor.position.toArray();
 },currentCopyLabel);
 for(const axis of ['y','x','z']){
  await page.locator('[data-axis]').selectOption(axis);
  await page.getByRole('button',{name:'Lihat objek',exact:true}).click();
  const p=await page.evaluate(({label,axis})=>{
   const scene=window.releaseTestScenes.find(s=>s.getObjectByName(label)),anchor=scene.getObjectByName(label);
   const cam=scene.getObjectByName('Studio editing camera'),r=document.querySelector('canvas').getBoundingClientRect();
   const screen=v=>{const q=v.project(cam);return [r.left+(q.x+1)*r.width/2,r.top+(1-q.y)*r.height/2];};
   const start=anchor.position.clone();start.y+=1.3;
   const end=start.clone();end[axis]+=1.35;
   return [screen(start),screen(end)];
  },{label:currentCopyLabel,axis});
  const before=await copyPose();
  await page.mouse.move(...p[0]);await page.mouse.down();await page.mouse.move(...p[1],{steps:3});await page.mouse.up();
  const after=await copyPose(),selected='xyz'.indexOf(axis);
  assert.ok(after[selected]-before[selected]>.5,`drag ${axis} moved from ${before} to ${after}`);
  for(let i=0;i<3;i++)if(i!==selected)assert.ok(Math.abs(after[i]-before[i])<1e-6,`drag ${axis} changed another coordinate`);
 }
 const probeGround=page=>page.evaluate(()=>{
  // Back lot camera focuses x=-29,z=-23, outside protected gameplay footprints.
  const scene=window.releaseTestScenes.find(s=>s.getObjectByName('Masterplan unified terrain'));
  return scene.getObjectByName('Masterplan unified terrain').geometry.attributes.position.getY(84*241+102);
 });
 await page.getByRole('button',{name:'Lahan belakang',exact:true}).click();
 await page.getByText('Bentuk tanah',{exact:true}).click();
 await page.getByLabel('Aktifkan kuas kontur').check();
 const originalHeight=await probeGround(page);
 await page.mouse.click(420,330);
 const sculptedHeight=await probeGround(page);
 assert.ok(sculptedHeight-originalHeight>.2);
 await page.getByRole('button',{name:'Urungkan kontur'}).click();assert.equal(await probeGround(page),originalHeight);
 await page.getByRole('button',{name:'Ulangi kontur'}).click();assert.equal(await probeGround(page),sculptedHeight);
 await page.getByText('Bentuk tanah',{exact:true}).click();
 const y=page.getByRole('spinbutton',{name:'Y (tinggi dari tanah)',exact:true});await y.fill('2.5');await y.press('Tab');
 await page.getByRole('button',{name:'Simpan draf lokal'}).click();
 await page.getByRole('status').getByText('Draf disimpan di browser ini.').waitFor();
 await page.reload({waitUntil:'commit'});
 await page.waitForFunction(()=>document.querySelector('[data-publish]')?.disabled===false,null,{timeout:120000});
 await page.locator('[data-slot]').selectOption(copyId);assert.equal(await y.inputValue(),'2.5');assert.equal(await probeGround(page),sculptedHeight);
 const copyLabel=await page.locator('[data-slot] option:checked').textContent();
 const glb='public/models/environment/bridge_user_reference_wood_v1.glb';
 const layout=page.locator('[data-slot]');
 await page.getByText('Pustaka aset GLB',{exact:true}).click();
 await layout.selectOption('bridge');
 const bridgePose=()=>page.evaluate(()=>{
  const o=window.releaseTestScenes.find(s=>s.getObjectByName('Studio editing camera')).getObjectByName('Existing bridge — new sole village crossing');
  return o?.parent?.position.toArray();
 });
 const beforeBridge=await bridgePose();assert.equal(beforeBridge?.length,3);
 await page.locator('[data-file]').setInputFiles(glb);
 await page.waitForFunction(()=>document.querySelector('[data-note]').textContent.includes('Model siap di pratinjau.'));
 assert.ok(await x.isDisabled(),'Do not move bridge away from fixed deck collider');
 await page.locator('[data-prop-file]').setInputFiles(glb);
 await page.waitForFunction(()=>document.querySelector('[data-slot]').value.startsWith('prop:'));
 const prop=await layout.inputValue(),propLabel=await page.locator('[data-slot] option:checked').textContent();
 await page.waitForFunction(id=>window.releaseTestScenes.find(s=>s.getObjectByName('Studio collision guides'))?.getObjectByName('Studio collision guides')?.getObjectByName(id),prop);
 await page.getByRole('button',{name:'Simpan draf lokal'}).click();await page.waitForFunction(()=>document.querySelector('[data-note]').textContent.includes('Draf disimpan'));
 await page.reload({waitUntil:'commit'});
 await page.waitForFunction(()=>document.querySelector('[data-publish]')?.disabled===false,null,{timeout:120000});
 await layout.selectOption(prop);assert.match(await page.locator('[data-model-info]').textContent(),/Ukuran model/);

 const [portal]=await Promise.all([context.waitForEvent('page'),push.click()]);portal.on('dialog',dialog=>dialog.accept());
 const confirm=portal.getByRole('button',{name:'Terbitkan ke game publik'});
 await confirm.click({timeout:60000});
 await portal.getByRole('status').getByText(/Rilis aktif/).waitFor({timeout:60000});
 let {current_json:stored,version}=db.prepare('SELECT current_json,version FROM studio_release WHERE id=1').get();assert.notEqual(version,'base');assert.equal(JSON.parse(stored).objects.well.x,-25);assert.equal(JSON.parse(stored).objects[copyId].y,2.5);const paint=JSON.parse(stored).terrain;assert.ok(paint?.pixels,'Paint stroke persisted and published');assert.ok(Array.from(atob(paint.pixels),p=>p.charCodeAt(0)).some(v=>v>200));assert.ok(JSON.parse(stored).contour?.pixels);await page.close();
 const publicGame=await context.newPage();await publicGame.goto(game+'?masterplan=1',{waitUntil:'commit',timeout:120000});
 await publicGame.waitForFunction(label=>window.releaseTestScenes?.some(s=>s.getObjectByName('Sumur existing')?.position.x===-25&&s.getObjectByName(label)?.visible),copyLabel,{timeout:120000});
 const active=JSON.parse(stored);
 assert.match(active.objects.bridge.model,/^[a-f0-9]{64}$/);
 assert.equal(active.objects[prop].model,active.objects.bridge.model);
 assert.equal(modelStorage.size,1,'identical GLBs use one stored asset');
 await publicGame.waitForFunction(label=>window.releaseTestScenes?.some(s=>s.getObjectByName(label)?.children?.length),propLabel,{timeout:50000});
 const liveBridge=await publicGame.evaluate(()=>window.releaseTestScenes.some(s=>s.getObjectByName('Existing bridge — new sole village crossing')));
 assert.equal(liveBridge,false,'bridge uses the imported model');
 const liveCopy=await publicGame.evaluate(label=>window.releaseTestScenes.find(s=>s.getObjectByName(label)).getObjectByName(label).position.x,copyLabel);
 assert.equal(liveCopy,JSON.parse(stored).objects[copyId].x);
 assert.equal(await probeGround(publicGame),sculptedHeight);
 assert.ok(await publicGame.evaluate(()=>window.releaseTestScenes.some(s=>s.getObjectByName('Masterplan unified terrain')?.material?.customProgramCacheKey().endsWith('-paint'))));

 assert.equal(await publicGame.getByRole('region',{name:'Studio Lembah Asri'}).count(),0);
 await publicGame.close();
 await portal.getByRole('button',{name:'Balik ke versi sebelumnya'}).click();
 await portal.waitForFunction(()=>document.getElementById('current').textContent!=='');
 await portal.waitForFunction(()=>document.getElementById('status').textContent.includes('Rilis aktif'));
 const rollback=db.prepare('SELECT current_json,version FROM studio_release WHERE id=1').get();assert.notEqual(rollback.version,version);assert.equal(JSON.parse(rollback.current_json).objects.well,undefined);assert.equal(JSON.parse(rollback.current_json).terrain,undefined);assert.equal(JSON.parse(rollback.current_json).contour,undefined);
 console.log('Studio → owner confirmation → data publication → regular game → rollback passed with synthetic release.');
}finally{await browser.close();db.close();}
