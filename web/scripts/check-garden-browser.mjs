// Exercise the shipped game with normal movement and touch controls, including
// WebGL shader compilation, relative Pages asset URLs, and a cold reload.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, stat, readFile, writeFile } from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const unifiedPreview=process.env.UNIFIED_TERRAIN_PREVIEW!=='0';
const gardenArtifacts=unifiedPreview?'artifacts/unified-terrain':'artifacts/garden';
const root = path.resolve('dist');
const prefix = '/Lembah-Asri/';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.glb':'model/gltf-binary'};
const server = createServer(async (req,res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (!pathname.startsWith(prefix)) { res.writeHead(404).end(); return; }
  const file = path.resolve(root, pathname.slice(prefix.length) || 'index.html');
  if (!file.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
  try {
    const {size} = await stat(file);
    res.writeHead(200, {'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream', 'Content-Length':size});
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
    args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
  });
  const page = await browser.newPage({ viewport:{width:960,height:640}, deviceScaleFactor:0.75, hasTouch:true, isMobile:true });
  page.setDefaultTimeout(60_000);
  const failures = [], art = new Set();
  page.on('pageerror', e => { failures.push(e.message); console.error(e.stack); });
  await page.addInitScript(() => {
    const events = new EventTarget();
    window.__THREE_DEVTOOLS__ = events;
    events.addEventListener('observe', ({ detail }) => {
      if (detail.isScene && detail.name !== 'Lembah Asri - World') {
        // Constructors emit before children have been attached.
        (window.testScenes ??= []).push(detail);
      }
    });
  });
  page.on('console', m => { if (/House GLB unavailable/.test(m.text())) console.error(m.text()); if (m.type() === 'error' && /Shader Error|VALIDATE_STATUS|Could not initialise WebGL|World export failed/i.test(m.text()) && !(unifiedPreview && /World export failed.*Ekspor atlas terrain preview belum tersedia/.test(m.text()))) { failures.push(m.text()); console.error(m.text()); } });
  page.on('response', res => { if (res.ok()) art.add(new URL(res.url()).pathname); });
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  const url = 'http://127.0.0.1:' + server.address().port + prefix + (unifiedPreview?'?masterplan=0&dev=1':'?masterplan=0&terrain=legacy&dev=1');
  await page.goto(url, {waitUntil:'domcontentloaded'});
  const ready = page.getByText('3D WORLD READY',{exact:true});
  const verifyHouse = async () => {
    const canvas=page.locator('.game-canvas');
    await page.waitForFunction(()=>['loaded','fallback'].includes(document.querySelector('.game-canvas')?.dataset.houseLoadState));
    assert.equal(await canvas.getAttribute('data-house-load-state'),'loaded',
      'Red Roof Cottage loader: '+await canvas.getAttribute('data-house-load-error'));
  };
  await ready.waitFor({timeout:150_000});
  await verifyHouse();
  const verifyUnifiedTerrain=async()=>{
    await page.waitForFunction(() => {
      const scenes=window.testScenes??[];
      const get=name=>scenes.map(scene=>scene.getObjectByName(name)).find(Boolean);
      const canvas=document.querySelector('.game-canvas');
      const ground=get('Unified home world terrain');
      const garden=get('Painted childhood courtyard');
      const spring=get('Continuous spring meadow — real grass geometry');
      const retired=[
        'World painted grass UV terrain','Childhood courtyard - earth clearing',
        'Worn central courtyard','House entrance footpath',
        'Path from the house gate to the village','Worn earth connection from yard to outside gate',
        'Seamless house footing soil-to-terrain transition'];
      const surfaces=[ground,garden,get('West bank sculpted meadow terrain'),
        get('East bank sculpted meadow terrain'),get('Soft west creek bank'),get('Soft east creek bank')];
      return canvas?.dataset.worldTerrain==='unified-ready' &&
        surfaces.every(m=>m?.visible&&m.material?.userData?.worldTerrainUV==='single-global-atlas' &&
          m.material.userData.worldReferenceLivePaint==='coordinate-painted-spring-v5-garden-earth') &&
        ground.geometry.getAttribute('uv').count===89*95 &&
        ground.material.map?.isDataTexture===true &&
        [2048,4096].includes(ground.material.map.image.width) &&
        ground.material.map.image.width===ground.material.map.image.height &&
        ground.material.userData.worldAtlasRevision==='world-albedo-v9-garden-earth' &&
        ground.material.userData.worldAtlasSource==='coordinate-mask' &&
        ground.userData.worldGroundCover?.courtyard?.count>0 &&
        ground.userData.worldGroundCover?.exterior?.count>0 &&
        spring?.userData?.springMeadow==='spring-meadow-real-blades-v1' &&
        spring.userData.instances>9000 && spring.children.length>=20 &&
        spring.children.some(m=>m.isInstancedMesh&&m.visible&&m.geometry.userData.blades>=5) &&
        garden.material.map?.source===ground.material.map.source &&
        surfaces.slice(2,4).every(m=>m.material.map?.source===ground.material.map.source) &&
        !!garden.geometry.getAttribute('gardenPaint') &&
        retired.every(name=>get(name)?.visible===false) &&
        !!get('Shallow stream west of childhood home');
    },null,{timeout:150_000});
    assert.ok(art.has(prefix+'textures/terrain/spring_meadow_ground.webp'),'coordinate meadow pigment loaded');
    assert.ok(art.has(prefix+'textures/terrain/garden_footway_33ae152.webp'),'coordinate earth pigment loaded');
    assert.ok(art.has(prefix+'textures/terrain/home_dirt_path_painterly.webp'));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.deepEqual(failures,[],'unified scene must compile and render without WebGL shader errors');
  };
  if(unifiedPreview){
    await verifyUnifiedTerrain();
  } else {
    // Validate that the actual production game loaded the approved single WebP
    // and applied its one WORLD X/Z grass mapping to BOTH sides of the fence.
    // This is stronger than a TS/unit stub: shader compilation errors are also
    // captured in the pageerror and console event listeners above.
    await page.waitForFunction(() => {
      const scenes=window.testScenes??[];
      const get=name=>scenes.map(scene=>scene.getObjectByName(name)).find(Boolean);
      const exterior=get('World painted grass UV terrain');
      const yard=get('Painted childhood courtyard');
      return exterior?.material?.userData?.unifiedHomeGrass===true &&
        yard?.material?.userData?.unifiedHomeGrass===true &&
        exterior.material.userData.unifiedHomeGrassWorldUV===8 &&
        yard.material.userData.unifiedHomeGrassWorldUV===8 &&
        exterior.material.map?.name?.includes('unified in/out grass');
    },null,{timeout:120_000});
    assert.ok(art.has(prefix+'textures/terrain/home_unified_meadow.webp'),
      'shared inside/outside home grass WebP must load in production browser');
    // The new path isn't just a staged UV attribute: the actual production
    // shader must have loaded its seamless WebP, bound it to all four walked
    // earth patches and revealed the feathered connector in the old 2m gap.
    await page.waitForFunction(() => {
      const canvas=document.querySelector('.game-canvas');
      const scenes=window.testScenes??[];
      const get=name=>scenes.map(scene=>scene.getObjectByName(name)).find(Boolean);
      const road=get('Path from the house gate to the village');
      const joint=get('Worn earth connection from yard to outside gate');
      const apron=get('House entrance footpath');
      const worn=get('Worn central courtyard');
      const paths=[road,joint,apron,worn];
      return canvas?.dataset.homeFootpathPaint==='ready' &&
        canvas?.dataset.homeFootpathCount==='4' &&
        paths.every(mesh=>mesh?.material?.userData?.homeFootpathPaint==='worn-dirt-olive-transition-v2' &&
          mesh.geometry?.getAttribute('pathUV')?.count===4 &&
          mesh.material?.alphaMap) &&
        joint?.visible===true && apron?.visible===true && worn?.visible===true &&
        road.material.opacity===.78 &&
        road.material.userData.homeFootpathTreadAxis==='y' &&
        apron.material.userData.homeFootpathTreadAxis==='x';
    },null,{timeout:120_000});
    assert.ok(art.has(prefix+'textures/terrain/home_dirt_path_painterly.webp'),
      'real seamless footpath WebP must load from the production Pages path');

  }
  // Check installed geometry, not merely the code or synthetic test output.
  await page.locator('.game-canvas[data-fence-revision="authored-shared-posts-v1"][data-fence-texture-revision="original-authored-glb"]').waitFor({timeout:120_000});
  await mkdir(gardenArtifacts,{recursive:true});
  await page.screenshot({path:gardenArtifacts+'/00-pagar-sambungan.jpg',type:'jpeg',quality:90});
  if(unifiedPreview){
    const atlasStats=await page.evaluate(()=>{
      const ground=window.testScenes?.map(s=>s.getObjectByName('Unified home world terrain')).find(Boolean);
      const {data,width,height}=ground.material.map.image;
      const at=(x,z)=>{
        const i=(Math.min(height-1,Math.max(0,Math.floor((z+48)/94*height)))*width+
          Math.min(width-1,Math.max(0,Math.floor((x+79)/88*width))))*4;
        return Array.from(data.slice(i,i+4));
      };
      const foliage=window.testScenes.map(s=>s.getObjectByName('Natural varied understory meadow')).find(Boolean);
      const vergeLeaves={insideGate:0,outsideGate:0,scenicRoad:0};
      for(let i=0;i<foliage.count;i++){
        const x=foliage.instanceMatrix.array[i*16+12], z=foliage.instanceMatrix.array[i*16+14];
        if(x>-24 && x<-16.8 && z>11 && z<15)vergeLeaves.insideGate++;
        if(x>-16.8 && x<-12 && z>11 && z<15)vergeLeaves.outsideGate++;
        if(x>0 && z>4 && z<19)vergeLeaves.scenicRoad++;
      }
      const plants=window.testScenes.map(s=>s.getObjectByName('Curated creek bank reeds and leafy clumps')).find(Boolean);
      const flowers=plants.getObjectByName('White wildflowers along the grassy creek');
      const vergeFlowerPatches=flowers.count-plants.userData.flowerInstances;
      return {width,height,road:at(-16.5,9),meadow:at(-12,15),vergeLeaves,vergeFlowerPatches,
        groundCover:ground.userData.worldGroundCover};
    });
    assert.ok(Object.values(atlasStats.vergeLeaves).every(n=>n>=3), 'visible leaf colonies inside and beyond gate');
    assert.ok(atlasStats.vergeFlowerPatches >= 60, 'wildflowers share the existing flower batch');
    assert.equal(atlasStats.road[3],255);
    assert.equal(atlasStats.meadow[3],255);
    assert.ok(atlasStats.road.slice(0,3).reduce((s,n)=>s+n,0)>30);
    assert.notDeepEqual(atlasStats.road,atlasStats.meadow,'road and meadow must be distinctly baked');
    assert.ok(atlasStats.meadow[1]>atlasStats.meadow[0]+8 && atlasStats.meadow[2]>65 &&
      atlasStats.road[0]>atlasStats.road[1]+28 && atlasStats.road[1]>atlasStats.road[2]+28,
      'green meadow and garden-footway brown must retain distinct pigments: '+JSON.stringify(atlasStats));
    assert.ok(atlasStats.road[0]>=165 && atlasStats.road[0]<=215 &&
      atlasStats.road[1]>=110 && atlasStats.road[1]<=164 && atlasStats.road[2]>=65 && atlasStats.road[2]<=112,
      'road must stay in the original garden footway palette, allowing canopy shade: '+JSON.stringify(atlasStats));
    assert.ok(Math.hypot(...atlasStats.road.slice(0,3).map((v,i)=>v-atlasStats.meadow[i]))>40,
      'visible chromatic contrast must survive without a pale beige wash');
    const waiting=page.waitForEvent('download',{timeout:150_000});
    await page.getByRole('button',{name:'Export Terrain Atlas PNG',exact:true}).click();
    const dl=await waiting;
    assert.equal(dl.suggestedFilename(),'Lembah-Asri-World-Albedo.png');
    const file=gardenArtifacts+'/Lembah-Asri-World-Albedo.png';
    await dl.saveAs(file);
    const png=await readFile(file);
    assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16),atlasStats.width);
    assert.equal(png.readUInt32BE(20),atlasStats.height);
    console.log('Verified actual baked world albedo PNG',atlasStats);
  }

  const modeChoice = page.getByRole('combobox',{name:'Mode kontrol'});
  const controlMode = () => page.locator('.game-shell').getAttribute('data-control-mode');
  assert.equal(await modeChoice.inputValue(),'auto','first visit uses automatic mode');
  assert.equal(await controlMode(),'tablet','touch device defaults to touch HUD');
  await modeChoice.selectOption('desktop');
  assert.equal(await controlMode(),'desktop','explicit desktop must override touch device');
  assert.equal(await page.locator('.mobile-joystick').evaluate(el=>getComputedStyle(el).display),'none');
  await modeChoice.selectOption('tablet');
  assert.equal(await controlMode(),'tablet','tablet mode must show touch HUD at desktop-width viewport');
  assert.notEqual(await page.locator('.mobile-joystick').evaluate(el=>getComputedStyle(el).display),'none');
  assert.notEqual(await page.locator('.mobile-run').evaluate(el=>getComputedStyle(el).display),'none');
  assert.notEqual(await page.locator('.mobile-jump').evaluate(el=>getComputedStyle(el).display),'none');
  await page.reload({waitUntil:'domcontentloaded'});
  await ready.waitFor({timeout:150_000});
  await verifyHouse();
  if(unifiedPreview)await verifyUnifiedTerrain();
  assert.equal(await modeChoice.inputValue(),'tablet','mode must persist across reload');
  assert.equal(await controlMode(),'tablet');
  await modeChoice.selectOption('auto');
  assert.equal(await controlMode(),'tablet','auto restores device-dependent behavior');
  // A native select retains keyboard focus after changing mode. Return focus
  // to gameplay just as a player would, before issuing movement keys.
  await page.locator('.game-canvas canvas').click({position:{x:400,y:300}});
  const hud = page.getByRole('region',{name:'Rawat kebun'});
  const toolStrip=page.getByRole('region',{name:'Peralatan aktif'});
  const actionButton=page.getByRole('button',{name:'Action',exact:true});
  await toolStrip.waitFor();
  // Inspect real CSS boxes at the gameplay viewport, not a mockup.
  const checkToolLayout=async()=>{
    const layout=await page.evaluate(()=>{
      const box=selector=>{
        const el=document.querySelector(selector),r=el.getBoundingClientRect();
        return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};
      };
      return {width:innerWidth,height:innerHeight,bar:box('.tool-strip'),action:box('.tool-action'),
        run:box('.mobile-run'),jump:box('.mobile-jump'),stick:box('.mobile-joystick'),
        nested:!!document.querySelector('.tool-strip .tool-action')};
    });
    const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
    assert.equal(layout.nested,false,'Action is separate from the tool belt');
    assert.ok(layout.height-layout.bar.bottom<=24,'tool belt hugs bottom edge: '+JSON.stringify(layout));
    assert.ok(layout.bar.top>=layout.height-85,'tool belt stays outside central camera view');
    assert.ok(layout.action.left>layout.width/2,'Action belongs in right thumb zone');
    assert.ok(Math.abs(layout.action.bottom-layout.jump.bottom)<3,'Action aligned with Jump');
    for(const a of ['bar','action','run','jump','stick'])for(const b of ['bar','action','run','jump','stick']){
      if(a!==b)assert.ok(!overlap(layout[a],layout[b]),'HUD overlap '+a+'/'+b+': '+JSON.stringify(layout));
    }
    console.log('Verified separated bottom HUD',layout);
  };
  await checkToolLayout();
  await page.setViewportSize({width:920,height:410});
  await checkToolLayout();
  await page.setViewportSize({width:390,height:844});
  await checkToolLayout();
  await page.setViewportSize({width:960,height:640});
  assert.equal(await toolStrip.getAttribute('data-equipped-tool'),'hoe');
  await page.keyboard.press('2');
  assert.equal(await toolStrip.getAttribute('data-equipped-tool'),'water','number keys only select a tool');
  await toolStrip.getByRole('button',{name:'Pilih Cangkul',exact:true}).tap();
  assert.equal(await toolStrip.getAttribute('data-equipped-tool'),'hoe');
  await page.locator('.game-canvas canvas').click({position:{x:400,y:300}});
  const hoeVisible=()=>page.evaluate(()=>{
    const actor=window.testScenes?.map(s=>s.getObjectByName('LembahAsri_PlayerRoot')).find(Boolean);
    return {swing:!!actor?.getObjectByName('Cangkul')?.visible,carry:!!actor?.getObjectByName('EquippedCangkul')?.visible};
  });
  const actionOnly=existsSync('src/world/characterSet/Idle.fbx');
  if(actionOnly)assert.deepEqual(await hoeVisible(),{swing:false,carry:false},'hoe stays hidden until Action');
  else await page.waitForFunction(()=>window.testScenes?.some(s=>s.getObjectByName('EquippedCangkul')?.visible));
  assert.equal((await hoeVisible()).swing,false,'equipping must not trigger a swing');
  if(unifiedPreview){
    const before=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('lembah-asri:home-garden:v1:')));
    await page.keyboard.press('f');
    await page.waitForFunction(()=>window.testScenes?.some(s=>s.getObjectByName('Cangkul')?.visible),{timeout:30_000});
    await page.waitForFunction(actionOnly=>window.testScenes?.some(s=>{const actor=s.getObjectByName('LembahAsri_PlayerRoot');return actor&&!actor.userData.hoeRecovering&&!actor.getObjectByName('Cangkul')?.visible&&!!actor.getObjectByName('EquippedCangkul')?.visible===!actionOnly}),actionOnly,{timeout:70_000});
    assert.deepEqual(await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('lembah-asri:home-garden:v1:'))),before,'practice swing away from a bed must not write a plot');
  }
  // Walk diagonally across the open courtyard from the normal spawn until a
  // place actually comes within reach (independent of software renderer FPS).
  const position = () => page.evaluate(() => {
    const player = window.testScenes?.map(scene => scene.getObjectByName('LembahAsri_PlayerRoot')).find(Boolean);
    return {feet:player?.position.toArray(), focus:document.activeElement?.tagName};
  });
  assert.equal((await position()).focus,'CANVAS');
  // Verify a REAL jump arc in the shipped WebGL/Rapier game, not just unit
  // logic or an available JUMP button. A cold-loading FBX may arrive later,
  // but the physics capsule must lift off and settle in the same spot.
  const jumpStart=(await position()).feet[1];
  const priorJump=await page.evaluate(()=>window.testScenes?.map(s=>s.getObjectByName('LembahAsri_PlayerRoot')).find(Boolean)?.userData.jumpPhysicsAudit?.sequence??0);
  await page.keyboard.down('Space');
  let jumpArc;
  try {
    jumpArc=await page.evaluate(({startY,priorJump})=>new Promise(resolve=>{
      const start=performance.now();
      let peak=startY, samples=0, lifted=false, landed=false;
      const next=()=>{
        const root=window.testScenes?.map(scene=>
          scene.getObjectByName('LembahAsri_PlayerRoot')).find(Boolean);
        const y=root?.position.y??startY;
        const elapsed=performance.now()-start;
        peak=Math.max(peak,y);
        samples++;
        if(y>startY+.40) lifted=true;
        // Rendering callbacks may miss entire groups of 60 Hz physics steps.
        // Require a new physical takeoff, measured apex and landing rather
        // than an arbitrary minimum count of observed render frames.
        const trace=root?.userData.jumpPhysicsAudit;
        const current=trace&&trace.sequence>priorJump?trace:null;
        if(lifted && current?.landed && Math.abs(y-startY)<.16) landed=true;
        if(landed || elapsed>45_000)
          resolve({peak,finalY:y,elapsed,samples,landed,physics:current});
        else requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
    }),{startY:jumpStart,priorJump});
  } finally {
    await page.keyboard.up('Space');
  }
  assert.ok(jumpArc.physics?.sequence>priorJump && jumpArc.physics.steps>=20 && jumpArc.physics.peakY>jumpArc.physics.takeoffY+.85 && jumpArc.peak>jumpStart+.40,
    'real Jump must reach its physical apex and lift the visible player: '+JSON.stringify(jumpArc));
  assert.ok(jumpArc.landed && jumpArc.physics?.landed && Math.abs(jumpArc.finalY-jumpStart)<.16,
    'Jump must physically land again: '+JSON.stringify(jumpArc));
  await page.keyboard.down('d');
  await page.keyboard.down('w');
  try {
    await hud.waitFor({timeout:150_000});
  } catch (error) {
    console.error('Failed garden approach', await position(), failures);
    throw error;
  } finally { await page.keyboard.up('w'); await page.keyboard.up('d'); }
  await page.mouse.move(460,315);
  await page.mouse.down();
  await page.mouse.move(557,315,{steps:6});
  await page.mouse.up();
  const button = name => hud.getByRole('button',{name,exact:true});
  await button('Cangkul').waitFor();
  const twoFrames = () => page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await twoFrames();
  await mkdir(gardenArtifacts,{recursive:true});
  await page.screenshot({path:gardenArtifacts+'/01-kebun-kosong.jpg',type:'jpeg',quality:87});
  // Observe the real rig and tool during the same farming action. Collect
  // before tapping so fast browsers cannot skip the windup/contact samples.
  await page.evaluate(()=>{
    window.hoeReview={samples:[],finished:false};
    // Sample actual skinned mesh edges near arm/hand influences. Compare
    // each action frame against the immediately preceding normal idle pose.
    let skinEdges;
    const sampleEdges=(actor)=>{
      if(!skinEdges){
        skinEdges=[];
        actor.traverse(mesh=>{
          if(!mesh.isSkinnedMesh)return;
          const g=mesh.geometry,index=g.index,weights=g.getAttribute('skinWeight'),indices=g.getAttribute('skinIndex');
          if(!weights||!indices)return;
          const p=g.getAttribute('position'),influenced=new Set(),torsoInfluenced=new Set();
          const names=mesh.skeleton.bones.map(b=>b.name);
          const armIndices=new Set(names.map((n,i)=>/mixamorig:?(Left|Right)(Shoulder|Arm|ForeArm|Hand)/.test(n)?i:-1).filter(i=>i>=0));
          const torsoIndices=new Set(names.map((n,i)=>/mixamorig:?(Spine[12]?|Hips|LeftShoulder|RightShoulder|LeftArm|RightArm)$/.test(n)?i:-1).filter(i=>i>=0));
          for(let i=0;i<p.count;i++){
            let torso=0;for(const get of ['getX','getY','getZ','getW'])if(torsoIndices.has(indices[get](i)))torso+=weights[get](i);
            if(torso>.35)torsoInfluenced.add(i);
            let w=0;for(const get of ['getX','getY','getZ','getW'])if(armIndices.has(indices[get](i)))w+=weights[get](i);
            if(w>.5)influenced.add(i);
          }
          const count=index?index.count:p.count;
          const visited=new Set();
          for(let i=0;i<count;i+=3){
            const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k);
            for(let k=0;k<3;k++){
              const a=ids[k],b=ids[(k+1)%3];
              const torso=torsoInfluenced.has(a)&&torsoInfluenced.has(b);
              if(!torso&&(!influenced.has(a)||!influenced.has(b)))continue;
              const key=Math.min(a,b)+':'+Math.max(a,b);
              if(visited.has(key))continue;visited.add(key);
              // Cap the sample evenly across triangles to keep browser cost bounded.
              if(visited.size%7!==0)continue;
              const v=mesh.position.clone(),w=mesh.position.clone();
              mesh.getVertexPosition(a,v);mesh.getVertexPosition(b,w);
              const length=v.distanceTo(w);
              if(length>1e-4)skinEdges.push({mesh,a,b,length,torso});
              if(skinEdges.length>=1800)break;
            }
            if(skinEdges.length>=1800)break;
          }
        });
      }
      const samples=skinEdges.map(({mesh,a,b,length,torso})=>{
        const v=mesh.position.clone(),w=mesh.position.clone();
        mesh.getVertexPosition(a,v);mesh.getVertexPosition(b,w);
        return {ratio:v.distanceTo(w)/length,torso};
      });
      const stats=ratios=>{
        ratios.sort((a,b)=>a-b);
        return {count:ratios.length,p05:ratios[Math.floor(ratios.length*.05)],p95:ratios[Math.floor(ratios.length*.95)],
          severe:ratios.filter(r=>r<.45||r>1.8).length,finite:ratios.every(Number.isFinite)};
      };
      return {...stats(samples.map(s=>s.ratio)),torso:stats(samples.filter(s=>s.torso).map(s=>s.ratio))};
    };
    const begin=performance.now();
    let started=false;
    const rigState=actor=>{const all=[],visible=[];actor?.traverse(o=>{if(o.isSkinnedMesh)all.push(o.uuid)});actor?.traverseVisible(o=>{if(o.isSkinnedMesh)visible.push(o.uuid)});return {all:all.sort(),visible:visible.sort()}};
    const tick=()=>{
      const actor=window.testScenes?.map(s=>s.getObjectByName('LembahAsri_PlayerRoot')).find(Boolean);
      const tool=actor?.getObjectByName('Cangkul');
      if(actor&&!started&&!tool?.visible){const baseline=sampleEdges(actor.getObjectByName('Original cangkul FBX skinned model')??actor);window.hoeReview.baselineReady=baseline.count>0;window.hoeReview.rigBefore=rigState(actor);}
      if(tool?.visible){
        started=true;
        const actionModel=actor.getObjectByName('Original cangkul FBX skinned model');
        const hands=['Left','Right'].map(side=>(actionModel??actor).getObjectByName('mixamorig'+side+'Hand')??(actionModel??actor).getObjectByName('mixamorig:'+side+'Hand'));
        const errors=hands.map((hand,i)=>{
          if(!hand)return null;
          const a=hand.position.clone(),b=hand.position.clone().set(0,tool.userData.hoeGrip[i],0);
          hand.getWorldPosition(a);tool.localToWorld(b);
          return a.distanceTo(b);
        });
        window.hoeReview.samples.push({propMotion:tool.userData.hoePropMotion,propKeys:tool.userData.hoePropKeyCount,combinedTracks:tool.userData.hoeCombinedTrackCount,bodyTracks:tool.userData.hoeAnimationTracks,carryVisible:!!actor.getObjectByName('EquippedCangkul')?.visible,rigIdentity:rigState(actor),handover:tool.userData.hoeTransitionWeight,source:tool.userData.hoeAnimationMode,prop:tool.userData.hoePropSource,transition:actionModel?!!actionModel.visible:null,drift:tool.userData.hoeGripDrift,phase:tool.userData.hoePhase,angle:tool.rotation.x,errors:tool.userData.hoePalmErrors??errors,primarySocket:tool.userData.hoePrimarySocketError,secondaryContact:tool.userData.hoeSecondaryContact,blade:tool.userData.hoeBlade,ground:tool.userData.hoeGround,clearance:tool.userData.hoeClearance,skin:sampleEdges(actor),weight:tool.userData.hoeWeight,bend:tool.userData.hoeBend,elapsed:tool.userData.hoeElapsed,body:tool.userData.hoeBody,rig:tool.userData.hoeRigDeltas,arms:tool.userData.hoeArmAudit,dust:actor.getObjectByName('HoeSoilCrumbs')?.visible});
      }
      if((started&&!tool?.visible&&!actor?.userData.hoeRecovering)||performance.now()-begin>60_000){
        window.hoeReview.finished=started&&!tool?.visible&&!actor?.userData.hoeRecovering;
        window.hoeReview.recovery=tool?.userData.hoeRecovery;
        window.hoeReview.audit=tool?.userData.hoeAudit;
        window.hoeReview.impact=tool?.userData.hoeImpactRecord;
        window.hoeReview.vfxContact=tool?.userData.hoeVfxContact;window.hoeReview.minSoilGap=tool?.userData.hoeVfxMinGap;
        const native=actor?.getObjectByName('Original cangkul FBX skinned model');
        const shared=actor?.getObjectByName('LembahAsri_Player');
        window.hoeReview.rigAfter=rigState(actor);
        window.hoeReview.native=native?{visible:native.visible,texture:native.userData.textureSource,height:native.userData.fittedHeight,duration:native.animations[0]?.duration}:actor?.userData.hoeRigMode==='shared'&&shared?{visible:shared.visible,texture:shared.userData.textureSource,height:shared.userData.fittedHeight,duration:shared.userData.animationDuration}:null;
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.waitForFunction(()=>window.hoeReview?.baselineReady,{timeout:30_000});
  await actionButton.tap();
  await page.waitForFunction(()=>window.hoeReview?.finished,{timeout:70_000});
  const hoeReview=await page.evaluate(()=>window.hoeReview);
  const expectedNative=existsSync('src/world/hoeAssets/cangkul.fbx')&&existsSync('src/world/hoeAssets/shaded.png');
  if(expectedNative){
    const {audit,impact,native,samples}=hoeReview;
    const newSet=existsSync('src/world/characterSet/Idle.fbx');
    assert.ok(native&&native.texture==='original-upload'&&native.visible===newSet,'character visibility must remain correct');
    if(newSet){
      assert.ok(hoeReview.rigBefore.all.length>0);
      assert.deepEqual(hoeReview.rigBefore.visible,hoeReview.rigBefore.all);
      assert.deepEqual(hoeReview.rigAfter,hoeReview.rigBefore,'same mesh after Hoeing');
      assert.ok(hoeReview.recovery?.finished&&Math.abs(hoeReview.recovery.elapsed-.42)<.001&&hoeReview.recovery.samples>0,'finish skeletal recovery before idle');
      for(const sample of samples){assert.deepEqual(sample.rigIdentity,hoeReview.rigBefore,'same visible mesh throughout Hoeing');assert.equal(sample.handover,1,'no visual fade');assert.equal(sample.propMotion,'baked-in-hoeing-clip');assert.ok(sample.propKeys>=360);assert.equal(sample.combinedTracks,sample.bodyTracks+2);assert.equal(sample.carryVisible,false);}
    }
    assert.ok(Math.abs(native.height-1.68)<.0001&&(newSet?Math.abs(native.duration-1.5)<.05:native.duration>2.7));
    assert.ok(audit?.mode===(newSet?'shared-rig-direct':'native-mesh-native-rig')&&audit.finished&&audit.samples>=(newSet?80:150),'native simulation must cover entire authored clip');
    for(const phase of ['windup','strike','contact','recover'])assert.ok(audit.phases.includes(phase),'simulation must reach '+phase);
    assert.ok(audit.maxPalmError<(newSet ? .005 : .002)&&audit.maxGripDrift<.001,'both native palms stay on shaft with locked primary grip');
    assert.ok(samples.some(s=>newSet?s.source==='shared-rig-direct':s.source==='native-mesh-native-rig'&&s.transition),'authored Hoeing actually rendered');
    assert.ok(samples.every(s=>s.skin?.count>0&&s.skin.finite),'native skinned mesh edge samples must remain finite');
    assert.ok(impact&&impact.errors.every(e=>Number.isFinite(e)&&e<(newSet ? .005 : .002))&&impact.gripDrift<.001,'persisted substep impact must be measurable');
    assert.ok(impact.time>0&&impact.time<native.duration);
    if(impact.mode==='contact'){
      assert.ok(impact.horizontal<=.32+1e-6&&(Math.abs(impact.gap)<=.065+1e-6||(impact.previousGap>0&&impact.gap<=0)),'native contact must satisfy real blade crossing');
    }else{
      assert.equal(impact.mode,'timed-fallback');
      assert.ok(impact.horizontal>.32||Math.abs(impact.gap)>.065,'fallback is not physical contact');
    }
    console.log('Legacy/unified native hoe impact audit',JSON.stringify({audit,impact,native,vfxContact:hoeReview.vfxContact,minSoilGap:hoeReview.minSoilGap,skin:samples.map(s=>({phase:s.phase,skin:s.skin}))}));
  }else{
    assert.ok(hoeReview.samples.some(s=>s.phase==='windup'),'real hoe windup is visible');
    assert.ok(hoeReview.samples.some(s=>s.phase==='strike'||s.phase==='contact'),'real hoe strikes soil');
    assert.ok(hoeReview.samples.some(s=>s.phase==='pull'||s.phase==='recover'),'real hoe recovers');
    assert.ok(hoeReview.samples.every(s=>s.errors.every(e=>typeof e==='number'&&Number.isFinite(e))),'both actual rig hands participate');
    console.log('Real hoe animation samples',JSON.stringify(hoeReview.samples));
    const contact=hoeReview.samples.filter(s=>s.phase==='contact');
    if(hoeReview.impact?.mode==='procedural')contact.push(hoeReview.impact);
    assert.ok(contact.length>0&&contact.every(s=>s.bend>=.6),'controlled body bend at contact');
    // Judge actual palms, not wrist pivots. Never accept a detached primary
    // grip at any stage, including entry/recovery.
    assert.ok(hoeReview.samples.every(s=>s.primarySocket<.002),'primary palm socket must stay attached throughout');
    assert.ok(contact.every(s=>s.errors[0]<.09),'secondary palm must remain within 9 cm at soil contact');
    assert.ok(contact.every(s=>Math.abs(s.blade[1]-s.ground-.018)<.13),'actual blade must reach soil');
    assert.ok(hoeReview.samples.some(s=>s.secondaryContact),'secondary hand must achieve a real grip in at least one working phase');
    assert.ok(hoeReview.samples.every(s=>s.skin?.count>0&&s.skin.finite&&s.skin.p05>.45&&s.skin.p95<1.8&&s.skin.torso?.count>0&&s.skin.torso.finite&&s.skin.torso.p05>.50&&s.skin.torso.p95<1.65&&s.skin.torso.severe/s.skin.torso.count<.06),
      'actual skinned arm/hand edge strain outside safe envelope: '+JSON.stringify(hoeReview.samples.map(s=>({phase:s.phase,skin:s.skin}))));
    console.log('Hand-led tool diagnostics',JSON.stringify(hoeReview.samples.map(s=>({phase:s.phase,blade:s.blade,errors:s.errors,skin:s.skin,clearance:s.clearance}))));
    const raised=hoeReview.samples.filter(s=>s.clearance?.windup>.8&&s.weight>.99);
    assert.ok(raised.length>0&&raised.every(s=>s.clearance.headShaft>.055),'raised shaft clears the head joint');
    assert.ok(raised.some(s=>s.clearance.bladeSide>.10),'blade lifts on the anatomical right side');
    // Test actual bone rotations, not just the pose-channel numbers.
    const moved=(name)=>hoeReview.samples.some(s=>(s.rig?.['mixamorig'+name]??0)>.025);
    for(const name of ['Hips','Spine','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','Neck','Head']){
      assert.ok(moved(name),'full-body hoe must animate '+name);
    }
    assert.ok(contact.some(s=>s.body?.shift>.07),'weight transfers forward at contact');
    const arms=hoeReview.samples.filter(s=>s.weight>.99).flatMap(s=>s.arms??[]);
    assert.ok(arms.length>=4,'anatomical solver must report both real arms');
    assert.ok(arms.every(a=>a.finite&&a.flex>=0&&a.flex<=2.63&&a.wristDelta<=.001&&a.upperDelta<=1.20&&a.foreDelta<=1.22),
      'elbow and wrist must stay inside anatomical envelope: '+JSON.stringify(arms));
    for(const side of [-1,1]){
      const samples=arms.filter(a=>a.side===side);
      assert.ok(samples.length>0);
      for(const key of ['upperLength','foreLength']){
        const lengths=samples.map(a=>a[key]);
        assert.ok(Math.max(...lengths)-Math.min(...lengths)<.002,'bone length must not change during IK');
      }
    }
  }
  await button('Siram').tap();
  await hud.getByText('Tanah gembur dan basah').waitFor();
  if(existsSync('src/world/characterSet/Watering.json')){
    await page.waitForFunction(()=>window.testScenes?.some(s=>s.getObjectByName('LembahAsri_PlayerRoot')?.userData.wateringActive===true),null,{timeout:30000});
    await page.waitForFunction(()=>window.testScenes?.some(s=>s.getObjectByName('LembahAsri_PlayerRoot')?.userData.wateringActive===false),null,{timeout:150000});
  }
  await button('Tanam sawi').tap();
  await hud.getByText('Benih sawi sudah disiram').waitFor();
  await twoFrames();
  await page.screenshot({path:gardenArtifacts+'/02-benih-disiram.jpg',type:'jpeg',quality:87});
  const readSeeds = () => page.evaluate(()=>Object.entries(localStorage)
    .filter(([key])=>key.startsWith('lembah-asri:home-garden:v1:')).map(([key,v])=>[key,JSON.parse(v)]));
  const snapshot = await readSeeds();
  assert.equal(snapshot.length,1);
  assert.ok(snapshot[0][1].tilled && snapshot[0][1].plantedAt && snapshot[0][1].wateredAt);
  // Finish the cycle on the selected bed. Only the crop clock advances.
  await page.clock.setFixedTime(new Date(Math.max(snapshot[0][1].plantedAt, snapshot[0][1].wateredAt) + 121_000));
  await button('Panen').tap();
  const harvested = await readSeeds();
  assert.equal(harvested.length,1);
  assert.equal(harvested[0][0],snapshot[0][0]);
  assert.equal(harvested[0][1].harvests,1);
  assert.equal(harvested[0][1].plantedAt,0);
  await page.reload({waitUntil:'domcontentloaded'});
  await ready.waitFor({timeout:150_000});
  await verifyHouse();
  assert.deepEqual(await readSeeds(),harvested);
  assert.ok(art.has(prefix+'textures/terrain/home_garden_rows.webp'),'the deployed garden painting was fetched');
  if(unifiedPreview){
    await verifyUnifiedTerrain();
    // Both export buttons must remain available in the default scene.
    assert.equal(await page.getByRole('button',{name:'Export World JSON',exact:true}).count(),1);
    await page.evaluate(()=>new Promise(resolve=>
      requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    await page.screenshot({path:gardenArtifacts+'/03-reload-preview.jpg',type:'jpeg',quality:90,timeout:120_000});
  }
  {
    // Exercise the real download button on a fully loaded production world.
    // Retain the same native Scene JSON so it can be opened in Three.js Editor.
    await mkdir('artifacts/world',{recursive:true});
    const downloadPromise=page.waitForEvent('download',{timeout:150_000});
    const exportFailure=page.getByText(/^Export gagal:/).waitFor({timeout:150_000})
      .then(async()=>{throw new Error(await page.getByText(/^Export gagal:/).textContent());});
    const result=Promise.race([downloadPromise,exportFailure]);
    // Register the rejection handler before clicking to avoid unhandled errors
    // if the export fails while Playwright is still completing the input action.
    void result.catch(()=>{});
    await page.getByRole('button',{name:'Export World JSON',exact:true}).click();
    const download=await result.catch(async error=>{
      const notice=await page.locator('.perf-reading[role="status"]').textContent({timeout:3000}).catch(()=>'(no export status)');
      throw new Error('World JSON download failed: '+notice+'; '+error.message);
    });
    assert.equal(download.suggestedFilename(),'Lembah-Asri-World.json');
    const worldPath='artifacts/world/Lembah-Asri-World.json';
    await download.saveAs(worldPath);
    const exported=JSON.parse(await readFile(worldPath,'utf8'));
    assert.equal(exported.object.type,'Scene');
    assert.equal(exported.metadata.type,'Object');
    const names=new Set();
    let exportedHouse;
    const walk=o=>{
      names.add(o.name);
      if(o.name==='Rumah utama - Red Roof Cottage') exportedHouse=o;
      for(const child of o.children??[])walk(child);
    };
    walk(exported.object);
    for(const name of [unifiedPreview?'Unified home world terrain':'World painted grass UV terrain',
      'Rumah utama - Red Roof Cottage',
      'Home scene - layered local grove',
      'Shallow stream west of childhood home']){
      assert.ok(names.has(name),'missing exported world object: '+name);
    }
    assert.equal(exportedHouse?.userData?.sourceFile,'rumah_utama_red_roof.glb');
    assert.equal(exportedHouse?.userData?.uvPreserved,true);
    assert.equal(exportedHouse?.userData?.painterlyShader,true);
    assert.equal(exportedHouse?.userData?.houseCollision,'mesh-stairs-v1');
    assert.ok(exportedHouse.userData.houseCollisionTriangles>0);
    assert.ok(art.has(prefix+'models/environment/rumah_utama_red_roof.glb'),'the replacement GLB was fetched');
    assert.ok(!names.has('Rumah Masa Kecil - fallback geometry') || (()=>{
      let visibleFallback=false;
      const visit=o=>{if(o.name==='Rumah Masa Kecil - fallback geometry' && o.visible!==false) visibleFallback=true;for(const child of o.children??[])visit(child);};
      visit(exported.object);return !visibleFallback;
    })(),'fallback house must not remain visible');
    // The actual exported runtime scene must not contain the off-area village.
    for (const name of ['Balai Desa walls', 'Pendopo floor', 'Pasar Desa walls',
      'Puskesmas walls', 'Village plaza handpainted UV surface', 'Village bamboo footbridge',
      'Warung approach - walkable UV path', 'Island horizon - north sea, east village, south forest, west mountain',
      'Childhood home north - painted rice fields and volcano', 'Rolling meadow outside playable ground']) {
      assert.ok(!names.has(name), 'unexpected off-area world object: '+name);
    }
    assert.ok(exported.geometries.length>10 && exported.materials.length>10);
    assert.ok(exported.images.length>5);
    if(unifiedPreview){
      const ground=exported.materials.find(m=>m.userData?.worldTerrainSurface==='ground');
      assert.ok(ground?.map,'default terrain has a portable baked map');
      const map=exported.textures.find(t=>t.uuid===ground.map);
      const image=exported.images.find(i=>i.uuid===map?.image);
      assert.ok(typeof image?.url==='string' && image.url.startsWith('data:image/png'),
        'default world JSON embeds the actual atlas as PNG');
    }
    for(const image of exported.images){
      assert.ok(typeof image.url==='string' ? image.url.startsWith('data:') :
        image.url && (Array.isArray(image.url.data) || Array.isArray(image.url)),
        'texture source must be embedded, not a remote or blob URL');
    }
  }
  if (unifiedPreview) {
    // Exercise the actual binary Blender download, not a mocked converter.
    const pending = page.waitForEvent('download',{timeout:180_000});
    const error = page.getByText(/^Export gagal:/).waitFor({timeout:180_000})
      .then(async()=>{throw new Error(await page.getByText(/^Export gagal:/).textContent());});
    const result = Promise.race([pending,error]); void result.catch(()=>{});
    await page.getByRole('button',{name:'Export World GLB — Blender',exact:true}).click();
    const download = await result;
    assert.equal(download.suggestedFilename(),'Lembah-Asri-World.glb');
    const glbPath='artifacts/world/Lembah-Asri-World.glb';
    await download.saveAs(glbPath);
    const glb=await readFile(glbPath);
    assert.equal(glb.readUInt32LE(0),0x46546c67);
    assert.equal(glb.readUInt32LE(4),2);
    assert.equal(glb.readUInt32LE(8),glb.length);
    assert.equal(glb.readUInt32LE(16),0x4e4f534a);
    const document=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
    const names=new Set(document.nodes.map(n=>n.name));
    for(const name of ['Unified home world terrain','Rumah utama - Red Roof Cottage',
      'Continuous spring meadow — real grass geometry','Home scene - layered local grove',
      'Shallow stream west of childhood home']) assert.ok(names.has(name),'missing GLB node: '+name);
    assert.ok(document.extensionsUsed.includes('EXT_mesh_gpu_instancing'));
    const chunks=document.nodes.filter(n=>n.name?.startsWith('Spring meadow geometry chunk'));
    const grassCount=chunks.reduce((n,c)=>n+document.accessors[c.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION].count,0);
    assert.ok(grassCount>9000,'GLB must export all grass chunks, not only current camera LOD');
    assert.ok(document.images.length>5 && document.images.every(i=>Number.isInteger(i.bufferView)));
    const ground=document.nodes.find(n=>n.name==='Unified home world terrain');
    const primitive=document.meshes[ground.mesh].primitives[0];
    assert.ok(Number.isInteger(primitive.attributes.TEXCOORD_0));
    assert.ok(Number.isInteger(document.materials[primitive.material].pbrMetallicRoughness.baseColorTexture.index));
  }
  // New character assets are emitted by Vite with content-hashed filenames.
  // Check successful browser requests AND compare the deployed bytes against
  // the reconstructed originals; do not merely accept old public URLs.
  const uploadedSet=existsSync('src/world/characterSet/Idle.fbx');
  if(uploadedSet){
    for(const file of ['Idle.fbx','Hoeing.fbx','albedo.jpg','IdleCycle.json','Walking.json','Running.json','Jump.json']){
      const ext=path.extname(file),stem=path.basename(file,ext);
      const loaded=[...art].filter(p=>p.startsWith(prefix+'assets/'+stem+'-')&&p.endsWith(ext));
      assert.ok(loaded.length>0,'missing uploaded character asset '+file);
      const original=await readFile(path.join('src/world/characterSet',file));
      const emitted=await Promise.all(loaded.map(p=>readFile(path.join(root,p.slice(prefix.length)))));
      assert.ok(emitted.some(b=>b.equals(original)),'loaded asset differs from uploaded set '+file);
    }
    assert.ok(![...art].some(p=>p.startsWith(prefix+'models/character/')),'must not fetch legacy character assets with new set');
  }
  for (const clip of ['Walking','Running','Jump']) {
    if(!uploadedSet)assert.ok(art.has(prefix + 'models/character/clips/' + clip + '.json'), 'missing clip ' + clip);
    assert.ok(![...art].some(p=>p===prefix+'models/character/'+clip+'.fbx'||(p.startsWith(prefix+'assets/'+clip+'-')&&p.endsWith('.fbx'))), 'downloaded duplicate mesh ' + clip);
  }
  if(unifiedPreview){
    // The farming test uses page.clock.setFixedTime to harvest crops. Use a
    // fresh browser context with a real clock and no previous input/action
    // state for physics and scenic review.
    const reviewPage=await browser.newPage({viewport:{width:960,height:640},
      deviceScaleFactor:0.75,hasTouch:true,isMobile:true});
    reviewPage.setDefaultTimeout(60_000);
    reviewPage.on('pageerror',e=>{failures.push(e.message);console.error(e.stack);});
    reviewPage.on('console',m=>{
      if(m.type()==='error'&&/Shader Error|VALIDATE_STATUS|Could not initialise WebGL/i.test(m.text()))
        failures.push(m.text());
    });
    await reviewPage.route('https://fonts.googleapis.com/**',route=>route.abort());
    // Close the old WebGL context so it cannot compete for CPU/GPU or input.
    await page.close();
    await reviewPage.goto('http://127.0.0.1:'+server.address().port+prefix+
      '?view=sungai',{waitUntil:'domcontentloaded'});
    await reviewPage.locator('.game-shell[data-game-ready="true"]').waitFor({timeout:150_000});
    assert.equal(await reviewPage.getByRole('region',{name:'Developer Mode'}).count(),0,'normal player HUD must hide developer tools');
    const hudFrame=await reviewPage.locator('.calendar-hud').evaluate(el=>getComputedStyle(el).borderImageSource);
    assert.match(hudFrame,/(?:panel-compact[^/]*\.webp|data:image\/webp;base64,)/,'player HUD must use the painted WebP frame');
    const frameURL=hudFrame.match(/url\(["']?(.*?)["']?\)/)?.[1];
    assert.ok(frameURL);
    const imageReady=await reviewPage.evaluate(async url=>{const image=new Image();image.src=url;await image.decode();return image.naturalWidth>0;},frameURL);
    assert.ok(imageReady,'painted WebP frame must decode');

    assert.equal(await reviewPage.getByRole('button',{name:'Export World GLB — Blender',exact:true}).count(),0);
    await reviewPage.getByRole('button',{name:'Pengaturan',exact:true}).click();
    await reviewPage.getByRole('button',{name:/Developer Mode/}).click();
    assert.equal(await reviewPage.getByRole('button',{name:'Export World GLB — Blender',exact:true}).count(),1,'developer tools remain accessible');
    await reviewPage.getByRole('button',{name:/Developer Mode/}).click();
    await reviewPage.getByRole('button',{name:'Pengaturan',exact:true}).click();
    assert.equal(await reviewPage.getByRole('button',{name:'Export World GLB — Blender',exact:true}).count(),0);
    await reviewPage.locator('.game-canvas[data-world-terrain="unified-ready"]').waitFor({timeout:150_000});
    // Existing first shot and farming screenshots only view the house/bed.
    // Capture the SAME landmark camera angles that previously revealed the
    // tree, outer fence, ochre hills and road discontinuity on iPhone.
    const inspector=await reviewPage.evaluate(()=>{
      const root=document.getElementById('root');
      const key=Object.keys(root??{}).find(k=>k.startsWith('__reactContainer'));
      if(!key)return 'no-react-root';
      const holder=root[key],start=holder.stateNode?.current??holder;
      const stack=[start],seen=new Set();
      while(stack.length){
        const fiber=stack.pop();
        if(!fiber||seen.has(fiber))continue;
        seen.add(fiber);
        for(let hook=fiber.memoizedState;hook&&typeof hook==='object'&&
          'memoizedState' in hook;hook=hook.next){
          const value=hook.memoizedState?.current;
          if(value?.scene?.isScene&&value?.player?.setTranslation&&value?.camera?.isCamera&&
            value.running===true&&value.renderer?.domElement?.isConnected&&value.playerMesh){
            window.__terrainArtReview=value;return 'game-found';
          }
        }
        if(fiber.sibling)stack.push(fiber.sibling);
        if(fiber.child)stack.push(fiber.child);
      }
      return 'game-ref-unavailable';
    });
    assert.equal(inspector,'game-found','cannot capture actual preview landmarks');
    // Repeat the established creek collision harness on the actual unified
    // preview, rather than relying on the legacy/default creek test.
    await reviewPage.waitForFunction(()=>{
      const scene=window.__terrainArtReview.scene;
      return scene.getObjectByName('West wooden bridge walkway')?.userData.userBridgeLoaded===true &&
        scene.getObjectByName('Rumah Masa Kecil / Playable House Garden')?.userData.paintedCreekLoaded;
    },null,{timeout:120000});
    const creek=await reviewPage.evaluate(()=>{
      const scene=window.__terrainArtReview.scene;
      const ground=scene.getObjectByName('Unified home world terrain');
      const water=scene.getObjectByName('Shallow stream west of childhood home');
      const banks=['West bank sculpted meadow terrain','East bank sculpted meadow terrain']
        .map(name=>scene.getObjectByName(name));
      return {
        shared:banks.every(b=>b?.material?.map?.source===ground.material.map.source),
        waterStyle:water?.material?.userData?.clearWaterStyle,
        transparent:water?.material?.transparent,
        submerged:scene.getObjectByName('Curated original UV textured rock placements')?.userData.fullySubmergedRocks
      };
    });
    assert.equal(creek.shared,true,'both creek shoulders must sample the global atlas');
    assert.equal(creek.waterStyle,'clear-turquoise-painterly-stage3-v1');
    assert.equal(creek.transparent,true);
    assert.equal(creek.submerged,4);
    const motion=await reviewPage.evaluate(async()=>{
      const game=window.__terrainArtReview;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const initialLast=game.last,initialWater=game.creekElapsedSeconds;
      for(let i=0;i<3;i++)await frame();
      if(!game.running||game.exportingScene||!(game.last>initialLast)||
        !(game.creekElapsedSeconds>initialWater))
        throw new Error('Live game loop inactive before collision QA: '+JSON.stringify({
          running:game.running,exporting:game.exportingScene,last:game.last,initialLast,
          water:game.creekElapsedSeconds,initialWater,clock:performance.now()}));
      async function run(x,z,direction,frames,jump=false){
        game.setTouchMove(0,0);game.setTouchRun(false);
        game.player.setTranslation({x,y:.86,z},true);
        game.player.setLinvel({x:0,y:0,z:0},true);
        game.currentPhysicsPosition.set(x,.86,z);game.previousPhysicsPosition.copy(game.currentPhysicsPosition);
        game.yaw=0;
        for(let i=0;i<15;i++)await frame();
        const initial=game.player.translation();
        const initialTick=game.last;
        game.setTouchRun(true);game.setTouchMove(direction,0);
        if(jump)game.triggerJump();
        for(let i=0;i<frames;i++)await frame();
        const end=game.player.translation();
        if(!(game.last>initialTick)||Math.abs(end.x-initial.x)<.25)
          throw new Error('Controller did not advance toward creek: '+JSON.stringify({
            start:initial,end,running:game.running,hoeActive:game.hoe?.active,
            input:game.touchMove,last:game.last,initialTick}));
        game.setTouchMove(0,0);game.setTouchRun(false);
        const p=game.player.translation();return {x:p.x,y:p.y,z:p.z};
      }
      // Visual QA above already exercised the real renderer and captured all
      // requested views. Software WebGL in CI can take seconds per frame; for
      // input-only verification suppress drawing, not the game loop, Rapier
      // steps, input processing, animations or runtime movement guard.
      const render=game.renderer.render;
      game.renderer.render=()=>{};
      try {
        const west=await run(-50,0,1,120,true);
        const east=await run(-41.6,0,-1,120);
        const bridge=await run(-49.4,8.6,1,180);
        return {west,east,bridge};
      } finally {
        game.setTouchMove(0,0);game.setTouchRun(false);
        game.renderer.render=render;
      }
    });
    assert.ok(motion.west.x<-47.1,'live mobile run+jump cannot enter west bank: '+JSON.stringify(motion));
    assert.ok(motion.east.x>-43.7,'live mobile run cannot enter east bank: '+JSON.stringify(motion));
    assert.ok(motion.bridge.x>-42.8,'live controller must still cross the real bridge: '+JSON.stringify(motion));
    console.log('Live bridge-only creek collision verified',JSON.stringify(motion));

    // Physics tests above use a live controller. For static art captures,
    // freeze only this disposable QA scene and place the spectator camera.
    const cameraShot=async(position,focus,name)=>{
      const result=await reviewPage.evaluate(({position,focus})=>{
        const game=window.__terrainArtReview;
        if(game.running){
          game.running=false;
          cancelAnimationFrame(game.frame);
        }
        game.camera.position.set(...position);
        game.cameraFocus.set(...focus);
        game.camera.lookAt(game.cameraFocus);
        // render+readback in ONE synchronous browser turn; default WebGL
        // framebuffer has preserveDrawingBuffer=false after frame swap.
        game.renderer.render(game.scene,game.camera);
        const gl=game.renderer.getContext();
        const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
        const pixels=new Uint8Array(width*height*4);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=height;
        const ctx=canvas.getContext('2d');
        if(!ctx)throw new Error('Canvas unavailable for WebGL screenshot');
        const image=ctx.createImageData(width,height),stride=width*4;
        for(let y=0;y<height;y++)
          image.data.set(pixels.subarray(y*stride,(y+1)*stride),(height-1-y)*stride);
        ctx.putImageData(image,0,0);
        const png=canvas.toDataURL('image/png').split(',')[1];
        let min=255,max=0,sum=0,samples=0;
        const first=Array.from(pixels.subarray(0,4));
        for(let i=0;i<pixels.length;i+=68){
          const value=(pixels[i]+pixels[i+1]+pixels[i+2])/3;
          min=Math.min(min,value);max=Math.max(max,value);sum+=value;samples++;
        }
        canvas.width=canvas.height=0;
        return {png,width,height,min,max,average:sum/samples,first,
          calls:game.renderer.info.render.calls,
          camera:game.camera.position.toArray(),focus:game.cameraFocus.toArray()};
      },{position,focus});
      const summary={name,min:result.min,max:result.max,mean:result.average,
        first:result.first,calls:result.calls,camera:result.camera,focus:result.focus};
      console.log('Unified world GPU camera QA',JSON.stringify(summary));
      assert.ok(result.width>=500&&result.height>=300,'landmark render dimensions');
      assert.ok(result.calls>0 && result.max-result.min>=30 && result.average<245,
        'camera shot must contain actual 3D terrain, not blank sky: '+JSON.stringify(summary));
      await writeFile(gardenArtifacts+'/'+name+'.png',Buffer.from(result.png,'base64'));
    };
    await cameraShot([-24.5,7.0,16.5],[-19.5,2.0,10.8],'04-big-tree-roots-yard');
    await cameraShot([-27,7.0,12.5],[-15.0,1.8,9.0],'05-gate-continuous-path');
    await cameraShot([-24,8.0,20.0],[-10.0,3.0,15.0],'06-hillside-olive-world');
    await cameraShot([-39.5,6.5,13.5],[-45.4,.1,8.6],'07-unified-creek-bridge');
    await cameraShot([-50.5,7,3],[-45.5,.2,9],'08-unified-creek-opposite-bank');
    await cameraShot([-35.7,6.5,12.1],[-35,1.0,6.5],'09-unified-house-ground');
    await cameraShot([-21.2,2.9,13.6],[-12,1,7.5],'10-gate-from-shade-tree');
    await cameraShot([-19,1.7,13.2],[-10,.18,15],'12-real-blade-silhouette');
    // Distant oblique view catches the regular 8m grass bands missed up close.
    await cameraShot([-54,19,31],[-11,0,15],'11-distance-meadow-repeat-check');
    assert.deepEqual(failures,[],'visual landmarks must not trigger WebGL errors');
    await reviewPage.close();
  }
  assert.deepEqual(failures,[]);
  console.log('Touch actions, soil, saved seed and WebGL garden verified from the production build.');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
