import {ISLAND_MAP_BARU_TURF,ISLAND_MEADOW_LOOK} from './duplicateIslandSurfaceArt.ts';
import {ISLAND_WATERFALL_SPRAY} from './duplicateIslandWaterfallSpray.ts';
import {STUDIO_SURFACE_ATLAS} from './studioSurfacePalette.ts';
import {ISLAND_PLAZA_ART,mountPlazaGarden,mountPlazaValley,warmBanyanCanopy} from './duplicateIslandPlazaArt.ts';
import {ISLAND_BANYAN_REVISION,ISLAND_BANYAN_TARGET,ISLAND_BANYAN_TRUNK,loadIslandBanyan,mountIslandBanyan} from './duplicateIslandBanyan.ts';
import {createGrassBrushLayer,mountStudioGrass} from './studioGrassBrushLayer.ts';
import {ISLAND_BANK_BLEND,ISLAND_REFINED_RUNOFF,ISLAND_RIVER_BANKS,ISLAND_RIVER_REACH,mountIslandRiverBanks,mountVillageBankRocks} from './duplicateIslandRiverBanks.ts';
import {ISLAND_BACKDROP,mountIslandBackdrop} from './duplicateIslandBackdrop.ts';
import {mountIslandMusic} from './duplicateIslandMusic.ts';
import {ISLAND_ROUNDED_STONES,roundedIslandKitGeometry} from './duplicateIslandRoundedStones.ts';
import {ISLAND_PUBLIC_RELEASE,applyIslandPublicRelease,getIslandPublicRelease} from './duplicateIslandPublicRelease.ts';
import {ISLAND_VILLAGE_ROAD,mountVillageRoadChips,villageRoadCrown,villageRoadSpan} from './duplicateIslandRoadArt.ts';
import {ISLAND_FALL_STONES} from './duplicateIslandFallStones.ts';
import {ISLAND_CLIFF_GRASS_TEXTURE,ISLAND_HANGING_GRASS,mountIslandHangingGrass} from './duplicateIslandHangingGrass.ts';
import {ISLAND_ROCK_ALBEDO,applyIslandRockArt,loadIslandRockArt} from './duplicateIslandRockArt.ts';
import {ISLAND_RIVER_CONTINUITY,ISLAND_RIVER_PAINT,loadIslandRiverArt} from './duplicateIslandRiverPaint.ts';
import {makePaintedIslandProps} from './duplicateIslandPropPaint.ts';
import {ISLAND_MATERIAL_ART,makeIslandMaterialArt} from './duplicateIslandMaterialArt.ts';
import {ISLAND_CLINIC_REVISION,ISLAND_CLINIC_SPAWN,ISLAND_CLINIC_TARGET,ISLAND_PLAZA_REVISION,ISLAND_PLAZA_SPAWN,ISLAND_PLAZA_TARGET} from './duplicateIslandPlazaLayout.ts';
import {applyIslandRanduBend,createIslandRanduBatch,frontTreeAlbedo,ISLAND_RANDU_REVISION,loadIslandRandu,prepareIslandRandu} from './duplicateIslandRandu.ts';
import {applyIslandBananaBase,balanceIslandDaylight,islandBalancedDaylight,ISLAND_DAYLIGHT_BALANCE,ISLAND_BANANA_BASE,configureIslandBazaarDaylight,ISLAND_BAZAAR_LOOK,ISLAND_SUN_SHADE_LOOK,islandBazaarLook,islandSunShadeLook,makeIslandBazaarGrade} from './duplicateIslandBazaarLook.ts';
import {createIslandCourtyardBatch,prepareIslandCourtyardTree} from './duplicateIslandCourtyardBatch.ts';
import {FRONT_TREE_FILE} from './frontTreeCanopy.ts';
import {ISLAND_TREE_TRUNK,mountIslandBridgeTreeVisual} from './duplicateIslandFeatureTree.ts';
import {applyGreenPigment} from './grassPalette.ts';
import {ISLAND_REFERENCE_CLIFF,ISLAND_SOIL_ALBEDO,ISLAND_CLIFF_RELIEF,ISLAND_REFERENCE_SURFACE,ISLAND_SURFACE_REVISION,loadIslandGroundTiles,makeIslandSurfaceMaterial,type IslandGroundTiles} from './duplicateIslandSurfaceArt.ts';
import {ISLAND_GRASS_FRINGE,mountIslandMeadow} from './duplicateIslandMeadow.ts';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import RAPIER from '@dimforge/rapier3d-compat';
import {loadCharacterModel,characterClipURL,hasNewCharacterSet} from './newCharacterAssets.ts';
import {characterBindBounds} from './nativeHoeHeight.ts';
import {applyHandPaintedMaterials} from './handPaintedMaterials.ts';
import {removeBakedHipTravel} from './characterAnimation.ts';
import shapes from './duplicateSceneColliders.json';
import hill from './duplicateSceneHill.json';
import {duplicateAssetNames,duplicatePlacements,DUPLICATE_RIVER,DUPLICATE_SPAWN,DUPLICATE_WORLD} from './duplicateSceneLayout.ts';
import {classicPlacements, CONCEPT_SPAWN,CONCEPT_WORLD,CONCEPT_RIVER,CONCEPT_LANES} from './duplicateConceptLayout.ts';
import {ISLAND_KAMPUNG_REVISION,ISLAND_MARKET_REVISION,ISLAND_MOSQUE_REVISION,ISLAND_VILLAGE_LANES,usesNaturalVillageBank} from './duplicateConceptLayout.ts';
import {mountDuplicateConceptDressing} from './duplicateConceptDressing.ts';
import {inLakeDeepWater} from './duplicateIslandLake.ts';
import {FISHING_VILLAGE_START,ISLAND_LAKE_TRAIL,ISLAND_LAKE_TRAIL_WIDTH,ISLAND_NORTH_PATH,ISLAND_NORTH_PATH_WIDTH,ISLAND_TRAILS,ISLAND_WORLD,hillHeight} from './duplicateIslandLayout.ts';
import {mountIsland,sampleIslandHill} from './duplicateIsland.ts';
import {createIslandCrown,createIslandRootGrass,islandCrownProfile,isLakeRootTree,fitIslandLakeRoots,type IslandRootGrass} from './duplicateIslandVegetation.ts';
import {ISLAND_SPECIES,ISLAND_TREE_ZONES_REVISION,ISLAND_UPLOADED_BANANA_ROOT,islandZonedPlacements,islandZonedPlacementInfo,islandZonedTrees,needsZonedTreeKit} from './duplicateIslandTreeZones.ts';
import {createIslandZonedTreeFactory} from './duplicateIslandZonedTrees.ts';
import {ISLAND_REFERENCE_STONES,mountIslandWatershed} from './duplicateIslandWater.ts';
import type {mountMasterplanStudio} from './masterplanStudio.ts';
import type {StudioSlot} from './masterplanStudioSlots.ts';
import type {StudioSolid,createStudioColliderLayer} from './masterplanStudioCollision.ts';
import type {IslandShape} from './duplicateIslandStudio.ts';
import {STUDIO_MAPS} from './studioMaps.ts';
import './duplicateScene.css';

const href='?scene=duplicate';
const metres=.84;
const overviewTarget=new T.Vector3(1,0,-1);
const overviewOffset=new T.Vector3(21,25,34);
const followOffset=new T.Vector3(0,8.7,12.9);
type Debug={status:string;loaded:number;actor:boolean;view:string;x:number;y:number;z:number;};
function islandFloor(scene:T.Scene,x:number,z:number,w:number,d:number,edge:string,map?:T.Texture){
 const g=new T.PlaneGeometry(w,d,60,32).rotateX(-Math.PI/2),p=g.attributes.position;
 const colors:number[]=[];const base=new T.Color(edge),shade=new T.Color('#65773d'),light=new T.Color('#acac61'),out=new T.Color();
 for(let i=0;i<p.count;i++){
  const X=p.getX(i)+x,Z=p.getZ(i)+z;
  const a=Math.sin(X*.31+Math.cos(Z*.17)*1.2)+.56*Math.cos(Z*.38-X*.15);
  const b=(a+1.56)/3.12;
  out.copy(base).lerp(b<.52?shade:light,Math.abs(b-.52)*.68);
  colors.push(out.r,out.g,out.b);if(map)g.attributes.uv.setXY(i,X/4.8,Z/4.8);
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,map:map??null});
 if(map)softMap(material,.26);
 const m=new T.Mesh(g,material);
 m.position.set(x,-.017,z);m.receiveShadow=true;scene.add(m);
}
function softMap(mat:T.MeshStandardMaterial,strength:number){
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',T.ShaderChunk.map_fragment.replace(
   'diffuseColor *= sampledDiffuseColor;',`diffuseColor *= vec4(mix(vec3(1.0), sampledDiffuseColor.rgb, ${strength.toFixed(3)}), sampledDiffuseColor.a);`));
 };
 mat.customProgramCacheKey=()=>`concept-map-${strength}`;
}
/** The sculpted tile GLBs carry center detail. This color layer joins their edges. */
function paintedTrail(scene:T.Scene,pts:[number,number][],width:number,level=.011,elevate?:(x:number,z:number)=>number,feather=false,tiles?:IslandGroundTiles,referencePaint=false,villageRoad=false){
 const curves=new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z)));
 const pos:number[]=[],indices:number[]=[],colors:number[]=[],weights:number[]=[],crosses:number[]=[],tips:number[]=[];const metres=curves.getLength(),steps=villageRoad?Math.max(12,Math.ceil(metres*3.1)):pts.length*8;
 const edges=villageRoad?[-1,-.82,-.57,-.29,0,.29,.57,.82,1]:[-1,-.70,-.31,.28,.68,1];const grass=new T.Color('#8a9651'),earth=new T.Color('#b89765');
 for(let i=0;i<=steps;i++){
  const t=i/steps,c=curves.getPoint(t),d=curves.getTangent(t);
  const span=villageRoad?villageRoadSpan(c.x,c.z,width):width*(.91+.09*Math.sin(i*.63)+.037*Math.cos(i*1.13));
  for(const u of edges){
   const p=c.clone().addScaledVector(new T.Vector3(-d.z,0,d.x),span*u);
   pos.push(p.x,level+(elevate?.(p.x,p.z)??0)+(villageRoad?villageRoadCrown(u):0),p.z);
   if(villageRoad){crosses.push(u);tips.push(Math.min(t,1-t)*metres);}
   const hue=grass.clone().lerp(earth,Math.min(1,Math.max(0,(1-Math.abs(u))/.53)));
   hue.multiplyScalar(.97+.031*Math.sin(i*.72+u*7));colors.push(hue.r,hue.g,hue.b);
   if(feather)colors.push(Math.min(1,(1-Math.abs(u))*4));
   weights.push(Math.min(1,(1-Math.abs(u))/.51));
  }
  if(i>0)for(let j=0;j+1<edges.length;j++){
   const a=(i-1)*edges.length+j,b=a+edges.length;indices.push(a,b,a+1,a+1,b,b+1);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,feather?4:3));g.setIndex(indices);g.computeVertexNormals();
 if(tiles)g.setAttribute('trailWeight',new T.Float32BufferAttribute(weights,1));
 if(villageRoad){g.setAttribute('trailCross',new T.Float32BufferAttribute(crosses,1));g.setAttribute('trailTip',new T.Float32BufferAttribute(tips,1));}
 const m=new T.Mesh(g,tiles?makeIslandSurfaceMaterial(tiles,'trail',referencePaint,villageRoad):new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide,transparent:feather,depthWrite:!feather,forceSinglePass:feather}));m.receiveShadow=true;scene.add(m);
}
function shadowBlob(){
 const cn=document.createElement('canvas');cn.width=64;cn.height=64;
 const ctx=cn.getContext('2d')!;const g=ctx.createRadialGradient(32,32,4,32,32,32);
 g.addColorStop(0,'rgba(56,46,29,.33)');g.addColorStop(1,'rgba(56,46,29,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const m=new T.Mesh(new T.PlaneGeometry(1.27,1.27).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:new T.CanvasTexture(cn),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3}));
 return m;
}
const tinyIslandBaked=new Set(['Rumpun_Rumput','Bunga_Liar','Semak']);
const islandAtlasModels=new Set(['Pohon_Besar','Pohon_Pisang_Tanpa_Buah','Kelompok_Pohon_Jauh','Semak','Rumpun_Rumput','Bunga_Liar']);
const islandBranchVariants=new Set(['Pohon_Besar','Kelompok_Pohon_Jauh']);
function islandKitLoader(){
 const manager=new T.LoadingManager(),source=new T.TextureLoader(manager),decoded=new Map<string,Promise<T.Texture>>();
 class SharedAtlasLoader extends T.TextureLoader {
  override load(url:string,onLoad?:(texture:T.Texture)=>void,_onProgress?:(e:ProgressEvent)=>void,onError?:(e:unknown)=>void){
   let atlas=decoded.get(url);
   if(!atlas){atlas=source.loadAsync(url);decoded.set(url,atlas);}
   const texture=new T.Texture();
   // GLTFLoader adjusts sampler/color space per material; keep shared decoded pixels, not mutable settings.
   void atlas.then(image=>{texture.copy(image);onLoad?.(texture);},onError);
   return texture;
  }
 }
 manager.addHandler(/^atlas-[0-9a-f]{16}\.png$/,new SharedAtlasLoader(manager));
 return new GLTFLoader(manager);
}
export async function mountDuplicateScene(root:HTMLElement){
 const query=new URLSearchParams(location.search),classic=query.get('map')==='konsep-lama';
 const fullIsland=classic&&query.get('stage')!=='2-4';
 const publishedIslandReady=fullIsland?getIslandPublicRelease():undefined;
 const studioMode=fullIsland&&query.get('studio')==='1';
 const bazaarLook=islandBazaarLook(fullIsland,query.get('look')),sunShade=islandSunShadeLook(fullIsland,query.get('look'));
 const naturalVillageBank=fullIsland&&query.get('banks')!=='classic'&&query.get('revetment')!=='classic';
 const placements=fullIsland?(naturalVillageBank?islandZonedPlacements.filter(p=>!(p.asset==='Tebing_Tepian'&&usesNaturalVillageBank(p.x,p.z))&&!(p.asset==='Batu_Sungai'&&usesNaturalVillageBank(p.x,2.5))):islandZonedPlacements):classic?classicPlacements:duplicatePlacements;
 const defaultSpawn=classic?CONCEPT_SPAWN:DUPLICATE_SPAWN,limits=fullIsland?ISLAND_WORLD:classic?CONCEPT_WORLD:DUPLICATE_WORLD,river=classic?CONCEPT_RIVER:DUPLICATE_RIVER;
 const focusClinic=fullIsland&&query.get('view')==='puskesmas',focusBanana=fullIsland&&query.get('view')==='pisang';
 const plazaArt=fullIsland&&query.get('plazaArt')!=='classic';
 const focusBanyan=fullIsland&&query.get('view')==='beringin';
 const focusMarket=fullIsland&&query.get('view')==='pasar';
 const focusTown=fullIsland&&query.get('view')==='tata-desa';
 const focusPlaza=fullIsland&&(query.get('view')==='alun-alun'||focusBanyan);
 const focusDownstream=fullIsland&&query.get('view')==='tepian-muara';
 const focusSky=fullIsland&&query.get('view')==='langit';
 const focusUpperBank=fullIsland&&query.get('view')==='tepian-hulu';
 const focusMidBank=fullIsland&&query.get('view')==='tepian-tengah';
 const focusBank=fullIsland&&query.get('view')==='tepian';
 const focusCurtain=fullIsland&&query.get('view')==='air-terjun';
 const focusCliffRim=fullIsland&&query.get('view')==='bibir-tebing';
 const focusFalls=fullIsland&&query.get('view')==='hulu',focusNorth=fullIsland&&query.get('view')==='jalur-utara',focusTrees=fullIsland&&query.get('view')==='pohon',focusLake=fullIsland&&query.get('view')==='danau',focusFishing=fullIsland&&query.get('view')==='nelayan';
 // Camera links also choose where Jelajahi starts, without moving the default home spawn.
 const spawnPt=focusMarket?{x:7,z:.5}:focusClinic?ISLAND_CLINIC_SPAWN:focusPlaza?ISLAND_PLAZA_SPAWN:focusFishing?FISHING_VILLAGE_START:focusLake?{x:-16.20,z:-37.25}:defaultSpawn;
 const startViewOffset=focusFishing?new T.Vector3(0,5.9,-10.5):focusLake?new T.Vector3(10,6.5,3.2):followOffset;
 const overviewAt=focusMarket?new T.Vector3(6.25,.92,-4.0):focusTown?new T.Vector3(3,0,-13):focusCurtain?new T.Vector3(-22.45,3.55,-19.65):focusCliffRim?new T.Vector3(-24.0,8.5,-24.8):focusUpperBank?new T.Vector3(-20.4,.65,-9.3):focusMidBank?new T.Vector3(-6,-.12,4.85):focusSky?new T.Vector3(-.2,1.55,1.3):focusDownstream?new T.Vector3(11.8,-.05,5.5):focusBank?new T.Vector3(.65,.14,3.5):focusClinic?new T.Vector3(...ISLAND_CLINIC_TARGET):focusBanana?new T.Vector3(-10.9,1.7,12.1):focusBanyan?new T.Vector3(...ISLAND_BANYAN_TARGET):focusPlaza?new T.Vector3(...ISLAND_PLAZA_TARGET):focusFishing?new T.Vector3(-29.9,1.7,43.1):focusLake?new T.Vector3(-32,6.1,-37):focusFalls?new T.Vector3(-22.2,3.05,-21.15):focusNorth?new T.Vector3(1,0,-20.8):focusTrees?new T.Vector3(-8,2.85,27):fullIsland?new T.Vector3(-10,0,-4.5):classic?new T.Vector3(4.0,.7,5.1):overviewTarget;
 const overviewView=focusMarket?new T.Vector3(.3,9.2,12.7):focusTown?new T.Vector3(11,62,41):focusCurtain?new T.Vector3(4.25,2.75,7.15):focusCliffRim?new T.Vector3(5.2,3.9,8.8):focusUpperBank?new T.Vector3(13,20,14):focusMidBank?new T.Vector3(-10,23,-8):focusSky?new T.Vector3(4.6,1.8,18.8):focusDownstream?new T.Vector3(-15.4,6.2,-1.22):focusBank?new T.Vector3(4.2,8.4,16.5):focusClinic?new T.Vector3(7.7,12.2,19.6):focusBanana?new T.Vector3(-8,5.5,10.2):focusBanyan?new T.Vector3(-6.8,4.9,13.3):focusPlaza?new T.Vector3(8.4,21,24.0):focusFishing?new T.Vector3(19.5,21.4,27.7):focusLake?new T.Vector3(22,35,32):focusFalls?new T.Vector3(10.75,14,20.1):focusNorth?new T.Vector3(2,51,35):focusTrees?new T.Vector3(7.3,3.7,11.5):fullIsland?new T.Vector3(11,138,94):classic?new T.Vector3(5.8,18.0,32.0):overviewOffset;
 const returnRoute=studioMode?STUDIO_MAPS[1].href:classic?'?scene=duplicate&map=konsep-lama'+(fullIsland?'':'&stage=2-4'):href;
 const host=document.createElement('main');host.className='duplicate-scene';host.setAttribute('aria-label','Lembah Asri: Duplicate Scene');root.replaceChildren(host);
 host.innerHTML='<header><div class="dup-card dup-title"><small>LEMBAH ASRI · SCENE UJI</small><h1>Duplicate Scene</h1></div><nav class="dup-card" aria-label="Navigasi scene"><a href="?masterplan=1">Map utama</a><button type="button" data-view disabled>Jelajahi</button></nav></header><div class="dup-notice" role="status">Memuat aset baru…</div><footer>Geser untuk putar kamera · Scroll untuk zoom</footer><div class="dup-controls" hidden aria-label="Kontrol sentuh"><div class="dup-stick" role="group" aria-label="Joystick jalan"><span class="dup-stick-knob" aria-hidden="true"></span></div><div class="dup-actions"><button type="button" class="dup-run" aria-label="Tahan untuk lari">Lari</button><button type="button" class="dup-jump" aria-label="Lompat">Lompat</button></div></div>';
 if(classic){host.querySelector('h1')!.textContent='Konsep Lama';host.querySelector('.dup-title small')!.textContent=fullIsland?'LEMBAH ASRI · PULAU · 6 AREA':'LEMBAH ASRI · PULAU · AREA 2–4';}
 if(focusSky&&!studioMode)host.classList.add('dup-sky-preview');
 const mapSwitch=document.createElement('a');mapSwitch.href=classic?href:'?scene=duplicate&map=konsep-lama';
 mapSwitch.textContent=classic?'Duplicate Scene':'Konsep Lama';
 host.querySelector('nav')!.prepend(mapSwitch);
 const header=host.querySelector<HTMLElement>(':scope > header')!;
 if(fullIsland&&!studioMode){const link=document.createElement('a');link.href=STUDIO_MAPS[1].href;link.textContent='Edit di Studio';header.querySelector('nav')!.append(link);}
 const music=fullIsland&&!studioMode?mountIslandMusic(header.querySelector('nav')!):undefined;
 const notice=host.querySelector<HTMLElement>('.dup-notice')!,viewButton=host.querySelector<HTMLButtonElement>('[data-view]')!,footer=host.querySelector('footer')!,touch=host.querySelector<HTMLElement>('.dup-controls')!;
 const dbg:Debug={status:'loading',loaded:0,actor:false,view:'overview',x:spawnPt.x,y:0,z:spawnPt.z};
 // Only exposed for diagnostics of this scene; there are no saves or release API calls here.
 Object.defineProperty(host,'duplicateState',{get:()=>({...dbg})});
 try{
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=classic?1.01:1.04;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Pemandangan desa versi aset baru');host.prepend(renderer.domElement);
  const scene=new T.Scene();scene.background=new T.Color(classic?'#a8d4e5':'#cbe3e1');scene.fog=new T.FogExp2(classic?'#b8d9d6':'#cfdfd3',fullIsland?.0041:classic?.0088:.011);
  const hemi=new T.HemisphereLight('#fff1dd','#a9a5a0',classic?1.91:2.23);scene.add(hemi);
  const sun=new T.DirectionalLight('#fff0d4',2.24);sun.position.set(-22,35,classic?23:19);sun.target.position.set(0,0,classic?9:-1);scene.add(sun,sun.target);
  Object.assign(sun.shadow.camera,fullIsland?{left:-44,right:44,top:40,bottom:-42,near:.5,far:125}:{left:-24,right:24,top:23,bottom:-23,near:.5,far:82});
  sun.castShadow=true;sun.shadow.mapSize.set(fullIsland?2048:1536,fullIsland?2048:1536);sun.shadow.bias=-.00045;sun.shadow.normalBias=.032;sun.shadow.radius=2;sun.shadow.camera.updateProjectionMatrix();
  const paintedLook=sunShade&&query.get('materials')!=='classic';
  const grade=bazaarLook&&!paintedLook?makeIslandBazaarGrade(sunShade):undefined;
  if(bazaarLook){configureIslandBazaarDaylight(scene,renderer,hemi,sun,sunShade);host.dataset.islandLook=sunShade?ISLAND_SUN_SHADE_LOOK:ISLAND_BAZAAR_LOOK;}
  if(islandBalancedDaylight(sunShade,query.get('lighting'))){
   balanceIslandDaylight(renderer,hemi,sun);
   host.dataset.islandLighting=ISLAND_DAYLIGHT_BALANCE;
  }
  const camera=new T.PerspectiveCamera(43,1,.15,fullIsland?520:140);
  const tickBackdrop=fullIsland&&query.get('background')!=='classic'?mountIslandBackdrop(scene):undefined;
  if(tickBackdrop)host.dataset.islandBackdrop=ISLAND_BACKDROP;
  const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.09;orbit.enablePan=false;orbit.maxPolarAngle=Math.PI*.464;orbit.minPolarAngle=.23;
  orbit.minDistance=focusCurtain||focusCliffRim||focusBanyan||focusUpperBank||focusMidBank||focusSky||focusDownstream||focusBank||focusTrees||focusBanana?7:22;orbit.maxDistance=fullIsland?210:85;orbit.target.copy(overviewAt);camera.position.copy(overviewAt).add(overviewView);orbit.update();
  function frameOverview(){const scale=fullIsland?Math.max(1,(focusMarket?1.70:.85)/Math.max(.42,camera.aspect)):1;camera.position.copy(overviewAt).addScaledVector(overviewView,scale);orbit.update();}
  let lastAspect=0;
  function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setPixelRatio(Math.min(devicePixelRatio,1.55));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(fullIsland&&dbg.view==='overview'&&Math.abs(camera.aspect-lastAspect)>.10)frameOverview();lastAspect=camera.aspect;}
  const ro=new ResizeObserver(resize);ro.observe(host);resize();
  const northEdge=river.z-river.half,southEdge=river.z+river.half,xlim=limits.halfX;
  let lawn:T.Texture|undefined;
  if(classic&&!fullIsland)try{lawn=await new T.TextureLoader().loadAsync('./textures/terrain/spring_meadow_ground.webp');lawn.colorSpace=T.SRGBColorSpace;lawn.wrapS=lawn.wrapT=T.RepeatWrapping;lawn.anisotropy=4;}catch{/* Material retains painted vertex color. */}
  const islandTilesReady=fullIsland?loadIslandGroundTiles(Math.min(8,renderer.capabilities.getMaxAnisotropy()),sunShade&&query.get('cliff')!=='flat',sunShade&&query.get('ground')!=='classic',paintedLook,query.get('cliffArt')!=='classic',query.get('rumput')!=='sebelum').catch(e=>{console.warn('Pencat utama terrain tidak tersedia',e);return undefined;}):undefined;
  const rockArtReady=sunShade&&query.get('rocks')!=='classic'?loadIslandRockArt(Math.min(4,renderer.capabilities.getMaxAnisotropy())).catch(()=>undefined):undefined;
  const riverArtReady=sunShade&&query.get('water')!=='classic'?loadIslandRiverArt(Math.min(4,renderer.capabilities.getMaxAnisotropy())).catch(e=>{console.warn('Tekstur air Map Baru tidak tersedia',e);return undefined;}):undefined;
  const yardBananaReady=fullIsland?new GLTFLoader().loadAsync('./models/duplicate-scene/Pohon_Pisang_Pekarangan.glb').then(({scene:source})=>{
   const visual=new T.Group();
   source.scale.setScalar(3.15);
   if(applyIslandBananaBase(source))host.dataset.islandBananaMaterial=ISLAND_BANANA_BASE;
   source.traverse(node=>{if(node instanceof T.Mesh){node.castShadow=true;node.receiveShadow=true;}});
   visual.add(source);
   return visual;
  }).catch(e=>{console.warn('Pisang dari file tidak tersedia; pakai rumpun semula.',e);return undefined;}):undefined;
  const banyanReady=fullIsland?loadIslandBanyan().catch(e=>{console.warn('Beringin alun-alun belum dapat dimuat.',e);return undefined;}):undefined;
  const randuReady=fullIsland?loadIslandRandu().catch(e=>{console.warn('Randu tidak tersedia; pakai pohon semula.',e);return undefined;}):undefined;
  const bridgeTreeReady=fullIsland?new GLTFLoader().loadAsync('./models/environment/'+FRONT_TREE_FILE).then(({scene:source})=>{
   applyHandPaintedMaterials(source,4);return source;
  }).catch(e=>{console.warn('Aset pohon depan rumah tidak tersedia; pertahankan pohon jembatan sebelumnya.',e);return undefined;}):undefined;
  const islandTiles=await islandTilesReady;
  if(islandTiles)islandTiles.plazaArt=plazaArt;
  if(islandTiles?.mapBaruGrass){
   host.dataset.islandGrassTexture=ISLAND_MAP_BARU_TURF;
   islandTiles.matchGrassLook=query.get('rumput')!=='albedo';
   if(islandTiles.matchGrassLook)host.dataset.islandGrassLook=ISLAND_MEADOW_LOOK;
  }
  const materialArt=paintedLook?(islandTiles?.workshop?makePaintedIslandProps(islandTiles.workshop):makeIslandMaterialArt()):undefined;
  const islandRelease=await publishedIslandReady;
  const publishedIsland=studioMode?undefined:islandRelease;
  const islandBounds={minX:-ISLAND_WORLD.halfX,maxX:ISLAND_WORLD.halfX,minZ:ISLAND_WORLD.minZ,maxZ:ISLAND_WORLD.maxZ};
  const paletteAtlas=fullIsland&&(studioMode||islandRelease?.data.palette)?await new T.TextureLoader().loadAsync(STUDIO_SURFACE_ATLAS).then(tex=>{
   tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
   return tex;
  }).catch(()=>undefined):undefined;
  const terrainPaint=fullIsland&&islandTiles&&(studioMode||islandRelease?.data.terrain||islandRelease?.data.palette||islandRelease?.data.riverPaint)
   ?(await import('./studioTerrainLayer.ts')).createStudioTerrainLayer(islandBounds,islandRelease?.data.terrain,islandRelease?.data.riverPaint,paletteAtlas?{atlas:paletteAtlas,data:islandRelease?.data.palette}:undefined)
   :undefined;
  if(terrainPaint&&islandTiles){islandTiles.studioPaint=terrainPaint;host.dataset.islandTerrainPaint='konsep-lama-terrain-paint-v1';}

  const rockArt=await rockArtReady;
  const softStones=sunShade&&query.get('rocks')!=='classic'&&query.get('roundstones')!=='classic';
  const island=fullIsland?mountIsland(scene,lawn,islandTiles,sunShade,rockArt,softStones,naturalVillageBank):undefined;
  if(softStones)host.dataset.islandRoundedStones=ISLAND_ROUNDED_STONES;
  if(rockArt)host.dataset.islandRockAlbedo=ISLAND_ROCK_ALBEDO;
  if(islandTiles)host.dataset.islandSurface=ISLAND_SURFACE_REVISION;
  const riverArt=await riverArtReady;
  if(riverArt&&islandTiles?.current)riverArt.current=islandTiles.current;
  const lakeHillSurface=island?sampleIslandHill(island.colliders[1]):undefined;
  if(paletteAtlas)host.dataset.islandTexturePalette='studio-palet-tekstur-v1';
  let paintBanks:T.Mesh[]=[];
  if(island&&query.get('banks')!=='classic'){
   const refineRunoff=!!islandTiles?.referenceCliff&&query.get('runoff')!=='classic';
   const riverReach=refineRunoff&&naturalVillageBank&&query.get('riverReach')!=='classic';
   const tied=query.get('seam')!=='classic';
   const bank=mountIslandRiverBanks(scene,island.sea,islandTiles?.roadEarth??islandTiles?.earth,islandTiles?.grass,terrainPaint,lakeHillSurface,naturalVillageBank,islandTiles?.spring,refineRunoff,islandTiles?.outcrop,riverReach,tied,!!islandTiles?.mapBaruGrass,!!islandTiles?.matchGrassLook);
   paintBanks=bank.userData.paintMeshes as T.Mesh[];
   if(tied)host.dataset.islandBankBlend=ISLAND_BANK_BLEND;
   if(riverReach)host.dataset.islandRiverReach=ISLAND_RIVER_REACH;
   host.dataset.islandRiverBanks=ISLAND_RIVER_BANKS;
   if(refineRunoff)host.dataset.islandRunoff=ISLAND_REFINED_RUNOFF;
  }
  if(naturalVillageBank)void mountVillageBankRocks(scene).then(()=>{host.dataset.islandBankRocks='map-baru-original';})
   .catch(e=>{console.warn('Batu Map Baru tidak tersedia di tepian Konsep Lama',e);});
  const grass3d=lakeHillSurface&&(studioMode||islandRelease?.data.grass3d)?createGrassBrushLayer(islandBounds,lakeHillSurface,undefined,islandRelease?.data.grass3d):undefined;
  const tickStudioGrass=grass3d?mountStudioGrass(scene,grass3d,host):undefined;
  const softFalls=sunShade&&query.get('fallrocks')!=='classic'?lakeHillSurface:undefined;
  const continuousWater=!!riverArt&&query.get('riverflow')!=='classic';
  const waterfallSpray=fullIsland&&continuousWater&&query.get('waterfall')!=='sebelum';
  const tickWatershed=fullIsland?mountIslandWatershed(scene,sunShade,riverArt,rockArt,softFalls,softStones,continuousWater,naturalVillageBank,{enabled:waterfallSpray,small:matchMedia('(pointer: coarse)').matches}):undefined;
  if(waterfallSpray)host.dataset.islandWaterfallSpray=ISLAND_WATERFALL_SPRAY;
  if(continuousWater)host.dataset.islandRiverContinuity=ISLAND_RIVER_CONTINUITY;
  if(softFalls)host.dataset.islandFallStones=ISLAND_FALL_STONES;
  if(lakeHillSurface&&sunShade&&query.get('cliffgrass')!=='classic'){
   const grassAlbedo=islandTiles?.mapBaruGrass&&query.get('cliffgrass')!=='warna'?islandTiles.grass:undefined;
   const hang=mountIslandHangingGrass(scene,lakeHillSurface,grassAlbedo);
   if(hang&&grassAlbedo)host.dataset.islandCliffGrassTexture=ISLAND_CLIFF_GRASS_TEXTURE;
   if(hang){host.dataset.islandHangingGrass=ISLAND_HANGING_GRASS;host.dataset.islandHangingGrassCount=String(hang);}
  }
  if(riverArt)host.dataset.islandRiverPaint=ISLAND_RIVER_PAINT;
  if(islandTiles?.loam)host.dataset.islandSoilAlbedo=ISLAND_SOIL_ALBEDO;
  if(sunShade){host.dataset.islandStoneLook=ISLAND_REFERENCE_STONES;if(islandTiles)host.dataset.islandSurfaceLook=ISLAND_REFERENCE_SURFACE;}
  if(islandTiles?.outcrop)host.dataset.islandCliff=islandTiles.referenceCliff?ISLAND_REFERENCE_CLIFF:'painted-outcrop-v1';
  else if(islandTiles?.cliff)host.dataset.islandCliff=ISLAND_CLIFF_RELIEF;
  if(!fullIsland){
  islandFloor(scene,0,(limits.minZ+northEdge)/2,2*xlim,northEdge-limits.minZ,classic?'#83a556':'#919655',lawn);
  islandFloor(scene,0,(southEdge+limits.maxZ)/2,2*xlim,limits.maxZ-southEdge,classic?'#89a052':'#959959',lawn);
  islandFloor(scene,0,classic?limits.minZ-10:-30.8,classic?94:87,classic?20:19.6,'#829157',lawn);
  islandFloor(scene,0,limits.maxZ+7,classic?94:87,14,'#829157',lawn);
  for(const side of [-1,1])islandFloor(scene,side*(xlim+7),-.05,14,limits.maxZ-limits.minZ,'#869554',lawn);
  }
  const villageRoad=!!islandTiles&&sunShade&&query.get('road')!=='classic';
  if(villageRoad){mountVillageRoadChips(scene);host.dataset.islandRoad=ISLAND_VILLAGE_ROAD;}
  if(classic){
   for(const [i,{points,width,level}] of (fullIsland?ISLAND_VILLAGE_LANES:CONCEPT_LANES).entries()){
    paintedTrail(scene,points,width,level,undefined,fullIsland&&(i<3||i===4),islandTiles,sunShade,villageRoad);
   }
   if(fullIsland){
    for(const t of ISLAND_TRAILS)paintedTrail(scene,t.points,t.width,t.hill?.029:.012,t.hill?(villageRoad?(lakeHillSurface??hillHeight):hillHeight):undefined,true,islandTiles,sunShade,villageRoad);
    paintedTrail(scene,ISLAND_NORTH_PATH,ISLAND_NORTH_PATH_WIDTH,.026,lakeHillSurface??hillHeight,true,islandTiles,sunShade,villageRoad);
    paintedTrail(scene,ISLAND_LAKE_TRAIL,ISLAND_LAKE_TRAIL_WIDTH,.030,lakeHillSurface??hillHeight,true,islandTiles,sunShade,villageRoad);
   }
  }else{
   paintedTrail(scene,[[4,8.5],[4,12],[4,16],[4.1,21]],1.30);
   paintedTrail(scene,[[4,2.5],[4,.8],[1.6,-.46],[-1.3,-.54],[-4,-.50],[-4,-1.48]],1.13);
   paintedTrail(scene,[[4,.8],[5.9,-2.5],[5.7,-6.25],[5.75,-10.8],[5.94,-13.55]],1.1);
  }
  if(!fullIsland){
  const liner=new T.Mesh(new T.PlaneGeometry(classic?78:57,6.35).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:classic?'#4e8a8b':'#6e9d7e',roughness:1}));
  liner.position.set(0,-.55,river.z);scene.add(liner);
  }
  let studio:ReturnType<typeof mountMasterplanStudio>|undefined;
  let colliderLayer:ReturnType<typeof createStudioColliderLayer>|undefined,activeStudioSolids:readonly StudioSolid[]=[];
  const studioSlots:StudioSlot[]=[],studioPlacementSet=new Set<typeof placements[number]>(),seen=new Map<string,number>();
  const managed=studioMode||!!publishedIsland;
  const islandTools=managed?await import('./duplicateIslandStudio.ts'):undefined;
  const studioPhysics=managed?await import('./masterplanStudioCollision.ts'):undefined;
  const authored:Record<string,readonly IslandShape[]>=shapes.assets;
  const solids:Record<string,readonly IslandShape[]>={...authored,
   Pohon_Besar:[{type:'cylinder',...ISLAND_TREE_TRUNK}],
   Pohon_Pisang_Tanpa_Buah:[{type:'cylinder',center:[.064,.7117,.1552],radius:.24,height:1.4}],
   Bedengan_Sayur:[{type:'box',center:[0,.07,0],halfExtents:[1.66,.12,1.33]}],
   Bangku_Kayu:[{type:'box',center:[0,.41,0],halfExtents:[.56,.41,.24]}]
  };
  const yardBanana=await yardBananaReady;
  let yardBananaCount=0;
  const treeFactory=fullIsland?createIslandZonedTreeFactory():undefined;
  function placementSolids(p:typeof placements[number]):readonly IslandShape[]{
   const t=fullIsland?islandZonedPlacementInfo.get(p):undefined;
   if(!t||t.species==='randu')return solids[p.asset]??[];
   if(t.species==='pisang')return yardBanana
    ?[ISLAND_UPLOADED_BANANA_ROOT]
    :solids.Pohon_Pisang_Tanpa_Buah;
   return [{type:'cylinder',center:[0,.68,0],radius:ISLAND_SPECIES[t.species].r,height:1.36}];
  }
  const tickPlazaValley=plazaArt&&query.get('background')!=='classic'?mountPlazaValley(scene):undefined;
  if(plazaArt){mountPlazaGarden(scene);host.dataset.islandPlazaArt=ISLAND_PLAZA_ART;}
  const banyanSource=await banyanReady;
  if(banyanSource&&plazaArt)warmBanyanCanopy(banyanSource);
  const banyan=banyanSource?mountIslandBanyan(scene,banyanSource,{small:matchMedia('(pointer: coarse)').matches,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}):undefined;
  if(banyan){
   host.dataset.islandBanyan=ISLAND_BANYAN_REVISION;
   host.dataset.islandBanyanLeaves=String(banyan.leafCount);
   if(islandTools)studioSlots.push(islandTools.createVillageBanyanSlot(banyan.anchor,ISLAND_BANYAN_TRUNK));
  }
  const conceptHits=classic?mountDuplicateConceptDressing(scene,fullIsland,softStones,rockArt,naturalVillageBank):[];
  if(island){
   const managedHits=new Set(managed?[...island.fishingHouses.map(h=>h.hit),...island.plaza.houseHit,...island.clinic.hits]:[]);
   conceptHits.push(...island.hit.filter(hit=>!managedHits.has(hit)));
   host.dataset.islandClinic=ISLAND_CLINIC_REVISION;
   host.dataset.islandPlaza=ISLAND_PLAZA_REVISION;
   host.dataset.islandVillageLayout=ISLAND_KAMPUNG_REVISION;
   host.dataset.islandMosqueLayout=ISLAND_MOSQUE_REVISION;
   host.dataset.islandMarketLayout=ISLAND_MARKET_REVISION;
   if(islandTools){
    for(const [i,h] of island.fishingHouses.entries())studioSlots.push(islandTools.createFishingHouseSlot(h.visual,h.hit,i));
    studioSlots.push(islandTools.createVillageClinicSlot(island.clinic.building,island.clinic.hits));
    studioSlots.push(islandTools.createVillageHeadHouseSlot(island.plaza.house,island.plaza.houseHit));
   }
  }
  const bases=new Map<string,T.Group>(),loader=fullIsland&&!import.meta.env.DEV?islandKitLoader():new GLTFLoader();
  const anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
  const waterMaps=new Set<T.Texture>();const clouds:{m:T.Object3D;x:number}[]=[];
  if(duplicateAssetNames.length!==30)throw Error('Daftar Duplicate Scene tidak lengkap.');
  const assetNames=fullIsland?[...new Set(placements.filter(needsZonedTreeKit).map(p=>p.asset))].filter(n=>!tinyIslandBaked.has(n)&&!(islandTiles&&n==='Jalan_Tanah')):duplicateAssetNames;
  await Promise.all(assetNames.map(async name=>{
   const shared=fullIsland&&!import.meta.env.DEV&&islandAtlasModels.has(name);
   const assetName=shared&&islandBranchVariants.has(name)?name+'-cabang-v4':name;
   const {scene:model}=await loader.loadAsync('./models/'+(shared?'island-vegetation-v1/':'duplicate-scene/')+assetName+'.glb');
   let geometry=0,cutout=false;
   model.traverse(m=>{
    if(!(m instanceof T.Mesh))return;geometry++;m.castShadow=!/Awan|Permukaan_Air|Lumut|Jalan_Tanah|Rumput_Padang|Bukit_Latar|Lahan_Kebun/.test(name);m.receiveShadow=name!=='Awan'&&name!=='Permukaan_Air';
    const roundKit=softStones&&(name==='Batu_Sungai'||name==='Batu_Darat');
    if(roundKit)m.geometry=roundedIslandKitGeometry(name as 'Batu_Sungai'|'Batu_Darat');
    for(const mat of Array.isArray(m.material)?m.material:[m.material]){
     if(!(mat instanceof T.MeshStandardMaterial))continue;
     if(sunShade&&name==='Batu_Darat')mat.color.multiply(new T.Color().setRGB(1.08,1.025,.93));
     if(sunShade&&name==='Batu_Sungai')mat.color.multiply(new T.Color().setRGB(.83,.91,.95));
     if(roundKit){mat.map=null;mat.vertexColors=false;mat.color.set(name==='Batu_Sungai'?'#85877e':'#a09781');}
     if(rockArt&&(name==='Batu_Sungai'||name==='Batu_Darat'||name==='Tebing_Tepian'))applyIslandRockArt(mat,rockArt,name!=='Batu_Darat',roundKit);
     if(mat.map){mat.map.anisotropy=anisotropy;if(mat.alphaTest>0){cutout=true;if(fullIsland&&name==='Pohon_Pisang_Tanpa_Buah')applyGreenPigment(mat);}}
     if(name==='Permukaan_Air'&&mat.map){mat.side=T.DoubleSide;mat.roughness=.8;mat.map.wrapS=T.RepeatWrapping;mat.map.wrapT=T.RepeatWrapping;if(classic){mat.map.repeat.set(2.25,2.1);mat.color.set('#9ce0df');mat.roughness=.46;softMap(mat,.65);}mat.map.needsUpdate=true;waterMaps.add(mat.map);}
    }
   });
   if(!geometry||shared&&!cutout)throw Error('Aset atau tekstur tidak lengkap: '+name);
   bases.set(name,model);dbg.loaded++;notice.textContent='Memuat aset baru… '+dbg.loaded+'/'+assetNames.length;
  }));
  const tinyDecor=new Set(['Rumpun_Rumput','Bunga_Liar','Semak']);
  const clustered=new Map<string,(typeof placements[number] | IslandRootGrass)[]>();
  const crownCache=new Map<string,T.Group>();
  const lakeTreeGround=new Map<typeof placements[number],number>();
  const frontBridgeTree=await bridgeTreeReady,randuGeometry=await randuReady;
  const atlas=frontBridgeTree?frontTreeAlbedo(frontBridgeTree):undefined;
  // Keep the authored scale and root alignment when the leaf sprays get fuller.
  const randuBounds=randuGeometry&&atlas?new T.Box3().setFromObject(randuGeometry,true):undefined;
  let randu:T.Group|undefined;
  if(randuGeometry&&atlas)try{randu=prepareIslandRandu(randuGeometry,atlas);}catch(e){console.warn('Geometri Randu gagal; pakai pohon semula.',e);}
  const randuProfiles=new Set<string>();
  const courtyard=frontBridgeTree&&!randu?createIslandCourtyardBatch(await prepareIslandCourtyardTree(frontBridgeTree)):undefined;
  const randuBatch=randu?createIslandRanduBatch(matchMedia('(pointer: coarse)').matches?4:6):undefined;
  for(const p of placements){
   if(fullIsland&&islandTiles&&p.asset==='Jalan_Tanah')continue;
   if(classic&&tinyDecor.has(p.asset)){let a=clustered.get(p.asset);if(!a){a=[];clustered.set(p.asset,a);}a.push(p);continue;}
   const t=fullIsland?islandZonedPlacementInfo.get(p):undefined;
   const originalBanana=t?.species==='pisang'?yardBanana:undefined;
   if(originalBanana)yardBananaCount++;
   let base=originalBanana||bases.get(p.asset)!;
   let courtyardReplacement=false;
   if(t&&treeFactory){
    const species=t.species;
    if(species==='randu'){
     const crown=createIslandCrown(base,islandCrownProfile(p)),model=randu??frontBridgeTree;
     const landmark=model?mountIslandBridgeTreeVisual(model,crown,p.scale,randu?'Randu Alas Kemarau Rimbun V3':undefined,randuBounds):undefined;
     base=landmark??crown;
     courtyardReplacement=!!landmark;
    }else if(species!=='pisang')base=treeFactory.get(species,p.x,p.z);
   }
   const mesh=base.clone(true);mesh.name=p.asset;mesh.position.set(p.x,p.y,p.z);mesh.rotation.y=p.yaw;mesh.scale.set(p.scale*p.sx,p.scale,p.scale*p.sz);
   if(lakeHillSurface&&t){
    const rooted=isLakeRootTree(p)||t.zone==='bukit'||t.zone==='telaga';
    const ground=lakeHillSurface(p.x,p.z)-(rooted?.11:t.species==='pisang'?.055:.013);
    lakeTreeGround.set(p,ground);mesh.position.y=ground;
    if(rooted)fitIslandLakeRoots(mesh,lakeHillSurface);
    mesh.name=originalBanana?'Rumpun Pisang Pekarangan':ISLAND_SPECIES[t.species].label;
   }
   if(randu&&courtyardReplacement)randuProfiles.add(applyIslandRanduBend(mesh,p.x,p.z).join(','));
   scene.add(mesh);
   if(islandTools&&!/^(Awan|Permukaan_Air|Jalan_Tanah|Rumput_Padang|Lahan_Kebun_Kosong|Tebing_Tepian|Lumut|Jalur_Bukit)$/.test(p.asset)){
    const entry=islandTools.createIslandPlacementSlot(mesh,p,islandTools.islandStudioObjectId(p,seen),placementSolids(p));
    if(t){entry.label=mesh.name;entry.group='Pohon & tanaman';}
    studioSlots.push(entry);
    studioPlacementSet.add(p);
   }
   if(courtyardReplacement){courtyard?.add(mesh);randuBatch?.add(mesh);}
   if(p.asset==='Awan')clouds.push({m:mesh,x:p.x});
  }
  if(yardBananaCount){host.dataset.islandYardBanana='pisang-pekarangan-tersebar-v2';host.dataset.islandYardBananaCount=String(yardBananaCount);}
  if(randuBatch){host.dataset.islandRandu=ISLAND_RANDU_REVISION;host.dataset.islandRanduCount=String(randuBatch.count);host.dataset.islandRanduBendCount=String(randuProfiles.size);host.dataset.islandRanduNear=String(randuBatch.update(camera));}
  if(fullIsland){
   host.dataset.islandTreeZones=ISLAND_TREE_ZONES_REVISION;
   host.dataset.islandTreeZoneCount=String(new Set(islandZonedTrees.map(t=>t.zone)).size);
   host.dataset.islandZonedTreeCount=String(islandZonedTrees.length);
  }
  if(courtyard)courtyard.update(camera);
  const rootGrass=clustered.get('Rumpun_Rumput')??[];
  if(fullIsland)rootGrass.push(...createIslandRootGrass(placements));
  const islandMeadow=fullIsland&&lakeHillSurface?mountIslandMeadow(scene,lakeHillSurface,rootGrass,
   placements.filter(p=>p.asset==='Bunga_Liar'),placements.filter(p=>p.asset==='Semak'),sunShade&&query.get('ground')!=='classic',terrainPaint):undefined;
  if(islandMeadow){if(islandMeadow.trailFlowers)host.dataset.islandTrailFlowers=String(islandMeadow.trailFlowers);if(islandMeadow.lush)host.dataset.islandLushGrass='konsep-lama-zoned-lush-grass-v2';host.dataset.islandGrassRoots=String(islandMeadow.roots);if(islandMeadow.fringe){host.dataset.islandGrassFringe=ISLAND_GRASS_FRINGE;host.dataset.islandGrassFringeCount=String(islandMeadow.fringe);}}
  const batchRoot=new T.Object3D();
  for(const [asset,plants] of clustered){
   if(fullIsland&&tinyIslandBaked.has(asset))continue;
   const base=bases.get(asset)!;base.updateMatrixWorld(true);
   base.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const mesh=new T.InstancedMesh(o.geometry,o.material,plants.length);
    mesh.name=asset;mesh.receiveShadow=true;mesh.castShadow=false;
    for(let i=0;i<plants.length;i++){
     const p=plants[i];batchRoot.position.set(p.x,p.y,p.z);batchRoot.rotation.y=p.yaw;batchRoot.scale.set(p.scale*p.sx,p.scale*('sy' in p?p.sy:1),p.scale*p.sz);batchRoot.updateMatrix();
     mesh.setMatrixAt(i,batchRoot.matrix.clone().multiply(o.matrixWorld));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);
   });
  }
  let studioWalk:HTMLButtonElement|undefined;
  if(studioMode&&island){
   const tools=document.createElement('div');tools.className='sw-island-camera';
   const cameraButton=(label:string,at:T.Vector3,offset:T.Vector3)=>{
    const button=document.createElement('button');button.type='button';button.dataset.cameraPreset=label;button.textContent=label;
    button.onclick=()=>{overviewAt.copy(at);overviewView.copy(offset);orbit.target.copy(at);frameOverview();};
    tools.append(button);
   };
   cameraButton('Keseluruhan',new T.Vector3(-10,0,-4.5),new T.Vector3(11,138,94));
   cameraButton('Rumah',new T.Vector3(-6,1.3,12),new T.Vector3(10,14,22));
   cameraButton('Telaga',new T.Vector3(-32,6.1,-37),new T.Vector3(22,35,32));
   cameraButton('Air terjun',new T.Vector3(-22.2,2.75,-20.9),new T.Vector3(9.2,9.8,16.5));
   cameraButton('Puskesmas',new T.Vector3(...ISLAND_CLINIC_TARGET),new T.Vector3(7.7,12.2,19.6));
   cameraButton('Beringin',new T.Vector3(...ISLAND_BANYAN_TARGET),new T.Vector3(-6.8,4.9,13.3));
   cameraButton('Pusat desa',new T.Vector3(3,0,-13),new T.Vector3(11,62,41));
   cameraButton('Alun-alun',new T.Vector3(...ISLAND_PLAZA_TARGET),new T.Vector3(8.4,21,24.0));
   cameraButton('Nelayan',new T.Vector3(-29.9,1.7,43.1),new T.Vector3(19.5,21.4,27.7));
   studioWalk=document.createElement('button');studioWalk.type='button';studioWalk.dataset.cameraPreset='walk';studioWalk.textContent='Uji jalan';studioWalk.disabled=true;
   studioWalk.onclick=()=>viewButton.click();tools.append(studioWalk);
   studio=(await import('./masterplanStudio.ts')).mountMasterplanStudio({
    map:'lama',host,viewTools:tools,canvas:renderer.domElement,camera,ground:island.groundMeshes[0],pickGround:island.groundMeshes,paintBanks,scene,slots:studioSlots,
    bounds:islandBounds,terrainPaint,grass3d,
    initialSelection:studioSlots.find(s=>s.label==='Rumah utama')?.id,
    surface:(x,z)=>lakeHillSurface?.(x,z)??0,lockCamera:locked=>{orbit.enabled=!locked;},
    testPlayer(){},testWalk:()=>viewButton.click(),
    focus(at,close){const delta=camera.position.clone().sub(orbit.target).normalize().multiplyScalar(close?15:24);
     overviewAt.copy(at);overviewAt.y+=1;overviewView.copy(delta);orbit.target.copy(overviewAt);frameOverview();},
    markCaster(object){materialArt?.(object);grade?.(object);renderer.shadowMap.needsUpdate=true;},onCollidersChanged(specs){activeStudioSolids=specs;colliderLayer?.replace(specs);}
   });
   header.hidden=true;footer.hidden=true;host.dataset.studioMap='lama';
  }
  const appliedIsland=publishedIsland&&lakeHillSurface?await applyIslandPublicRelease(scene,studioSlots,publishedIsland.data.objects,lakeHillSurface,{minX:-ISLAND_WORLD.halfX,maxX:ISLAND_WORLD.halfX,minZ:ISLAND_WORLD.minZ,maxZ:ISLAND_WORLD.maxZ}):undefined;
  if(appliedIsland&&publishedIsland){
   activeStudioSolids=appliedIsland.solids;host.dataset.islandPublicRelease=ISLAND_PUBLIC_RELEASE;
   host.dataset.islandReleaseVersion=publishedIsland.version;host.dataset.islandReleaseObjects=String(appliedIsland.changed);host.dataset.islandReleaseSkipped=String(appliedIsland.skipped);
  }
  if(materialArt){const count=materialArt(scene);if(count)host.dataset.islandMaterialArt=ISLAND_MATERIAL_ART;}
  grade?.(scene);
  dbg.status='ready';notice.hidden=true;renderer.shadowMap.needsUpdate=true;tickBackdrop?.(camera,0);tickPlazaValley?.(camera);renderer.render(scene,camera);
  let animating=true,frame=0;let update=(dt:number)=>{void dt;};let last=performance.now();let time=0;
  function render(now:number){if(!animating)return;const dt=Math.min(.045,(now-last)/1000);last=now;time+=dt;
   tickWatershed?.(time);
   appliedIsland?.update(dt);
   island?.tickFishing(time);
   studio?.update(dt);
   for(const m of waterMaps)m.offset.x=time*.011%1;
   for(const c of clouds)c.m.position.x=c.x+Math.sin(time*.075+c.x*.14)*1.8;
   update(dt);orbit.update();banyan?.update(time,camera);tickPlazaValley?.(camera);tickBackdrop?.(camera,time);tickStudioGrass?.(time);islandMeadow?.update(camera,time);courtyard?.update(camera);if(randuBatch){const n=String(randuBatch.update(camera));if(host.dataset.islandRanduNear!==n)host.dataset.islandRanduNear=n;}renderer.render(scene,camera);frame=requestAnimationFrame(render);
  }
  frame=requestAnimationFrame(render);
  addEventListener('pagehide',e=>{if(e.persisted)return;animating=false;cancelAnimationFrame(frame);ro.disconnect();orbit.dispose();renderer.dispose();},{once:true});
  viewButton.textContent='Menyiapkan pemain…';
  try{
   await RAPIER.init();
   const world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=1/60;const fixed=world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
   const qY=new T.Quaternion(),q=new T.Quaternion(),zUp=new T.Vector3(0,1,0),v=new T.Vector3();
   function box(x:number,y:number,z:number,w:number,h:number,d:number){world.createCollider(RAPIER.ColliderDesc.cuboid(w,h,d).setTranslation(x,y,z),fixed);}
   if(island){
    for(const g of island.colliders){
     const a=g.getAttribute('position'),positions=new Float32Array(a.count*3);
     for(let i=0;i<a.count;i++){positions[i*3]=a.getX(i);positions[i*3+1]=a.getY(i);positions[i*3+2]=a.getZ(i);}
     const indices=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:a.count},(_,i)=>i);
     world.createCollider(RAPIER.ColliderDesc.trimesh(positions,indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES),fixed);
     g.dispose();
    }
   }else{
   box(0,-.35,(limits.minZ+northEdge)/2,xlim,.35,(northEdge-limits.minZ)/2);
   box(0,-.35,(southEdge+limits.maxZ)/2,xlim,.35,(limits.maxZ-southEdge)/2);
   box(xlim,1,0,.42,3,30);box(-xlim,1,0,.42,3,30);box(0,1,limits.minZ,.42+xlim,3,.42);box(0,1,limits.maxZ,.42+xlim,3,.42);
   }
   for(const h of conceptHits){
    qY.setFromAxisAngle(zUp,h.yaw);
    world.createCollider(RAPIER.ColliderDesc.cuboid(h.hx,h.hy,h.hz).setTranslation(h.x,h.y,h.z).setRotation(qY),fixed);
   }
   for(const p of placements){
    if(studioPlacementSet.has(p))continue;
    qY.setFromAxisAngle(zUp,p.yaw);
    for(const c of placementSolids(p)){
     v.set(c.center[0]*p.scale*p.sx,c.center[1]*p.scale,c.center[2]*p.scale*p.sz).applyQuaternion(qY);
     q.copy(qY);if(c.rotation)q.multiply(new T.Quaternion().fromArray(c.rotation));
     const s=p.scale;
     const d=c.type==='box'?RAPIER.ColliderDesc.cuboid(c.halfExtents![0]*s*p.sx,c.halfExtents![1]*s,c.halfExtents![2]*s*p.sz):RAPIER.ColliderDesc.cylinder(c.height!*s/2,c.radius!*s);
     world.createCollider(d.setTranslation(p.x+v.x,(lakeTreeGround.get(p)??p.y)+v.y,p.z+v.z).setRotation(q),fixed);
    }
    if(p.asset==='Jalur_Bukit')world.createCollider(RAPIER.ColliderDesc.trimesh(Float32Array.from(hill.positions,x=>x*p.scale),Uint32Array.from(hill.indices),RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setTranslation(p.x,p.y,p.z).setRotation(qY),fixed);
   }
   if(banyan&&!managed){
    const t=ISLAND_BANYAN_TRUNK;
    world.createCollider(RAPIER.ColliderDesc.cylinder(t.height/2,t.radius).setTranslation(banyan.anchor.position.x,banyan.anchor.position.y+t.center[1],banyan.anchor.position.z),fixed);
   }
   if(studioPhysics){colliderLayer=studioPhysics.createStudioColliderLayer(world,RAPIER.ColliderDesc);colliderLayer.replace(activeStudioSolids);}
   const files=new T.FileLoader();
   const [{model,atlas},walk,run,jump]=await Promise.all([loadCharacterModel(),...['Walking.json','Running.json','Jump.json'].map(n=>files.loadAsync(characterClipURL(n)))] as const);
   const bounds=hasNewCharacterSet?characterBindBounds(model):new T.Box3().setFromObject(model);const sc=1.68/Math.max(.01,bounds.max.y-bounds.min.y);
   model.scale.setScalar(sc);model.position.y=-bounds.min.y*sc;atlas.flipY=true;applyHandPaintedMaterials(model,anisotropy,atlas);model.traverse(o=>{if(o instanceof T.Mesh){o.frustumCulled=false;o.castShadow=false;}});
   const actor=new T.Group();actor.name='Pemain Duplicate Scene';actor.add(model);actor.visible=false;scene.add(actor);
   const shadow=shadowBlob();shadow.visible=false;scene.add(shadow);
   const mixer=new T.AnimationMixer(model);
   const actions=[model.animations[0],...([walk,run,jump] as string[]).map(x=>T.AnimationClip.parse(JSON.parse(x)))].map((c,i)=>{
    removeBakedHipTravel(c,(['idle','walk','run','jump'] as const)[i]);const a=mixer.clipAction(c);if(i===3){a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;}return a;
   });
   let motion=0;actions[0].play();
   const spawnHeight=focusLake?(lakeHillSurface?.(spawnPt.x,spawnPt.z)??hillHeight(spawnPt.x,spawnPt.z)):0;
   const spawn=()=>({x:spawnPt.x,y:spawnHeight+metres+.03,z:spawnPt.z});
   const initial=spawn();
   const body=world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(initial.x,initial.y,initial.z));
   const capsule=world.createCollider(RAPIER.ColliderDesc.capsule(.56,.28),body);
   const controller=world.createCharacterController(.012);controller.enableAutostep(.42,.10,false);controller.enableSnapToGround(.24);controller.setMaxSlopeClimbAngle(Math.PI/3);world.step();
   let follow=false,jumpQueued=false,grounded=false,vy=0,acc=0;const keys=new Set<string>(),fwd=new T.Vector3(),right=new T.Vector3(),scratch=new T.Vector3(),target=new T.Vector3(),delta=new T.Vector3();
   const stick=touch.querySelector<HTMLElement>('.dup-stick')!,knob=stick.querySelector<HTMLElement>('.dup-stick-knob')!;
   const runButton=touch.querySelector<HTMLButtonElement>('.dup-run')!,jumpButton=touch.querySelector<HTMLButtonElement>('.dup-jump')!;
   let stickId:number|null=null,runId:number|null=null,touchX=0,touchZ=0;
   function moveStick(e:PointerEvent){
    const rect=stick.getBoundingClientRect(),radius=rect.width*.34;
    const dx=(e.clientX-rect.left-rect.width/2)/radius,dy=(e.clientY-rect.top-rect.height/2)/radius;
    const length=Math.hypot(dx,dy),clamped=Math.min(1,length),scale=Math.max(0,(clamped-.13)/.87)/(length||1);
    touchX=dx*scale;touchZ=-dy*scale;
    const visual=radius*clamped/(length||1);
    knob.style.transform=`translate(${dx*visual}px,${dy*visual}px)`;
   }
   function stopStick(){
    const id=stickId;stickId=null;touchX=0;touchZ=0;knob.style.transform='';
    if(id!==null&&stick.hasPointerCapture(id))stick.releasePointerCapture(id);
   }
   function stopRun(){
    const id=runId;runId=null;runButton.classList.remove('is-held');
    if(id!==null&&runButton.hasPointerCapture(id))runButton.releasePointerCapture(id);
   }
   function clearInput(){keys.clear();jumpQueued=false;stopStick();stopRun();}
   stick.onpointerdown=e=>{
    if(!follow||stickId!==null||e.button!==0)return;
    e.preventDefault();stick.setPointerCapture(e.pointerId);stickId=e.pointerId;moveStick(e);
   };
   stick.onpointermove=e=>{if(e.pointerId===stickId)moveStick(e);};
   stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===stickId)stopStick();};
   runButton.onpointerdown=e=>{
    if(!follow||runId!==null||e.button!==0)return;
    e.preventDefault();runButton.setPointerCapture(e.pointerId);runId=e.pointerId;runButton.classList.add('is-held');
   };
   runButton.onpointerup=runButton.onpointercancel=runButton.onlostpointercapture=e=>{if(e.pointerId===runId)stopRun();};
   jumpButton.onpointerdown=e=>{if(follow&&e.button===0){e.preventDefault();jumpQueued=true;}};
   jumpButton.onclick=e=>{if(follow&&e.detail===0)jumpQueued=true;};
   touch.oncontextmenu=e=>e.preventDefault();
   function setView(f:boolean){
    if(f&&studio&&!studio.isReady()){studio.warn('Tunggu draf selesai dimuat.');return;}
    if(studio){
     studio.setPlaying(f);header.hidden=!f;footer.hidden=!f;
     if(f){
      const blocked=world.intersectionWithShape(body.translation(),{x:0,y:0,z:0,w:1},capsule.shape,undefined,undefined,capsule,body);
      if(blocked){studio.setPlaying(false);header.hidden=true;footer.hidden=true;studio.warn('Titik mulai pemain tertutup objek. Geser objek dahulu.');return;}
     }
    }
    if(focusSky&&!studioMode)host.classList.toggle('dup-sky-preview',!f);
    follow=f;dbg.view=f?'play':'overview';actor.visible=f;shadow.visible=f;clearInput();
    viewButton.textContent=f?(studio?'Kembali ke Studio':'Lihat peta'):'Jelajahi';
    touch.hidden=!f;footer.textContent=f?'WASD / Panah · Shift lari · Spasi lompat · Geser kamera':'Geser untuk putar kamera · Scroll untuk zoom';
    orbit.minDistance=f||focusSky||focusTrees?7:22;orbit.maxDistance=f?20:fullIsland?210:85;
    orbit.target.copy(f?actor.position.clone().add(new T.Vector3(0,.88,0)):overviewAt);
    if(f){camera.position.copy(orbit.target).add(startViewOffset);orbit.update();renderer.domElement.focus({preventScroll:true});}else frameOverview();
   }
   let lakeSafe:T.Vector3|undefined;
   function reset(checkpoint=false){const s=checkpoint&&lakeSafe?lakeSafe:spawn();body.setTranslation(s,true);body.setNextKinematicTranslation(s);vy=0;grounded=false;}
   actor.position.set(spawnPt.x,spawnHeight+.03,spawnPt.z);
   if(focusLake)actor.rotation.y=-Math.PI/2;
   viewButton.disabled=false;viewButton.textContent='Jelajahi';viewButton.onclick=()=>{if(!follow)music?.startOnExplore();setView(!follow);};if(studioWalk)studioWalk.disabled=false;dbg.actor=true;
   const valid=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','Space']);
   addEventListener('keydown',e=>{
    if(studio&&!follow||!valid.has(e.code)||e.target instanceof HTMLElement&&['BUTTON','A','INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
    e.preventDefault();if(!follow)setView(true);keys.add(e.code);if(e.code==='Space'&&!e.repeat)jumpQueued=true;
   });
   addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',clearInput);
   document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInput();});
   // Drop reset is local to this test scene. Never reads/writes game progress or Studio drafts.
   function step(){
    const pos=body.translation();
    const X=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    const Z=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const moveX=X||Z?X:touchX,moveZ=X||Z?Z:touchZ,amount=Math.min(1,Math.hypot(moveX,moveZ));
    const moving=amount>0;const sprint=runId!==null||keys.has('ShiftLeft')||keys.has('ShiftRight');
    camera.getWorldDirection(fwd);fwd.y=0;fwd.normalize();right.crossVectors(fwd,zUp).normalize();
    scratch.copy(fwd).multiplyScalar(moveZ).addScaledVector(right,moveX).normalize();
    if(jumpQueued&&grounded){vy=5.25;grounded=false;}
    jumpQueued=false;vy=Math.max(-11,vy-9.81/60);
    const speed=(sprint?5.15:3.15)*amount;
    controller.computeColliderMovement(capsule,{x:scratch.x*speed/60,y:(grounded?Math.min(vy,-1.85):vy)/60,z:scratch.z*speed/60});
    const d=controller.computedMovement();grounded=controller.computedGrounded();
    if(grounded&&vy<0)vy=0;
    body.setNextKinematicTranslation({x:pos.x+d.x,y:pos.y+d.y,z:pos.z+d.z});world.step();
    const p=body.translation();if(p.y<-.25){reset();return;}
    if(fullIsland&&inLakeDeepWater(p.x,p.y-metres,p.z)){reset(true);return;}
    if(fullIsland&&grounded&&p.z<-28&&p.x>-20&&p.x<-15&&p.y-metres>7.45)lakeSafe=new T.Vector3(p.x,p.y+.035,p.z);
    if(moving){
     const yaw=Math.atan2(scratch.x,scratch.z),a=actor.rotation.y;
     actor.rotation.y=a+Math.atan2(Math.sin(yaw-a),Math.cos(yaw-a))*.25;
    }
    const to=(!grounded&&Math.abs(vy)>.25)?3:moving?(sprint?2:1):0;
    if(to!==motion){actions[motion].fadeOut(.15);actions[to].reset().fadeIn(.15).play();motion=to;}
   }
   update=(dt)=>{
    if(!follow)return;
    acc=Math.min(.095,acc+dt);
    while(acc>=1/60){step();acc-=1/60;}
    mixer.update(dt);
    const p=body.translation();actor.position.set(p.x,p.y-metres,p.z);dbg.x=p.x;dbg.y=p.y-metres;dbg.z=p.z;
    shadow.position.set(p.x,Math.max(p.y-metres+.009,.012),p.z);shadow.visible=grounded;
    target.copy(actor.position);target.y+=.88;delta.copy(target).sub(orbit.target).multiplyScalar(Math.min(1,dt*8));camera.position.add(delta);orbit.target.add(delta);
   };
   if(!studio&&query.get('mode')==='play')setView(true);
  }catch(error){
   studio?.warn('Objek tetap bisa diedit. Uji jalan belum bisa dimuat.');
   console.error('Duplicate Scene: player failed',error);viewButton.textContent='Pemain belum tersedia';footer.textContent='Mode tinjau tersedia · Pemain gagal dimuat';
  }
 }catch(error){
  dbg.status='error';console.error('Duplicate Scene:',error);notice.hidden=false;notice.textContent='Duplicate Scene gagal dimuat. ';
  const a=document.createElement('a');a.href=returnRoute;a.textContent='Muat ulang';notice.append(a);
 }
}
