import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';
const root=path.resolve('dist'),prefix='/Lembah-Asri/';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.glb':'model/gltf-binary'};
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');const file=path.resolve(root,url.pathname.slice(prefix.length)||'index.html');
 if(!url.pathname.startsWith(prefix)||!file.startsWith(root+path.sep)){console.error('QA server 404: '+url.pathname);res.writeHead(404).end();return}
 try{const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});res.end(data)}catch{console.error('QA server missing file: '+url.pathname);res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:.75});
 await page.addInitScript(()=>{const events=new EventTarget();window.__THREE_DEVTOOLS__=events;events.addEventListener('observe',e=>{if(e.detail?.isScene)(window.masterplanQAScenes??=[]).push(e.detail)})});
 const failures=[];
 page.on('pageerror',e=>failures.push(e.stack||e.message));
 page.on('console',m=>{if(m.type()==='error'){const location=m.location();failures.push(m.text()+(location.url?' @ '+location.url+':'+location.lineNumber:''))}});
 page.on('response',r=>{if(r.status()>=400)failures.push('HTTP '+r.status()+' '+r.url())});
 await page.goto('http://127.0.0.1:'+server.address().port+prefix+'?masterplan=1',{waitUntil:'domcontentloaded'});
 const host=page.locator('[data-masterplan="ready"]');await host.waitFor({timeout:150000}).catch(async error=>{throw Error('Terrain load failed: '+JSON.stringify(failures)+'; '+(await page.locator('body').innerText().catch(()=>'' )).slice(0,600)+'; '+error.message)});
 assert.equal(await host.getAttribute('data-terrain-uv'),'masterplan-global-uv-v3');
 assert.equal(await host.getAttribute('data-lighting'),'masterplan-warm-daylight-v1');
 assert.equal(await host.getAttribute('data-clouds'),'ready');
 assert.equal(await host.getAttribute('data-sky-mood'),'morning');
 const atmosphere=()=>page.evaluate(()=>{
  const s=(window.masterplanQAScenes??[]).find(s=>s.userData.masterplanLighting);
  const sun=s?.getObjectByName('Masterplan soft morning sun'),cloud=s?.getObjectByName('Awan pekarangan');
  const ground=s?.getObjectByName('Masterplan unified terrain'),shadow=s?.getObjectByName('Masterplan shadow receiver — Masterplan unified terrain');
  const house=s?.getObjectByName('Rumah utama existing');let casters=0;house?.traverse(o=>{if(o.isMesh&&o.castShadow)casters++});
  const actor=s?.getObjectByName('Masterplan existing player 1.68m');let actorCasters=0;actor?.traverse(o=>{if(o.isMesh&&o.castShadow)actorCasters++});
  return {sun:!!sun?.castShadow,map:sun?.shadow.mapSize.x,receives:!!shadow?.receiveShadow,sameGeometry:shadow?.geometry===ground?.geometry,casters,actorCasters,cloudAngle:cloud?.children[1]?.rotation.y,clouds:cloud?.children.length,contact:s?.getObjectByName('Character soft painted contact shadow')?.visible};
 });
 const bridgeFinish=await page.evaluate(()=>{const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Bridge approach ramps'));const m=s?.getObjectByName('Bridge approach ramps');return {finish:m?.material?.userData?.bridgeFinish,uv:m?.geometry?.getAttribute('uv')?.count,positions:m?.geometry?.getAttribute('position')?.count,map:!!m?.material?.map?.isCanvasTexture,ripples:s?.children.filter(o=>o.name==='Masterplan stone waterline ripples').reduce((n,o)=>n+o.userData.waterlineContacts,0)}});
 assert.equal(bridgeFinish.finish,'original-deck-footpath-v1');assert.ok(bridgeFinish.map&&bridgeFinish.uv===bridgeFinish.positions&&bridgeFinish.ripples>0,'Original bridge paint and stone contact ripples: '+JSON.stringify(bridgeFinish));
 const initialLight=await atmosphere();assert.ok(initialLight.sun&&initialLight.map===2048&&initialLight.receives&&initialLight.sameGeometry&&initialLight.casters>0&&initialLight.clouds===2);
 await page.waitForFunction(a=>{const s=(window.masterplanQAScenes??[]).find(s=>s.userData.masterplanLighting);return s?.getObjectByName('Awan pekarangan')?.children[1]?.rotation.y>a},initialLight.cloudAngle);
 const uvStats=await page.evaluate(()=>{
  const mesh=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan unified terrain')).find(m=>m?.material?.userData?.worldTerrainUV);
  if(!mesh)return null;
  const uv=mesh.geometry.getAttribute('uv'),p=mesh.geometry.getAttribute('position'),map=mesh.material.map;
  const ctx=map.image.getContext('2d');
  const at=(x,z)=>Array.from(ctx.getImageData(Math.round((x+80)/120*(map.image.width-1)),Math.round((z+65)/110*(map.image.height-1)),1,1).data);
  return {vertices:p.count,uv:uv.count,canvas:map.isCanvasTexture,width:map.image.width,road:at(-32,5),meadow:at(-30,-25),detail:mesh.material.userData.liveDetail,style:mesh.geometry.getAttribute('meadowStyle')?.count};
 });
 assert.ok(uvStats?.canvas&&uvStats.width===2048&&uvStats.uv===uvStats.vertices&&uvStats.style===uvStats.vertices&&uvStats.detail==='same-pigment-near-far');
 assert.deepEqual(failures,[],'Terrain shader must compile before checking pigments');
 assert.ok(uvStats.road[0]>uvStats.road[2]&&uvStats.meadow[1]>uvStats.meadow[0]&&uvStats.meadow[1]>uvStats.meadow[2],'earth and meadow pigments remain distinct: '+JSON.stringify(uvStats));
 // Measure actual atlas pixels and existing geometry colors separately.
 const contrast=await page.evaluate(()=>{
  const scene=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Masterplan unified terrain')?.material?.userData?.meadowPalette);
  const ground=scene.getObjectByName('Masterplan unified terrain'),canvas=ground.material.map.image,ctx=canvas.getContext('2d');
  const group=scene.getObjectByName('Masterplan meadow — stable 3D roots');
  const chunks=group.children.filter(o=>o.userData.masterplanMeadow);
  const srgb=v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
  const luminance=(r,g,b)=>.2126*r+.7152*g+.0722*b;
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let atlas=0,blades=0,roots=0,n=0;
  for(const chunk of chunks){
   const colors=chunk.geometry.getAttribute('color'),ic=chunk.instanceColor,mat=chunk.instanceMatrix.array;
   for(let i=0;i<chunk.count;i+=Math.max(1,Math.floor(chunk.count/8))){
    const x=chunk.position.x+mat[i*16+12],z=chunk.position.z+mat[i*16+14];
    const px=Math.min(canvas.width-1,Math.max(0,Math.round((x+80)/120*(canvas.width-1)))),py=Math.min(canvas.height-1,Math.max(0,Math.round((z+65)/110*(canvas.height-1))));
    const k=(py*canvas.width+px)*4,r=ic.getX(i),g=ic.getY(i),b=ic.getZ(i);
    atlas+=luminance(srgb(pixels[k]/255),srgb(pixels[k+1]/255),srgb(pixels[k+2]/255));
    roots+=luminance(colors.getX(0)*r,colors.getY(0)*g,colors.getZ(0)*b);
    let tuft=0;
    for(let j=0;j<colors.count;j++)tuft+=luminance(colors.getX(j)*r,colors.getY(j)*g,colors.getZ(j)*b);
    blades+=tuft/colors.count;n++;
   }
  }
  return {atlas:atlas/n,blades:blades/n,roots:roots/n,pigment:group.userData.pigment,palette:ground.material.userData.meadowPalette};
 });
 assert.equal(contrast.palette,'soft-organic-meadow-v2');
 assert.equal(contrast.pigment,'atlas-matched-grass-v1');
 assert.ok(contrast.roots/contrast.atlas>.84&&contrast.roots/contrast.atlas<1.02,'Grass roots should blend into local terrain: '+JSON.stringify(contrast));
 assert.ok(contrast.atlas>contrast.blades+.06,'Atlas must be visibly brighter than actual 3D blade pigment: '+JSON.stringify(contrast));
 console.log('Actual terrain / blade luminance contrast',JSON.stringify(contrast));
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).waitFor({timeout:150000});
 await mkdir('artifacts/masterplan',{recursive:true});
 const meadowStats=()=>page.evaluate(()=>{
  const scenes=window.masterplanQAScenes??[];
  const g=scenes.map(s=>s.getObjectByName('Masterplan meadow — stable 3D roots')).find(Boolean);
  if(!g)return null;
  const chunks=g.children.filter(o=>o.userData.masterplanMeadow),treeKinds=[];
  for(const s of scenes)s.traverse(o=>{if(o.userData.masterplanTreeKind)treeKinds.push(o.userData.masterplanTreeKind)});
  const heightBands=[0,0,0];let minHeight=Infinity,maxHeight=0,mixedBlades=true;
  for(const chunk of chunks){
   const a=chunk.instanceMatrix.array;
   for(let i=0;i<chunk.count;i++){const h=Math.hypot(a[i*16+4],a[i*16+5],a[i*16+6]);minHeight=Math.min(minHeight,h);maxHeight=Math.max(maxHeight,h);heightBands[h<.12?0:h<.30?1:2]++}
   const p=chunk.geometry.attributes.position,tips=[];
   for(let i=6;i<p.count;i+=7)tips.push(p.getY(i));
   mixedBlades&&=Math.max(...tips)-Math.min(...tips)>.5;
  }
  return {heightBands,minHeight,maxHeight,mixedBlades,structure:g.userData.structure,roots:chunks.reduce((s,o)=>s+o.count,0),lods:chunks.map(o=>o.userData.lod),counts:chunks.map(o=>o.count),visible:chunks.every(o=>o.visible),flowers:g.userData.flowers,leaves:g.userData.leaves,bananas:g.getObjectByName('Existing painted banana clumps')?.count,matrices:chunks.map(o=>Array.from(o.instanceMatrix.array.slice(0,16))),treeKinds:[...new Set(treeKinds)],trees:treeKinds.length};
 });
 const audit=await page.evaluate(()=>{const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Masterplan meadow — stable 3D roots'));const m=s.getObjectByName('Masterplan meadow — stable 3D roots');const chunks=s.children.filter(o=>o.userData.bankVegetationChunk);return {lifted:m.userData.bankRootLifted,rejected:m.userData.bankRootRejected,chunks:chunks.length,triangles:chunks.reduce((n,o)=>n+o.geometry.index.count/3,0)}});
 assert.ok(audit.lifted>0&&audit.lifted+audit.rejected>1000&&audit.chunks>8,'Environment audit '+JSON.stringify(audit));console.log('Environment audit',JSON.stringify(audit));
 const rockAudit=await page.evaluate(()=>{const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Shore gravel'));const gravel=s.getObjectByName('Shore gravel');const rocks=s.children.filter(o=>o.name==='River boulders');return {gravelCount:gravel.count,mainCount:s.children.filter(o=>o.name==='River boulders'||o.name==='Meadow stones').reduce((n,o)=>n+o.count,0),large:gravel.userData.largePaintCount,paint:gravel.userData.largePaintSource,river:rocks.length>0&&rocks.every(o=>o.material.userData.rockPaintSource==='original-variant-02-projected'&&o.material.map?.isCanvasTexture&&o.geometry.getAttribute('rockWaterY')?.count===o.count)}});
 assert.equal(rockAudit.gravelCount,1245);assert.equal(rockAudit.mainCount,185);assert.equal(rockAudit.large,45);assert.ok(rockAudit.large>0&&rockAudit.paint==='original-variant-02'&&rockAudit.river,'Original rock paint audit '+JSON.stringify(rockAudit));console.log('Original rock paint audit',JSON.stringify(rockAudit));
 const farMeadow=await meadowStats();assert.ok(farMeadow?.roots>30000&&farMeadow.flowers>300&&farMeadow.leaves>200&&farMeadow.visible);
 assert.equal(farMeadow.structure,'organic-three-tier-grass-v1');
 assert.ok(farMeadow.heightBands.every(n=>n>500)&&farMeadow.minHeight<.08&&farMeadow.maxHeight>.4&&farMeadow.mixedBlades,JSON.stringify(farMeadow.heightBands));
 console.log('Meadow structure actual instance height bands',JSON.stringify({bands:farMeadow.heightBands,min:farMeadow.minHeight,max:farMeadow.maxHeight}));
 assert.deepEqual(farMeadow.treeKinds.sort(),['courtyard','orchard','shade']);assert.equal(farMeadow.trees,18);assert.equal(farMeadow.bananas,4);
 const {existsSync:bananaAssetExists}=await import('node:fs');
 const hasBananaAsset=bananaAssetExists(new URL('../src/world/assets/pohon_pisang.glb',import.meta.url));
 assert.equal(await host.getAttribute('data-banana-source'),hasBananaAsset?'source-glb':'procedural','Uploaded banana asset must replace procedural instances when present');
 assert.equal(await host.getAttribute('data-front-tree'),'source-glb','Uploaded courtyard GLB must load');
 assert.ok(Number(await host.getAttribute('data-front-tree-leaf-triangles'))>0,'Front tree must contain supplemental leaf geometry');
 assert.equal(await host.getAttribute('data-front-tree-sink'),'0.25');
 assert.equal(await host.getAttribute('data-imported-trees'),'2');
 assert.equal(await host.getAttribute('data-imported-tree-material'),'original-912');
 const importedTrees=await page.evaluate(()=>{
  const scene=(window.masterplanQAScenes??[]).find(s=>s.children.some(o=>o.userData.importedTree03));
  return scene?.children.filter(o=>o.userData.importedTree03).map(o=>{
   let triangles=0,uv=true,alpha=true,shadow=true;
   o.traverse(m=>{if(m.isMesh){triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;uv&&=!!m.geometry.attributes.uv;alpha&&=m.material.alphaTest>.4&&m.material.name==='mat_crp_frt_912_02_01'&&m.material.map?.image?.width===512&&m.material.map?.image?.height===512&&!m.material.map.isCanvasTexture;shadow&&=m.castShadow;}});
   return {triangles,uv,alpha,shadow};
  });
 });
 assert.deepEqual(importedTrees,[{triangles:1036,uv:true,alpha:true,shadow:true},{triangles:1036,uv:true,alpha:true,shadow:true}]);
 await page.screenshot({path:'artifacts/masterplan/overview.jpg'});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-walk-position]')?.dataset.walkPosition);
 const pos=()=>host.getAttribute('data-walk-position').then(s=>s.split(',').map(Number));
 await page.waitForFunction(()=>document.querySelector('[data-grounded="true"]'),null,{timeout:60000});
 const start=await pos();
 const walkLight=await atmosphere();assert.ok(walkLight.actorCasters>0&&walkLight.contact===true);
 const nearMeadow=await meadowStats();assert.equal(nearMeadow.roots,farMeadow.roots);assert.deepEqual(nearMeadow.heightBands,farMeadow.heightBands);assert.ok(nearMeadow.mixedBlades);assert.deepEqual(nearMeadow.counts,farMeadow.counts);assert.deepEqual(nearMeadow.matrices,farMeadow.matrices);assert.ok(nearMeadow.visible&&nearMeadow.lods.includes(0));assert.notDeepEqual(nearMeadow.lods,farMeadow.lods);
 // Stationary jump from flat spawn: physical rise, touchdown, no double-trigger.
 await page.keyboard.press('Space');
 await page.waitForFunction(()=>document.querySelector('[data-jump-count="1"]'),null,{timeout:60000});
 await page.waitForFunction(()=>document.querySelector('[data-jumping="false"][data-grounded="true"]'),null,{timeout:60000});
 assert.ok(Number(await host.getAttribute('data-jump-peak'))>.85,'jump reaches a real physics apex');
 assert.ok(Math.abs((await pos())[1]-start[1])<.15,'jump returns to ground');
 // Fixed initial camera offset (5,4,7); D+S moves east with slight +Z.
 await page.keyboard.down('d');await page.keyboard.down('s');
 await page.waitForFunction(x=>Number(document.querySelector('[data-walk-position]').dataset.walkPosition.split(',')[0])>x+.65,start[0],{timeout:60000});
 await page.keyboard.up('d');await page.keyboard.up('s');
 const end=await pos();assert.ok(end[0]>start[0]+.65);
 assert.ok(Math.abs(end[1])<.25,'character remains on terrain');
 const lightingState=()=>page.evaluate(()=>{
  const scene=(window.masterplanQAScenes??[]).find(s=>s.userData.masterplanLighting);
  const active=[];scene?.traverseVisible(o=>{if(o.isLight)active.push({name:o.name,intensity:o.intensity,color:o.color?.getHex(),shadow:o.castShadow})});
  const model=scene?.getObjectByName('Original cangkul FBX skinned model');
  const imported=[];model?.traverse(o=>{if(o.isLight)imported.push({visible:o.visible,intensity:o.intensity,shadow:o.castShadow})});
  return {active,imported,isolated:model?.userData.isolatedLights};
 });
 const beforeHoeLight=await lightingState();
 const newSet=existsSync('src/world/characterSet/Idle.fbx');
 const rigState=()=>page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const all=[],visible=[];actor?.traverse(o=>{if(o.isSkinnedMesh)all.push(o.uuid)});actor?.traverseVisible(o=>{if(o.isSkinnedMesh)visible.push(o.uuid)});return {all:all.sort(),visible:visible.sort()}});
 const rigBefore=await rigState();
 if(newSet){const repair=await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const out=[];actor?.traverse(o=>{if(o.isSkinnedMesh&&o.userData.armSeamRepair)out.push(o.userData.armSeamRepair)});return out});assert.ok(repair.some(r=>r.vertices>100&&r.fullyWelded>10),'uploaded character uses continuous baked arm skin');console.log('Arm seam repair audit',JSON.stringify(repair));}
 if(newSet)assert.ok(await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);return actor&&!actor.getObjectByName('Cangkul')?.visible&&!actor.getObjectByName('EquippedCangkul')?.visible}),'hoe hidden before Action');
 assert.ok(beforeHoeLight.active.length===3,'Only masterplan lighting rig may be active');
 await page.getByRole('button',{name:'Action',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-swinging="true"]'),null,{timeout:20000});
 if(newSet){
  await page.waitForFunction(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const tool=actor?.getObjectByName('Cangkul');return actor?.userData.hoeRigMode==='shared'&&!actor.getObjectByName('Original cangkul FBX skinned model')&&tool?.visible&&tool.userData.hoeAnimationSource==='Hoeing.fbx'&&tool.userData.hoeAnimationMode==='shared-rig-direct'&&tool.userData.hoeTransitionWeight===1&&tool.userData.hoePropMotion==='baked-in-hoeing-clip'&&tool.userData.hoePropKeyCount>=360&&tool.userData.hoeCombinedTrackCount===tool.userData.hoeAnimationTracks+2&&!actor.getObjectByName('EquippedCangkul')?.visible&&tool.userData.hoeAnimationTracks>=20&&Math.abs(tool.userData.hoeAnimationDuration-1.5)<.05},null,{timeout:20000});
  assert.ok(rigBefore.all.length>0);assert.deepEqual(rigBefore.all,rigBefore.visible);assert.deepEqual(await rigState(),rigBefore,'same visible rig during Hoeing');
 }else{
 await page.waitForFunction(native=>{const scenes=window.masterplanQAScenes??[];const actor=scenes.map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const tool=actor?.getObjectByName('Cangkul');const original=actor?.getObjectByName('Original cangkul FBX skinned model');return tool?.visible&&tool.userData.hoeAnimationSource===(actor.userData.characterSource==='uploaded-animation-set'?'Hoeing.fbx':'cangkul.fbx')&&tool.userData.hoeAnimationTracks>=20&&(actor.userData.characterSource==='uploaded-animation-set'?Math.abs(tool.userData.hoeAnimationDuration-1.5)<.05:tool.userData.hoeAnimationDuration>2.7)&&(!native||(actor.userData.nativeHoeAsset&&original?.visible&&original.userData.textureSource==='original-upload'&&Math.abs(original.userData.fittedHeight-original.userData.referenceHeight)<.00001&&Math.abs(original.userData.fittedFloor-original.userData.referenceFloor)<.00001&&original.userData.proportionMode==='uniform-preserve-authored'&&original.parent.scale.x===original.parent.scale.y&&original.parent.scale.y===original.parent.scale.z&&original.userData.authoredDimensions.every((v,i)=>Math.abs(v*original.parent.scale.y-original.userData.fittedDimensions[i])<.00001)&&tool.userData.hoeAnimationMode==='native-mesh-native-rig'&&original.animations[0].duration===tool.userData.hoeAnimationDuration&&original.animations[0].tracks.length===tool.userData.hoeAnimationTracks&&actor.children[0].visible===false))},existsSync('src/world/hoeAssets/cangkul.fbx')&&existsSync('src/world/hoeAssets/shaded.png'),{timeout:20000});
 }
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('lembah-asri:home-garden:v1:')).length),0,'free swing never modifies farm');
 const proportions=await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const model=actor?.getObjectByName('Original cangkul FBX skinned model');return model?{reference:model.userData.referenceDimensions,authored:model.userData.authoredDimensions,fitted:model.userData.fittedDimensions,scale:model.parent.scale.toArray()}:null;});
 console.log('Native hoe character proportions (metres, X/Y/Z)',JSON.stringify(proportions));
 const duringHoeLight=await lightingState();
 assert.deepEqual(duringHoeLight.active,beforeHoeLight.active,'World lighting must not change during FBX action');
 if(proportions){if(!existsSync('src/world/characterSet/Idle.fbx'))assert.ok(duringHoeLight.isolated>=1,'Legacy uploaded source includes an embedded light');assert.ok(duringHoeLight.imported.every(l=>!l.visible&&l.intensity===0&&!l.shadow),'Native FBX light must be inert');}
 console.log('Native hoe lighting isolation',JSON.stringify(duringHoeLight));
 await page.screenshot({path:'artifacts/masterplan/hoe-action.jpg'});
 await page.waitForFunction(()=>document.querySelector('[data-swinging="false"]'),null,{timeout:60000});
 if(newSet){assert.deepEqual(await rigState(),rigBefore,'same visible rig after Hoeing');assert.ok(await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const tool=actor?.getObjectByName('Cangkul'),recovery=tool?.userData.hoeRecovery;return actor&&!actor.userData.hoeRecovering&&!tool?.visible&&!actor.getObjectByName('EquippedCangkul')?.visible&&recovery?.finished&&Math.abs(recovery.elapsed-.42)<.001&&recovery.samples>0}),'hoe hidden and skeletal recovery completed after Action');}
 await page.screenshot({path:'artifacts/masterplan/character.jpg'});
 // Navigate across the actual yard with keyboard; no teleport or save injection.
 async function hold(keys,axis,target){for(const k of keys)await page.keyboard.down(k);try{await page.waitForFunction(({axis,target})=>Number(document.querySelector('[data-walk-position]').dataset.walkPosition.split(',')[axis])*(axis===0?1:-1)>target*(axis===0?1:-1),{axis,target},{timeout:120000})}finally{for(const k of keys)await page.keyboard.up(k)}}
 await hold(['d','s'],0,-20.8);await hold(['w','d'],2,5.1);
 await page.waitForFunction(()=>document.querySelector('[data-farm-plot]')?.dataset.farmPlot!=='',null,{timeout:20000});
 const id=await host.getAttribute('data-farm-plot');assert.ok(id!==null&&id!=='');
 await page.getByRole('button',{name:'Action',exact:true}).click();
 await page.waitForFunction(id=>JSON.parse(localStorage.getItem('lembah-asri:home-garden:v1:'+id)||'null')?.tilled,id,{timeout:30000});
 await page.waitForFunction(()=>document.querySelector('[data-swinging="false"]'),null,{timeout:60000});
 assert.equal(await host.getAttribute('data-farm-plot'),id,'hoe facing must not change the worked target');
 assert.equal(await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);return actor?.userData.characterSource}),existsSync('src/world/characterSet/Idle.fbx')?'uploaded-animation-set':'legacy');
 if(existsSync('src/world/hoeAssets/cangkul.fbx')&&existsSync('src/world/hoeAssets/shaded.png')){
   const report=await page.evaluate(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean);const tool=actor?.getObjectByName('Cangkul');return {audit:tool?.userData.hoeAudit,impact:tool?.userData.hoeImpactRecord,vfxContact:tool?.userData.hoeVfxContact,minSoilGap:tool?.userData.hoeVfxMinGap};});
   assert.ok(report.audit?.finished&&report.audit.samples>=(existsSync('src/world/characterSet/Idle.fbx')?80:150)&&report.audit.maxGripDrift<.001&&report.audit.maxPalmError<(newSet ? .005 : .002),'native hoe must finish with stable grips');
   assert.ok(report.impact&&['contact','timed-fallback'].includes(report.impact.mode),'retain impact event even across slow render frames');
   if(report.impact.mode==='contact')assert.ok(report.impact.horizontal<=.32+1e-6&&(Math.abs(report.impact.gap)<=.065+1e-6||(report.impact.previousGap>0&&report.impact.gap<=0)));
   if(report.vfxContact)assert.equal(report.vfxContact.source,'descending-blade');
   console.log('Masterplan native hoe impact audit',JSON.stringify(report));
 }
 assert.match(await host.getAttribute('data-farm-actions'),/water/);
 await page.getByRole('button',{name:'Siram',exact:true}).click();await page.getByRole('button',{name:'Action',exact:true}).click();
 if(existsSync('src/world/characterSet/Watering.json')){
  await page.waitForFunction(()=>document.querySelector('[data-motion="water"][data-swinging="true"]'),null,{timeout:30000});
  await page.waitForFunction(()=>{const actor=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan existing player 1.68m')).find(Boolean),can=actor?.getObjectByName('Gembor');return can?.visible&&can.userData.gripError<.001&&actor.getObjectByName('Watering spray')?.visible},null,{timeout:60000});
  await page.screenshot({path:'artifacts/masterplan/watering.jpg'});
  await page.waitForFunction(()=>document.querySelector('[data-swinging="false"]'),null,{timeout:150000});
 }
 await page.getByRole('button',{name:'Tanam sawi',exact:true}).click();await page.getByRole('button',{name:'Action',exact:true}).click();
 const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem('lembah-asri:home-garden:v1:'+id)),id);
 assert.ok(saved.tilled&&saved.wateredAt>0&&saved.plantedAt>0,'actual relocated farm plot worked, watered and planted');
 await page.screenshot({path:'artifacts/masterplan/farm.jpg'});
 await page.keyboard.down('Shift');
 await page.keyboard.down('a');await page.keyboard.down('s');
 try{await page.waitForFunction(()=>document.querySelector('[data-motion="run"]'),null,{timeout:60000})}finally{await page.keyboard.up('a');await page.keyboard.up('s')}
 await page.keyboard.up('Shift');
 await page.reload({waitUntil:'domcontentloaded'});await page.locator('[data-masterplan="ready"]').waitFor({timeout:150000});
 // The scene-ready flag precedes asynchronous FBX and clip loading. Never
 // navigate away while the restored character is still being downloaded.
 await page.locator('[data-walk-ready="true"]').waitFor({timeout:150000});
 assert.deepEqual(await page.evaluate(id=>JSON.parse(localStorage.getItem('lembah-asri:home-garden:v1:'+id)),id),saved);
 // Real story entry and initial station interaction, without granting inventory via QA code.
 await page.goto('http://127.0.0.1:'+server.address().port+prefix+'?masterplan=1&bab=pulang',{waitUntil:'domcontentloaded'});
 await page.locator('[data-masterplan="ready"]').waitFor({timeout:150000});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).click({timeout:150000});
 await page.waitForFunction(()=>document.querySelector('[data-grounded="true"]'),null,{timeout:60000});
 assert.equal(await host.getAttribute('data-chapter-kit'),'false');
 assert.ok(await page.getByRole('button',{name:'Cangkul',exact:true}).isDisabled());
 // Camera basis from the fixed follow offset: W heads northwest, W+D northeast.
 // Approach terrace using short key sweeps until its real proximity task appears.
 await page.keyboard.down('w');await page.keyboard.down('d');
 try{await page.waitForFunction(()=>Number(document.querySelector('[data-walk-position]').dataset.walkPosition.split(',')[2])<3.5,null,{timeout:120000})}finally{await page.keyboard.up('w');await page.keyboard.up('d')}
 await page.keyboard.down('w');
 try{await page.waitForFunction(()=>document.querySelector('[data-chapter-task="kit"]'),null,{timeout:120000})}finally{await page.keyboard.up('w')}
 await page.getByRole('button',{name:'Ambil bekal',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-chapter-kit="true"]'),null,{timeout:30000});
 const story=await page.evaluate(()=>JSON.parse(localStorage.getItem('lembah-asri:bab-pulang:v1')));
 assert.ok(story.kit&&story.seeds===4&&story.day===1);
 await page.screenshot({path:'artifacts/masterplan/chapter.jpg'});
 // Verify the original saved chapter also survives a complete reload, not
 // just the initial kit mutation. Wait for the actual character asset loader.
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('[data-walk-ready="true"]').waitFor({timeout:150000});
 await page.getByRole('button',{name:'Jelajah dengan karakter'}).click();
 await page.waitForFunction(()=>document.querySelector('[data-chapter-kit="true"][data-grounded="true"]'),null,{timeout:60000});
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('lembah-asri:bab-pulang:v1'))),story);
 assert.ok(await page.getByRole('button',{name:'Cangkul',exact:true}).isEnabled());
 // Auto-play route with actual shared HUD and persisted control preferences.
 await page.goto('http://127.0.0.1:'+server.address().port+prefix,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('[data-walk-mode="active"][data-grounded="true"]'),null,{timeout:150000});
 assert.ok(await page.locator('.masterplan-shell .tool-strip').isVisible());
 assert.equal(new URL(page.url()).search,'','canonical URL must enter the new world automatically');
 await page.keyboard.press('2');
 assert.equal(await page.locator('.tool-strip').getAttribute('data-equipped-tool'),'water');
 await page.getByRole('button',{name:'Pengaturan',exact:true}).click();
 await page.getByRole('combobox',{name:'Mode kontrol'}).selectOption('tablet');
 assert.ok(await page.locator('.mobile-joystick').isVisible());
 assert.ok(await page.getByRole('button',{name:'Jump',exact:true}).isVisible());
 assert.ok(await page.getByRole('button',{name:'Run',exact:true}).isVisible());
 await page.getByRole('button',{name:'Pengaturan',exact:true}).click();
 await page.setViewportSize({width:896,height:414});
 const bounds=await page.evaluate(()=>Object.fromEntries(['.mobile-joystick','.tool-strip','.tool-action','.mobile-run','.mobile-jump'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,{x:r.x,y:r.y,w:r.width,h:r.height}]})));
 const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
 for(const [i,a] of Object.values(bounds).entries())for(const b of Object.values(bounds).slice(i+1))assert.ok(!overlaps(a,b),'HUD controls must not overlap');
 await page.screenshot({path:'artifacts/masterplan/player-hud-landscape.jpg'});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'artifacts/masterplan/player-hud-portrait.jpg'});
 await page.getByRole('button',{name:'Pengaturan',exact:true}).click();await page.getByRole('combobox',{name:'Mode kontrol'}).selectOption('desktop');
 assert.ok(!(await page.locator('.mobile-joystick').isVisible()));
 assert.equal(await page.evaluate(()=>localStorage.getItem('lembah-asri:control-mode:v1')),'desktop');
 // Developer tools export actual baked terrain and the complete static world.
 await page.getByRole('button',{name:'Developer Mode',exact:true}).click();
 async function download(label){const [file]=await Promise.all([page.waitForEvent('download',{timeout:180000}),page.getByRole('button',{name:label,exact:true}).click()]);return readFile(await file.path())}
 const atlasDigest=await page.evaluate(async()=>{
  const mesh=(window.masterplanQAScenes??[]).map(s=>s.getObjectByName('Masterplan unified terrain')).find(m=>m?.material?.userData?.worldTerrainUV);
  const canvas=mesh.material.map.image;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
 });
 const png=await download('Export Terrain Atlas PNG');
 assert.equal(createHash('sha256').update(png).digest('hex'),atlasDigest,'download must be the exact runtime atlas, not a second bake');assert.equal(png.readUInt32BE(0),0x89504e47);assert.equal(png.readUInt32BE(16),2048);assert.ok(png.length>50000);
 const glb=await download('Export World GLB — Blender');assert.equal(glb.toString('ascii',0,4),'glTF');assert.equal(glb.readUInt32LE(8),glb.length);
 const manifest=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
 for(const name of ['Masterplan unified terrain','Continuous upstream downstream water','Existing front garden rows'])assert.ok(manifest.nodes.some(n=>n.name===name&&Number.isInteger(n.mesh)),'GLB must contain '+name);
 assert.ok(manifest.images.length>=3&&manifest.textures.length>=3);
 assert.equal(manifest.nodes.filter(n=>n.name?.startsWith('Imported tree 03 — ')).length,2,'Both imported trees must remain in editable world export');
 assert.ok(manifest.materials.some(m=>m.name==='mat_crp_frt_912_02_01'&&m.alphaMode==='MASK'&&Number.isInteger(m.pbrMetallicRoughness?.baseColorTexture?.index)),'Original imported tree cutout texture remains in GLB export');
 assert.ok(!manifest.nodes.some(n=>n.name?.startsWith('Masterplan shadow receiver')||n.name==='Awan pekarangan'||n.name==='Character soft painted contact shadow'||n.name?.startsWith('Masterplan painted sky')),'runtime shadows and cloud layers must not pollute world export');
 const grassNodes=manifest.nodes.filter(n=>n.name?.startsWith('Masterplan grass chunk '));
 assert.equal(grassNodes.length,farMeadow.counts.length,'every grass chunk must be in GLB');
 const instances=n=>manifest.accessors[n.extensions?.EXT_mesh_gpu_instancing?.attributes?.TRANSLATION]?.count??0;
 assert.equal(grassNodes.reduce((sum,n)=>sum+instances(n),0),farMeadow.roots,'GLB retains every grass root independent of camera LOD');
 assert.equal(instances(manifest.nodes.find(n=>n.name==='Existing painted banana clumps')??{}),4);
 assert.ok(manifest.nodes.some(n=>n.name==='Wildflower colonies')&&manifest.nodes.some(n=>n.name==='Tropical leafy understory'));
 const json=JSON.parse((await download('Export World JSON')).toString('utf8'));
 assert.equal(json.object.type,'Scene');assert.ok(json.object.children.some(n=>n.name==='Masterplan unified terrain'));assert.ok(json.images.length>=3);
 // The canonical chapter URL also resumes the existing story without preview mode.
 await page.goto('http://127.0.0.1:'+server.address().port+prefix+'?bab=pulang',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('[data-walk-mode="active"][data-grounded="true"][data-chapter-kit="true"]'),null,{timeout:150000});
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('lembah-asri:bab-pulang:v1'))),story);
 await page.getByRole('button',{name:'Pengaturan',exact:true}).click();
 const fallback=page.getByRole('link',{name:'Game sebelumnya',exact:true});
 assert.match(await fallback.getAttribute('href'),/masterplan=0/);
 assert.match(await fallback.getAttribute('href'),/bab=pulang/);
 await page.goto('http://127.0.0.1:'+server.address().port+prefix+'?masterplan=1&waktu=malam',{waitUntil:'domcontentloaded'});
 await host.waitFor({timeout:150000});
 assert.equal(await host.getAttribute('data-sky-mood'),'night');
 assert.equal(await host.getAttribute('data-clouds'),'ready');
 const nightStats=await page.evaluate(()=>{
  const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Masterplan painted sky — night'));
  const sky=s?.getObjectByName('Masterplan painted sky — night'),ground=s?.getObjectByName('Masterplan unified terrain'),water=s?.getObjectByName('Continuous upstream downstream water');
  return {moon:sky?.userData.celestial,night:sky?.material.uniforms.night.value,graded:ground?.material.userData.masterplanNightGrade,water:water?.material.uniforms.visualNight?.value};
 });
 assert.deepEqual(nightStats,{moon:'moon',night:1,graded:true,water:1});
 const nightDigest=await page.evaluate(async()=>{
  const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Masterplan painted sky — night'));
  const canvas=s.getObjectByName('Masterplan unified terrain').material.map.image;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('');
 });
 assert.equal(nightDigest,atlasDigest,'night mode must preserve the actual terrain albedo');
 assert.match(await page.getByRole('link',{name:'Kembali ke pagi',exact:true}).first().getAttribute('href'),/masterplan=1/);
 await page.getByRole('button',{name:'Langit',exact:true}).click();
 await page.waitForFunction(()=>{const s=(window.masterplanQAScenes??[]).find(s=>s.getObjectByName('Masterplan painted sky — night'));const p=s?.getObjectByName('Masterplan painted sky — night')?.position;const polar=Math.PI*.47,expected=[-49+20*Math.sin(polar),3+Math.hypot(20,24)*Math.cos(polar),-15+24*Math.sin(polar)];return p&&Math.hypot(p.x-expected[0],p.y-expected[1],p.z-expected[2])<.15},null,{timeout:30000});
 await page.screenshot({path:'artifacts/masterplan/night-sky.jpg'});
 assert.deepEqual(failures,[]);
 console.log('Masterplan real GLB loading, WebGL compilation, walk/run/jump, farming and save verified');
}catch(error){console.error('Masterplan browser failed:',error);throw error}finally{await browser?.close();server.close()}
