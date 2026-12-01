import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright-core';
const root=path.resolve('dist'),prefix='/Lembah-Asri/';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
 if(!url.pathname.startsWith(prefix)||!file.startsWith(root+path.sep)){res.writeHead(404).end();return}
 try{res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(await readFile(file))}catch{res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});
 const failures=[];page.on('pageerror',e=>failures.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Shader Error|VALIDATE_STATUS|Masterplan walk failed/i.test(m.text()))failures.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+prefix+'?masterplan=1',{waitUntil:'domcontentloaded'});
 const host=page.locator('[data-masterplan="ready"]');await host.waitFor({timeout:150000});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).waitFor({timeout:150000});
 await mkdir('artifacts/masterplan',{recursive:true});await page.screenshot({path:'artifacts/masterplan/overview.jpg'});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-walk-position]')?.dataset.walkPosition);
 const pos=()=>host.getAttribute('data-walk-position').then(s=>s.split(',').map(Number));
 const start=await pos();
 // Fixed initial camera offset (5,4,7); D+S moves east with slight +Z.
 await page.keyboard.down('d');await page.keyboard.down('s');
 await page.waitForFunction(x=>Number(document.querySelector('[data-walk-position]').dataset.walkPosition.split(',')[0])>x+.65,start[0],{timeout:60000});
 await page.keyboard.up('d');await page.keyboard.up('s');
 const end=await pos();assert.ok(end[0]>start[0]+.65);
 assert.ok(Math.abs(end[1])<.25,'character remains on terrain');
 await page.getByRole('button',{name:'Action',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-swinging="true"]'),null,{timeout:20000});
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('lembah-asri:home-garden:v1:')).length),0,'free swing never modifies farm');
 await page.screenshot({path:'artifacts/masterplan/character.jpg'});
 assert.deepEqual(failures,[]);
 console.log('Masterplan real GLB loading, WebGL compilation, keyboard movement and safe free hoe action verified');
}finally{await browser?.close();server.close()}
