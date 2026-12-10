import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';

const root=path.resolve('dist'),prefix='/Lembah-Asri/';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:980,height:720}});
 const errors=[],unexpectedWrites=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.addInitScript(()=>{
  const e=new EventTarget();window.__THREE_DEVTOOLS__=e;
  e.addEventListener('observe',event=>{if(event.detail?.isScene)(window.compareTestScenes??=[]).push(event.detail);});
 });
 const staticHost='https://eneft.github.io',releaseHost='https://lembah-asri-rilis.nutty-mint-8593.chatgpt.site';
 const data={schema:1,objects:{well:{x:-36,z:-7,yaw:0,scale:1}},clips:{},terrain:{x:190,z:200,w:1,h:1,pixels:'EA=='}};
 let release={version:'test-first',data},reads=0,unavailable=false;
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===staticHost){
   const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
   if(!url.pathname.startsWith(prefix)||!file.startsWith(root+path.sep))return route.fulfill({status:404});
   try{return await route.fulfill({status:200,body:await readFile(file),contentType:mime[path.extname(file)]??'application/octet-stream'});}
   catch{return route.fulfill({status:404});}
  }
  if(url.origin===releaseHost&&url.pathname==='/api/live'&&request.method()==='GET'){
   reads++;return route.fulfill({status:unavailable?503:200,json:release,headers:{'Access-Control-Allow-Origin':staticHost}});
  }
  if(url.origin===releaseHost)unexpectedWrites.push(request.method()+' '+url.pathname);
  return route.abort();
 });
 await page.goto(staticHost+prefix+'?masterplan=1&studio=1',{waitUntil:'domcontentloaded'});
 const host=page.locator('.masterplan-shell'),compare=page.getByRole('button',{name:'Lihat versi live'}),home=page.getByRole('button',{name:'Kembali ke draf'});
 const x=page.locator('[data-layout] input').first(),info=page.locator('[data-compare-status]');
 const scene=()=>page.evaluate(()=>{
  const scene=window.compareTestScenes?.find(s=>s.getObjectByName('Studio editing camera')),well=scene?.getObjectByName('Sumur existing'),camera=scene?.getObjectByName('Studio editing camera');
  return {well:well?.position?.toArray(),camera:camera?.position?.toArray(),quat:camera?.quaternion?.toArray()};
 });
 await page.locator('[data-walk-ready=true]').waitFor({timeout:150000});
 await page.locator('[data-slot]').selectOption('well');
 await page.getByRole('button',{name:'Lihat objek'}).click();
 await x.fill('-28');await x.press('Tab');
 const before=await scene();
 assert.ok(before.camera?.length===3&&before.well?.[0]===-28,JSON.stringify(before));
 await page.getByText('Sebelum Publish',{exact:true}).click();
 release={...release,version:'test-latest',data:{...data,objects:{well:{...data.objects.well,x:-32}}}};
 await compare.click();await home.waitFor({timeout:60000});
 assert.equal(await host.getAttribute('data-studio-view'),'live');
 assert.match(await page.locator('[data-compare-diff]').innerText(),/Objek berubah \(1\): Sumur/);
 assert.match(await info.innerText(),/Tampilan: versi live/);
 const live=await scene();assert.equal(live.well[0],-32);
 assert.deepEqual(live.camera,before.camera);assert.deepEqual(live.quat,before.quat);
 assert.equal(await x.isVisible(),false);
 if(process.env.COMPARE_SCREENSHOT)await page.screenshot({path:process.env.COMPARE_SCREENSHOT});
 await page.getByRole('button',{name:'Uji jalan draf',exact:true}).click();
 await page.locator('[data-walk-mode=active]').waitFor();
 assert.equal((await scene()).well[0],-28);
 assert.equal(await host.getAttribute('data-studio-view'),'draft');
 await page.getByRole('button',{name:'Kembali ke Studio',exact:true}).click();
 assert.deepEqual(await scene(),before);
 assert.equal(await x.inputValue(),'-28');
 await page.getByRole('button',{name:'Simpan draf lokal',exact:true}).click();
 await page.getByText('Draf disimpan di browser ini.').waitFor();
 release={version:'base',data:{schema:1,objects:{},clips:{}}};
 await compare.click();await home.waitFor();
 assert.match(await info.innerText(),/map bawaan/);
 assert.match(await page.locator('[data-compare-diff]').innerText(),/Tekstur terrain berubah/);
 await home.click();assert.deepEqual(await scene(),before);
 unavailable=true;await compare.click();await page.getByText(/Versi live tidak dapat diperiksa/).waitFor();
 assert.equal(await host.getAttribute('data-studio-view'),'draft');
 assert.deepEqual(await scene(),before);
 assert.ok(reads>=4);assert.deepEqual(unexpectedWrites,[]);
 // A deliberately unavailable read naturally logs HTTP 503, not a script/shader error.
 assert.deepEqual(errors.filter(s=>!s.includes('503')),[]);
 console.log('Studio entry: live and draft transforms, same camera, draft walk, base/no-release and GET only verified.');
}finally{await browser?.close();}
