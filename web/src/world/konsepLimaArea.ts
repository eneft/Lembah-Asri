import {travelSeconds,currentPaint} from './konsepLimaAreaCurrent.ts';
import {pondPlants} from './konsepLimaAreaPond.ts';
import {mapTurfUV,turfLip} from './konsepLimaAreaTurf.ts';
import {mapCliffUV,bindCliffUV,loadArea4Andesite} from './konsepLimaAreaUV.ts';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {addMarketGateway,addMarketSign,addMarketTradDetails,addMarketVendor,addTraditionalStall,marketGoods} from './duplicateMarketVendors.ts';
import {loadIslandGroundTiles,makeIslandSurfaceMaterial} from './duplicateIslandSurfaceArt.ts';
import {highlandGrid,addOuterLedges,treeShelf,dressRim,dressHill,lakeFlowPaint,plungeStones,terraceFaceOffset} from './konsepLimaAreaHill.ts';
import {loadIslandRockArt} from './duplicateIslandRockArt.ts';
import {loadIslandRiverArt,ISLAND_FRESHWATER_PIGMENT_GLSL} from './duplicateIslandRiverPaint.ts';
import {configureIslandBazaarDaylight,balanceIslandDaylight} from './duplicateIslandBazaarLook.ts';
import {ISLAND_BANYAN_HEIGHT,mountIslandBanyan} from './duplicateIslandBanyan.ts';
import {batch} from './duplicateConceptDressing.ts';
import {loadCharacterModel,characterClipURL} from './newCharacterAssets.ts';
import {removeBakedHipTravel} from './characterAnimation.ts';
import {BRIDGE,DOCK,FALLS_BOTTOM,FALLS_TOP,FIVE_AREAS,HOME,LAKE,LAKE_Y,MOSQUE,PLAZA,ROUTES,STALLS,AREA_GATES,areaAt,spurWeight,nearbyGate,requestAreaEntry,coast,faultDepth,groveRadius,rimDistance,lakeRadius,sandyCoast,pathDistance,riverWidth,riverX,terrainHeight,walkSurface,waterY,type Point,type AreaId} from './konsepLimaAreaLayout.ts';

const noise=(i:number)=>{const n=Math.sin(i*63.51+9.265)*41772.2;return n-Math.floor(n);};
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const box=new T.BoxGeometry(1,1,1),ico=new T.IcosahedronGeometry(.5,1),cone=new T.CylinderGeometry(.27,.46,1,7);
const disk=(r:number,segments=36)=>new T.CircleGeometry(r,segments).rotateX(-Math.PI/2);
export async function mountKonsepLimaArea(root:HTMLElement){
 root.innerHTML=`<main class="lima-area" data-layout="konsep-lama-perbukitan-material-asli-v4"><header><strong>Lembah Asri · 5 Area</strong><nav aria-label="Area peta"></nav><button class="lima-mode">Tes jalan</button><a href="?scene=duplicate&map=konsep-lama">Map sebelumnya</a></header><div class="lima-tip">Memuat pulau…</div><button class="lima-enter" hidden></button><div class="lima-pad" hidden><button data-m="up" aria-label="Maju">▲</button><span><button data-m="left" aria-label="Kiri">◀</button><button data-m="down" aria-label="Mundur">▼</button><button data-m="right" aria-label="Kanan">▶</button></span></div></main>`;
 const host=root.firstElementChild as HTMLElement,nav=host.querySelector('nav')!,tip=host.querySelector('.lima-tip')!,pad=host.querySelector('.lima-pad') as HTMLElement,mode=host.querySelector('.lima-mode') as HTMLButtonElement,enter=host.querySelector('.lima-enter') as HTMLButtonElement;
 const style=document.createElement('style');style.textContent=`
 .lima-area{position:fixed;inset:0;background:#77adbb;color:#2d3829;font:600 13px system-ui;overflow:hidden}.lima-area canvas{display:block;touch-action:none}.lima-area header,.lima-tip{position:absolute;z-index:1;background:#fff5dfed;border:1px solid #9d865d;border-radius:12px;box-shadow:0 2px 7px #342c2940}.lima-area header{inset:12px 12px auto;display:flex;align-items:center;gap:9px;padding:8px 10px;flex-wrap:wrap}.lima-area nav{display:flex;flex-wrap:wrap;gap:4px;flex:1}.lima-area button,.lima-area a{font:inherit;color:inherit;background:#fff8e7;text-decoration:none;border:1px solid #b3a585;border-radius:7px;padding:7px;cursor:pointer}.lima-area button[aria-pressed=true]{background:#567644;color:white}.lima-tip{bottom:12px;right:12px;padding:8px 10px}.lima-area .lima-enter{position:absolute;z-index:2;left:50%;bottom:60px;transform:translateX(-50%);padding:11px 17px;border-color:#746543;background:#ffefd0;white-space:nowrap}.lima-pad{position:absolute;bottom:15px;left:15px;z-index:1;text-align:center;touch-action:none}.lima-pad button{width:45px;height:42px;background:#fff5dfdb}.lima-pad span{display:block}@media(max-width:630px){.lima-area .lima-enter{bottom:112px;max-width:calc(100% - 16px);white-space:normal}.lima-area header{gap:5px;inset:6px 6px auto;font-size:11px}.lima-area nav{order:2;flex-basis:100%}.lima-area header strong{flex:1}.lima-tip{font-size:10px;right:6px;bottom:6px}}`;
 host.append(style);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 host.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color('#9fcccc');scene.fog=new T.Fog('#9fcccc',252,374);
 const hemi=new T.HemisphereLight('#fff1cb','#596a45',2.12);scene.add(hemi);
 const sun=new T.DirectionalLight('#fff3d2',2.10);sun.position.set(-44,79,38);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-62,right:62,top:58,bottom:-58,near:1,far:180});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0005;sun.shadow.normalBias=.09;scene.add(sun);configureIslandBazaarDaylight(scene,renderer,hemi,sun,true);balanceIslandDaylight(renderer,hemi,sun);
 scene.background=new T.Color('#a7cccf');scene.fog=new T.Fog('#a7cccf',252,374);
 const camera=new T.PerspectiveCamera(42,1,.12,380),orbit=new OrbitControls(camera,renderer.domElement);
 orbit.maxPolarAngle=Math.PI*.48;orbit.minDistance=8;orbit.maxDistance=263;orbit.enableDamping=true;
 let focus:Point=[0,0],overview=true,playing=false,hillView=false;
 const fit=()=>{
  const a=overview?Math.min(1.68,Math.max(1,1.42/camera.aspect)):1;
  if(hillView){const k=camera.aspect<.8?1.34:1;orbit.target.set(15.0,9.0,-21.7);camera.position.set(15+23*k,9+43*k,-21.7+67*k);}
  else{const y=overview?2:terrainHeight(...focus);orbit.target.set(focus[0],y+.4,focus[1]);camera.position.set(focus[0]+(overview?0:4.5),y+(overview?114*a:20),focus[1]+(overview?108*a:25));}
  orbit.update();
 };
 const resize=()=>{const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/Math.max(1,h);camera.fov=camera.aspect<.8?58:42;camera.updateProjectionMatrix();renderer.setSize(w,h);if(!playing)fit();};
 const ro=new ResizeObserver(resize);ro.observe(host);resize();
 const ground=highlandGrid();
 const p=ground.getAttribute('position'),trailBlend=[],beachBlend=[],joints=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=terrainHeight(x,z),n=coast(x,z);p.setY(i,y);
  const trailCross=ROUTES.reduce((best,r)=>Math.min(best,pathDistance(x,z,r.points)/r.half),2.4);
  joints.push(faultDepth(x,z));
  const rim=z< -15&&x> -4&&x<33?Math.abs(rimDistance(x,z)):10;
  const outlet=z> -25?T.MathUtils.smoothstep(Math.abs(x-riverX(z)),3.1,5.2):1;
  trailBlend.push(Math.min(trailCross,rim*(1.11+.12*Math.sin(.75*x+.57*z))+2.4*(1-outlet)));
  beachBlend.push(clamp((n-.855)*9)*clamp(sandyCoast(x,z)*1.35));
 }
 ground.computeVertexNormals();
 const normals=ground.getAttribute('normal');
 for(let i=0;i<p.count;i++){
  const nx=normals.getX(i),ny=normals.getY(i),nz=normals.getZ(i);
  if(ny>.89)continue;
  const x=p.getX(i),z=p.getZ(i),offset=terraceFaceOffset(x,p.getY(i),z,Math.hypot(nx,nz)/Math.max(.05,ny));
  p.setX(i,x+nx*offset);p.setZ(i,z+nz*offset);
 }
 ground.setAttribute('layoutJoint',new T.Float32BufferAttribute(joints,1));
 ground.setAttribute('layoutTrail',new T.Float32BufferAttribute(trailBlend,1));ground.setAttribute('layoutBeach',new T.Float32BufferAttribute(beachBlend,1));ground.computeVertexNormals();
 mapCliffUV(ground);
 mapTurfUV(ground);
 const tx=new T.TextureLoader(),anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 // Use the main Konsep Lama terrain shader and the actual tiles it already ships.
 const [tiles,rockMap,riverArt,andesite,meadow,packedEarth]=await Promise.all([
  loadIslandGroundTiles(anisotropy,true,true,true,true,true),loadIslandRockArt(Math.min(4,anisotropy)),loadIslandRiverArt(Math.min(4,anisotropy)),
  loadArea4Andesite(anisotropy),tx.loadAsync('./textures/terrain/spring_meadow_ground.webp'),
  tx.loadAsync('./textures/terrain/village_trodden_earth.jpg'),
 ]);
 packedEarth.colorSpace=T.SRGBColorSpace;packedEarth.wrapS=packedEarth.wrapT=T.MirroredRepeatWrapping;packedEarth.anisotropy=anisotropy;
 meadow.colorSpace=T.SRGBColorSpace;meadow.wrapS=meadow.wrapT=T.RepeatWrapping;meadow.anisotropy=anisotropy;
 tiles.matchGrassLook=!!tiles.mapBaruGrass;
 const mat=makeIslandSurfaceMaterial(tiles,'turf',true);
 const baseCompile=mat.onBeforeCompile,materialKey=mat.customProgramCacheKey();
 mat.onBeforeCompile=(shader,renderer)=>{
  baseCompile.call(mat,shader,renderer);
  bindCliffUV(shader);
  shader.uniforms.packedEarth={value:packedEarth};
  shader.uniforms.shelfGrass={value:meadow};
  shader.uniforms.bankStone={value:riverArt.bed};
  shader.uniforms.highlandTile={value:rockMap};
  shader.uniforms.andesite={value:andesite};
  shader.fragmentShader='uniform sampler2D highlandTile,shelfGrass,packedEarth;\n'+shader.fragmentShader;
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
    attribute vec3 turfChart;
    attribute float layoutJoint,layoutTrail,layoutBeach;
    varying vec3 turfUV;
    varying float jointDepth,islandTrailCross,islandBeachWeight;
  `).replace('islandNorm=normal;',`islandNorm=normal;
    turfUV=turfChart; jointDepth=layoutJoint; islandTrailCross=layoutTrail; islandBeachWeight=layoutBeach;
  `);
  shader.fragmentShader=shader.fragmentShader
   .replace('vec2(-7.1,14.65)','vec2(-35.,-16.85)')
   .replace('fallFootStoneBlend(islandWorld)','0.0')
   .replace('fringe.a*crestMask','fringe.a*crestMask*(1.-highland)*(1.-exposed)')
   .replace('painted = mix(mix(grassColor,soil,soilBand),rockPigment,max(stoneFace,0.0));',`
    // Retain the original palette outside the exposed faces.
    float hill=smoothstep(1.8,4.9,islandWorld.y)*smoothstep(-15.,-7.,xz.x)*(1.-smoothstep(-1.,4.,xz.y));
    vec3 neutral=vec3(dot(rockPigment,vec3(.2126,.7152,.0722)))*vec3(1.03,1.00,.91);
    rockPigment=mix(rockPigment,neutral,(1.-hill)*smoothstep(3.,11.7,islandWorld.y)*.48);
    float highland=smoothstep(-7.5,-4.,xz.x)*(1.-smoothstep(-13.6,-9.4,xz.y));
    highland=max(highland,smoothstep(20.3,23.,xz.x)*(1.-smoothstep(-3.,5.,xz.y)));
    float bedLine=islandWorld.y*.54+xz.x*.052+.14*sin(xz.y*.52)+.18*sin(xz.x*.39+xz.y*.23);
    float joint=fract(bedLine+(rock.a-.5)*.22);
    float cleft=(1.-smoothstep(.015,.14,joint))*smoothstep(.12,.80,rock.a+.24*sin(xz.x*.82+xz.y*.56));
    float shelf=smoothstep(.62,.93,joint);
    rockPigment*=mix(vec3(1.),vec3(.88,.95,1.02)*(.94-.31*cleft+.14*shelf),hill*(1.-highland));
    // Keep the old material outside the preview escarpment. One UV set
    // follows the lip, returns, scree and floor down to the waterline.
    float falls=smoothstep(-6.,-.5,xz.x)*(1.-smoothstep(29.,35.,xz.x))
      *smoothstep(-22.,-18.7,xz.y)*(1.-smoothstep(-11.,-9.4,xz.y));
    falls=max(falls,smoothstep(20.3,21.5,xz.x)*(1.-smoothstep(25.,30.,xz.x))*
      smoothstep(-12.,-11.,xz.y)*(1.-smoothstep(-7.,-4.,xz.y)));
    vec2 lean=vec2(.075,-.043)*islandWorld.y+.31*sin(xz*.71+islandWorld.y*.38);
    mat2 tilt=mat2(.91,.41,-.41,.91);
    vec3 sideRock=texture2D(highlandTile,tilt*(islandWorld.zy+lean)*.29).rgb;
    vec3 frontRock=texture2D(highlandTile,tilt*(islandWorld.xy-lean)*.29).rgb;
    vec3 mineral=mix(sideRock,frontRock,side);
    float cut=smoothstep(.24,.97,jointDepth)*smoothstep(6.,10.,islandWorld.y);
    // Break mirrored tile symmetry with the project's smaller painted facets.
    vec2 faceUV=vec2(dot(xz,vec2(.83,.56)),islandWorld.y);
    vec3 chips=texture2D(outcrop,tilt*faceUV*.36+lean*.12).rgb;
    vec3 flecks=texture2D(outcrop,tilt*faceUV*.93).rgb;
    float pigment=dot(chips*.69+flecks*.31,vec3(.28,.58,.14));
    mineral=mix(mineral,vec3(.42,.33,.24),.47)*clamp(.78+1.04*pigment,.79,1.44);
    float sun=smoothstep(-.37,.72,dot(n,normalize(vec3(.76,.64,.32)))+.21*(mineral.g-.27));
    vec3 tint=mix(vec3(.76,.89,1.04),vec3(1.52,1.23,.88),sun*(1.-cut));
    float crest=smoothstep(11.6,15.6,islandWorld.y+1.6*(chips.g-.3));
    float facets=.84+.21*smoothstep(.17,.37,chips.g)+.14*smoothstep(.08,.34,flecks.g);
    tint*=mix(vec3(.87,.96,1.09),vec3(1.31,1.16,.98),crest)*facets;
    rockPigment=mix(rockPigment,(mineral*(1.02-.22*cut)+vec3(.042,.035,.033))*tint,highland);
    stoneFace=max(stoneFace,highland*(1.-smoothstep(.62,.85,n.y)));
    float scarp=smoothstep(-19.,-17.,xz.y)*(1.-smoothstep(-12.4,-10.,xz.y))*smoothstep(-3.,2.,xz.x)*(1.-smoothstep(27.,32.,xz.x));
    stoneFace=max(stoneFace,scarp*smoothstep(6.1,7.45,islandWorld.y)*(1.-smoothstep(14.1,15.35,islandWorld.y)));
    rock.a=mix(rock.a,mineral.g,highland);
    // These visible banks continue beyond the waterfall's UV blend.
    // Follow the low western spur and the eastern switchback separately.
    // Keep trail, flat grass, beach and the market floor on their own tiles.
    float west=smoothstep(-7.5,-5.,xz.x)*(1.-smoothstep(18.8,20.3,xz.x))
      *smoothstep(-16.,-11.,xz.y)*(1.-smoothstep(-4.2,-3.45,xz.y));
    float east=smoothstep(20.3,24.,xz.x)*(1.-smoothstep(52.,55.,xz.x))
      *smoothstep(-29.,-23.,xz.y)*(1.-smoothstep(2.5,5.,xz.y));
    float spur=smoothstep(-25.7,-22.5,xz.x)*(1.-smoothstep(-7.,-3.,xz.x))
      *smoothstep(-26.,-23.6,xz.y)*(1.-smoothstep(-14.,-10.,xz.y));
    float shoulder=max(spur,max(west,east))*smoothstep(.82,1.62,islandWorld.y)
      *smoothstep(1.04,1.48,islandTrailCross)*(1.-islandBeachWeight);
    float exposed=shoulder*smoothstep(.095,.23,bank+.045*(edge-bank));
    float coverage=max(falls,exposed);
    if(coverage>0.){
     vec3 w=cliffWeights(n);
     vec3 stone=cliffPaint(w,n,cut,1.);
     float litLip=smoothstep(.24,.78,n.y-.31*n.x+.24*(pigment-.3));
     stone*=mix(vec3(1.),vec3(1.28,1.14,.94),litLip*exposed*(1.-falls));
     vec3 gravel=cliffSample(bankStone,w,cliffCoord,.275);
     float variation=(gravel.g-.25)*1.7+(stone.r-.35)*.61;
     float toe=1.-smoothstep(2.3,6.9,islandWorld.y+variation);
     float floorWeight=smoothstep(.33,.86,n.y);
     float edgeStone=(1.-smoothstep(4.2,7.7,cliffWater.x+variation))*toe;
     float rim=smoothstep(13.15,14.95,islandWorld.y)*(1.-smoothstep(.70,.97,n.y+variation*.2));
     float talus=max(edgeStone,smoothstep(.08,.50,1.-n.y)*toe);
     float chipsAtFoot=talus*(.16+.63*floorWeight);
     vec3 scree=mix(stone,gravel*vec3(.89,.96,1.07),chipsAtFoot);
     // Gravel is confined to the plunge pool. Keep the crystal faces
     // of the same andesite visible on the shallower side cuts.
     rockPigment=mix(rockPigment,mix(stone,scree,falls),coverage);
     stoneFace=max(stoneFace,exposed);
     stoneFace=max(stoneFace,falls*max(rim,talus));
     rock.a=mix(rock.a,dot(rockPigment,vec3(.26,.6,.14)),coverage);
    }
    float grassPatch=(islandPatch-.5)*.40+.047*sin(xz.x*.81+sin(xz.y*.64))*cos(xz.y*.67);
    grassColor*=1.+hill*grassPatch*vec3(1.40,.99,.60);
    float tuft=texture2D(grass,xz*.71+.12*lean).g;
    float mottling=clamp((tuft-.30)*1.7+grassPatch*1.3,-.37,.41);
    grassColor*=mix(vec3(1.),vec3(1.04,.94,.55)+mottling*vec3(1.55,.94,.41),highland);
    painted=mix(mix(grassColor,soil,soilBand),rockPigment,stoneFace);
   `)
   .replace('#include <common>',`#include <common>
    varying vec3 turfUV;
    varying float jointDepth,islandTrailCross,islandBeachWeight;
  `).replace('diffuseColor.rgb=painted*.78;',`
   // Same footpath albedo, painted into this island's continuous terrain.
   vec3 dirtTile=texture2D(earth,xz*.46+vec2(.23,.71)).rgb;
   vec3 roadPigment=earthColor*.33+dirtTile*.57+vec3(.073,.043,.014);
   float grain=dot(texture2D(earth,xz*.84).rgb-dirtTile,vec3(.2126,.7152,.0722));
   float fray=.09*sin(xz.x*4.1+xz.y*3.7)*cos(xz.y*2.9-xz.x*.69)+clamp(grain*.43,-.10,.10);
   float road=1.-smoothstep(.64,1.18,islandTrailCross+fray);
   float upland=hill*smoothstep(.6,.86,n.y);
   float brokenEdge=clamp((dirtTile.g-.16)*1.35+.11*sin(xz.x*2.5+xz.y*1.7),-.23,.23);
   road=mix(road,1.-smoothstep(.64,1.50,islandTrailCross+brokenEdge),upland);
   roadPigment*=mix(vec3(1.),vec3(1.12,1.02,.88)*(.98+clamp(grain,-.16,.16)),upland);
   roadPigment*=mix(vec3(1.),vec3(1.19,1.06,.85)*clamp(.97+grain*.95,.75,1.23),highland);
   // Two scales of the original brushwork. The fine strokes break up
   // the path edges without changing the width of the walkable route.
   vec2 field=turfUV.xy;
   mat2 twist=mat2(.8,.6,-.6,.8);
   vec3 blades=texture2D(shelfGrass,field/3.8).rgb;
   vec3 wash=texture2D(shelfGrass,twist*field/10.6).rgb;
   vec3 sand=texture2D(earth,field/5.7).rgb;
   vec3 grit=texture2D(earth,twist*field/2.84).rgb;
   float lush=clamp(.50+2.3*(wash.g-.33)+1.35*(blades.g-.33)+.38*(sand.r-.31),0.,1.);
   vec3 spring=mix(vec3(.042,.157,.012),vec3(.216,.411,.032),lush);
   spring*=.62+1.08*blades.g;
   spring*=.86+.38*wash.g+.11*grit.r;
   float fleck=clamp(2.56*(grit.g-.18)+1.72*(sand.g-.18),-.34,.42);
   vec3 loam=vec3(.555,.426,.174)*(1.+fleck)+.23*sand;
   vec3 scuff=texture2D(packedEarth,twist*field/3.75+.14*wash.rg).rgb;
   loam*=clamp(.73+1.06*scuff.g,.66,1.34);
   float local=turfUV.z*(1.-islandBeachWeight);
   float level=smoothstep(.77,.95,n.y)*(1.-stoneFace);
   float verge=islandTrailCross+.30*(wash.g-.34)+.61*fleck+1.05*(blades.g-.33);
   float worn=1.-smoothstep(.4,1.49,verge);
   painted=mix(painted,spring,local*level);
   road=mix(road,worn,local);
   roadPigment=mix(roadPigment,loam,local);
   vec3 beachPigment=mix(earthColor,vec3(.52,.405,.248),.48);
   painted=mix(mix(painted,beachPigment,islandBeachWeight*.90),roadPigment,road);
   ${tiles.matchGrassLook?'meadowFace*=1.-max(road,islandBeachWeight);':''}
   diffuseColor.rgb=painted*.78;
  `);
 };
 mat.customProgramCacheKey=()=>materialKey+'|lima-area-turf-v1';
 const surface=new T.Mesh(ground,mat);surface.receiveShadow=true;scene.add(surface);
 host.dataset.terrainMaterial='konsep-lama-turf-outcrop-path';
 if(tiles.edge){
  const fringe=new T.Mesh(turfLip(ground),new T.MeshBasicMaterial({
   map:tiles.edge,side:T.DoubleSide,alphaTest:.42,vertexColors:true,toneMapped:false,color:new T.Color(1.26,1.14,.44)
  }));
  fringe.name='Rumput bibir tebing';scene.add(fringe);
 }
 addOuterLedges(scene,mat);
 const water=tx.load('./textures/terrain/creek_water_painterly_illustrated.webp');water.wrapS=water.wrapT=T.RepeatWrapping;water.colorSpace=T.SRGBColorSpace;
 const tex=(rx:number,ry:number)=>{const t=water.clone();t.repeat.set(rx,ry);t.needsUpdate=true;return t;};
 const seaTex=tex(51,51),sea=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#398c97',map:seaTex,roughness:.50}));sea.position.y=.012;scene.add(sea);
 const riverTime={value:0};
 const lakeGeo=disk(1,72),lp=lakeGeo.getAttribute('position');
 for(let i=1;i<lp.count;i++){
  const u=lp.getX(i),v=lp.getZ(i);let a=0,b=1.5;
  for(let k=0;k<14;k++){const t=(a+b)*.5;if(lakeRadius(LAKE[0]+u*11.8*t,LAKE[1]+v*8.6*t)<.995)a=t;else b=t;}
  lp.setXYZ(i,u*11.8*a,0,v*8.6*a);
 }
 const lakeMat=new T.ShaderMaterial({uniforms:{paint:{value:riverArt.paint},bed:{value:riverArt.bed},time:riverTime},
  vertexShader:`varying vec2 basinP;void main(){vec4 world=modelMatrix*vec4(position,1.);basinP=world.xz;gl_Position=projectionMatrix*viewMatrix*world;}`,
  fragmentShader:`uniform sampler2D paint,bed;uniform float time;varying vec2 basinP;
  ${currentPaint}
  ${lakeFlowPaint}
  void main(){gl_FragColor=vec4(lakeWater(basinP,time),1.);
  #include <colorspace_fragment>
  }`});
 const lake=new T.Mesh(lakeGeo,lakeMat);lake.position.set(LAKE[0],LAKE_Y,LAKE[1]);scene.add(lake,pondPlants());
 const wash=new T.BufferGeometry(),washP=[],washC=[],washI=[],segs=320;
 for(let i=0;i<=segs;i++){
  const a=i*Math.PI*2/segs,u=Math.cos(a)*57,v=Math.sin(a)*45;let lo=.76,hi=1.34;
  for(let j=0;j<15;j++){const q=(lo+hi)*.5;if(coast(u*q,v*q)<.982)lo=q;else hi=q;}
  const variation=.72+.19*Math.sin(a*33)+.08*Math.sin(a*51),nearOutlet=v>0&&Math.abs(u*lo-riverX(v*lo))<riverWidth(v*lo)+1.3;
  for(let j=0;j<4;j++){const r=lo+[.002,.013,.025,.043][j]*variation;washP.push(u*r,.039,v*r);washC.push(.88,.97,.96,(nearOutlet?.18:1)*[0,.53,.30,0][j]*variation);}
  if(i)for(let j=0;j<3;j++){const k=i*4+j;washI.push(k-4,k,k-3,k,k+1,k-3);}
 }
 wash.setIndex(washI);wash.setAttribute('position',new T.Float32BufferAttribute(washP,3));wash.setAttribute('color',new T.Float32BufferAttribute(washC,4));
 const breakers=new T.Mesh(wash,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}));scene.add(breakers);
 const nSeg=222,rGeom=new T.PlaneGeometry(1,1,16,nSeg).rotateX(-Math.PI/2),rp=rGeom.getAttribute('position'),ru=rGeom.getAttribute('uv');
 const arrival=new Float32Array(rp.count);
 let seconds=0,course=0,previousZ=-25,previousY=waterY(-25);
 for(let row=0;row<=nSeg;row++){
  const z=-25+row/nSeg*72,y=waterY(z)+.018;
  if(row)seconds+=travelSeconds(previousZ,z);
  arrival.fill(seconds,row*17,(row+1)*17);
  course+=Math.hypot(z-previousZ,y-previousY,riverX(z)-riverX(previousZ));previousZ=z;previousY=y;
  const cx=riverX(z),w=riverWidth(z);
  const shore=(side:number)=>{
   if(z< -21||z>7.4)return w*1.025;
   let d=w*.80;
   while(d<w+2.65&&terrainHeight(cx+side*d,z)<y+.09)d+=.13;
   const blend=T.MathUtils.smoothstep(z,-21,-18)*(1-T.MathUtils.smoothstep(z,4,7.4));
   const pool=T.MathUtils.smoothstep(z,FALLS_BOTTOM-.1,FALLS_BOTTOM+1.6);
   return T.MathUtils.lerp(w*1.025,d+.14,blend*pool);
  };
  const left=shore(-1),right=shore(1);
  for(let j=0;j<=16;j++){const i=row*17+j,u=j/16;rp.setXYZ(i,cx+(2*u-1)*(u<.5?left:right),y,z);ru.setXY(i,u,course);}
 }
 rGeom.setAttribute('arrival',new T.BufferAttribute(arrival,1));
 rGeom.computeVertexNormals();
 const river=new T.Mesh(rGeom,new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{stones:{value:plungeStones.map(([x,z,w])=>new T.Vector3(x,z,w))},time:riverTime,paint:{value:riverArt.paint},bed:{value:riverArt.bed},foam:{value:riverArt.foam}},
 vertexShader:`attribute float arrival;varying float travel;varying vec2 streamUV; varying vec3 streamP;
 void main(){travel=arrival;streamUV=uv;streamP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float time;uniform sampler2D paint,bed,foam;varying vec2 streamUV; varying vec3 streamP;
 uniform vec3 stones[4];varying float travel;
 ${currentPaint}
  ${lakeFlowPaint}
 ${ISLAND_FRESHWATER_PIGMENT_GLSL}
 void main(){
  float x=streamUV.x*2.-1., along=streamUV.y, z=streamP.z;
  float edge=smoothstep(.47,.97,abs(x)+.018*sin(along*6.-time*.7));
  vec3 pool=islandFreshwaterPigment(paint,x,along,time);
  vec3 shallows=mix(vec3(.10,.29,.246),texture2D(bed,vec2(x*1.6,along*.27)).rgb*.58,.41);
  vec3 col=mix(pool*.88,shallows,edge*.76);
  float ribbon=smoothstep(${(FALLS_TOP-.35).toFixed(2)},${FALLS_TOP.toFixed(2)},z)*(1.-smoothstep(${FALLS_BOTTOM.toFixed(2)},${(FALLS_BOTTOM+.64).toFixed(2)},z));
  float crush=smoothstep(${(FALLS_BOTTOM-.21).toFixed(2)},${(FALLS_BOTTOM+.24).toFixed(2)},z)*(1.-smoothstep(${(FALLS_BOTTOM+1.0).toFixed(2)},${(FALLS_BOTTOM+3.25).toFixed(2)},z));
  float parcel=travel-time;
  float upper=1.-smoothstep(4.,7.4,z);
  float crest=runningCrests(x,travel,time);
  vec2 foamUV=fract(vec2(x*.73,(along-time*.42)*.23));
  float froth=texture2D(foam,foamUV).a*smoothstep(.025,.125,min(foamUV.y,1.-foamUV.y));
  // Crossfade samples rather than unbounded phases at the Area 4 boundary.
  vec2 advected=fract(vec2(x*.73,parcel*.61));
  froth=mix(froth,texture2D(foam,advected).a*smoothstep(.025,.125,min(advected.y,1.-advected.y)),upper);
  float feed=smoothstep(-22.7,-17.1,z);
  col=mix(lakeWater(streamP.xz,time),col,feed);
  float flow=parcel*4.2;
  float warp=sin(flow*.81+x*4.)*.34+sin(flow*.29-x*9.)*.29;
  float brush=texture2D(paint,vec2(.09+.82*streamUV.x,flow*.083)).g;
  float strand=pow(max(0.,sin(x*36.+2.1*sin(x*16.)+warp*3.2)),4.)*smoothstep(.06,.31,brush+froth*.24);
  float broken=.44+.56*smoothstep(-.6,.75,sin(flow*2.4+x*18.+warp));
  float streak=pow(.5+.5*sin(x*55.+3.*sin(x*13.)+warp*2.+flow*.13),3.);
  float spray=smoothstep(-17.,-14.6,z)*(.35+.65*abs(x));
  streak*=.62+.38*sin(flow*1.47+x*23.+warp);
  float body=(.13+.63*strand*broken+.35*streak+.14*brush+.48*spray)*(1.-smoothstep(.63,1.,abs(x))*.84);
  float lipLight=1.-smoothstep(.09,.72,abs(z+17.36+.14*warp));
  body+=lipLight*.64+.13*pow(abs(x),4.)+.19*spray;
  // Veins of clear blue separate broken, faster white strands.
  float sheet=sin(x*29.+.9*sin(x*17.)+.57*warp);
  float jet=smoothstep(.42,.98,sheet)*(.55+.45*broken);
  vec3 curtain=mix(vec3(.018,.18,.32),vec3(.16,.53,.68),brush*.65+.21*sheet+.19);
  body=clamp(body*.65+.46*jet+.08*spray,0.,1.);
  // The same packet stretches into narrow fast jets over the brink.
  float threads=.5+.5*sin(47.*x+1.6*sin(x*18.)+.59*sin(parcel*7.+x*11.));
  float rush=smoothstep(.36,.95,threads)*smoothstep(-.38,.86,sin(parcel*10.+x*12.));
  body=clamp(body*.76+.42*rush+crest*(.12+.52*threads),0.,1.);
  col=mix(col,curtain,ribbon);
  col=mix(col,vec3(.74,.92,.89),ribbon*body);
  float impact=crush*(1.-smoothstep(.55,1.,abs(x)))*(.62+.50*froth+.15*sin(along*8.+x*12.-time));
  vec2 eddy=vec2(x,(z+14.55)*.49);
  float boil=length(eddy)+.09*sin(17.*x+time*2.)+.07*sin(9.*z-time*3.);
  impact=max(impact,crush*(1.-smoothstep(.68,1.06,boil))*(.59+.42*froth));
  float aerated=smoothstep(-14.95,-14.35,z)*(1.-smoothstep(-13.7,-10.4,z));
  vec2 swirl=vec2(x*.57,along*.16-time*.22)+.06*vec2(sin(boil*6.),cos(boil*9.));
  float ripples=texture2D(foam,fract(swirl)).a;
  impact=max(impact,aerated*(.37+.41*ripples+.36*froth)*(1.-smoothstep(.64,.99,abs(x))));
  // Broken foam at the sides of the impact zone meets the exposed rocks.
  vec2 foamP=streamP.xz-vec2(16.4,-13.55);
  float ring=length(foamP*vec2(.52,.68))+.11*sin(foamP.x*7.+time)+.08*sin(foamP.y*11.-time*2.);
  float arcFoam=1.-smoothstep(.035,.16,abs(ring-.96-.06*sin(time*3.)));
  impact=max(impact,aerated*(.55+.31*froth+.26*arcFoam)*(1.-smoothstep(1.03,1.47,ring)));
  float wake=0.;
  if(z> -15.&&z< -6.){
   for(int i=0;i<4;i++){
    vec2 q=(streamP.xz-stones[i].xy)/stones[i].z;
    float arc=abs(length(q*vec2(1.24,.96))-.79-.06*sin(q.x*7.-time*2.));
    wake=max(wake,(1.-smoothstep(.025,.145,arc))*(1.-smoothstep(.32,1.,q.y)));
   }
  }
  col=mix(col,col*vec3(.79,1.22,1.32),smoothstep(-15.,-13.,z)*(1.-smoothstep(-11.,-9.4,z)));
  col=mix(col,vec3(.89,.97,.94),clamp(impact+wake*(.34+.56*froth)+edge*froth*.17*(1.-ribbon),0.,.93));
  // Keep the downstream river and bridge on the original material.
  float reach=smoothstep(-14.6,-12.1,z)*(1.-smoothstep(4.,7.4,z));
  float drift=parcel*2.45;
  float curl=sin(4.3*drift+8.*x+sin(7.*x+drift))+.65*sin(9.3*drift-4.*x);
  float sparkle=smoothstep(1.43,1.65,curl)*smoothstep(.13,.56,brush);
  float bankWave=abs(x)-.82+.052*sin(3.4*drift+7.*x)+.019*sin(9.*drift);
  float foamLine=(1.-smoothstep(.006,.042,abs(bankWave)))*smoothstep(.12,.81,sin(drift*2.4+6.*x));
  vec3 turquoise=mix(col*vec3(.8,1.33,1.26),vec3(.038,.38,.43),.26);
  col=mix(col,turquoise,reach*(1.-edge*.86)*(1.-impact));
  col=mix(col,vec3(.84,.98,.95),reach*(.62*sparkle+.82*foamLine));
  float breakers=aerated*smoothstep(.44,1.18,curl+.34*sin(boil*26.-time*3.));
  col=mix(col,vec3(.92,1.,1.),clamp(breakers+.43*arcFoam*aerated,0.,.92));
  // Re-form arcs in the plunge pool and carry their remnants into the bends.
  float spread=length(vec2(x*.79,(z+14.5)*.34));
  float rings=waveEdge(spread*1.51-time*1.16+.053*sin(14.*x+3.*parcel),.085);
  float lip=smoothstep(-24.5,-18.,z)*(1.-smoothstep(-17.6,-17.1,z));
  float surface=(1.-ribbon)*upper;
  float flash=crest*(.36+.47*lip+.18*froth);
  float flakes=pow(max(0.,sin(33.*x+2.*sin(parcel*4.+x*7.))),8.)*
    smoothstep(.55,.94,sin(11.*parcel+18.*x));
  float white=flash+.19*flakes+.57*rings*aerated;
  col=mix(col,vec3(.84,.99,1.),surface*clamp(white,0.,.93));
  float a=smoothstep(-24.5,-21.4,z)*(1.-smoothstep(39.,46.6,z))*(1.-smoothstep(.91,1.01,abs(x))*.71);
  gl_FragColor=vec4(col,a);
  #include <colorspace_fragment>
 }`}));
 scene.add(river);
 const foamCanvas=document.createElement('canvas');foamCanvas.width=128;foamCanvas.height=128;const ctx=foamCanvas.getContext('2d')!,fog=ctx.createRadialGradient(64,64,0,64,64,63);fog.addColorStop(0,'#efffffe0');fog.addColorStop(.64,'#efffff64');fog.addColorStop(1,'#efffff00');ctx.fillStyle=fog;ctx.fillRect(0,0,128,128);
 const foamTexture=new T.CanvasTexture(foamCanvas);
 const spray=Array.from({length:33},(_,i)=>{const o=new T.Sprite(new T.SpriteMaterial({map:foamTexture,color:'#edffff',transparent:true,depthWrite:false}));scene.add(o);return o;});
 const fore=batch(scene),market=new T.Group();scene.add(market);
 const zones=new Map<string,T.Group>();
 function chunk(x:number,z:number){const a=Math.floor(x/22),b=Math.floor(z/22),k=a+':'+b;let g=zones.get(k);if(!g){g=new T.Group();g.userData.center=[a*22+11,b*22+11];zones.set(k,g);scene.add(g);}return g;}
 const solids:{x:number;z:number;w:number;d:number}[]=[];
 const wall=(x:number,z:number,w:number,d:number)=>solids.push({x,z,w,d});
 const planks=(x:number,z:number,y:number,n:number,alongX:boolean)=>{for(let i=0;i<n;i++){const t=(i-(n-1)/2)*.31;fore.add(box,x+(alongX?t:0),y-.10,z+(alongX?0:t),alongX?.305:1.9,.19,alongX?2.60:.305,0,['#c19c61','#aa844d','#d1aa70'][i%3]);}};
 planks(16,10,BRIDGE.y,28,true);planks(40,37.25,DOCK.y,37,false);
 for(const z of [8.70,11.30]){
  fore.add(cone,16,2.15,z,.13,8.72,.13,0,'#a38550',Math.PI/2);
  for(let j=0;j<=5;j++)fore.add(cone,11.8+j*1.68,1.48,z,.13,1.72,.13,0,'#a38550');
 }
 for(const z of [34,36,38,40,42])for(const x of [39.22,40.78])fore.add(cone,x,.22,z,.19,1.83,.19,0,'#806341');
 for(const shop of STALLS){
  const g=new T.Group();g.position.set(shop.x,terrainHeight(shop.x,shop.z),shop.z);g.rotation.y=shop.front<0?Math.PI:0;market.add(g);
  const q=batch(g),goods=shop.goods as keyof typeof marketGoods,short=shop.goods==='jamu'||shop.goods==='bumbu';
  addTraditionalStall(q.add,goods,short);addMarketTradDetails(q.add,goods,short);addMarketVendor(q.add,goods,short);q.flush('Lapak '+goods);addMarketSign(g,goods,1.94,.84);wall(shop.x,shop.z,short?1.07:1.67,1.07);
 }
 const gate=new T.Group(),entrance=batch(gate);gate.position.set(-7.35,terrainHeight(-7.35,10),10);gate.rotation.y=-Math.PI/2;addMarketGateway(entrance.add);entrance.flush('Gerbang pasar');addMarketSign(gate,'pasar',2.49,.13);market.add(gate);
 for(const g of AREA_GATES){
  const angle=Math.atan2(g.insideTo[1]-g.insideFrom[1],g.insideTo[0]-g.insideFrom[0]);
  for(const side of [-1,1]){
   const x=g.at[0]+Math.sin(angle)*1.29*side,z=g.at[1]-Math.cos(angle)*1.29*side,y=terrainHeight(x,z);
   fore.add(cone,x,y+.47,z,.19,.98,.19,0,'#88683f');
   fore.add(box,x,y+.86,z,.31,.27,.11,-angle,'#f1d69b');
  }
 }
 const modelLoader=new GLTFLoader();
 const modelNames=['Rumah_Limasan','Rumah_Desa_Latar','Beringin_Alun_Alun_Batang_Tegas','Bedengan_Sayur','Pohon_Besar','Pohon_Pisang_Tanpa_Buah','Batu_Darat','Semak','Bunga_Liar'] as const;
 type Model=typeof modelNames[number];
 const [orchard,entries]=await Promise.all([
  modelLoader.loadAsync('./models/environment/pohon_rimbun_orchard.glb'),
  Promise.all(modelNames.map(async n=>[n,(await modelLoader.loadAsync('./models/duplicate-scene/'+n+'.glb')).scene]))
 ]);
 const models=Object.fromEntries(entries) as Record<Model,T.Group>;
 function place(n:Model,x:number,z:number,s=1,a=0){
  const model=models[n].clone();
  if(n==='Pohon_Besar'&&(areaAt(x,z)===4||spurWeight(x,z)>0)){
   const site=treeShelf(x,z);
   if(!site)return;
   model.position.set(...site);
  }else model.position.set(x,terrainHeight(x,z),z);
  model.scale.setScalar(s);model.rotation.y=a;
  model.traverse(m=>{if(m instanceof T.Mesh){m.castShadow=true;m.receiveShadow=true;}});chunk(x,z).add(model);
 }
 place('Rumah_Limasan',...HOME);wall(...HOME,3.7,2.7);
 for(let i=0;i<6;i++)place('Bedengan_Sayur',-31.03+(i%3)*2.4,-26.5-Math.floor(i/3)*2.2,.72);
 place('Pohon_Pisang_Tanpa_Buah',-39,-22,1.06);
 const banyan=mountIslandBanyan(scene,models.Beringin_Alun_Alun_Batang_Tegas.clone(),{small:matchMedia('(pointer: coarse)').matches});banyan.anchor.position.set(PLAZA[0],terrainHeight(...PLAZA),PLAZA[1]);banyan.anchor.scale.setScalar(1.16);banyan.anchor.children[0].scale.setScalar(ISLAND_BANYAN_HEIGHT);wall(...PLAZA,.95,.95);
 const houses=[[-31,4],[-31,8],[-24,17],[-19,18],[-14,17],[-12,1],[-8,-3],[31,26],[34,31],[41.9,27.6],[44.3,24.7],[45.5,21.7]];
 for(const [i,[x,z]] of houses.entries()){place('Rumah_Desa_Latar',x,z,i>6?.75:.85,.21*Math.sin(i*4));wall(x,z,1.55,1.30);}
 // Civic silhouettes for this layout pass; final buildings stay in the existing scene until approval.
 const civic=(x:number,z:number,mosque:boolean)=>{
  const y=terrainHeight(x,z);
  fore.add(box,x,y+.93,z,4.5,1.86,3.62,0,mosque?'#ddd3a9':'#e3ddc1');
  fore.add(cone,x,y+2.02,z,5.63,1,4.5,Math.PI/4,mosque?'#5b835f':'#aa664b');
  fore.add(box,x,y+.62,z+1.84,.82,1.22,.15,0,'#825b3b');
  if(mosque){fore.add(ico,x,y+2.77,z,1.65,1.52,1.65,0,'#559075');fore.add(cone,x,y+3.62,z,.09,.38,.09,0,'#d0b464');}
  else{fore.add(box,x+.88,y+1.25,z+1.84,.37,.13,.08,0,'#ad5552');fore.add(box,x+.88,y+1.25,z+1.84,.13,.37,.08,0,'#ad5552');}
  wall(x,z,2.35,1.87);
 };
 civic(...MOSQUE,true);civic(-13,-7,false);place('Rumah_Limasan',-18,-6,.59);wall(-18,-6,2,1.55);
 const trees=Array.from({length:390},(_,i)=>[-55+noise(i+900)*110,-42+noise(i+1770)*84] as Point).filter(([x,z])=>coast(x,z)<.975&&groveRadius(x,z)>1.16&&(z<-25||Math.abs(x-riverX(z))>riverWidth(z)+2)&&ROUTES.every(r=>pathDistance(x,z,r.points)>r.half+1.5)&&!(x>-42&&x<9&&z>-28&&z<21)&&!(x>29&&z>16));
 const groves=new Map<T.Group,Point[]>();
 for(const [x,z] of trees){const g=chunk(x,z);if(!groves.has(g))groves.set(g,[]);groves.get(g)!.push([x,z]);}
 // Background foliage uses compact batches; reserve the textured tree GLB for landmarks.
 const palettes=[['#58793a','#72923e','#8aa849'],['#486d38','#648940','#7c9e4d'],['#687f3d','#8f9e48','#a6b756']];
 for(const [g,pts] of groves){
  const grove=batch(g);
  pts.forEach(([x,z],i)=>{
   if(areaAt(x,z)===4&&(Math.abs(rimDistance(x,z))<1.9||(x> -7.5&&x<48&&z> -41&&z<5)))return;
   const seed=i+Math.floor(x*3+z*5),y=terrainHeight(x,z),h=1.35+noise(seed+441)*1.58,a=noise(seed+40)*6.28,colors=palettes[Math.abs(seed%3)];
   grove.add(cone,x,y+h*.46,z,.31,h,.31,a,'#8d7252',.07*Math.sin(a));
   for(let k=0;k<5;k++){
    const t=a+k*2.40,r=k<4?h*.34:0;
    grove.add(ico,x+Math.cos(t)*r,y+h*(.83+.16*noise(seed+k*17))+(k===4?h*.28:0),z+Math.sin(t)*r,h*(1.01+k*.045),h*.77,h*1.08,t,colors[k%3],.09*Math.sin(t));
   }
  });
  grove.flush('Hutan bukit');
 }
 place('Pohon_Besar',-39,-16,.71);
 place('Pohon_Besar',31,-32,.65);
 dressHill(scene,rockMap,riverArt.bed,andesite);
 dressRim(scene,models.Semak,models.Bunga_Liar,orchard.scene);
 const pathMargin=(x:number,z:number,m:number)=>ROUTES.every(r=>pathDistance(x,z,r.points)>r.half+m);
 // Reuse the project's textured canopy in the hill's readable clusters.
 const crowns:readonly Point[]=[[-15.0,-23.4],[-10.8,-24.0],[-17.4,-26.5],[-8.1,-16.6],[-3.0,-14.1],[2.5,-23.0],[4.15,-27.75],[.9,-32.6],[6.3,-36.4],[10.8,-37.8],[17.0,-39.9],[23.0,-38.1],[32.8,-29.9],[35.5,-28.4],[37.45,-27.6],[44.4,-23.3],[45.7,-19.0],[35.2,-16.45],[35.8,-11.2],[32.1,-14.0],[26.0,-18.5],[24.8,-8.8],[5.7,-10.5],[9.5,-10.1],[23.8,-11.5],[4.5,-39],[13,-41.1],[23,-40.2]];
 crowns.forEach(([x,z],i)=>{if(Math.abs(rimDistance(x,z))>1.65&&pathMargin(x,z,1.13)&&lakeRadius(x,z)>1.12&&coast(x,z)<.957&&(z<FALLS_TOP-5||Math.abs(x-riverX(z))>riverWidth(z)+1.4))place('Pohon_Besar',x,z,.60+noise(i+155)*.50,i*2.39);});
 const palmLeaf=mergeGeometries([new T.ConeGeometry(.5,2,5).rotateZ(Math.PI/2).translate(.75,-.03,0),new T.ConeGeometry(.29,1,4).rotateZ(1.95).translate(1.91,-.23,0)],false);
 for(let i=0;i<44;i++){
  const x=28+noise(i+495)*20,z=17+noise(i+516)*17;
  if(coast(x,z)>.991||houses.slice(7).some(([a,b])=>Math.hypot(x-a,z-b)<2.2)||ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+.7))continue;
  const y=terrainHeight(x,z),h=2.8+noise(i+82)*2.5;
  fore.add(cone,x,y+h*.50,z,.42,h,.41,0,'#ab8d57',.11);
  for(let k=0;k<7;k++)fore.add(palmLeaf,x-h*.053,y+h,z,.89,.78,.82,k*.90+i*.69,['#5b823a','#819d46','#6d923b'][k%3]);
 }
 for(let i=0;i<125;i++){
  const x=-57+noise(i+805)*115,z=-45+noise(i+643)*89,bank=Math.abs(x-riverX(z)),c=coast(x,z);
  if((c>.91&&c<1.01)||(z>-18&&bank>riverWidth(z)*.88&&bank<riverWidth(z)+.9)){
   if(pathDistance(x,z,ROUTES[1].points)<2.6||Math.abs(x-DOCK.x)<2)continue;
   const s=.76+noise(i+5)*2.22;fore.add(ico,x,terrainHeight(x,z)-s*.15,z,s,s*(c>.91?1.05:.62),s*.85,i*.64,['#909081','#838474','#ab9c85'][i%3]);
  }
 }
 fore.flush('Bambu, batu, kelapa dan bangunan');
 const actor=new T.Group();scene.add(actor);actor.visible=false;
 let mixer:T.AnimationMixer|undefined,idle:T.AnimationAction|undefined,walk:T.AnimationAction|undefined,walking=false;
 const height=1.52;const keys=new Set<string>();let activeArea:AreaId=1;
 try{
   const [{model},file]=await Promise.all([loadCharacterModel(),new T.FileLoader().loadAsync(characterClipURL('Walking.json'))]);
   const b=new T.Box3().setFromObject(model),s=height/Math.max(.01,b.max.y-b.min.y);model.scale.setScalar(s);model.position.y=-b.min.y*s;actor.add(model);
   mixer=new T.AnimationMixer(model);
   if(model.animations[0]){idle=mixer.clipAction(model.animations[0]);idle.play();}
   const clip=T.AnimationClip.parse(JSON.parse(file as string));removeBakedHipTravel(clip,'walk');walk=mixer.clipAction(clip);
 }catch{const proxy=new T.Mesh(new T.CapsuleGeometry(.29,1.02,3,8),new T.MeshStandardMaterial({color:'#f8d18a'}));proxy.position.y=.77;actor.add(proxy);}
 const destination=(p:Point)=>{focus=p;overview=false;if(playing){const y=walkSurface(...p);if(y!==null)actor.position.set(p[0],y,p[1]);}else fit();};
 const areas=[{name:'Semua',at:[0,0] as Point},...FIVE_AREAS];
 for(const [i,a] of areas.entries()){
  const b=document.createElement('button');b.textContent=i?`${i}. ${a.name.split(' & ')[0]}`:'Semua';b.onclick=()=>{
   nav.querySelectorAll('button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
   if(playing)return;hillView=i===4;if(i===0){overview=true;focus=[0,0];fit();}else destination(a.at);
  };nav.append(b);
 }
 mode.onclick=()=>{
  playing=!playing;orbit.enabled=!playing;mode.textContent=playing?'Lihat peta':'Tes jalan';pad.hidden=!playing;actor.visible=playing;
  nav.querySelectorAll('button').forEach(b=>b.disabled=playing);
  if(playing){const p=FIVE_AREAS[0].at;activeArea=1;actor.position.set(p[0],walkSurface(...p)??terrainHeight(...p),p[1]);host.dataset.area=String(activeArea);}
  else{enter.hidden=true;fit();}
  tip.textContent=playing?'WASD / panah · E di pintu area':'Pilih area atau putar kamera';keys.clear();
 };
 function pressEntry(){
  if(!playing)return;
  const result=requestAreaEntry(activeArea,actor.position.x,actor.position.z,true);
  if(!result)return;
  const [x,z]=result.point,y=walkSurface(x,z);
  if(y===null||areaAt(x,z)!==result.area)return;
  activeArea=result.area;actor.position.set(x,y,z);host.dataset.area=String(activeArea);
  enter.hidden=true;
 }
 enter.onclick=pressEntry;
 const aliases:Record<string,string>={w:'up',s:'down',a:'left',d:'right',arrowup:'up',arrowdown:'down',arrowleft:'left',arrowright:'right'};
 const key=(e:KeyboardEvent)=>{
  if(!playing)return;
  if(e.key.toLowerCase()==='e'&&e.type==='keydown'&&!e.repeat){e.preventDefault();pressEntry();return;}
  const k=aliases[e.key.toLowerCase()];if(!k)return;e.preventDefault();
  if(e.type==='keydown')keys.add(k);else keys.delete(k);
 };
 window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',()=>keys.clear());
 for(const b of pad.querySelectorAll<HTMLButtonElement>('button')){const k=b.dataset.m!;b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(k);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{keys.delete(k);};}
 function move(dx:number,dz:number){
  const x=actor.position.x+dx,z=actor.position.z+dz,y=walkSurface(x,z);
  if(areaAt(x,z)!==activeArea||y===null||Math.abs(y-actor.position.y)>.53||solids.some(b=>Math.abs(x-b.x)<b.w+.23&&Math.abs(z-b.z)<b.d+.23))return;
  actor.position.set(x,y,z);
 }
 host.dataset.ready='1';host.dataset.stalls=String(STALLS.length);
 tip.textContent='Pilih area atau putar kamera';renderer.shadowMap.needsUpdate=true;
 let frame=0,last=performance.now(),zoneAt=-1;
 const target=new T.Vector3(),eye=new T.Vector3();
 const animate=(now:number)=>{
  const dt=Math.min(.18,(now-last)*.001),t=now*.001;last=now;
  if(playing){const x=Number(keys.has('right'))-Number(keys.has('left')),z=Number(keys.has('down'))-Number(keys.has('up')),v=Math.hypot(x,z),beforeX=actor.position.x,beforeZ=actor.position.z;
   if(v){const n=Math.max(1,Math.ceil(dt/.035)),d=3.75*dt/(v*n);for(let i=0;i<n;i++){move(x*d,0);move(0,z*d);}actor.rotation.y=Math.atan2(x,z);}
   const m=Math.hypot(actor.position.x-beforeX,actor.position.z-beforeZ)>.001;
   if(m!==walking){if(m){idle?.fadeOut(.13);walk?.reset().fadeIn(.13).play();}else{walk?.fadeOut(.13);idle?.reset().fadeIn(.13).play();}walking=m;}
   mixer?.update(dt);
   const gate=nearbyGate(activeArea,actor.position.x,actor.position.z);
   enter.hidden=!gate;
   if(gate){const id=gate.from===activeArea?gate.to:gate.from;const label='Masuk: '+FIVE_AREAS[id-1].name+' (E)';if(enter.textContent!==label)enter.textContent=label;}
   target.copy(actor.position);target.y+=1.05;eye.copy(target).add(new T.Vector3(0,10.4,13));camera.position.lerp(eye,Math.min(1,dt*8));camera.lookAt(target);
  }else orbit.update();
  if(t-zoneAt>.18){zoneAt=t;for(const g of zones.values()){const [x,z]=g.userData.center as Point;const next=!playing||Math.hypot(x-actor.position.x,z-actor.position.z)<42;if(g.visible!==next){g.visible=next;renderer.shadowMap.needsUpdate=true;}}market.visible=!playing||Math.hypot(2-actor.position.x,10-actor.position.z)<40;}
  banyan.update(t,camera);
  riverTime.value=t;seaTex.offset.set(-t*.009,t*.014);
  spray.forEach((o,i)=>{const q=(t*.67+i/spray.length)%1,s=1.13+q*1.73;o.position.set(riverX(FALLS_BOTTOM+.8)+(noise(i+54)-.5)*4.1,1.18+q*2.16,FALLS_BOTTOM+.58+q*1.9+noise(i+29)*.84);o.scale.set(s,s*.81,1);o.renderOrder=2;o.material.opacity=(1-q)*.73;});
  renderer.render(scene,camera);frame=requestAnimationFrame(animate);
 };
 frame=requestAnimationFrame(animate);window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);orbit.dispose();renderer.dispose();ro.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);},{once:true});
}
