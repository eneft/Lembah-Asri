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
 const page=await browser.newPage({viewport:{width:800,height:600},deviceScaleFactor:1});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const events=new EventTarget();window.__THREE_DEVTOOLS__=events;events.addEventListener('observe',e=>{if(e.detail?.isScene)(window.studioScenes??=[]).push(e.detail)})});
 const studio=()=>page.getByRole('region',{name:'Studio Lembah Asri'});
 const open=async()=>{await page.goto(base+'?masterplan=1&studio=1',{waitUntil:'commit',timeout:120000});await studio().waitFor({timeout:120000});await page.waitForFunction(()=>!document.querySelector('[data-save]').disabled)};
 await open();
 await studio().getByRole('combobox',{name:'Objek'}).selectOption('well');
 const object=studio().getByRole('combobox',{name:'Objek',exact:true});
 const rock=await page.evaluate(()=>{
  const scene=window.studioScenes?.find(s=>s.getObjectByName('Studio editing camera'));
  const guides=scene?.getObjectByName('Studio collision guides');
  const found=[...document.querySelectorAll('[data-slot] option')].find(o=>o.text.startsWith('Batu padang')&&guides?.getObjectByName(o.value));
  return found?.value;
 });
 assert.ok(rock,'A collidable meadow rock must be editable');
 await object.selectOption(rock);
 await studio().getByRole('button',{name:'Lihat objek'}).click();
 const rockState=()=>page.evaluate(id=>{
  const scene=window.studioScenes?.findLast(s=>s.getObjectByName('Studio editing camera'));
  const guide=scene?.getObjectByName('Studio collision guides').getObjectByName(id);
  if(!guide)return null;
  const camera=scene.getObjectByName('Studio editing camera'),point=guide.position.clone().project(camera);
  const canvas=document.querySelector('canvas').getBoundingClientRect();
  return {x:guide.position.x,z:guide.position.z,screenX:canvas.left+(1+point.x)*canvas.width/2,screenY:canvas.top+(1-point.y)*canvas.height/2};
 },rock);
 const initialRock=await rockState();assert.ok(initialRock);
 await page.evaluate(({x,z})=>{
  const scene=window.studioScenes?.findLast(s=>s.getObjectByName('Studio editing camera'));
  for(const mesh of scene.children.filter(o=>o.isInstancedMesh&&o.name==='Meadow stones')){
   const data=mesh.instanceMatrix.array;
   for(let i=0;i<mesh.count;i++)if(Math.abs(data[16*i+12]-x)<.0001&&Math.abs(data[16*i+14]-z)<.0001){
    window.testRockMatrix=()=>Array.from(data.slice(16*i+12,16*i+15));
    return;
   }
  }
 },initialRock);
 assert.ok(await page.evaluate(()=>window.testRockMatrix?.()),'Located the original rendered instance');
 // Make the side panel clear the projected rock; focus centres it.
 await object.selectOption('well');
 await page.mouse.move(initialRock.screenX,initialRock.screenY);
 await page.mouse.down();
 await page.mouse.move(initialRock.screenX-64,initialRock.screenY+22,{steps:4});
 await page.mouse.up();
 assert.equal(await object.inputValue(),rock,'Pointer selected the actual rock instance');
 const movedRock=await rockState();assert.ok(Math.hypot(movedRock.x-initialRock.x,movedRock.z-initialRock.z)>.3,'Drop moves the rock collider');
 const [renderX,,renderZ]=await page.evaluate(()=>window.testRockMatrix());
 assert.ok(Math.hypot(movedRock.x-renderX,movedRock.z-renderZ)<.0001,'Rendered stone follows the collider');
 await studio().getByRole('button',{name:'Hapus objek',exact:true}).click();
 assert.equal(await rockState(),null,'Deleted rock has no collision guide');
 assert.equal(await page.evaluate(()=>window.testRockMatrix()[1]),-1000,'Deleted rock is no longer drawn on the map');
 await studio().getByRole('button',{name:'Urungkan hapus'}).click();
 assert.equal((await rockState()).x,movedRock.x,'Undo restores the edited position');
 await studio().getByRole('button',{name:'Hapus objek',exact:true}).click();
 await object.selectOption('well');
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
 await open();await object.selectOption(rock);assert.equal(await rockState(),null,'Deleted rock persists after reload');
 await studio().getByRole('button',{name:'Urungkan hapus'}).click();assert.equal((await rockState()).x,movedRock.x);
 await object.selectOption('well');assert.equal(await x.inputValue(),'-30');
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
