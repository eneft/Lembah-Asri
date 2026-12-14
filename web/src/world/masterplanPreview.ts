import {createBanks,chunkBankVegetation} from './masterplanBanks.ts';
import {loadPlainRockPaint} from './masterplanRockPaint.ts';
import {studioInstance,type StudioSlot} from './masterplanStudioSlots.ts';
import {getPublishedRelease,applyReleasedObjects,preparePublishedStudioModels,readReleaseClip} from './studioReleaseClient.ts';
import type {PlayerClips} from './studioPlayerClips.ts';
import {addMasterplanRocks} from './masterplanRocks.ts';
import {CONTROL_MODE_KEY,parseControlPreference,resolveControlMode,type ControlPreference} from '../ui/controlMode.ts';
import {previousWorldURL} from './worldRoute.ts';
import {createMasterplanTerrain,TERRAIN_UV_REVISION} from './masterplanTerrain.ts';
import {exportMasterplan} from './masterplanExport.ts';
import {followJumpCameraHeight} from './characterAnimation.ts';
import * as THREE from 'three';
import {createStudioContourLayer} from './studioContourLayer.ts';
import {createStudioTerrainLayer} from './studioTerrainLayer.ts';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PLAN,PLAN_WALK,DEFAULT_BRIDGE,bridgePlacementProblem,RIVER,FENCE_RUNS,TREES,planHeight,riverAt,earthWeight,grassZone,riverLevel } from './masterplanLayout.ts';
import { gardenProfile } from './gardenLayout.ts';
import {GardenSurface} from './gardenSurface.ts';
import {HomeFarm,type FarmHUD} from './homeFarm.ts';
import {ChapterFarm} from './chapterFarm.ts';
import {chapterMode} from './homeChapter.ts';
import {masterplanStation,MASTERPLAN_STATIONS} from './masterplanChapter.ts';
import {farmKeys,farmLabels,type FarmAction} from './farmPlots.ts';
import type {PlayerClipSlot} from './studioPlayerClips.ts';
import {FARM_OFFSET,legacyFarmPosition,masterplanPlots,masterplanFarmHeight} from './masterplanFarm.ts';
import {resolveSkyMood,skyMoodURL} from './masterplanSky.ts';
import {createMasterplanDaylight,MASTERPLAN_LIGHT} from './masterplanDaylight.ts';
import {createMasterplanMeadow,groundSampler} from './masterplanMeadow.ts';
import {loadImportedBanana} from './bananaImportedAsset.ts';
import {createBridgeApproachMaterial} from './masterplanBridgeFinish.ts';
import {loadPaintedTreeSource} from './treeAsset.ts';
import {thickenFrontTreeCanopy,renderFrontTreeFromBelow,FRONT_TREE_SINK,FRONT_TREE_FILE} from './frontTreeCanopy.ts';
import {loadImportedTree03,placeImportedTree03,TREE_03_TEXTURE_STATUS} from './importedTree03.ts';
import {transferCourtyardBark} from './masterplanBarkTransfer.ts';
import {IMPORTED_TREE_03,validImportedTree,importedTreeRadius,type ImportedTreePlacement} from './importedTreeLayout.ts';
import {masterplanTreeKind,MASTERPLAN_BANANAS} from './masterplanMeadowLayout.ts';
import { applyHandPaintedMaterials } from './handPaintedMaterials.ts';
import { createHousePainterlyMaterial } from './housePainterlyMaterial.ts';
import {createMasterplanWalk} from './masterplanWalk.ts';
import {createMasterplanCat,createStudioCat} from './masterplanCat.ts';
import {masterplanRampGeometry} from './masterplanStructurePhysics.ts';

const MODELS='./models/environment/';
const TEX='./textures/terrain/';
const basic=(color:string)=>new THREE.MeshBasicMaterial({color,toneMapped:false});
export async function mountMasterplan(root:HTMLElement,autoPlay=false){
 const studioMode=new URLSearchParams(location.search).get('studio')==='1';
 const releaseRead=location.origin==='https://eneft.github.io'?getPublishedRelease():Promise.resolve(undefined);
 const editorSlots:StudioSlot[]=[];
 const mood=resolveSkyMood(location.search),night=mood==='night';
 root.replaceChildren();
 const host=document.createElement('div');host.className='game-shell masterplan-shell';host.style.cssText='position:fixed;inset:0;background:#b5d8df;overflow:hidden';
 root.append(host);
 const banner=document.createElement('div');
 banner.style.cssText='position:absolute;z-index:2;top:12px;left:12px;max-width:min(92vw,640px);padding:12px 16px;background:#fff0d5;color:#513f2b;border:1px solid #b99a68;border-radius:8px;font:14px system-ui;box-shadow:0 3px 15px #0002';
 banner.textContent='Lembah Asri — Masterplan 3D | Memuat aset asli…';host.append(banner);
 if(studioMode)banner.classList.add('studio-loading-banner');
 const scene=new THREE.Scene();scene.background=new THREE.Color('#a6d4e8');scene.fog=new THREE.Fog('#a6d4e8',95,180);
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=THREE.SRGBColorSpace;const canvasHost=document.createElement('div');canvasHost.className='game-canvas';canvasHost.append(renderer.domElement);host.append(canvasHost);
 const camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,240);
 if(studioMode){camera.name='Studio editing camera';camera.userData.masterplanRuntimeOnly=true;scene.add(camera);}
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.47;controls.minDistance=12;controls.maxDistance=170;
 const views={cat:[-32.3,2.5,11.3,-35.5,.40,8],shore:[-42,2.8,23,-30,1,24.5],beds:[-11,8,10,-17,0,2],river:[-42,7,31,-34,0,24],overview:[28,65,83,-25,0,-10],front:[-21,13,32,-31,1,-7],back:[-26,16,-39,-29,0,-23],top:[-20,140,-9,-20,0,-10],sky:[-29,3,9,-49,3,-15]} as const;
 function setView(key:keyof typeof views){const v=views[key];camera.position.set(v[0],v[1],v[2]);controls.target.set(v[3],v[4],v[5]);controls.update()}
 setView(new URLSearchParams(location.search).get('camera')==='cat'?'cat':new URLSearchParams(location.search).get('camera')==='shore'?'shore':new URLSearchParams(location.search).get('camera')==='beds'?'beds':new URLSearchParams(location.search).get('camera')==='river'?'river':'overview');
 const buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
 const status=document.createElement('div');status.textContent='Memuat terrain dan GLB…';banner.replaceChildren(status,buttons);
 for(const [k,label] of [['overview','Keseluruhan'],['beds','Bedengan'],['river','Sungai'],['shore','Tepian'],['front','Depan'],['back','Lahan belakang'],['top','Tampak atas'],['sky','Langit']] as const){const b=document.createElement('button');b.textContent=label;b.style.cssText='padding:6px 9px;border:1px solid #b99a68;background:#fff8e8;color:#513f2b;border-radius:5px;cursor:pointer';b.dataset.cameraPreset=k;b.onclick=()=>setView(k);buttons.append(b)}
 const storyLink=document.createElement('a');storyLink.href=autoPlay?(chapterMode()?'?':'?bab=pulang'):'?masterplan=1'+(chapterMode()?'':'&bab=pulang');storyLink.textContent=chapterMode()?'Mode bebas':'Bab Pulang';storyLink.style.cssText='padding:6px;color:#513f2b';buttons.append(storyLink);
 const link=document.createElement('a');link.href=previousWorldURL(storyModeQuery());link.textContent='Game sebelumnya';link.style.cssText='padding:6px;color:#513f2b';buttons.append(link);
 const moodLink=document.createElement('a');moodLink.href=skyMoodURL(location.search,night?'morning':'night');moodLink.textContent=night?'Kembali ke pagi':'Preview malam';moodLink.style.cssText='padding:6px;color:#513f2b';buttons.append(moodLink);
 if(!studioMode){const duplicate=document.createElement('a');duplicate.href='?scene=duplicate';duplicate.textContent='Duplicate Scene';duplicate.style.cssText='padding:6px;color:#513f2b';buttons.append(duplicate);}
 function storyModeQuery(){const q=new URLSearchParams(location.search);q.delete('masterplan');return q.toString()}
 const textureLoader=new THREE.TextureLoader();
 async function tile(name:string){const t=await textureLoader.loadAsync(TEX+name);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
 const [grass,earth,garden]=await Promise.all([tile('spring_meadow_ground.webp'),tile('spring_earth_ground.webp?v=33ae152'),tile('home_garden_rows.webp')]);
 const {minX,maxX,minZ,maxZ}=PLAN.bounds,w=maxX-minX,d=maxZ-minZ;
 const g=new THREE.PlaneGeometry(w,d,w*2,d*2);g.rotateX(-Math.PI/2);g.translate((minX+maxX)/2,0,(minZ+maxZ)/2);
 const p=g.attributes.position,weights=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,planHeight(x,z));weights[i]=earthWeight(x,z)}
 g.setAttribute('earthWeight',new THREE.BufferAttribute(weights,1));g.computeVertexNormals();
 const release=await releaseRead;
 const published=release&&release.version!=='base'?release:undefined;
 const terrainPaint=studioMode||published?.data.terrain||published?.data.riverPaint?createStudioTerrainLayer(PLAN.bounds,published?.data.terrain,published?.data.riverPaint):undefined;
 const ground=createMasterplanTerrain(renderer,g,grass,earth,terrainPaint);scene.add(ground);
 const contour=studioMode||published?.data.contour?createStudioContourLayer(g):undefined;
 const surface=(x:number,z:number)=>planHeight(x,z)+(contour?.deltaAt(x,z)??0);
 const sampleGround=groundSampler(g);
 // Sink only the visual trunk base into the real triangulated slope. Keep X/Z and colliders unchanged.
 const treeRoot=(x:number,z:number,r:number)=>Math.min(sampleGround(x,z),sampleGround(x-r,z),sampleGround(x+r,z),sampleGround(x,z-r),sampleGround(x,z+r))-.025;
 host.dataset.terrainUv=TERRAIN_UV_REVISION;host.dataset.terrainAtlas=String(ground.material.map!.image.width);
 // One continuous water ribbon, both banks use exactly the terrain distance field.
 const wp:number[]=[],wi:number[]=[],flowUV:number[]=[];
 let distance=0;
 // Use the same dense station spacing and interpolated normals as the sculpted banks.
 // Extend under the full bank so its continuous geometry, not the ribbon edge, sets the shoreline.
 for(let i=1;i<RIVER.length;i++){
  const a=RIVER[i-1],b=RIVER[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),count=Math.ceil(len/.14);
  const prev=RIVER[Math.max(0,i-2)],next=RIVER[Math.min(RIVER.length-1,i+1)];
  for(let j=0;j<=count;j++){
   if(i>1&&j===0)continue;
   const t=j/count,x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
   const dx=(b[0]-prev[0])*(1-t)+(next[0]-a[0])*t,dz=(b[1]-prev[1])*(1-t)+(next[1]-a[1])*t,norm=Math.hypot(dx,dz),r=riverAt(x,z);
   const k=wp.length/3;
   for(const side of [-1,1]){
    const span=side*(r.half+1.52);
    wp.push(x-dz/norm*span,r.water,z+dx/norm*span);
    flowUV.push(side,distance+t*len);
   }
   if(k)wi.push(k-2,k-1,k,k-1,k+1,k);
  }
  distance+=len;
 }
 const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));wg.setIndex(wi);wg.computeVertexNormals();
 wg.setAttribute('uv',new THREE.Float32BufferAttribute(flowUV,2));
 const [riverPaint,bed,foam]=await Promise.all([tile('creek_water_painterly_illustrated.webp'),tile('creek_cobbles.webp'),tile('creek_foam_painterly_restored_v2.png')]);
 riverPaint.wrapS=THREE.ClampToEdgeWrapping;
 const water=new THREE.Mesh(wg,new THREE.ShaderMaterial({
  side:THREE.DoubleSide,transparent:true,depthWrite:false,
  uniforms:{time:{value:0},paint:{value:riverPaint},bed:{value:bed},foam:{value:foam}},
  vertexShader:`varying vec2 course;
   void main(){course=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform float time;
   uniform sampler2D paint,bed,foam;
   varying vec2 course;
   void main(){
    float x=course.x,s=course.y;
    float drift=s-time*.35;
    float ripple=sin(drift*4.+x*6.+sin(s*1.8-time));
    float edge=smoothstep(.37,.83,abs(x)+.03*ripple);
    vec2 uvWater=vec2(.5+.55*x+.012*ripple,drift*.13+.012*sin(7.*x+s-time));
    vec3 art=texture2D(paint,uvWater).rgb;
    vec3 gravel=texture2D(bed,vec2(x*1.6,s*.29)+.005*ripple).rgb;
    vec3 pool=mix(vec3(.025,.135,.155),art,.42);
    vec3 shallows=mix(vec3(.13,.36,.32),gravel*vec3(.57,.82,.75),.34);
    vec3 c=mix(pool,shallows,edge);
    float patches=smoothstep(.22,.92,sin(1.47*s+3.*x)+.34*sin(s*3.1));
    vec2 foamUV=fract(vec2(x*.95,drift*.21));
    vec2 fade=smoothstep(vec2(.02),vec2(.15),min(foamUV,1.-foamUV));
    float froth=texture2D(foam,foamUV).a*fade.x*fade.y;
    c=mix(c,vec3(.8,.96,.91),froth*patches*edge*.62);
    // Short broken glints follow the current instead of spanning the channel.
    float glint=sin(x*48.+sin(drift*3.1)*2.+s*.7);
    float broken=smoothstep(.78,.99,glint)*smoothstep(.64,.99,sin(drift*8.+x*11.));
    c+=vec3(.10,.14,.14)*broken*patches*(1.-edge);
    gl_FragColor=vec4(c,mix(.80,.58,edge));
    #include <colorspace_fragment>
   }`
 }));water.name='Continuous upstream downstream water';scene.add(water);
 // Existing four-row garden artwork and relief, not an added backyard farm.
 const gardenG=new THREE.PlaneGeometry(PLAN.garden.width,PLAN.garden.depth,64,64);gardenG.rotateX(-Math.PI/2);
 const gp=gardenG.attributes.position,uv=gardenG.attributes.uv,paint=new Float32Array(gp.count*3),border=new Float32Array(gp.count*4);
 for(let i=0;i<gp.count;i++){const x=gp.getX(i)+PLAN.garden.x,z=gp.getZ(i)+PLAN.garden.z;const profile=gardenProfile(uv.getX(i),1-uv.getY(i));gp.setXYZ(i,x,planHeight(x,z)+profile.height+FARM_OFFSET.y,z);paint.set([uv.getX(i),uv.getY(i),1],i*3);
  // Feather from the actual rounded ridges, keeping the strips between rows solid.
  const fray=.065*Math.sin(6*x+4*z)+.045*Math.sin(12*z-9*x);
  const opacity=profile.coverage*(1-THREE.MathUtils.smoothstep(profile.margin+fray,.26,.82));
  border.set([1,1,1,opacity],i*4);
 }
 gardenG.setAttribute('color',new THREE.BufferAttribute(border,4));
 gardenG.setAttribute('gardenPaint',new THREE.BufferAttribute(paint,3));gardenG.computeVertexNormals();
 const gardenMaterial=new THREE.MeshBasicMaterial({map:garden,toneMapped:false,vertexColors:true,transparent:true,alphaTest:.012});
 const farmSurface=new GardenSurface();farmSurface.bind(gardenMaterial,'y');await farmSurface.loadArt();
 farmSurface.crops.position.set(FARM_OFFSET.x,FARM_OFFSET.y,FARM_OFFSET.z);scene.add(farmSurface.crops);
 const storyMode=chapterMode();
 const farm=storyMode?new ChapterFarm(farmSurface,'masterplan',!studioMode):new HomeFarm(farmSurface,!studioMode);
 const gm=new THREE.Mesh(gardenG,gardenMaterial);gm.name='Existing front garden rows';scene.add(gm);
 // Stable full-world geometry, with authored root masks and geometry-only LOD.
 const editable=studioMode||!!published?.data.contour||!!(published&&Object.keys(published.data.objects).length);
 if(published)host.dataset.releaseVersion=published.version;
 const [bank,bankPlants,bankStones]=createBanks({soil:await tile('creek_bank_painted_20261123.webp'),grass,gravel:bed,rockPaint:await loadPlainRockPaint()},terrainPaint);
 const bankVegetation=chunkBankVegetation(bankPlants as THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>);
 scene.add(bank,...bankVegetation.meshes,bankStones);bankPlants.geometry.dispose();
 if(editable&&bankStones instanceof THREE.InstancedMesh){
  const matrix=new THREE.Matrix4();
  for(let i=0;i<bankStones.count;i++){
   bankStones.getMatrixAt(i,matrix);
   if(Math.hypot(...matrix.elements.slice(0,3))<.20)continue;
   editorSlots.push(studioInstance(bankStones,i,{id:'shore:'+matrix.elements[12].toFixed(5)+':'+matrix.elements[14].toFixed(5),label:'Batu tebing '+(i+1),group:'Batu',height:Math.hypot(...matrix.elements.slice(4,7))*2}));
  }
 }
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
 const importedBanana=await loadImportedBanana(loader).catch(error=>{console.warn('Imported banana unavailable; retaining existing model',error);return undefined});
 const meadow=createMasterplanMeadow(g,ground.material.map as THREE.CanvasTexture,bank.geometry,importedBanana,terrainPaint,contour);scene.add(meadow.group);
 if(editable){
  const bananas=meadow.group.getObjectByName('Existing painted banana clumps');
  if(bananas instanceof THREE.InstancedMesh)MASTERPLAN_BANANAS.forEach((p,i)=>{
   editorSlots.push(studioInstance(bananas,i,{id:'banana:'+i,label:'Rumpun pisang '+(i+1),group:'Pohon & tanaman',height:2.5*p.scale,
    footprint:{halfX:.36*p.scale,halfY:.7*p.scale,halfZ:.34*p.scale},trunk:true}));
  });
 }
 host.dataset.bananaSource=importedBanana?'source-glb':'procedural';
 async function model(file:string,house=false){const {scene:s}=await loader.loadAsync(MODELS+file);
  if(house)s.traverse(o=>{if(o instanceof THREE.Mesh){const convert=(m:THREE.Material)=>m instanceof THREE.MeshStandardMaterial||m instanceof THREE.MeshBasicMaterial?createHousePainterlyMaterial(m):m;o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material)}});
  else applyHandPaintedMaterials(s,4);return s;
 }
 function place(source:THREE.Group,name:string,x:number,z:number,maxWidth:number,maxDepth:number,maxHeight:number,yaw=0){
  const child=source.clone(true);child.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(child),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const s=Math.min(maxWidth/size.x,maxDepth/size.z,maxHeight/size.y);
  child.scale.setScalar(s);child.position.set(-center.x*s,-box.min.y*s,-center.z*s);
  const anchor=new THREE.Group();anchor.name=name;anchor.position.set(x,planHeight(x,z),z);anchor.rotation.y=yaw;anchor.add(child);scene.add(anchor);return anchor;
 }
 const loaded=await Promise.allSettled([
 model('rumah_utama_red_roof.glb',true),model('sumur_pekarangan.glb'),model('garden_tool_shed_optimized.glb',true),
 model('pohon_pekarangan.glb'),model('pagar_bambu_asri.glb'),loader.loadAsync(MODELS+'bridge_user_reference_wood_v2.glb').then(r=>r.scene),loadPaintedTreeSource('shade'),loadPaintedTreeSource('orchard'),loadImportedTree03(),model(FRONT_TREE_FILE)
 ]);
 const missing:string[]=[];const names=['rumah','sumur','gudang','pohon','pagar','jembatan','pohon rindang','pohon buah'];
 const asset=(i:number)=>{const a=loaded[i];if(a.status==='fulfilled')return a.value;missing.push(names[i]);console.error(a.reason);return undefined};
 const h=asset(0);const houseAnchor=h?place(h,'Rumah utama existing',PLAN.house.x,PLAN.house.z,12,12,7.3125):undefined;
 const well=asset(1);const wellAnchor=well?place(well,'Sumur existing',PLAN.well.x,PLAN.well.z,3,3,3.3,-1.24):undefined;
 const shed=asset(2);const shedAnchor=shed?place(shed,'Gudang existing',PLAN.shed.x,PLAN.shed.z,4.5,3.5,2.65):undefined;
 const tree=asset(3),shade=asset(6),orchard=asset(7);
 // The approved imported 912 tree supplies the bark only, before any courtyard clones are placed.
 const barkReference=loaded[8];
 if(tree&&barkReference.status==='fulfilled'){
  try{host.dataset.courtyardBark=String(transferCourtyardBark(tree,barkReference.value));}
  catch(error){console.warn('Courtyard bark transfer failed; retaining original bark',error);host.dataset.courtyardBark='original';}
 }
 const treeSources={courtyard:tree,shade,orchard};
  const frontTreeResult=loaded[9];
  const frontTree=frontTreeResult.status==='fulfilled'?frontTreeResult.value:undefined;
  host.dataset.frontTree=frontTree?'source-glb':'fallback';
  if(!frontTree){missing.push('pohon depan rumah');console.warn('Front courtyard tree unavailable; retaining original',frontTreeResult.status==='rejected'?frontTreeResult.reason:'');}
 TREES.forEach(([x,z,h],i)=>{
  const kind=masterplanTreeKind(i),isFront=i===1&&!!frontTree,source=isFront?frontTree:treeSources[kind];
  if(!source)return;
  const anchor=place(source,'Existing tropical tree '+kind+' '+i,x,z,h*1.1,h*1.1,h,i*2.399);
  anchor.position.y=treeRoot(x,z,isFront?1.1:h*.075)-(isFront?FRONT_TREE_SINK:0);
  anchor.userData.masterplanTreeKind=kind;
  if(editable){const r=i===1?1.1:h*.075;editorSlots.push({id:i===1?'front-tree':'tree:'+i,label:i===1?'Pohon depan rumah':'Pohon '+(i+1),group:'Pohon & tanaman',anchor,height:i===1?6.5:h,footprint:{halfX:r,halfY:1,halfZ:r},trunk:true});}
  if(isFront){
   renderFrontTreeFromBelow(anchor);
   anchor.userData.frontCourtyardTree=true;
   anchor.userData.frontTreeSink=FRONT_TREE_SINK;
   const count=thickenFrontTreeCanopy(anchor.children[0]);
   host.dataset.frontTreeLeafTriangles=String(count);
   host.dataset.frontTreeSink=String(FRONT_TREE_SINK);
  }
 });
 host.dataset.treeKinds=String(new Set(TREES.map((_,i)=>masterplanTreeKind(i))).size);
 const importedPlacements:ImportedTreePlacement[]=[];
 const imported=loaded[8];
 if(imported.status==='fulfilled'){
  for(const [i,p] of IMPORTED_TREE_03.entries())if(validImportedTree(p)){const anchor=placeImportedTree03(imported.value,p,i);anchor.position.y=treeRoot(p.x,p.z,p.height*.065);scene.add(anchor);importedPlacements.push(p);if(editable){const r=importedTreeRadius(p.height);editorSlots.push({id:'imported-tree:'+i,label:'Pohon impor '+(i+1),group:'Pohon & tanaman',anchor,height:p.height,footprint:{halfX:r,halfY:1,halfZ:r},trunk:true});}}
 }else console.warn('Optional tree 03 could not load',imported.reason);
 host.dataset.importedTrees=String(importedPlacements.length);
 host.dataset.importedTreeMaterial=importedPlacements.length?TREE_03_TEXTURE_STATUS:'unavailable';
 const fence=asset(4);if(fence){const fb=new THREE.Box3().setFromObject(fence),fs=fb.getSize(new THREE.Vector3()),s=1.45/fs.y,module=fs.x*s*.86;
  FENCE_RUNS.forEach((run,k)=>{
   for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),count=Math.max(1,Math.ceil(len/module));
    for(let j=0;j<count;j++){
     const t=(j+.5)/count,anchor=place(fence,'Existing bamboo fence',a[0]+t*dx,a[1]+t*dz,fs.x*s,fs.z*s,1.45,-Math.atan2(dz,dx));
     if(editable)editorSlots.push({id:'fence:'+k+':'+i+':'+j,label:'Segmen pagar '+(k+1)+'.'+i+'.'+(j+1),group:'Pagar bambu',anchor,height:1.45,footprint:{halfX:len/count/2,halfY:.725,halfZ:.19}});
    }
   }
  });
 }
 const bridge=asset(5);if(bridge){bridge.traverse(o=>{if(o instanceof THREE.Mesh){const paint=(m:THREE.Material)=>m instanceof THREE.MeshStandardMaterial&&m.emissiveMap?new THREE.MeshBasicMaterial({map:m.emissiveMap,toneMapped:false,side:m.side}):m;o.material=Array.isArray(o.material)?o.material.map(paint):paint(o.material)}});
  const bounds=new THREE.Box3().setFromObject(bridge),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const sx=PLAN.bridge.width/size.x,sz=PLAN.bridge.length/size.z;bridge.scale.set(sx,1.4,sz);bridge.position.set(PLAN.bridge.x-center.x*sx,.323-.42*1.4,PLAN.bridge.z-center.z*sz);bridge.name='Existing bridge — new sole village crossing';scene.add(bridge)}
 // Placeholder marker, not a claimed existing Indonesian saung asset.
 if(storyMode){
  for(const station of Object.values(MASTERPLAN_STATIONS)){
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d')!;
   ctx.fillStyle='#fff0d5';ctx.fillRect(0,0,512,96);ctx.fillStyle='#513f2b';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(station.label,256,48,490);
   const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
   const sign=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:true,depthWrite:false,toneMapped:false}));sign.scale.set(3.1,.58,1);sign.position.set(station.x,planHeight(station.x,station.z)+2.15,station.z);sign.name='Chapter station '+station.label;scene.add(sign);
  }
 }
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,2,8),basic('#806044'));pole.position.set(PLAN.hill.x,planHeight(PLAN.hill.x,PLAN.hill.z)+1,PLAN.hill.z);pole.name='Saung reserved point — placeholder';scene.add(pole);
 // Actual bridge deck collision shares these ramps; render only the two approaches.
 const ramp=masterplanRampGeometry();
 const approach=ramp.clone();const ix=approach.index!.array;approach.setIndex([...Array.from(ix.slice(0,6)),...Array.from(ix.slice(12,18))]);
 const woodMaterial=bridge?createBridgeApproachMaterial(renderer,bridge,approach,ground.material.map as THREE.CanvasTexture):basic('#956d48');
 const wood=new THREE.Mesh(approach,woodMaterial);wood.name='Bridge approach ramps';scene.add(wood);
 const rockSolids=await addMasterplanRocks(scene,editable?editorSlots:undefined);
 const daylight=createMasterplanDaylight(scene,renderer,[ground,gm,wood],matchMedia('(pointer: coarse)').matches,mood);
 host.dataset.skyMood=mood;
 if(night){water.material.uniforms.visualNight={value:1};water.material.fragmentShader='uniform float visualNight;\n'+water.material.fragmentShader.replace('gl_FragColor=vec4(c,mix(.80,.58,edge));','gl_FragColor=vec4(c*mix(vec3(1.),vec3(.18,.28,.46),visualNight),mix(.80,.58,edge));');water.material.needsUpdate=true;}
 for(const o of scene.children){if(/^(Rumah utama existing|Sumur existing|Gudang existing|Existing tropical tree|Imported tree 03|Existing bamboo fence|River boulders|Meadow stones|Existing bridge)/.test(o.name))daylight.markCaster(o)}
 const bananaBatch=meadow.group.getObjectByName('Existing painted banana clumps');if(importedBanana&&bananaBatch)daylight.markCaster(bananaBatch);
 const cloudReady=await daylight.loadClouds();host.dataset.clouds=cloudReady?'ready':'fallback';host.dataset.lighting=MASTERPLAN_LIGHT;
 host.dataset.masterplan=missing.length?'partial':'ready';host.dataset.grassRoots=String(meadow.roots);host.dataset.meadowRevision=meadow.group.userData.revision;
 let walking=false,touchRun=false,cameraY=0,exporting=false,developerMode=new URLSearchParams(location.search).get('dev')==='1',showFPS=false,perfSeconds=0,perfFrames=0;let walk:Awaited<ReturnType<typeof createMasterplanWalk>>|undefined;
 const walkButton=document.createElement('button');walkButton.textContent='Memuat karakter…';walkButton.disabled=true;buttons.append(walkButton);
 const studioExit=studioMode?document.createElement('button'):undefined;
 if(studioExit){studioExit.hidden=true;studioExit.textContent='Kembali ke Studio';studioExit.style.cssText='position:absolute;z-index:11;bottom:10px;left:50%;transform:translateX(-50%);padding:10px;background:#fff8e8;border:1px solid #b99a68;border-radius:6px;color:#332416';host.append(studioExit);studioExit.onclick=()=>walkButton.click()}
 const keys=new Set<string>();const keymap:Record<string,string>={w:'w',arrowup:'w',a:'a',arrowleft:'a',s:'s',arrowdown:'s',d:'d',arrowright:'d'};
 let touchX=0,touchY=0,preference:ControlPreference='auto';
 try{preference=parseControlPreference(localStorage.getItem(CONTROL_MODE_KEY))}catch{}
 const coarse=matchMedia('(pointer: coarse)'),compact=matchMedia('(max-width: 700px)');
 const pad=document.createElement('div');pad.className='mobile-joystick';pad.setAttribute('aria-label','Joystick untuk bergerak');
 const ring=document.createElement('div');ring.className='joystick-ring';pad.append(ring);
 for(const [direction,arrow] of [['up','▲'],['down','▼'],['left','◀'],['right','▶']]){const s=document.createElement('span');s.className='joystick-direction '+direction;s.textContent=arrow;ring.append(s)}
 const thumb=document.createElement('div');thumb.className='joystick-thumb';ring.append(thumb);host.append(pad);
 function releaseStick(){touchX=touchY=0;thumb.style.transform='translate(-50%,-50%)'}
 function stick(e:PointerEvent){const bounds=pad.getBoundingClientRect(),r=bounds.width*.34,dx=e.clientX-bounds.left-bounds.width/2,dy=e.clientY-bounds.top-bounds.height/2,div=Math.max(r,Math.hypot(dx,dy));touchX=dx/div;touchY=dy/div;thumb.style.transform='translate(calc(-50% + '+touchX*34+'px),calc(-50% + '+touchY*34+'px))'}
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);stick(e)};pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))stick(e)};pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=releaseStick;
 const journal=document.createElement('div');journal.className='player-journal';host.append(journal);
 const journalButton=document.createElement('button');journalButton.className='journal-toggle';journalButton.setAttribute('aria-expanded','false');
 journalButton.innerHTML='<span><small>CATATAN PERJALANAN</small><b>'+ (storyMode?'Pulang ke Rumah':'Rumah Masa Kecil')+'</b></span>⌄';journal.append(journalButton);
 const journalBody=document.createElement('section');journalBody.className='journal-content';journalBody.hidden=true;journal.append(journalBody);
 const chapterGoal=document.createElement('p');chapterGoal.textContent='Jelajahi rumah masa kecil dan dekati bedengan.';journalBody.append(chapterGoal);
 const modeLink=document.createElement('a');modeLink.href=storyMode?'?':'?bab=pulang';modeLink.textContent=storyMode?'Kembali ke eksplorasi bebas':'Mulai Bab Pulang';journalBody.append(modeLink);
 journalButton.onclick=()=>{journalBody.hidden=!journalBody.hidden;journalButton.setAttribute('aria-expanded',String(!journalBody.hidden))};
 const chapterPanel=document.createElement('aside');chapterPanel.className='player-status';host.append(chapterPanel);
 const calendar=document.createElement('div');calendar.className='calendar-hud';calendar.innerHTML='<span aria-hidden="true" style="font-size:27px;color:#d49b4b">'+(night?'☾':'☀')+'</span>';
 const day=document.createElement('div');day.innerHTML='<small>Musim Kemarau</small><strong>'+(night?'Malam':'Pagi')+'</strong>';calendar.append(day);
 const settings=document.createElement('button');settings.className='hud-settings';settings.setAttribute('aria-label','Pengaturan');settings.setAttribute('aria-expanded','false');settings.textContent='⚙';calendar.append(settings);chapterPanel.append(calendar);
 const chapterStats=document.createElement('div');chapterStats.className='chapter-supplies';chapterPanel.append(chapterStats);
 const settingsPanel=document.createElement('section');settingsPanel.className='settings-panel';settingsPanel.hidden=true;chapterPanel.append(settingsPanel);
 settings.onclick=()=>{settingsPanel.hidden=!settingsPanel.hidden;settings.setAttribute('aria-expanded',String(!settingsPanel.hidden))};
 const modePicker=document.createElement('div');modePicker.className='control-mode-picker';modePicker.innerHTML='<label for="masterplan-control">Kontrol</label><select id="masterplan-control" aria-label="Mode kontrol"><option value="auto">Otomatis</option><option value="desktop">Desktop</option><option value="tablet">Tablet</option></select>';settingsPanel.append(modePicker);
 const modeSelect=modePicker.querySelector('select')!;modeSelect.value=preference;
 const cameraDistances={far:9.5,near:6.2,close:3.8} as const;
 type CameraPreset=keyof typeof cameraDistances;
 let cameraPreset:CameraPreset='near',cameraDistance=cameraDistances.near as number;
 try{const saved=localStorage.getItem('lembah-asri-camera');if(saved==='far'||saved==='near'||saved==='close')cameraPreset=saved}catch{}
 const cameraPicker=document.createElement('div');cameraPicker.className='control-mode-picker';
 cameraPicker.innerHTML='<label for="masterplan-camera">Kamera</label><select id="masterplan-camera" aria-label="Jarak kamera"><option value="far">Jauh</option><option value="near">Dekat</option><option value="close">Sangat dekat</option></select>';
 settingsPanel.append(cameraPicker);
 const cameraSelect=cameraPicker.querySelector('select')!;cameraSelect.value=cameraPreset;
 cameraSelect.onchange=()=>{const value=cameraSelect.value;if(value==='far'||value==='near'||value==='close'){cameraPreset=value;try{localStorage.setItem('lembah-asri-camera',value)}catch{}}};
 const cameraOffset=new THREE.Vector3();
 function constrainGameplayCamera(dt:number){
  cameraDistance=THREE.MathUtils.damp(cameraDistance,cameraDistances[cameraPreset],8,dt);
  controls.target.x=THREE.MathUtils.clamp(controls.target.x,minX+.1,maxX-.1);
  controls.target.z=THREE.MathUtils.clamp(controls.target.z,minZ+.1,maxZ-.1);
  cameraOffset.copy(camera.position).sub(controls.target);
  if(cameraOffset.lengthSq()<1e-8)cameraOffset.set(5,4,7);
  cameraOffset.normalize();
  let limit=cameraDistance;
  if(cameraOffset.x>1e-6)limit=Math.min(limit,(maxX-.05-controls.target.x)/cameraOffset.x);
  if(cameraOffset.x< -1e-6)limit=Math.min(limit,(minX+.05-controls.target.x)/cameraOffset.x);
  if(cameraOffset.z>1e-6)limit=Math.min(limit,(maxZ-.05-controls.target.z)/cameraOffset.z);
  if(cameraOffset.z< -1e-6)limit=Math.min(limit,(minZ+.05-controls.target.z)/cameraOffset.z);
  camera.position.copy(controls.target).addScaledVector(cameraOffset,Math.max(.05,limit));
  camera.lookAt(controls.target);
  host.dataset.cameraPreset=cameraPreset;host.dataset.cameraDistance=camera.position.distanceTo(controls.target).toFixed(2);
 }
 const duplicateLink=document.createElement('a');duplicateLink.href='?scene=duplicate';duplicateLink.textContent='Duplicate Scene';settingsPanel.append(duplicateLink);
 const oldLink=document.createElement('a');oldLink.href=previousWorldURL(storyModeQuery());oldLink.textContent='Game sebelumnya';settingsPanel.append(oldLink);
 const skyLink=moodLink.cloneNode(true) as HTMLAnchorElement;skyLink.removeAttribute('style');settingsPanel.append(skyLink);
 const overviewButton=document.createElement('button');overviewButton.textContent='Lihat masterplan';overviewButton.onclick=()=>walkButton.click();settingsPanel.append(overviewButton);
 const devToggle=document.createElement('button');devToggle.className='dev-mode-toggle';devToggle.textContent='Developer Mode';devToggle.setAttribute('aria-pressed',String(developerMode));settingsPanel.append(devToggle);
 const devPanel=document.createElement('section');devPanel.className='developer-panel';devPanel.hidden=true;chapterPanel.append(devPanel);
 const devTitle=document.createElement('b');devTitle.textContent='Developer Mode';devPanel.append(devTitle);
 const exportNotice=document.createElement('small');exportNotice.className='perf-reading';exportNotice.setAttribute('role','status');devPanel.append(exportNotice);
 const exportButtons:HTMLButtonElement[]=[];
 function refreshDeveloper(){devPanel.hidden=!walking||!developerMode;devToggle.setAttribute('aria-pressed',String(developerMode));}
 devToggle.onclick=()=>{developerMode=!developerMode;refreshDeveloper()};
 async function exportAsset(kind:'png'|'json'|'glb'){
  if(exporting||!walk)return;exporting=true;resetInput();for(const b of exportButtons)b.disabled=true;exportNotice.textContent='Menyiapkan '+kind.toUpperCase()+'…';
  try{
   await new Promise<void>(r=>setTimeout(r,0));
   const exclude=new Set<THREE.Object3D>([walk.actor]);
   scene.traverse(o=>{if(o.userData.masterplanRuntimeOnly||o.name.startsWith('Chapter station ')||o.name.startsWith('Saung reserved point'))exclude.add(o)});
   const visualNight=water.material.uniforms.visualNight;if(visualNight)visualNight.value=0;
   let blob:Blob;try{blob=await exportMasterplan(renderer,scene,ground,water,gm,exclude,kind)}finally{if(visualNight)visualNight.value=1;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Lembah-Asri-Masterplan-'+(kind==='png'?'Terrain-Albedo.png':'World.'+kind);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   exportNotice.textContent='Export '+kind.toUpperCase()+' berhasil.';
  }catch(error){console.error('Masterplan export failed',error);exportNotice.textContent='Export gagal: '+String(error)}
  finally{exporting=false;for(const b of exportButtons)b.disabled=false;clock.getDelta()}
 }
 for(const [kind,label] of [['glb','Export World GLB — Blender'],['json','Export World JSON'],['png','Export Terrain Atlas PNG']] as const){const b=document.createElement('button');b.className='perf-toggle';b.textContent=label;b.onclick=()=>void exportAsset(kind);exportButtons.push(b);devPanel.append(b)}
 const fps=document.createElement('button');fps.className='perf-toggle';fps.textContent='FPS';fps.setAttribute('aria-pressed','false');devPanel.append(fps);
 const perfReading=document.createElement('small');perfReading.className='perf-reading';perfReading.hidden=true;devPanel.append(perfReading);
 fps.onclick=()=>{showFPS=!showFPS;fps.setAttribute('aria-pressed',String(showFPS));perfReading.hidden=!showFPS;perfSeconds=perfFrames=0};
 const farmPanel=document.createElement('section');farmPanel.className='farm-panel';farmPanel.setAttribute('aria-label','Rawat kebun');host.append(farmPanel);
 const farmInfo=document.createElement('strong');farmPanel.append(farmInfo);
 const toolStrip=document.createElement('section');toolStrip.className='tool-strip';toolStrip.setAttribute('aria-label','Peralatan aktif');host.append(toolStrip);
 const toolRow=document.createElement('div');toolRow.className='tool-slots';toolStrip.append(toolRow);
 const footer=document.createElement('footer');footer.className='controls';footer.innerHTML='<b>WASD</b> Bergerak <b>Mouse</b> Kamera <b>Shift</b> Lari <b>Space</b> Lompat <b>1–4</b> Alat <b>F / E</b> Action';host.append(footer);
 let selection:FarmHUD|null=null;let equipped:FarmAction='hoe';
 let farmTarget:{id:number;x:number;z:number}|undefined;
 function updateFarm(){if(!walk)return;const p=walk.actor.position;
  if(farmTarget&&Math.hypot(p.x-farmTarget.x,p.z-farmTarget.z)>.24)farmTarget=undefined;
  const q=legacyFarmPosition(p.x,p.y,p.z);if(farm instanceof ChapterFarm)farm.update(q.x,q.y,q.z,walk.actor.rotation.y,farmTarget?.id,walk.grounded&&!walk.jumping?masterplanStation(p.x,p.y,p.z):'');else farm.update(q.x,q.y,q.z,walk.actor.rotation.y,farmTarget?.id);
 }
 const toolButtons=new Map<FarmAction,HTMLButtonElement>();
 const icons={hoe:new URL('../ui/assets/tile-hoe.webp',import.meta.url).href,water:new URL('../ui/assets/tile-water.webp',import.meta.url).href,sow:new URL('../ui/assets/tile-seed.webp',import.meta.url).href,harvest:new URL('../ui/assets/tile-crop.webp',import.meta.url).href};
 const labels={hoe:'Cangkul',water:'Gembor',sow:'Benih',harvest:'Panen'};
 function selectTool(tool:FarmAction){if(farm instanceof ChapterFarm&&!farm.hasKit)return;equipped=tool;walk?.equip(tool==='hoe');refreshFarm()}
 for(const [i,tool] of farmKeys.entries()){const b=document.createElement('button');b.className='tool-slot';b.setAttribute('aria-label',storyMode&&tool==='sow'?'Tanam kangkung':farmLabels[tool]);b.title=labels[tool]+' ('+(i+1)+')';const img=document.createElement('img');img.src=icons[tool];img.alt='';img.draggable=false;const label=document.createElement('small');label.textContent=labels[tool];const k=document.createElement('kbd');k.textContent=String(i+1);b.append(img,label,k);b.onclick=()=>selectTool(tool);toolButtons.set(tool,b);toolRow.append(b)}
 const runButton=document.createElement('button');runButton.className='mobile-run';runButton.textContent='Run';runButton.setAttribute('aria-pressed','false');runButton.onclick=()=>{touchRun=!touchRun;runButton.setAttribute('aria-pressed',String(touchRun));runButton.classList.toggle('is-running',touchRun)};host.append(runButton);
 const jumpButton=document.createElement('button');jumpButton.className='mobile-jump';jumpButton.textContent='Jump';jumpButton.onclick=()=>walk?.requestJump();host.append(jumpButton);
 const action=document.createElement('button');action.className='tool-action';const actionTitle=document.createElement('strong');actionTitle.textContent='ACTION';const actionLabel=document.createElement('span');const actionKey=document.createElement('kbd');actionKey.textContent='F';action.append(actionTitle,actionLabel,actionKey);host.append(action);
 function controlMode(){host.dataset.controlMode=resolveControlMode(preference,coarse.matches,compact.matches)}
 function resetInput(){keys.clear();releaseStick();touchRun=false;runButton.setAttribute('aria-pressed','false');runButton.classList.remove('is-running')}
 modeSelect.onchange=()=>{resetInput();preference=parseControlPreference(modeSelect.value);try{localStorage.setItem(CONTROL_MODE_KEY,preference)}catch{}controlMode()};
 coarse.addEventListener('change',()=>{resetInput();controlMode()});compact.addEventListener('change',()=>{resetInput();controlMode()});controlMode();
 function showPlayerHUD(){refreshDeveloper();host.classList.toggle('masterplan-playing',walking);banner.hidden=walking;journal.hidden=!walking;chapterPanel.hidden=!walking;toolStrip.hidden=!walking;footer.hidden=!walking;action.hidden=!walking;chapterStats.hidden=!storyMode;settingsPanel.hidden=true;settings.setAttribute('aria-expanded','false');journalBody.hidden=true;journalButton.setAttribute('aria-expanded','false');refreshFarm()}
 function refreshFarm(){const chapter=selection?.chapter,hasKit=!chapter||chapter.hasKit;
  for(const [key,b] of toolButtons){b.setAttribute('aria-pressed',String(key===equipped));b.disabled=!hasKit}toolStrip.dataset.equippedTool=equipped;
  if(chapter){chapterGoal.textContent=chapter.goal;day.querySelector('small')!.textContent='Musim Kemarau · Hari '+chapter.day;chapterStats.textContent='Benih '+chapter.seeds+' · Air '+chapter.water+'/4 · Panen '+(selection?.harvests??0);
   host.dataset.chapterDay=String(chapter.day);host.dataset.chapterKit=String(chapter.hasKit);host.dataset.chapterTask=chapter.task??'';host.dataset.chapterLocation=chapter.location;
  }
  action.setAttribute('aria-label',chapter?.task?chapter.label:'Action');actionLabel.textContent=chapter?.task?chapter.label:labels[equipped];farmPanel.hidden=!walking||!(selection&&(selection.id>=0||chapter?.task));
  farmInfo.textContent=selection&&selection.id>=0?'Bedengan '+selection.row+' · Petak '+selection.spot+' — '+selection.description:chapter?.location??'Dekati bedengan untuk berkebun';
  host.dataset.farmPlot=selection&&selection.id>=0?String(selection.id):'';host.dataset.farmActions=selection?.actions.join(',')??'';
  action.disabled=!!walk&&(walk.swinging||walk.jumping||!walk.grounded)||(!chapter?.task&&(!hasKit||(equipped!=='hoe'&&!(equipped==='water'&&walk?.canWater)&&!selection?.actions.includes(equipped))));
 }
 farm.setListener(hud=>{selection=hud;refreshFarm()});showPlayerHUD();
 function trigger(){if(exporting||!walking||!walk||walk.swinging||walk.jumping||!walk.grounded)return;const p=walk.actor.position;
  updateFarm();
  if(farm instanceof ChapterFarm){if(selection?.chapter?.task){farm.interact(selection.chapter.task);walk.equip(equipped==='hoe'&&farm.hasKit);refreshFarm();return}if(!farm.hasKit)return}
  if(equipped==='hoe'){
   const plot=selection&&selection.actions.includes('hoe')?masterplanPlots[selection.id]:undefined;
   if(plot)farmTarget={id:plot.id,x:p.x,z:p.z};
   if(plot&&Math.hypot(plot.x-p.x,plot.z-p.z)>.05)walk.actor.rotation.y=Math.atan2(plot.x-p.x,plot.z-p.z);
   const d=plot?THREE.MathUtils.clamp(Math.hypot(plot.x-p.x,plot.z-p.z),.62,.95):.82;
   const x=p.x+d*Math.sin(walk.actor.rotation.y),z=p.z+d*Math.cos(walk.actor.rotation.y);
   walk.swing(masterplanFarmHeight(x,z)-p.y,d,!!plot,()=>{
    if(plot)farm.act('hoe',plot.id);
   });
  }else if(equipped==='water'&&walk.canWater){
   if(selection&&selection.actions.includes('water')){const id=selection.id;if(farm.act('water',id))farmTarget={id,x:p.x,z:p.z};}
   walk.playStudioFarm('water');
  }else if(selection&&selection.actions.includes(equipped)){const id=selection.id;if(farm.act(equipped,id)){farmTarget={id,x:p.x,z:p.z};walk.playStudioFarm(equipped);}}
  refreshFarm();
 }
 action.onclick=trigger;
 window.addEventListener('keydown',e=>{if(exporting||e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)return;if(walking&&!e.repeat&&/^Digit[1-4]$/.test(e.code)){selectTool(farmKeys[Number(e.code.slice(-1))-1]);e.preventDefault();return}if(walking&&!e.repeat&&(e.code==='KeyE'||e.code==='KeyF')){trigger();e.preventDefault();return}if(walking&&e.code==='Space'){if(!e.repeat)walk?.requestJump();e.preventDefault();return}if(walking&&e.key==='Shift'){keys.add('shift');return}const k=keymap[e.key.toLowerCase()];if(walking&&k){keys.add(k);e.preventDefault()}});
 window.addEventListener('keyup',e=>{if(e.key==='Shift')keys.delete('shift');const k=keymap[e.key.toLowerCase()];if(k)keys.delete(k)});
 window.addEventListener('blur',resetInput);
 let queuedStudioAction:FarmAction|undefined;
 let studioCamera:{position:THREE.Vector3;target:THREE.Vector3}|undefined;
 walkButton.onclick=()=>{if(!walk)return;
  if(!studio&&published&&!walking&&!walk.canStartStudioWalk()){status.textContent='Versi rilis menutup area mulai. Kembali ke versi sebelumnya di Studio.';return;}
  if(studio&&!walking){if(!studio.isReady()){studio.warn('Tunggu draf selesai dimuat.');return}studio.returnToDraft();studio.finishTerrainStroke();if(!walk.canStartStudioWalk()){studio.warn('Karakter berada di dalam collider. Geser objek dahulu.');return}studioCamera={position:camera.position.clone(),target:controls.target.clone()};}
  walking=!walking;if(!walking){queuedStudioAction=undefined;walk.cancelStudioFarm();}studio?.setPlaying(walking);if(studioExit)studioExit.hidden=!walking;resetInput();walk.actor.visible=walking;showPlayerHUD();walk.equip(walking&&equipped==='hoe'&&(!(farm instanceof ChapterFarm)||farm.hasKit));walkButton.textContent=walking?'Keluar mode jalan':studioMode?'Uji jalan':'Jelajah dengan karakter';host.dataset.walkMode=walking?'active':'off';
  controls.enablePan=!walking;controls.enableZoom=!walking;controls.minDistance=walking?.05:12;controls.maxDistance=walking?10:170;
  if(walking){cameraY=walk.actor.position.y;cameraDistance=cameraDistances[cameraPreset];controls.target.copy(walk.actor.position).add(new THREE.Vector3(0,.8,0));camera.position.copy(controls.target).add(new THREE.Vector3(5,4,7).normalize().multiplyScalar(cameraDistance));controls.update();constrainGameplayCamera(0)}else if(studioCamera){camera.position.copy(studioCamera.position);controls.target.copy(studioCamera.target);controls.update();studioCamera=undefined;}else setView(new URLSearchParams(location.search).get('camera')==='cat'?'cat':new URLSearchParams(location.search).get('camera')==='shore'?'shore':new URLSearchParams(location.search).get('camera')==='beds'?'beds':new URLSearchParams(location.search).get('camera')==='river'?'river':'overview');
 };
 let bridgeSlot:StudioSlot|undefined,bridgeOriginY=0,bridgeVisualKey='';
 const crossing=()=>bridgeSlot?{x:bridgeSlot.anchor.position.x,z:bridgeSlot.anchor.position.z,
  deckTop:PLAN_WALK.deckTop+bridgeSlot.anchor.position.y-bridgeOriginY}:DEFAULT_BRIDGE;
 function refreshBridge(){
  const p=crossing(),key=[p.x,p.z,p.deckTop,contour?.revision??0].join(':');
  if(!bridgeSlot||key===bridgeVisualKey)return;
  bridgeVisualKey=key;const geom=masterplanRampGeometry(p,surface);
  for(const target of [ramp,approach]){
   const pos=target.getAttribute('position'),next=geom.getAttribute('position');
   for(let i=0;i<pos.count;i++)pos.setXYZ(i,next.getX(i),next.getY(i),next.getZ(i));
   pos.needsUpdate=true;
   target.computeVertexNormals();target.computeBoundingBox();target.computeBoundingSphere();
  }
  geom.dispose();renderer.shadowMap.needsUpdate=true;
 }
 if(editable&&bridge){
  const bounds=new THREE.Box3().setFromObject(bridge),base=new THREE.Group();
  bridgeOriginY=bounds.min.y;base.position.set(PLAN.bridge.x,bridgeOriginY,PLAN.bridge.z);scene.add(base);base.updateMatrixWorld();base.attach(bridge);
  bridgeSlot={id:'bridge',label:'Jembatan',anchor:base,height:bounds.max.y-bounds.min.y,essential:true,movableSpan:true,fixedSpan:{x:PLAN.bridge.width,z:PLAN.bridge.length},preview:refreshBridge,settle:refreshBridge};
 }
 const releaseSlots:StudioSlot[]=[...(editable&&houseAnchor?[{id:'house',label:'Rumah utama',anchor:houseAnchor,height:new THREE.Box3().setFromObject(houseAnchor).getSize(new THREE.Vector3()).y,essential:true}]:[]),...(wellAnchor?[{id:'well',label:'Sumur',anchor:wellAnchor,height:3}]:[]),...(shedAnchor?[{id:'shed',label:'Gudang',anchor:shedAnchor,height:2.65}]:[]),...(bridgeSlot?[bridgeSlot]:[]),...editorSlots];
 if(contour&&published?.data.contour){
  contour.restore(published.data.contour);contour.flush();
  for(const slot of releaseSlots){
   if(slot.fixedSpan)continue;
   const a=slot.anchor,delta=contour.deltaAt(a.position.x,a.position.z);
   if(delta){a.position.y+=delta;slot.preview?.(true);slot.settle?.();}
  }
  renderer.shadowMap.needsUpdate=true;
 }
 let colliderContourRevision=contour?.revision??0;
 function syncContourPhysics(){
  if(!walk||!contour||colliderContourRevision===contour.revision)return;
  walk.refreshStudioTerrain();colliderContourRevision=contour.revision;
 }
 const releasedModelMixers:THREE.AnimationMixer[]=[];
 const releasedModels=!studioMode&&published&&editable?await preparePublishedStudioModels(published.data):undefined;
 const publicSolids=published&&releasedModels?applyReleasedObjects(releaseSlots,surface,published.data,scene,daylight.markCaster,releasedModels,releasedModelMixers):undefined;
 const catDetail=new URLSearchParams(location.search).get('camera')==='cat';
 if(catDetail){controls.minDistance=3;setView('cat');}
 if(studioMode&&!missing.length){
  try{const slot=await createStudioCat(scene,sampleGround);releaseSlots.push(slot);daylight.markCaster(slot.anchor);}
  catch(error){console.warn('Optional Studio cat unavailable:',error);}
 }
 let cat:Awaited<ReturnType<typeof createMasterplanCat>>;
 if(!studioMode&&!missing.length){
  const scenery=(publicSolids??[]).concat(rockSolids.map(r=>({id:'rock',x:r.x,z:r.z,y:r.base+r.height/2,yaw:0,halfX:r.size*.55,halfY:r.height/2,halfZ:r.size*.55,cylinder:true})));
  host.dataset.catNpc='loading';
  const look=published?.data.objects.cat;
  void createMasterplanCat(scene,sampleGround,scenery,houseAnchor?new THREE.Box3().setFromObject(houseAnchor):undefined,{
   material:look?.materialMode,model:look?.model?releasedModels?.get(look.model):undefined,
  }).then(result=>{
   cat=result;if(cat)daylight.markCaster(cat.renderable);host.dataset.catNpc=cat?'ready':'blocked';
  }).catch(error=>{host.dataset.catNpc='unavailable';console.warn('Optional cat NPC unavailable:',error);});
 }

 const studio=studioMode?(await import('./masterplanStudio.ts')).mountMasterplanStudio({host,viewTools:buttons,lockCamera(locked){controls.enabled=!locked},canvas:renderer.domElement,camera,ground,scene,surface,bounds:PLAN.bounds,slots:releaseSlots,initialSelection:catDetail?'cat':undefined,release,terrainPaint,contour,paintBank:bank,paintBankHeight:(x,z)=>meadow.bankAt?.(x,z)?.height,
  onTerrainChanged(){refreshBridge();renderer.shadowMap.needsUpdate=true;syncContourPhysics();},
   checkPlacement:()=>bridgePlacementProblem(crossing(),surface),
  testWalk(){if(walkButton.disabled){studio?.warn('Tunggu karakter selesai dimuat.');return;}walkButton.click();},
  testPlayer(slot:PlayerClipSlot){
   walkButton.click();if(!walking)return;
   if(slot==='hoe'||slot==='water'||slot==='sow'||slot==='harvest'){
    queuedStudioAction=slot;
    // Keep this preview separate from real crop actions and inventory.
    walk?.equip(slot==='hoe');
   }
  },
  focus(p,close){controls.minDistance=close?2:12;controls.target.copy(p).add(new THREE.Vector3(0,close?.30:1,0));camera.position.copy(controls.target).add(close?new THREE.Vector3(1.4,.75,2.0):new THREE.Vector3(9,7,11));controls.update();camera.updateMatrixWorld()},markCaster(o){daylight.markCaster(o)},onCollidersChanged(spec){refreshBridge();walk?.setStudioColliders(spec)}
 }):undefined;
 if(!missing.length&&houseAnchor){
  createMasterplanWalk(scene,g,gardenG,houseAnchor,ramp,4,importedPlacements,rockSolids,(studio?.colliders()??publicSolids),contour?.deltaAt,crossing).then(result=>{walk=result;if(studio){syncContourPhysics();walk.setStudioColliders(studio.colliders());void studio.connectPlayer(walk);}else if(published){const clips:PlayerClips={};for(const [name,clip] of Object.entries(published.data.clips)){try{clips[name as keyof PlayerClips]=walk.bindStudioPlayerClip(readReleaseClip(clip));}catch(error){console.warn('Published clip incompatible:',name,error);}}walk.setStudioClips(clips);}daylight.markCaster(walk.actor);host.dataset.walkReady='true';walkButton.disabled=false;walkButton.textContent=studioMode?'Uji jalan':'Jelajah dengan karakter';if(autoPlay&&!studioMode)walkButton.click()}).catch(e=>{console.error('Masterplan walk failed',e);host.dataset.walkReady='false';walkButton.textContent='Mode jalan gagal dimuat'});
 }else{host.dataset.walkReady='false';walkButton.textContent='Aset belum lengkap'}

 status.textContent='Lembah Asri — Masterplan 3D v2.7 | '+(missing.length?'Aset belum termuat: '+missing.join(', '):'Aset utama existing dimuat')+' | '+(storyMode?'Bab Pulang':'Mode bebas');
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
 window.addEventListener('resize',resize);const clock=new THREE.Clock();
 let elapsed=0,catShadowAt=0;
 renderer.setAnimationLoop(()=>{
  // Keep physics steps bounded, without slowing the action clock on low FPS.
  const rawTime=Math.max(0,clock.getDelta());if(exporting)return;
  const frameTime=Math.min(.25,rawTime),dt=Math.min(.05,frameTime);elapsed+=frameTime;studio?.update(frameTime);for(const mixer of releasedModelMixers)mixer.update(frameTime);water.material.uniforms.time.value=elapsed;
  if(walking&&walk){const forward=THREE.MathUtils.clamp(Number(keys.has('w'))-Number(keys.has('s'))-touchY,-1,1),side=THREE.MathUtils.clamp(Number(keys.has('d'))-Number(keys.has('a'))+touchX,-1,1);
   const heading=new THREE.Vector3();camera.getWorldDirection(heading);heading.y=0;heading.normalize();
   const right=new THREE.Vector3(-heading.z,0,heading.x),before=walk.actor.position.clone();
   const dir=heading.multiplyScalar(forward).addScaledVector(right,side);walk.move(dir.x,dir.z,dt,frameTime,touchRun||keys.has('shift'));
   if(queuedStudioAction&&walk.playStudioFarm(queuedStudioAction))queuedStudioAction=undefined;
   if(studio)host.dataset.studioClip=walk.studioActiveClip?.name??'';
   updateFarm();refreshFarm();
   host.dataset.swinging=String(walk.swinging);host.dataset.motion=walk.motion;host.dataset.jumping=String(walk.jumping);host.dataset.grounded=String(walk.grounded);host.dataset.jumpPeak=walk.jumpPeak.toFixed(3);host.dataset.jumpCount=String(walk.jumpCount);
   const delta=walk.actor.position.clone().sub(before);const nextY=followJumpCameraHeight(cameraY,walk.actor.position.y,walk.takeoffY,walk.jumping,frameTime);delta.y=nextY-cameraY;cameraY=nextY;camera.position.add(delta);controls.target.add(delta);
   host.dataset.walkPosition=walk.actor.position.toArray().map(n=>n.toFixed(3)).join(',');
  }
  cat?.update(dt,walking?walk?.actor.position:undefined);
  // The normal player shadow already refreshes during gameplay. In close-up
  // preview refresh the cat's silhouette without redrawing shadows map-wide.
  if(cat&&!walking&&elapsed>=catShadowAt&&camera.position.distanceToSquared(cat.root.position)<22*22){
   renderer.shadowMap.needsUpdate=true;catShadowAt=elapsed+1/20;
  }
  controls.update();if(walking&&walk)constrainGameplayCamera(frameTime);meadow.update(camera,elapsed);bankVegetation.update(elapsed);daylight.gradeDynamic(farmSurface.crops);daylight.update(camera,controls.target,walk?.actor,frameTime,elapsed);renderer.render(scene,camera);
  if(showFPS){perfSeconds+=rawTime;perfFrames++;if(perfSeconds>=1){perfReading.textContent=Math.round(perfFrames/perfSeconds)+' FPS · '+renderer.info.render.calls+' draw · '+renderer.info.render.triangles.toLocaleString('id-ID')+' tris';perfSeconds=perfFrames=0}}
 });
}

