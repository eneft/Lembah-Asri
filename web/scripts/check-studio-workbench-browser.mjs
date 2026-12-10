import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const root=path.resolve('dist'),prefix='/Lembah-Asri/';
const staticHost='https://eneft.github.io';
const releaseHost='https://lembah-asri-rilis.nutty-mint-8593.chatgpt.site';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const errors=[],writes=[];
 const page=await browser.newPage({viewport:{width:1360,height:840},deviceScaleFactor:1});
 page.setDefaultTimeout(20000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error'&&/WebGLProgram|Shader Error/i.test(e.text()))errors.push(e.text())});
 const release={version:'ui-smoke',models:true,materialModes:true,data:{schema:1,objects:{well:{x:-30,z:3,yaw:0,scale:1}},clips:{}}};
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===staticHost){
   const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
   if(!url.pathname.startsWith(prefix)||!file.startsWith(root+path.sep))return route.fulfill({status:404});
   try{return await route.fulfill({status:200,body:await readFile(file),contentType:mime[path.extname(file)]??'application/octet-stream'});}
   catch{return route.fulfill({status:404});}
  }
  if(url.origin===releaseHost&&url.pathname==='/api/live'&&request.method()==='GET'){
   return route.fulfill({json:release,headers:{'Access-Control-Allow-Origin':staticHost}});
  }
  if(url.origin===releaseHost)writes.push(request.method()+' '+url.pathname);
  return route.abort();
 });
 await page.goto(staticHost+prefix+'?masterplan=1&studio=1',{waitUntil:'domcontentloaded'});
 await page.locator('[data-studio-workbench=true]').waitFor({timeout:150000});
 const controls=page.locator('.studio-workbench'),outliner=controls.getByRole('complementary',{name:'Daftar objek'}),inspector=controls.getByRole('complementary',{name:'Properti'});
 const search=controls.getByRole('searchbox',{name:'Cari objek'}),objects=controls.locator('[data-slot]'),selected=controls.locator('[data-selected-name]');
 assert.equal(await outliner.isVisible(),true);assert.equal(await inspector.isVisible(),true);
 const left=await outliner.boundingBox(),right=await inspector.boundingBox();
 assert.ok(left.x+left.width<right.x&&right.x-left.x-left.width>700);
 assert.equal(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.tagName),'CANVAS');
 await search.fill('Sumur');assert.match(await controls.locator('[data-object-count]').textContent(),/^1 objek$/);
 await objects.selectOption('well');assert.match(await selected.textContent(),/Sumur/);
 await search.fill('tidak-ada-aset-xyz');assert.equal(await controls.locator('[data-no-objects]').isVisible(),true);
 await search.press('Escape');assert.equal(await search.inputValue(),'');
 await controls.getByRole('tab',{name:'Terrain'}).click();assert.equal(await controls.getByText('Cat tekstur terrain',{exact:true}).isVisible(),true);
 await controls.getByText('Cat tekstur terrain',{exact:true}).click();
 await controls.locator('[data-paint-enable]').check();
 assert.equal(await controls.locator('[data-workbench-mode]').textContent(),'Kuas tekstur');
 await controls.getByRole('tab',{name:'Terrain'}).press('ArrowRight');
 assert.equal(await controls.locator('[data-paint-enable]').isChecked(),false);assert.equal(await controls.getByRole('tab',{name:'Animasi'}).getAttribute('aria-selected'),'true');
 await controls.getByRole('tab',{name:'Objek'}).click();
 const x=controls.locator('[data-layout] input').first();await x.fill('-28');await x.press('Tab');
 await controls.getByText('Sebelum Publish',{exact:true}).click();
 await controls.getByRole('button',{name:'Lihat versi live'}).click();
 await controls.getByRole('button',{name:'Kembali ke draf'}).waitFor();
 assert.equal(await controls.locator('[data-save]').isVisible(),false);
 assert.equal(await controls.locator('[data-publish]').isVisible(),false);
 assert.equal(await outliner.evaluate(e=>e.inert),true);
 assert.equal(await controls.getByText('VERSI LIVE · HANYA LIHAT').isVisible(),true);
 await controls.getByRole('button',{name:'Kembali ke draf'}).click();
 assert.equal(await x.inputValue(),'-28');
 await controls.locator('[data-save]').click();
 await controls.getByText('Draf disimpan di browser ini.').waitFor();
 if(process.env.STUDIO_DESKTOP_CAPTURE){
  await controls.locator('[data-view-menu] summary').click();
  await controls.locator('[data-camera-preset=front]').click();
  await page.screenshot({path:process.env.STUDIO_DESKTOP_CAPTURE,timeout:60000});
 }
 await page.setViewportSize({width:390,height:800});
 await controls.locator('[data-dock=outliner]').waitFor({state:'hidden'});
 assert.equal(await outliner.isVisible(),false);assert.equal(await inspector.isVisible(),false);
 assert.equal(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.tagName),'CANVAS');
 await controls.getByRole('button',{name:'Objek',exact:true}).click();assert.equal(await outliner.isVisible(),true);
 await controls.getByRole('button',{name:'Properti',exact:true}).click();assert.equal(await outliner.isVisible(),false);assert.equal(await inspector.isVisible(),true);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(process.env.STUDIO_MOBILE_CAPTURE)await page.screenshot({path:process.env.STUDIO_MOBILE_CAPTURE,timeout:60000});
 assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);
 console.log('Studio Workbench: live viewport surface, searchable outliner, property tabs, draft/live isolation, save, camera and narrow layout passed.');
}finally{await browser?.close();}
