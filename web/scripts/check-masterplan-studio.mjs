import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const base=process.env.STUDIO_BASE??'http://127.0.0.1:4173/';
const pack=()=>{
 const floats=new Float32Array([-.5,0,0,.5,0,0,0,1,0,0,1,0,0,0,0,0,.4]);
 const gltf={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{name:'StudioSmokeMesh',mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],
 animations:[{name:'Uji Gerak',samplers:[{input:1,output:2}],channels:[{sampler:0,target:{node:0,path:'translation'}}]}],
 buffers:[{byteLength:floats.byteLength}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:8},{buffer:0,byteOffset:44,byteLength:24}],
 accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3',min:[-.5,0,0],max:[.5,1,0]},{bufferView:1,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},{bufferView:2,componentType:5126,count:2,type:'VEC3'}]};
 const j=Buffer.from(JSON.stringify(gltf));const pad=Buffer.alloc((4-j.length%4)%4,32);const json=Buffer.concat([j,pad]);const bin=Buffer.from(floats.buffer);
 const out=Buffer.alloc(28+json.length+bin.length);out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length,12);out.writeUInt32LE(0x4e4f534a,16);json.copy(out,20);
 out.writeUInt32LE(bin.length,20+json.length);out.writeUInt32LE(0x004e4942,24+json.length);bin.copy(out,28+json.length);return out;
};
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
 const page=await browser.newPage({viewport:{width:720,height:505},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const events=new EventTarget();window.__THREE_DEVTOOLS__=events;events.addEventListener('observe',e=>{if(e.detail?.isScene)(window.studioScenes??=[]).push(e.detail)})});
 const studio=()=>page.getByRole('region',{name:'Studio Lembah Asri'});
 const open=async()=>{await page.goto(base+'?masterplan=1&studio=1',{waitUntil:'commit',timeout:120000});await studio().waitFor({timeout:120000});await page.waitForFunction(()=>!document.querySelector('[data-save]').disabled)};
 await open();
 await studio().getByRole('combobox',{name:'Objek'}).selectOption('well');
 const x=studio().getByRole('spinbutton',{name:'X',exact:true});
 await x.fill('-30');await x.press('Tab');
 assert.equal(await x.inputValue(),'-30');
 const positions=await page.evaluate(()=>window.studioScenes?.flatMap(s=>{const found=[];s.traverse(o=>{if(o.name==='Sumur existing')found.push(o.position.toArray())});return found}));
 assert.ok(positions?.some(p=>p[0]===-30),'Must move the actual Masterplan object: '+JSON.stringify(positions)+' | slot '+await studio().locator('[data-slot]').inputValue()+' | '+await studio().getByRole('status').textContent());
 await studio().getByRole('checkbox',{name:'Lihat area tabrak'}).check();
 const guide=await page.evaluate(()=>{const group=window.studioScenes?.map(s=>s.getObjectByName('Studio collision guides')).find(Boolean);return {visible:group?.visible,positions:group?.children.map(o=>o.position.toArray())}});
 assert.ok(guide.visible&&guide.positions?.some(p=>p[0]===-30&&p[2]===5));
 const walk=page.getByRole('button',{name:'Uji jalan'});
 await walk.waitFor({timeout:120000});
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Uji jalan'&&!b.disabled),null,{timeout:120000});
 await walk.evaluate(button=>button.click());
 await page.waitForFunction(()=>document.querySelector('[data-walk-mode]')?.getAttribute('data-walk-mode')==='active');
 await page.getByRole('button',{name:'Kembali ke Studio'}).evaluate(button=>button.click());
 await studio().waitFor();
 console.log('Studio: moved well, visible hitbox, and playtest toggle verified.');
 await studio().locator('[data-file]').setInputFiles({name:'animated.glb',mimeType:'model/gltf-binary',buffer:pack()});
 await page.waitForFunction(()=>document.querySelector('[data-note]').textContent.includes('Model siap di pratinjau.'));
 await studio().getByRole('combobox',{name:'Animasi model'}).selectOption({label:'Uji Gerak'});
 await page.waitForFunction(()=>window.studioScenes?.some(s=>s.getObjectByName('StudioSmokeMesh')?.position.z>0));
 await studio().getByRole('button',{name:'Simpan draf lokal'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-note]').textContent.includes('Draf disimpan di browser ini.'));
 await open();await studio().getByRole('combobox',{name:'Objek'}).selectOption('well');assert.equal(await x.inputValue(),'-30');
 assert.equal(await studio().getByRole('combobox',{name:'Animasi model'}).inputValue(),'0');
 await page.setViewportSize({width:390,height:844});
 const panel=await studio().boundingBox();assert.ok(panel&&panel.x>=0&&panel.width+panel.x<=390&&panel.height<=844);
 await page.goto(base+'?masterplan=1',{waitUntil:'commit',timeout:120000});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).waitFor({timeout:120000});
 assert.equal(await studio().count(),0);
 assert.notEqual(await page.evaluate(()=>window.studioScenes?.find(s=>s.getObjectByName('Sumur existing'))?.getObjectByName('Sumur existing').position.x),-30);
 assert.deepEqual(errors,[]);
 console.log('Studio smoke passed: live scene move, GLB, animated clip, reload persistence, narrow viewport, ordinary game isolation.');
}finally{await browser.close();}
