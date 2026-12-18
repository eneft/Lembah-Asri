import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {addMarketGateway,addMarketSign,addMarketTradDetails,addMarketVendor,addTraditionalStall,marketGoods} from './duplicateMarketVendors.ts';
import {ISLAND_BANYAN_HEIGHT,mountIslandBanyan} from './duplicateIslandBanyan.ts';
import {batch} from './duplicateConceptDressing.ts';
import {loadCharacterModel,characterClipURL} from './newCharacterAssets.ts';
import {removeBakedHipTravel} from './characterAnimation.ts';
import {BRIDGE,DOCK,FALLS_BOTTOM,FALLS_TOP,FIVE_AREAS,HOME,LAKE,LAKE_Y,MOSQUE,PLAZA,ROUTES,STALLS,AREA_GATES,areaAt,nearbyGate,requestAreaEntry,coast,lakeRadius,sandyCoast,pathDistance,riverWidth,riverX,terrainHeight,walkSurface,waterY,type Point,type AreaId} from './konsepLimaAreaLayout.ts';

const noise=(i:number)=>{const n=Math.sin(i*63.51+9.265)*41772.2;return n-Math.floor(n);};
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const box=new T.BoxGeometry(1,1,1),ico=new T.IcosahedronGeometry(.5,1),cone=new T.CylinderGeometry(.27,.46,1,7);
const disk=(r:number,segments=36)=>new T.CircleGeometry(r,segments).rotateX(-Math.PI/2);
export async function mountKonsepLimaArea(root:HTMLElement){
 root.innerHTML=`<main class="lima-area" data-layout="konsep-lama-perbukitan-berundak-v3"><header><strong>Lembah Asri · 5 Area</strong><nav aria-label="Area peta"></nav><button class="lima-mode">Tes jalan</button><a href="?scene=duplicate&map=konsep-lama">Map sebelumnya</a></header><div class="lima-tip">Memuat pulau…</div><button class="lima-enter" hidden></button><div class="lima-pad" hidden><button data-m="up" aria-label="Maju">▲</button><span><button data-m="left" aria-label="Kiri">◀</button><button data-m="down" aria-label="Mundur">▼</button><button data-m="right" aria-label="Kanan">▶</button></span></div></main>`;
 const host=root.firstElementChild as HTMLElement,nav=host.querySelector('nav')!,tip=host.querySelector('.lima-tip')!,pad=host.querySelector('.lima-pad') as HTMLElement,mode=host.querySelector('.lima-mode') as HTMLButtonElement,enter=host.querySelector('.lima-enter') as HTMLButtonElement;
 const style=document.createElement('style');style.textContent=`
 .lima-area{position:fixed;inset:0;background:#77adbb;color:#2d3829;font:600 13px system-ui;overflow:hidden}.lima-area canvas{display:block;touch-action:none}.lima-area header,.lima-tip{position:absolute;z-index:1;background:#fff5dfed;border:1px solid #9d865d;border-radius:12px;box-shadow:0 2px 7px #342c2940}.lima-area header{inset:12px 12px auto;display:flex;align-items:center;gap:9px;padding:8px 10px;flex-wrap:wrap}.lima-area nav{display:flex;flex-wrap:wrap;gap:4px;flex:1}.lima-area button,.lima-area a{font:inherit;color:inherit;background:#fff8e7;text-decoration:none;border:1px solid #b3a585;border-radius:7px;padding:7px;cursor:pointer}.lima-area button[aria-pressed=true]{background:#567644;color:white}.lima-tip{bottom:12px;right:12px;padding:8px 10px}.lima-area .lima-enter{position:absolute;z-index:2;left:50%;bottom:60px;transform:translateX(-50%);padding:11px 17px;border-color:#746543;background:#ffefd0;white-space:nowrap}.lima-pad{position:absolute;bottom:15px;left:15px;z-index:1;text-align:center;touch-action:none}.lima-pad button{width:45px;height:42px;background:#fff5dfdb}.lima-pad span{display:block}@media(max-width:630px){.lima-area header{gap:5px;inset:6px 6px auto;font-size:11px}.lima-area nav{order:2;flex-basis:100%}.lima-area header strong{flex:1}.lima-tip{font-size:10px;right:6px;bottom:6px}}`;
 host.append(style);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));renderer.outputColorSpace=T.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 host.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color('#9fcccc');scene.fog=new T.Fog('#9fcccc',252,374);
 scene.add(new T.HemisphereLight('#fff1cb','#596a45',2.12),new T.AmbientLight('#ffe4b4',.25));
 const sun=new T.DirectionalLight('#fff3d2',2.10);sun.position.set(-44,79,38);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-62,right:62,top:58,bottom:-58,near:1,far:180});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0005;sun.shadow.normalBias=.09;scene.add(sun);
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
 const ground=new T.PlaneGeometry(126,103,208,172).rotateX(-Math.PI/2);
 const p=ground.getAttribute('position'),uv=ground.getAttribute('uv'),colors=[],cliffs=[];
 const upper=new T.Color('#8fa943'),lush=new T.Color('#8caa40'),shade=new T.Color('#597736'),sand=new T.Color('#d4b67c'),dirt=new T.Color('#c6a16d'),stone=new T.Color('#878578'),scratch=new T.Color();
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=terrainHeight(x,z),n=coast(x,z);p.setY(i,y);uv.setXY(i,x*.296,z*.296);
  const path=ROUTES.reduce((max,r)=>Math.max(max,clamp(1-(pathDistance(x,z,r.points)-r.half*.64)/(.49+r.half*.33))),0);
  const slope=Math.max(Math.abs(terrainHeight(x+.33,z)-terrainHeight(x-.33,z)),Math.abs(terrainHeight(x,z+.33)-terrainHeight(x,z-.33)))/.66;
  scratch.copy(lush).lerp(shade,clamp(.42+.29*Math.sin(x*.22+z*.24)+.15*Math.sin(z*.79-x*.47)));
  const rug=.062*Math.sin(1.15*x+.76*z)+.053*Math.cos(1.9*z-.53*x);
  const dryRock=clamp((slope-.48+rug)*1.02)*(1-path*.89),beach=clamp((n-.88)*12)*clamp(sandyCoast(x,z)*1.38);
  const high=clamp((y-4)/9);
  scratch.lerp(upper,high*.38).lerp(stone,dryRock*.94).lerp(sand,beach).lerp(dirt,path);
  cliffs.push(dryRock);
  colors.push(scratch.r,scratch.g,scratch.b);
 }
 ground.setAttribute('cliffMask',new T.Float32BufferAttribute(cliffs,1));ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));ground.computeVertexNormals();
 const tx=new T.TextureLoader(),grass=tx.load('./textures/terrain/spring_meadow_ground.webp',()=>renderer.shadowMap.needsUpdate=true);grass.wrapS=grass.wrapT=T.RepeatWrapping;grass.colorSpace=T.SRGBColorSpace;grass.anisotropy=Math.min(6,renderer.capabilities.getMaxAnisotropy());
 const rockMap=tx.load('./textures/terrain/island_rock_map_baru_02.webp',()=>renderer.shadowMap.needsUpdate=true);rockMap.wrapS=rockMap.wrapT=T.RepeatWrapping;rockMap.colorSpace=T.SRGBColorSpace;rockMap.anisotropy=grass.anisotropy;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.99});mat.onBeforeCompile=shader=>{
   shader.uniforms.detailMap={value:grass};shader.uniforms.rockMap={value:rockMap};
   shader.vertexShader='attribute float cliffMask; varying float vCliff; varying vec2 vPaint; varying vec3 vHere; varying vec3 vUp;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvPaint=uv; vHere=position; vUp=normal; vCliff=cliffMask;');
   shader.fragmentShader='uniform sampler2D detailMap; uniform sampler2D rockMap; varying float vCliff; varying vec2 vPaint; varying vec3 vHere; varying vec3 vUp;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 weights=pow(abs(normalize(vUp)),vec3(4.0));weights/=max(.001,weights.x+weights.y+weights.z);
    vec3 alt=vHere+vec3(.22*sin(vHere.y*.7),.29*sin(vHere.x*.48+vHere.z*.44),.28*sin(vHere.y*.57));
    vec3 cr=texture2D(rockMap,alt.zy*.119).rgb*weights.x+texture2D(rockMap,alt.xz*.119).rgb*weights.y+texture2D(rockMap,alt.xy*.119).rgb*weights.z;
    float d=dot(texture2D(detailMap,vPaint*.92).rgb,vec3(.32,.49,.19));
    diffuseColor.rgb=mix(diffuseColor.rgb*(.72+d*.55),diffuseColor.rgb*(.70+cr*.95),vCliff);`);
 };
 const surface=new T.Mesh(ground,mat);surface.receiveShadow=true;scene.add(surface);
 const water=tx.load('./textures/terrain/creek_water_painterly_illustrated.webp');water.wrapS=water.wrapT=T.RepeatWrapping;water.colorSpace=T.SRGBColorSpace;
 const tex=(rx:number,ry:number)=>{const t=water.clone();t.repeat.set(rx,ry);t.needsUpdate=true;return t;};
 const seaTex=tex(51,51),sea=new T.Mesh(new T.PlaneGeometry(900,900).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:'#398c97',map:seaTex,roughness:.50}));sea.position.y=.012;scene.add(sea);
 const lakeTex=tex(2,2),lakeGeo=disk(1,72),lp=lakeGeo.getAttribute('position');
 for(let i=1;i<lp.count;i++){
  const u=lp.getX(i),v=lp.getZ(i);let a=0,b=1.5;
  for(let k=0;k<14;k++){const t=(a+b)*.5;if(lakeRadius(LAKE[0]+u*11.8*t,LAKE[1]+v*8.6*t)<.995)a=t;else b=t;}
  lp.setXYZ(i,u*11.8*a,0,v*8.6*a);
 }
 const lake=new T.Mesh(lakeGeo,new T.MeshStandardMaterial({color:'#82c9b7',map:lakeTex,roughness:.42}));lake.position.set(LAKE[0],LAKE_Y,LAKE[1]);scene.add(lake);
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
 const nSeg=200,rGeom=new T.PlaneGeometry(1,1,6,nSeg).rotateX(-Math.PI/2),rp=rGeom.getAttribute('position'),ru=rGeom.getAttribute('uv'),rCols:number[]=[];
 for(let i=0;i<rp.count;i++){const z=-25+ru.getY(i)*72,x=riverX(z)+rp.getX(i)*riverWidth(z)*2.05;rp.setXYZ(i,x,waterY(z)+.018,z);const blend=clamp((z-39.3)/6.9);rCols.push(1,1,1,1-blend*blend);}
 rGeom.setAttribute('color',new T.Float32BufferAttribute(rCols,4));
 rGeom.computeVertexNormals();const flowTex=tex(1.2,9),river=new T.Mesh(rGeom,new T.MeshStandardMaterial({color:'#91e1db',map:flowTex,vertexColors:true,transparent:true,roughness:.36,side:T.DoubleSide}));scene.add(river);
 const curtainGeom=new T.PlaneGeometry(1,1,9,32).rotateX(-Math.PI/2),cp=curtainGeom.getAttribute('position'),cu=curtainGeom.getAttribute('uv');
 for(let i=0;i<cp.count;i++){const z=FALLS_TOP-.35+cu.getY(i)*(FALLS_BOTTOM-FALLS_TOP+.75);const u=cp.getX(i);cp.setXYZ(i,riverX(z)+u*riverWidth(z)*1.94,waterY(z)+.057,z+.018);}
 curtainGeom.computeVertexNormals();
 const fallsTex=tex(1.5,.78),curtain=new T.Mesh(curtainGeom,new T.MeshStandardMaterial({map:fallsTex,color:'#d2ffec',emissive:'#97c8c0',emissiveIntensity:.43,side:T.DoubleSide,roughness:.67}));scene.add(curtain);
 const foamCanvas=document.createElement('canvas');foamCanvas.width=128;foamCanvas.height=128;const ctx=foamCanvas.getContext('2d')!,fog=ctx.createRadialGradient(64,64,0,64,64,63);fog.addColorStop(0,'#efffffe0');fog.addColorStop(.64,'#efffff64');fog.addColorStop(1,'#efffff00');ctx.fillStyle=fog;ctx.fillRect(0,0,128,128);
 const foamTexture=new T.CanvasTexture(foamCanvas);
 const spray=Array.from({length:15},(_,i)=>{const o=new T.Sprite(new T.SpriteMaterial({map:foamTexture,color:'#edffff',transparent:true,depthWrite:false}));scene.add(o);return o;});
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
 const modelNames=['Rumah_Limasan','Rumah_Desa_Latar','Beringin_Alun_Alun_Batang_Tegas','Bedengan_Sayur','Pohon_Besar','Pohon_Pisang_Tanpa_Buah','Batu_Darat'] as const;
 type Model=typeof modelNames[number];
 const models=Object.fromEntries(await Promise.all(modelNames.map(async n=>[n,(await modelLoader.loadAsync('./models/duplicate-scene/'+n+'.glb')).scene]))) as Record<Model,T.Group>;
 function place(n:Model,x:number,z:number,s=1,a=0){
  const model=models[n].clone();model.position.set(x,terrainHeight(x,z),z);model.scale.setScalar(s);model.rotation.y=a;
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
 const trees=Array.from({length:390},(_,i)=>[-55+noise(i+900)*110,-42+noise(i+1770)*84] as Point).filter(([x,z])=>coast(x,z)<.975&&lakeRadius(x,z)>1.16&&(z<-25||Math.abs(x-riverX(z))>riverWidth(z)+2)&&ROUTES.every(r=>pathDistance(x,z,r.points)>r.half+1.5)&&!(x>-42&&x<9&&z>-28&&z<21)&&!(x>29&&z>16));
 const groves=new Map<T.Group,Point[]>();
 for(const [x,z] of trees){const g=chunk(x,z);if(!groves.has(g))groves.set(g,[]);groves.get(g)!.push([x,z]);}
 // Background foliage uses compact batches; reserve the textured tree GLB for landmarks.
 const palettes=[['#58793a','#72923e','#8aa849'],['#486d38','#648940','#7c9e4d'],['#687f3d','#8f9e48','#a6b756']];
 for(const [g,pts] of groves){
  const grove=batch(g);
  pts.forEach(([x,z],i)=>{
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
 place('Pohon_Besar',29,-31,.65);
 // Embedded rock masses of unequal height frame the waterfall. Secondary
 // shelves continue behind them, while the pass stays absolutely unobstructed.
 const cliffBatch=batch(scene);
 const strata=Array.from({length:5},(_,i)=>{
  const geometry=new T.DodecahedronGeometry(.57,0),p=geometry.getAttribute('position');
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j),shift=Math.sin(x*11+y*4+z*7+i*4.9);
   p.setXYZ(j,x*(1+.14*shift)+y*.19,y*(1+.095*Math.sin(z*8+x*9+i)),z*(1+.16*shift)-.09*y);
  }
  geometry.computeVertexNormals();return geometry;
 });
 const palette=['#797668','#938b79','#a49b86','#8e8674','#9b9984'];
 const outcrops=[
  [-5.3,-24.6,4.7,5.9],[-3.6,-20.8,3.6,4.7],[-1.1,-17.9,3.6,3.3],[3.4,-18.8,3.9,4.1],[7.4,-19.4,3.9,5.1],
  [9.4,-17.0,3.2,4.9],[11.0,-16.2,3.0,6.4],[12.2,-18.8,2.2,5.1],[19.7,-17.1,3.6,6.4],[22.3,-16.65,3.6,4.5],
  [24.9,-17.5,4.0,4.9],[26.0,-12.8,2.8,3.25],[31.1,-13.0,3.05,3.1],[44.5,-13.7,3.7,3.8],[46.4,-17.2,3.45,4.3],
  [27.1,-31.6,3.82,4.2],[24.5,-35.4,4.3,4.2],[3.0,-31.5,4.7,5.6],[.6,-31.8,3.9,4.5],[-7.3,-34.3,4.0,4.15],
 ] as const;
 const pathMargin=(x:number,z:number,m:number)=>ROUTES.every(r=>pathDistance(x,z,r.points)>r.half+m);
 for(const [i,[x,z,w,h]] of outcrops.entries()){
  if(!pathMargin(x,z,w*.45)||(z>=FALLS_TOP-2&&Math.abs(x-riverX(z))<riverWidth(z)+w*.46)||lakeRadius(x,z)<1.07)continue;
  const y=terrainHeight(x,z);
  cliffBatch.add(strata[i%5],x,y-h*.34,z,w,h,w*.92,i*2.39,palette[i%5],.08*Math.sin(i),.13*Math.cos(i));
  if(i%2===0)cliffBatch.add(strata[(i+2)%5],x-w*.51,y-h*.42,z+.61,w*.69,h*.76,w*.71,i*.54,palette[(i+2)%5],-.09);
 }
 for(let i=0;i<28;i++){
  const x=-10+noise(i+1472)*55,z=-38+noise(i+1142)*31;
  if(coast(x,z)>.95||lakeRadius(x,z)<1.14||Math.abs(x-riverX(z))<riverWidth(z)+2||!pathMargin(x,z,1.1))continue;
  const y=terrainHeight(x,z);if(y<3.4)continue;
  const w=1.20+noise(i+86)*2.2;
  cliffBatch.add(strata[i%5],x,y-w*.24,z,w,w*.9,w*.81,i*2.4,palette[i%5]);
 }
 const cliffDetail=cliffBatch.flush('Strata batu perbukitan');
 if(cliffDetail){const m=cliffDetail.material as T.MeshStandardMaterial;m.onBeforeCompile=mat.onBeforeCompile;m.customProgramCacheKey=()=> 'batuan-pahat-v3';const p=cliffDetail.geometry.getAttribute('position'),u=[],c=[];for(let i=0;i<p.count;i++){u.push(p.getX(i)*.27,p.getZ(i)*.27);c.push(.88);}cliffDetail.geometry.setAttribute('uv',new T.Float32BufferAttribute(u,2));cliffDetail.geometry.setAttribute('cliffMask',new T.Float32BufferAttribute(c,1));}
 // Reuse the project's textured canopy in the hill's readable clusters.
 const crowns:readonly Point[]=[[-15.0,-23.4],[-10.8,-24.0],[-17.4,-26.5],[-8.1,-16.6],[-3.0,-14.1],[2.5,-23.0],[4.15,-27.75],[.9,-32.6],[6.3,-36.4],[10.8,-37.8],[17.0,-39.9],[23.0,-38.1],[32.8,-29.9],[35.5,-28.4],[37.45,-27.6],[44.4,-23.3],[45.7,-19.0],[35.2,-16.45],[35.8,-11.2],[32.1,-14.0],[26.0,-18.5],[24.8,-8.8]];
 crowns.forEach(([x,z],i)=>{if(pathMargin(x,z,1.13)&&lakeRadius(x,z)>1.12&&coast(x,z)<.957&&(z<FALLS_TOP-5||Math.abs(x-riverX(z))>riverWidth(z)+1.4))place('Pohon_Besar',x,z,.60+noise(i+155)*.50,i*2.39);});
 const tufts=batch(scene,false);
 const leaf=new T.ConeGeometry(.08,.44,3);
 for(let i=0;i<360;i++){
  const x=-13+noise(i+1802)*63,z=-39+noise(i+1934)*39,y=terrainHeight(x,z);
  if(y<3||lakeRadius(x,z)<1.07||coast(x,z)>.99||(z>=-25&&Math.abs(x-riverX(z))<riverWidth(z)+1.1))continue;
  const g=ROUTES[6],d=pathDistance(x,z,g.points);
  if(d<g.half+.15||Math.abs(terrainHeight(x+.4,z)-terrainHeight(x-.4,z))>.61||Math.abs(terrainHeight(x,z+.4)-terrainHeight(x,z-.4))>.7)continue;
  for(let k=0;k<5;k++){const a=i*2.4+k*1.26,sc=.81+noise(i+k+81)*.67;tufts.add(leaf,x+.17*Math.sin(a),y+.13*sc,z+.14*Math.cos(a),sc,sc,sc,a,['#7f9c3b','#6e8f38','#a9b850'][k%3],.24*Math.sin(a));}
  if(i%4===0)tufts.add(ico,x+.18,y+.26,z+.11,.19,.09,.18,i*.33,['#fbebbd','#e9ce64','#d39593'][i%3]);
 }
 tufts.flush('Rumpun rumput dan bunga bukit');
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
  fallsTex.offset.y=t*.53;lakeTex.offset.x=t*.008;seaTex.offset.set(-t*.009,t*.014);flowTex.offset.y=-t*.31;
  spray.forEach((o,i)=>{const q=(t*.67+i/15)%1,s=.68+q*1.25;o.position.set(riverX(FALLS_BOTTOM+.8)+(noise(i+54)-.5)*3.2,.88+q*1.45,FALLS_BOTTOM+.58+q*1.9+noise(i+29)*.84);o.scale.set(s,s*.60,1);o.material.opacity=(1-q)*.7;});
  renderer.render(scene,camera);frame=requestAnimationFrame(animate);
 };
 frame=requestAnimationFrame(animate);window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);orbit.dispose();renderer.dispose();ro.disconnect();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);},{once:true});
}
