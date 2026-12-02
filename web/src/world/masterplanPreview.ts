import {followJumpCameraHeight} from './characterAnimation.ts';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PLAN,RIVER,FENCE_RUNS,TREES,planHeight,riverAt,earthWeight,grassZone,riverLevel } from './masterplanLayout.ts';
import { gardenProfile } from './gardenLayout.ts';
import {GardenSurface} from './gardenSurface.ts';
import {HomeFarm,type FarmHUD} from './homeFarm.ts';
import {ChapterFarm} from './chapterFarm.ts';
import {chapterMode} from './homeChapter.ts';
import {masterplanStation,MASTERPLAN_STATIONS} from './masterplanChapter.ts';
import {farmKeys,farmLabels,type FarmAction} from './farmPlots.ts';
import {FARM_OFFSET,legacyFarmPosition,masterplanPlots,masterplanFarmHeight} from './masterplanFarm.ts';
import { makeSpringGrassGeometry } from './springMeadow.ts';
import { applyHandPaintedMaterials } from './handPaintedMaterials.ts';
import { createHousePainterlyMaterial } from './housePainterlyMaterial.ts';
import {createMasterplanWalk,masterplanRampGeometry} from './masterplanWalk.ts';

const MODELS='./models/environment/';
const TEX='./textures/terrain/';
const basic=(color:string)=>new THREE.MeshBasicMaterial({color,toneMapped:false});
export async function mountMasterplan(root:HTMLElement){
 root.replaceChildren();
 const host=document.createElement('div');host.style.cssText='position:fixed;inset:0;background:#b5d8df;overflow:hidden';
 root.append(host);
 const banner=document.createElement('div');
 banner.style.cssText='position:absolute;z-index:2;top:12px;left:12px;max-width:min(92vw,640px);padding:12px 16px;background:#fff0d5;color:#513f2b;border:1px solid #b99a68;border-radius:8px;font:14px system-ui;box-shadow:0 3px 15px #0002';
 banner.textContent='Lembah Asri — Masterplan 3D | Memuat aset asli…';host.append(banner);
 const scene=new THREE.Scene();scene.background=new THREE.Color('#a6d4e8');scene.fog=new THREE.Fog('#a6d4e8',95,180);
 const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=THREE.SRGBColorSpace;host.append(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,240);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.47;controls.minDistance=12;controls.maxDistance=170;
 const views={overview:[28,65,83,-25,0,-10],front:[-21,13,32,-31,1,-7],back:[-26,16,-39,-29,0,-23],top:[-20,140,-9,-20,0,-10]} as const;
 function setView(key:keyof typeof views){const v=views[key];camera.position.set(v[0],v[1],v[2]);controls.target.set(v[3],v[4],v[5]);controls.update()}
 setView('overview');
 const buttons=document.createElement('div');buttons.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px';
 const status=document.createElement('div');status.textContent='Memuat terrain dan GLB…';banner.replaceChildren(status,buttons);
 for(const [k,label] of [['overview','Keseluruhan'],['front','Depan'],['back','Lahan belakang'],['top','Tampak atas']] as const){const b=document.createElement('button');b.textContent=label;b.style.cssText='padding:6px 9px;border:1px solid #b99a68;background:#fff8e8;color:#513f2b;border-radius:5px;cursor:pointer';b.onclick=()=>setView(k);buttons.append(b)}
 const storyLink=document.createElement('a');storyLink.href=chapterMode()?'?masterplan=1':'?masterplan=1&bab=pulang';storyLink.textContent=chapterMode()?'Mode bebas':'Bab Pulang';storyLink.style.cssText='padding:6px;color:#513f2b';buttons.append(storyLink);
 const link=document.createElement('a');link.href='./';link.textContent='Kembali ke game';link.style.cssText='padding:6px;color:#513f2b';buttons.append(link);
 const textureLoader=new THREE.TextureLoader();
 async function tile(name:string){const t=await textureLoader.loadAsync(TEX+name);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
 const [grass,earth,garden]=await Promise.all([tile('spring_meadow_ground.webp'),tile('spring_earth_ground.webp?v=33ae152'),tile('home_garden_rows.webp')]);
 const {minX,maxX,minZ,maxZ}=PLAN.bounds,w=maxX-minX,d=maxZ-minZ;
 const g=new THREE.PlaneGeometry(w,d,w*2,d*2);g.rotateX(-Math.PI/2);g.translate((minX+maxX)/2,0,(minZ+maxZ)/2);
 const p=g.attributes.position,weights=new Float32Array(p.count);
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,planHeight(x,z));weights[i]=earthWeight(x,z)}
 g.setAttribute('earthWeight',new THREE.BufferAttribute(weights,1));g.computeVertexNormals();
 const terrainMat=new THREE.ShaderMaterial({uniforms:{grass:{value:grass},earth:{value:earth}},vertexShader:
 'attribute float earthWeight; varying vec2 worldXZ; varying float dirt; varying vec3 n; void main(){worldXZ=position.xz;dirt=earthWeight;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform sampler2D grass,earth; varying vec2 worldXZ; varying float dirt; varying vec3 n; void main(){vec2 q=worldXZ;vec3 a=mix(texture2D(grass,q*.25).rgb,texture2D(grass,mat2(.81,-.39,.39,.81)*q*.61).rgb,.34);a*=vec3(.86,1.03,.84);vec3 b=mix(texture2D(earth,q*.40).rgb,texture2D(earth,q*.83+vec2(.41,.17)).rgb,.32);vec3 c=mix(a,b,smoothstep(.06,.94,dirt));float slope=.85+.15*max(0.,dot(normalize(n),normalize(vec3(-.35,1.,.22))));gl_FragColor=vec4(c*slope,1.);\n#include <colorspace_fragment>\n}'});
 const ground=new THREE.Mesh(g,terrainMat);ground.name='Masterplan unified terrain';scene.add(ground);
 // One continuous water ribbon, both banks use exactly the terrain distance field.
 const wp:number[]=[],wi:number[]=[];
 for(let i=0;i<RIVER.length;i++){const [x,z]=RIVER[i],a=RIVER[Math.max(0,i-1)],b=RIVER[Math.min(RIVER.length-1,i+1)],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),r=riverAt(x,z);
  for(const side of [-1,1])wp.push(x-side*dz/len*r.half,r.water,z+side*dx/len*r.half);
  if(i){const k=(i-1)*2;wi.push(k,k+1,k+2,k+1,k+3,k+2)}
 }
 const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));wg.setIndex(wi);wg.computeVertexNormals();
 const water=new THREE.Mesh(wg,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{time:{value:0}},vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float time;varying vec3 v;void main(){float r=sin(v.x*5.+v.z*2.8+time*1.4)*sin(v.z*4.5-v.x*1.7-time*.7);vec3 c=mix(vec3(.055,.34,.38),vec3(.28,.62,.63),smoothstep(.3,.95,r));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'}));water.name='Continuous upstream downstream water';scene.add(water);
 // Existing four-row garden artwork and relief, not an added backyard farm.
 const gardenG=new THREE.PlaneGeometry(PLAN.garden.width,PLAN.garden.depth,64,64);gardenG.rotateX(-Math.PI/2);
 const gp=gardenG.attributes.position,uv=gardenG.attributes.uv,paint=new Float32Array(gp.count*3);
 for(let i=0;i<gp.count;i++){const x=gp.getX(i)+PLAN.garden.x,z=gp.getZ(i)+PLAN.garden.z;const profile=gardenProfile(uv.getX(i),1-uv.getY(i));gp.setXYZ(i,x,planHeight(x,z)+profile.height+FARM_OFFSET.y,z);paint.set([uv.getX(i),uv.getY(i),1],i*3)}
 gardenG.setAttribute('gardenPaint',new THREE.BufferAttribute(paint,3));gardenG.computeVertexNormals();
 const gardenMaterial=new THREE.MeshBasicMaterial({map:garden,toneMapped:false});
 const farmSurface=new GardenSurface();farmSurface.bind(gardenMaterial,'y');await farmSurface.loadArt();
 farmSurface.crops.position.set(FARM_OFFSET.x,FARM_OFFSET.y,FARM_OFFSET.z);scene.add(farmSurface.crops);
 const storyMode=chapterMode();
 const farm=storyMode?new ChapterFarm(farmSurface,'masterplan'):new HomeFarm(farmSurface);
 const gm=new THREE.Mesh(gardenG,gardenMaterial);gm.name='Existing front garden rows';scene.add(gm);
 // Stable 3D grass: one retained set of roots, no camera-distance removal.
 let seed=20261201;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const points:{x:number;z:number;h:number;yaw:number;value:number}[]=[];
 for(let z=minZ+.35;z<maxZ;z+=.65)for(let x=minX+.35;x<maxX;x+=.65){const xx=x+(rnd()-.5)*.54,zz=z+(rnd()-.5)*.54,zone=grassZone(xx,zz);
  if(zone==='none'||rnd()>(zone==='reserve'?.96:zone==='yard'?.67:.83))continue;
  const h=zone==='yard'?.10+rnd()*.035:zone==='reserve'?.21+rnd()*.055:.16+rnd()*.05;
  points.push({x:xx,z:zz,h,yaw:rnd()*Math.PI*2,value:.86+rnd()*.15});
 }
 const blades=makeSpringGrassGeometry(2,1);blades.computeBoundingBox();const maxY=blades.boundingBox!.max.y;
 const cover=new THREE.InstancedMesh(blades,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}),points.length);
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 points.forEach((q,i)=>{dummy.position.set(q.x,planHeight(q.x,q.z)-.013,q.z);dummy.rotation.set(0,q.yaw,0);dummy.scale.set(.9,q.h/maxY,.9);dummy.updateMatrix();cover.setMatrixAt(i,dummy.matrix);cover.setColorAt(i,color.setRGB(q.value,q.value,q.value))});
 cover.instanceMatrix.needsUpdate=true;cover.computeBoundingSphere();cover.name='Stable zoned grass — no distance popping';scene.add(cover);
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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
 model('pohon_pekarangan.glb'),model('pagar_bambu_asri.glb'),loader.loadAsync(MODELS+'bridge_user_reference_wood_v2.glb').then(r=>r.scene)
 ]);
 const missing:string[]=[];const names=['rumah','sumur','gudang','pohon','pagar','jembatan'];
 const asset=(i:number)=>{const a=loaded[i];if(a.status==='fulfilled')return a.value;missing.push(names[i]);console.error(a.reason);return undefined};
 const h=asset(0);const houseAnchor=h?place(h,'Rumah utama existing',PLAN.house.x,PLAN.house.z,12,12,7.3125):undefined;
 const well=asset(1);if(well)place(well,'Sumur existing',PLAN.well.x,PLAN.well.z,3,3,3.3,-1.24);
 const shed=asset(2);if(shed)place(shed,'Gudang existing',PLAN.shed.x,PLAN.shed.z,4.5,3.5,2.65);
 const tree=asset(3);if(tree)TREES.forEach(([x,z,h],i)=>place(tree,'Existing tropical tree '+i,x,z,h*1.1,h*1.1,h,i*2.399));
 const fence=asset(4);if(fence){const fb=new THREE.Box3().setFromObject(fence),fs=fb.getSize(new THREE.Vector3()),s=1.45/fs.y,module=fs.x*s*.86;
  for(const run of FENCE_RUNS)for(let i=1;i<run.length;i++){const a=run[i-1],b=run[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),count=Math.max(1,Math.ceil(len/module));for(let j=0;j<count;j++){const t=(j+.5)/count;place(fence,'Existing bamboo fence',a[0]+t*dx,a[1]+t*dz,fs.x*s,fs.z*s,1.45,-Math.atan2(dz,dx))}}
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
 const wood=new THREE.Mesh(approach,basic('#956d48'));wood.name='Bridge approach ramps';scene.add(wood);
 host.dataset.masterplan=missing.length?'partial':'ready';host.dataset.grassRoots=String(points.length);
 let walking=false,touchRun=false,cameraY=0;let walk:Awaited<ReturnType<typeof createMasterplanWalk>>|undefined;
 const walkButton=document.createElement('button');walkButton.textContent='Memuat karakter…';walkButton.disabled=true;buttons.append(walkButton);
 const pad=document.createElement('div');pad.style.cssText='position:absolute;z-index:3;bottom:22px;left:22px;display:none;grid-template-columns:repeat(3,54px);gap:5px;touch-action:none';
 const keys=new Set<string>();const keymap:Record<string,string>={w:'w',arrowup:'w',a:'a',arrowleft:'a',s:'s',arrowdown:'s',d:'d',arrowright:'d'};
 for(const [key,label,col,row] of [['w','↑',2,1],['a','←',1,2],['s','↓',2,2],['d','→',3,2]] as const){
  const b=document.createElement('button');b.textContent=label;b.style.cssText='height:54px;font-size:25px;border-radius:12px;background:#fff0d5;color:#513f2b;touch-action:none;grid-column:'+col+';grid-row:'+row;
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(key)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(key);pad.append(b);
 }host.append(pad);
 const chapterPanel=document.createElement('div');chapterPanel.style.cssText='position:absolute;z-index:3;top:12px;right:12px;max-width:min(42vw,300px);display:none;background:#fff0d5ed;color:#513f2b;border-radius:8px;padding:10px;font:12px system-ui';host.append(chapterPanel);
 const chapterTitle=document.createElement('strong');chapterTitle.textContent='Bab Pulang';chapterPanel.append(chapterTitle);
 const chapterGoal=document.createElement('div');chapterGoal.style.marginTop='6px';chapterPanel.append(chapterGoal);
 const chapterStats=document.createElement('div');chapterStats.style.marginTop='6px';chapterPanel.append(chapterStats);
 const farmPanel=document.createElement('div');farmPanel.style.cssText='position:absolute;z-index:3;right:12px;bottom:20px;max-width:42vw;display:none;padding:8px;background:#fff0d5e8;color:#513f2b;border-radius:10px;font:12px system-ui';host.append(farmPanel);
 const farmInfo=document.createElement('div');farmInfo.style.cssText='margin-bottom:5px';farmPanel.append(farmInfo);
 const toolRow=document.createElement('div');toolRow.style.cssText='display:flex;flex-wrap:wrap;gap:4px';farmPanel.append(toolRow);
 let selection:FarmHUD|null=null;let equipped:FarmAction='hoe';
 let farmTarget:{id:number;x:number;z:number}|undefined;
 function updateFarm(){if(!walk)return;const p=walk.actor.position;
  if(farmTarget&&Math.hypot(p.x-farmTarget.x,p.z-farmTarget.z)>.24)farmTarget=undefined;
  const q=legacyFarmPosition(p.x,p.y,p.z);if(farm instanceof ChapterFarm)farm.update(q.x,q.y,q.z,walk.actor.rotation.y,farmTarget?.id,walk.grounded&&!walk.jumping?masterplanStation(p.x,p.y,p.z):'');else farm.update(q.x,q.y,q.z,walk.actor.rotation.y,farmTarget?.id);
 }
 const toolButtons=new Map<FarmAction,HTMLButtonElement>();
 for(const tool of farmKeys){const b=document.createElement('button');b.textContent=storyMode&&tool==='sow'?'Tanam kangkung':farmLabels[tool];b.style.cssText='padding:6px;border:1px solid #b99a68;border-radius:5px;background:#fff8e8';b.onclick=()=>{equipped=tool;walk?.equip(tool==='hoe'&&(!(farm instanceof ChapterFarm)||farm.hasKit));refreshFarm()};toolButtons.set(tool,b);toolRow.append(b)}
 const locomotionRow=document.createElement('div');locomotionRow.style.cssText='display:flex;gap:5px;margin-top:6px';farmPanel.append(locomotionRow);
 const runButton=document.createElement('button');runButton.textContent='Run';runButton.setAttribute('aria-pressed','false');runButton.style.cssText='flex:1;padding:8px;border:1px solid #b99a68;border-radius:5px;background:#fff8e8';runButton.onclick=()=>{touchRun=!touchRun;runButton.setAttribute('aria-pressed',String(touchRun));runButton.style.background=touchRun?'#dfcb95':'#fff8e8'};locomotionRow.append(runButton);
 const jumpButton=document.createElement('button');jumpButton.textContent='Jump';jumpButton.style.cssText=runButton.style.cssText;jumpButton.onclick=()=>walk?.requestJump();locomotionRow.append(jumpButton);
 const action=document.createElement('button');action.textContent='Action';action.style.cssText='margin-top:6px;padding:9px;width:100%;background:#527c40;color:white;border:0;border-radius:6px;font-weight:bold';farmPanel.append(action);
 function refreshFarm(){const chapter=selection?.chapter,hasKit=!chapter||chapter.hasKit;
  for(const [key,b] of toolButtons){b.style.background=key===equipped?'#dfcb95':'#fff8e8';b.disabled=!hasKit}
  if(chapter){chapterGoal.textContent=chapter.goal;chapterStats.textContent='Hari '+chapter.day+' · Benih '+chapter.seeds+' · Air '+chapter.water+'/4 · Panen '+(selection?.harvests??0)+' · '+chapter.location;
   host.dataset.chapterDay=String(chapter.day);host.dataset.chapterKit=String(chapter.hasKit);host.dataset.chapterTask=chapter.task??'';host.dataset.chapterLocation=chapter.location;
  }
  action.textContent=chapter?.task?chapter.label:'Action';
  farmInfo.textContent=selection&&selection.id>=0?'Bedengan '+selection.row+' · Petak '+selection.spot+' — '+selection.description:chapter?.location??'Dekati bedengan untuk berkebun';
  host.dataset.farmPlot=selection&&selection.id>=0?String(selection.id):'';host.dataset.farmActions=selection?.actions.join(',')??'';
  action.disabled=!!walk&&(walk.swinging||walk.jumping||!walk.grounded)||(!chapter?.task&&(!hasKit||(equipped!=='hoe'&&!selection?.actions.includes(equipped))));
 }
 farm.setListener(hud=>{selection=hud;refreshFarm()});
 function trigger(){if(!walking||!walk||walk.swinging||walk.jumping||!walk.grounded)return;const p=walk.actor.position;
  updateFarm();
  if(farm instanceof ChapterFarm){if(selection?.chapter?.task){farm.interact(selection.chapter.task);walk.equip(equipped==='hoe'&&farm.hasKit);refreshFarm();return}if(!farm.hasKit)return}
  if(equipped==='hoe'){
   const plot=selection&&selection.actions.includes('hoe')?masterplanPlots[selection.id]:undefined;
   const worked=!!plot&&farm.act('hoe',plot.id);
   if(worked&&plot)farmTarget={id:plot.id,x:p.x,z:p.z};
   if(worked&&plot&&Math.hypot(plot.x-p.x,plot.z-p.z)>.05)walk.actor.rotation.y=Math.atan2(plot.x-p.x,plot.z-p.z);
   const d=worked&&plot?THREE.MathUtils.clamp(Math.hypot(plot.x-p.x,plot.z-p.z),.62,.95):.82;
   const x=p.x+d*Math.sin(walk.actor.rotation.y),z=p.z+d*Math.cos(walk.actor.rotation.y);
   walk.swing(masterplanFarmHeight(x,z)-p.y,d,worked);
  }else if(selection&&selection.actions.includes(equipped)){const id=selection.id;if(farm.act(equipped,id))farmTarget={id,x:p.x,z:p.z};}
  refreshFarm();
 }
 action.onclick=trigger;
 window.addEventListener('keydown',e=>{if(walking&&!e.repeat&&e.code==='KeyE'){trigger();e.preventDefault();return}if(walking&&e.code==='Space'){if(!e.repeat)walk?.requestJump();e.preventDefault();return}if(walking&&e.key==='Shift'){keys.add('shift');return}const k=keymap[e.key.toLowerCase()];if(walking&&k){keys.add(k);e.preventDefault()}});
 window.addEventListener('keyup',e=>{if(e.key==='Shift')keys.delete('shift');const k=keymap[e.key.toLowerCase()];if(k)keys.delete(k)});
 window.addEventListener('blur',()=>keys.clear());
 walkButton.onclick=()=>{if(!walk)return;walking=!walking;keys.clear();walk.actor.visible=walking;pad.style.display=walking?'grid':'none';farmPanel.style.display=walking?'block':'none';chapterPanel.style.display=walking&&storyMode?'block':'none';walk.equip(walking&&equipped==='hoe'&&(!(farm instanceof ChapterFarm)||farm.hasKit));walkButton.textContent=walking?'Keluar mode jalan':'Jelajah dengan karakter';host.dataset.walkMode=walking?'active':'off';
  if(walking){cameraY=walk.actor.position.y;controls.target.copy(walk.actor.position).add(new THREE.Vector3(0,.8,0));camera.position.copy(controls.target).add(new THREE.Vector3(5,4,7));controls.update()}else setView('overview');
 };
 if(!missing.length&&houseAnchor){
  createMasterplanWalk(scene,g,gardenG,houseAnchor,ramp,4).then(result=>{walk=result;host.dataset.walkReady='true';walkButton.disabled=false;walkButton.textContent='Jelajah dengan karakter'}).catch(e=>{console.error('Masterplan walk failed',e);host.dataset.walkReady='false';walkButton.textContent='Mode jalan gagal dimuat'});
 }else{host.dataset.walkReady='false';walkButton.textContent='Aset belum lengkap'}

 status.textContent='Lembah Asri — Masterplan 3D v1.4 | '+(missing.length?'Aset belum termuat: '+missing.join(', '):'Aset utama existing dimuat')+' | '+(storyMode?'Bab Pulang':'Mode bebas');
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
 window.addEventListener('resize',resize);const clock=new THREE.Clock();
 let elapsed=0;
 renderer.setAnimationLoop(()=>{
  // Keep physics steps bounded, without slowing the action clock on low FPS.
  const frameTime=Math.min(.25,Math.max(0,clock.getDelta())),dt=Math.min(.05,frameTime);elapsed+=frameTime;water.material.uniforms.time.value=elapsed;
  if(walking&&walk){const forward=Number(keys.has('w'))-Number(keys.has('s')),side=Number(keys.has('d'))-Number(keys.has('a'));
   const heading=new THREE.Vector3();camera.getWorldDirection(heading);heading.y=0;heading.normalize();
   const right=new THREE.Vector3(-heading.z,0,heading.x),before=walk.actor.position.clone();
   const dir=heading.multiplyScalar(forward).addScaledVector(right,side);walk.move(dir.x,dir.z,dt,frameTime,touchRun||keys.has('shift'));
   updateFarm();refreshFarm();
   host.dataset.swinging=String(walk.swinging);host.dataset.motion=walk.motion;host.dataset.jumping=String(walk.jumping);host.dataset.grounded=String(walk.grounded);host.dataset.jumpPeak=walk.jumpPeak.toFixed(3);host.dataset.jumpCount=String(walk.jumpCount);
   const delta=walk.actor.position.clone().sub(before);const nextY=followJumpCameraHeight(cameraY,walk.actor.position.y,walk.takeoffY,walk.jumping,frameTime);delta.y=nextY-cameraY;cameraY=nextY;camera.position.add(delta);controls.target.add(delta);
   host.dataset.walkPosition=walk.actor.position.toArray().map(n=>n.toFixed(3)).join(',');
  }
  controls.update();renderer.render(scene,camera)
 });
}
