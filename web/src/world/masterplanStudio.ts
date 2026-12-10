import {emptyRelease,studioCopySource,STUDIO_COPY_LIMIT,STUDIO_HEIGHT_LIMIT,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {openReleasePortal,readReleaseClip,serializeReleaseClip,RELEASE_ORIGIN,type ActiveRelease} from './studioReleaseClient.ts';
import {studioSolid,type StudioSolid} from './masterplanStudioCollision.ts';
import {PLAYER_CLIP_LABELS,playerClipSlots,readPlayerClips,type PlayerClipSlot,type PlayerClipDraft,type PlayerClips} from './studioPlayerClips.ts';
import {copyStudioSlot,type StudioSlot} from './masterplanStudioSlots.ts';
import {projectStudioAxis,studioAxisDistance,type StudioAxis} from './studioDragAxis.ts';
import * as THREE from 'three';
import {mountStudioContourBrush} from './studioContourBrush.ts';
import type {StudioContourLayer} from './studioContourLayer.ts';
import {studioPaintHit} from './studioTerrainBrushHit.ts';
import {mountStudioTerrainBrush} from './studioTerrainBrush.ts';
import type {StudioTerrainLayer} from './studioTerrainLayer.ts';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type Layout={x:number;y:number;z:number;yaw:number;scale:number};
type Draft=Record<string,Layout & {asset?:File;clip?:string;deleted?:boolean}>;
type Kit={root:THREE.Object3D;clips:THREE.AnimationClip[]; footprint:{halfX:number;halfY:number;halfZ:number}};
const ID='lembah-asri-studio-v1';
type StoredDraft={objects:Draft;player:PlayerClipDraft;terrain?:ReleaseTerrainPaint|null;contour?:ReleaseTerrainPaint|null};
function storage(write?:StoredDraft):Promise<StoredDraft>{
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(ID,1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('draft',write?'readwrite':'readonly');
   const store=tx.objectStore('draft');
   const entry=write?store.put(write.objects,'masterplan'):store.get('masterplan');
   const player=write?store.put(write.player,'player-animation'):store.get('player-animation');
   const paint=write?store.put(write.terrain,'masterplan-terrain-paint'):store.get('masterplan-terrain-paint');
   const contour=write?store.put(write.contour,'masterplan-contour'):store.get('masterplan-contour');
   tx.oncomplete=()=>{db.close();resolve(write??{objects:entry.result??{},player:player.result??{},terrain:paint.result,contour:contour.result})};

   tx.onerror=tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
export function mountMasterplanStudio(o:{
 host:HTMLElement;canvas:HTMLCanvasElement;camera:THREE.Camera;ground:THREE.Mesh;
 scene:THREE.Scene;surface:(x:number,z:number)=>number;
 bounds:{minX:number;maxX:number;minZ:number;maxZ:number};
 slots:StudioSlot[];release?:ActiveRelease;terrainPaint?:StudioTerrainLayer;paintBank?:THREE.Mesh;paintBankHeight?:(x:number,z:number)=>number|undefined;contour?:StudioContourLayer;onTerrainChanged?:()=>void;testPlayer:(slot:PlayerClipSlot)=>void;focus:(p:THREE.Vector3)=>void;markCaster:(m:THREE.Object3D)=>void;onCollidersChanged:(spec:readonly StudioSolid[])=>void;
}){
 const panel=document.createElement('section');
 panel.setAttribute('aria-label','Studio Lembah Asri');
 panel.style.cssText='position:absolute;z-index:10;right:10px;bottom:10px;box-sizing:border-box;width:min(320px,calc(100vw - 20px));max-height:65%;overflow:auto;padding:12px;border:1px solid #bd9b68;border-radius:12px;background:#fff8e8;color:#332416;font:14px system-ui;box-shadow:0 3px 15px #0003';
 panel.innerHTML='<strong>Studio Lembah Asri</strong><details style="margin-top:8px" data-player><summary><strong>Animasi pemain</strong></summary><fieldset data-player-controls disabled style="margin:6px 0;padding:6px"><label>Gerakan <select data-player-slot></select></label><p>Gunakan klip dari rig karakter yang sama. Model, tekstur, dan fisika pemain tidak diganti.</p><label>File klip (.fbx, .glb, .json)<input data-player-file type="file" accept=".fbx,.glb,.json" style="width:100%"></label><label data-player-choice-row hidden>Klip dalam file <select data-player-choice></select></label><p data-player-current></p><button type="button" data-player-test>Coba animasi</button> <button type="button" data-player-reset>Pakai bawaan</button><p aria-live="polite" data-player-status>Menunggu karakter dimuat…</p></fieldset></details><details data-terrain-paint style="margin:8px 0"></details><details data-terrain-contour style="margin:8px 0"></details><p>Klik atau seret objek di map. Seret tanah kosong untuk memutar kamera.</p><label>Objek <select data-slot></select></label><div><label><input type="checkbox" data-drag checked> Seret objek di map</label></div><label>Kunci drag <select data-axis><option value="xz">XZ · ikuti tanah</option><option value="x">X saja</option><option value="y">Y saja · tinggi</option><option value="z">Z saja</option></select></label><div data-layout style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0"></div><button type="button" data-focus>Lihat objek</button> <button type="button" data-place>Pilih titik di map</button> <button type="button" data-duplicate>Duplikat objek</button> <button type="button" data-delete>Hapus objek</button><hr><label>Ganti model (GLB/FBX)<input data-file style="width:100%" type="file" accept=".glb,.fbx"></label><label>Animasi model <select data-clip></select></label><hr><label><input type="checkbox" data-boxes> Lihat area tabrak</label><hr><button type="button" data-reset>Reset ke bawaan</button> <button type="button" data-save>Simpan draf lokal</button><hr><button type="button" data-publish disabled>Publish ke game</button> <a data-publish-history target="_blank" rel="noopener noreferrer">Versi &amp; rollback</a><p role="status" data-note></p>';
 o.host.append(panel);
 const q=<T extends HTMLElement>(sel:string)=>panel.querySelector<T>(sel)!;
 const slot=q<HTMLSelectElement>('[data-slot]'),clip=q<HTMLSelectElement>('[data-clip]'),file=q<HTMLInputElement>('[data-file]'),note=q('[data-note]'),place=q<HTMLButtonElement>('[data-place]');
 const save=q<HTMLButtonElement>('[data-save]'),remove=q<HTMLButtonElement>('[data-delete]'),dragEnabled=q<HTMLInputElement>('[data-drag]');
 const axisField=q<HTMLSelectElement>('[data-axis]'),duplicate=q<HTMLButtonElement>('[data-duplicate]');
 const dummy=new THREE.Group();dummy.position.set(-25,o.surface(-25,4),4);o.scene.add(dummy);
 const slots:StudioSlot[]=[...o.slots,{id:'actor',label:'Panggung animasi',anchor:dummy,height:1.68}];
 const slotsById=new Map<string,StudioSlot>();
 const initial=new Map<string,Layout & {offset:number;original:THREE.Object3D[]}>();
 const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
 const select=(s:HTMLSelectElement,options:[string,string][])=>s.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 const options=new Map<string,HTMLOptionElement>(),groups=new Map<string,HTMLOptGroupElement>();
 const anchors=new Map<THREE.Object3D,StudioSlot>(),batches=new Map<THREE.Object3D,Map<number,StudioSlot>>();
 function register(s:StudioSlot,override?:Layout,offset=s.anchor.position.y-o.surface(s.anchor.position.x,s.anchor.position.z)){
  slotsById.set(s.id,s);
  initial.set(s.id,{...(override??{x:s.anchor.position.x,y:0,z:s.anchor.position.z,yaw:THREE.MathUtils.radToDeg(s.anchor.rotation.y),scale:1}),offset,original:[...s.anchor.children]});
  const group=s.group??'Objek utama';let target=groups.get(group);
  if(!target){target=document.createElement('optgroup');target.label=group;groups.set(group,target);slot.append(target);}
  const opt=new Option(s.label,s.id);options.set(s.id,opt);target.append(opt);
  anchors.set(s.anchor,s);
  if(s.instance){const {mesh,index}=s.instance;let byIndex=batches.get(mesh);if(!byIndex){byIndex=new Map();batches.set(mesh,byIndex);}byIndex.set(index,s);}
 }

 for(const s of slots)register(s);

 const controls=new Map<keyof Layout,HTMLInputElement>();
 for(const [k,label,step] of [['x','X','0.1'],['y','Y (tinggi dari tanah)','0.1'],['z','Z','0.1'],['yaw','Putar °','5'],['scale','Skala','0.1']] as const){
  const l=document.createElement('label'),input=document.createElement('input');
  l.textContent=label+' ';input.type='number';input.step=step;input.style.width='100%';l.append(input);q('[data-layout]').append(l);controls.set(k,input);
 }
 let draft:Draft={},placing=false,busy=true,playing=false;
 const publish=q<HTMLButtonElement>('[data-publish]');q<HTMLAnchorElement>('[data-publish-history]').href=RELEASE_ORIGIN+'/studio-release';
 let publishBase=o.release?.version;
 let publishedCopies=new Set(Object.keys(o.release?.data.objects??{}).filter(studioCopySource));
 if(!o.release){publish.title='Layanan rilis belum terhubung.';}
 const saved=storage();let playerDraft:PlayerClipDraft={},playerClips:PlayerClips={},playerBusy=false;
 const playerControls=q<HTMLFieldSetElement>('[data-player-controls]');
 const playerSlot=q<HTMLSelectElement>('[data-player-slot]'),playerFile=q<HTMLInputElement>('[data-player-file]');
 const playerChoice=q<HTMLSelectElement>('[data-player-choice]'),playerChoiceRow=q('[data-player-choice-row]');
 const playerTest=q<HTMLButtonElement>('[data-player-test]'),playerReset=q<HTMLButtonElement>('[data-player-reset]');
 const playerStatus=q('[data-player-status]'),playerCurrent=q('[data-player-current]');
 let playerConnection:{bindStudioPlayerClip:(clip:THREE.AnimationClip)=>THREE.AnimationClip;setStudioClips:(clips:PlayerClips)=>void;canPublishStudioSpawn:()=>boolean}|undefined;
 let candidates:{file:File;clips:THREE.AnimationClip[];slot:PlayerClipSlot}|undefined;
 const selectedPlayerSlot=()=>playerSlot.value as PlayerClipSlot;
 select(playerSlot,playerClipSlots.map(k=>[k,PLAYER_CLIP_LABELS[k]]));
 function showPlayer(){
  const key=selectedPlayerSlot(),entry=playerDraft[key],current=playerClips[key];
  publish.disabled=!o.release||busy||playerBusy||!playerConnection;
  playerControls.disabled=!playerConnection||playerBusy;
  playerTest.disabled=playerReset.disabled=!current;
  const hint=key==='walk'?' · Gerakkan karakter untuk uji.':key==='run'?' · Tahan Shift atau nyalakan Run, lalu gerakkan karakter.':key==='jump'?' · Tekan Spasi atau Jump untuk uji.':'';
  playerTest.textContent=hint?'Uji dengan kontrol':'Coba animasi';
  playerChoiceRow.hidden=!candidates;
  playerCurrent.textContent=current?'Aktif: '+current.name+(entry?' ('+entry.file.name+')':' (versi publik)')+(key==='hoe'?' · Klip uji memakai waktu pukul, bukan deteksi kontak asli.':hint):'Belum ada klip pengganti.';
 }
 function beginPlayer(value:boolean){playerBusy=value;save.disabled=busy||playerBusy;showPlayer();}
 function setPlayerClip(index:number){
  if(!playerConnection||!candidates)return;
  const {file,clips,slot}=candidates;
  try{
   const bound=playerConnection.bindStudioPlayerClip(clips[index]);
   playerDraft={...playerDraft,[slot]:{file,index}};playerClips={...playerClips,[slot]:bound};playerConnection.setStudioClips(playerClips);
   playerStatus.textContent='Klip diterapkan untuk Uji jalan. Simpan draf agar tidak hilang saat refresh.';
  }catch(e){playerStatus.textContent=e instanceof Error?e.message:String(e);}
  showPlayer();
 }
 playerFile.onchange=async()=>{
  const file=playerFile.files?.[0];playerFile.value='';if(!file||!playerConnection||playerBusy)return;
  const slot=selectedPlayerSlot();candidates=undefined;beginPlayer(true);playerStatus.textContent='Membaca klip…';
  try{const clips=await readPlayerClips(file);if(!clips.length)throw Error('File ini tidak memiliki klip animasi.');
   candidates={file,clips,slot};
   select(playerChoice,clips.map((clip,i)=>[String(i),clip.name||'Klip '+(i+1)]));
   if(clips.length===1)setPlayerClip(0);
   else{playerChoice.prepend(new Option('Pilih klip',''));playerChoice.value='';playerStatus.textContent='Pilih klip dari file ini.';}
  }catch(e){playerStatus.textContent=e instanceof Error?e.message:String(e);}
  finally{beginPlayer(false);}
 };
 playerChoice.onchange=()=>{if(playerChoice.value!=='')setPlayerClip(Number(playerChoice.value));};
 playerSlot.onchange=()=>{candidates=undefined;playerStatus.textContent='';showPlayer();};
 playerReset.onclick=()=>{
  const slot=selectedPlayerSlot();delete playerDraft[slot];playerClips={...playerClips};delete playerClips[slot];candidates=undefined;
  playerConnection?.setStudioClips(playerClips);showPlayer();playerStatus.textContent='Kembali ke bawaan. Belum disimpan.';
 };
 playerTest.onclick=()=>{if(!playerBusy&&playerClips[selectedPlayerSlot()])o.testPlayer(selectedPlayerSlot());};
 async function connectPlayer(connection:NonNullable<typeof playerConnection>){
  beginPlayer(true);let skipped=false;
  try{
   const {player}=await saved;playerDraft={...player};
   for(const slot of playerClipSlots){const clip=o.release?.data.clips[slot];if(clip){try{playerClips[slot]=connection.bindStudioPlayerClip(readReleaseClip(clip));}catch{skipped=true;}}}
   const sources=new Map<File,Promise<THREE.AnimationClip[]>>();
   for(const slot of playerClipSlots){
    const entry=playerDraft[slot];if(!entry)continue;
    try{let clips=sources.get(entry.file);if(!clips){clips=readPlayerClips(entry.file);sources.set(entry.file,clips);}
     playerClips[slot]=connection.bindStudioPlayerClip((await clips)[entry.index]);
    }catch{skipped=true;}
   }
  }catch{skipped=true;}
  playerConnection=connection;connection.setStudioClips(playerClips);
  playerStatus.textContent=skipped?'Sebagian animasi draf tidak bisa dipulihkan.':'';
  beginPlayer(false);
 }
 showPlayer();
 const kits=new Map<string,Kit>();
 const boxGroup=new THREE.Group(),boxGeo=new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1));
 const boxMat=new THREE.LineBasicMaterial({color:0x00ddf7,depthTest:false});
 boxGroup.name='Studio collision guides';boxGroup.userData.masterplanRuntimeOnly=true;boxGroup.visible=false;o.scene.add(boxGroup);
 const boxes=q<HTMLInputElement>('[data-boxes]');
 boxes.onchange=()=>{boxGroup.visible=boxes.checked};
 function colliders(){
  return slots.flatMap(s=>{const a=s.anchor;
   if(draft[s.id]?.deleted)return [];
   const spec=studioSolid(s.id,{x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.rotation.y,scale:a.scale.x},kits.get(s.id)?.footprint,s.footprint,s.trunk);
   return spec?[spec]:[];
  });
 }
 function syncColliders(){
  const specs=colliders();boxGroup.clear();
  for(const s of specs){
   const outline=new THREE.LineSegments(boxGeo,boxMat);outline.name=s.id;outline.position.set(s.x,s.y,s.z);outline.rotation.y=s.yaw;
   outline.scale.set(s.halfX*2,s.halfY*2,s.halfZ*2);outline.renderOrder=30;boxGroup.add(outline);
  }
  o.onCollidersChanged(specs);
 }
 const activeClips=new Map<string,string>();
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(url=>{if(!/^(blob:|data:)/i.test(url))throw new Error('Tekstur harus tertanam di dalam file.');return url;});
 const gltfLoader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
 const mixers=new Map<string,THREE.AnimationMixer>();
 function transform(id:string,values:Layout){
  const s=slotsById.get(id)!,base=initial.get(id)!;
  const {minX,maxX,minZ,maxZ}=o.bounds;
  const x=clamp(values.x,minX,maxX),z=clamp(values.z,minZ,maxZ),yaw=((values.yaw+180)%360+360)%360-180,scale=clamp(values.scale,.1,5);
  const y=clamp(values.y??0,-STUDIO_HEIGHT_LIMIT,STUDIO_HEIGHT_LIMIT);
  s.anchor.position.set(x,o.surface(x,z)+base.offset+y,z);s.anchor.rotation.y=THREE.MathUtils.degToRad(yaw);s.anchor.scale.setScalar(scale);
  preview(id);
  return {x,y,z,yaw,scale};
 }
 function preview(id:string){
  const s=slotsById.get(id)!;
  s.anchor.visible=!draft[id]?.deleted;
  s.preview?.(s.anchor.visible&&!kits.has(id));
  if(!s.instance||kits.has(id))o.markCaster(s.anchor);
 }
 function commit(id:string){slotsById.get(id)!.settle?.();syncColliders();}
 function show(){
  const id=slot.value,value=draft[id]??initial.get(id)!;
  const deleted=Boolean(draft[id]?.deleted);remove.disabled=id==='actor';remove.textContent=deleted?'Urungkan hapus':'Hapus objek';
  options.get(id)!.textContent=slotsById.get(id)!.label+(deleted?' (dihapus)':'');
  for(const [key,input] of controls){input.value=String(Math.round(value[key]*100)/100);input.disabled=deleted}
  place.disabled=file.disabled=deleted;duplicate.disabled=deleted||id==='actor'||busy;
  const clips=kits.get(id)?.clips??[];
  select(clip,[['','Diam'],...clips.map((c,i)=>[String(i),c.name||'Klip '+(i+1)] as [string,string])]);clip.value=activeClips.get(id)??'';clip.disabled=deleted||!clips.length;
 }
 function change(patch:Partial<Layout>,refresh=true){
  if(busy||draft[slot.value]?.deleted)return;
  const id=slot.value,current=draft[id]??initial.get(id)!;
  draft[id]={...draft[id],...transform(id,{...current,...patch})};if(refresh){commit(id);show();}note.textContent='Belum disimpan.';
 }
 for(const [key,input] of controls){
  input.oninput=()=>{if(Number.isFinite(input.valueAsNumber))change({[key]:input.valueAsNumber},false)};
  input.onchange=()=>{if(!busy){commit(slot.value);show();}};
 }
 slot.onchange=()=>{placing=false;place.textContent='Pilih titik di map';show()};
 function stop(id:string){const mixer=mixers.get(id),kit=kits.get(id);if(mixer&&kit){mixer.stopAllAction();mixer.uncacheRoot(kit.root)}mixers.delete(id);}
 function play(id:string,key:string){
  const kit=kits.get(id),action=key===''?undefined:kit?.clips[Number(key)];stop(id);activeClips.set(id,action?key:'');
  if(!kit||!action)return;
  const mixer=new THREE.AnimationMixer(kit.root);mixers.set(id,mixer);mixer.clipAction(action).play();
 }
 clip.onchange=()=>{
  if(busy)return;const id=slot.value;play(id,clip.value);
  if(draft[id])draft[id].clip=activeClips.get(id);
  note.textContent='Belum disimpan.';
 };
 async function replace(id:string,asset:File){
  if(asset.size>32*1024*1024)throw new Error('Batas model 32 MB.');
  const s=slotsById.get(id)!,buffer=await asset.arrayBuffer();
  let kit:Omit<Kit,'footprint'>;
  if(/\.glb$/i.test(asset.name)){const glb=await gltfLoader.parseAsync(buffer,'');kit={root:glb.scene,clips:glb.animations};}
  else if(/\.fbx$/i.test(asset.name)){
   const loader=new FBXLoader(manager);const root=loader.parse(buffer,'');kit={root,clips:root.animations};
  }else throw new Error('Pilih file GLB atau FBX mandiri.');
  const size=new THREE.Box3().setFromObject(kit.root),h=size.max.y-size.min.y;
  if(!Number.isFinite(h)||h<1e-4)throw new Error('Model tidak memiliki ukuran yang valid.');
  if(!s.anchor.parent)o.scene.add(s.anchor);
  const pivot=new THREE.Group(),center=size.getCenter(new THREE.Vector3()),scale=s.height/h;
  pivot.scale.setScalar(scale);pivot.position.set(-center.x*scale,-size.min.y*scale,-center.z*scale);pivot.add(kit.root);
  stop(id);activeClips.delete(id);s.anchor.clear();s.anchor.add(pivot);o.markCaster(s.anchor);
  const dimensions=size.getSize(new THREE.Vector3());
  kits.set(id,{...kit,footprint:{halfX:Math.max(.03,dimensions.x*scale/2),halfY:s.height/2,halfZ:Math.max(.03,dimensions.z*scale/2)}});
 }
 file.onchange=async()=>{
  const asset=file.files?.[0];file.value='';if(!asset||busy)return;
  const id=slot.value;busy=true;save.disabled=true;note.textContent='Memuat model…';
  try{await replace(id,asset);const current=draft[id]??initial.get(id)!;draft[id]={...transform(id,current),asset};commit(id);show();note.textContent='Model siap di pratinjau. Belum disimpan.';}
  catch(e){note.textContent='Model gagal dimuat: '+(e instanceof Error?e.message:String(e));}
  finally{busy=false;save.disabled=playerBusy}
 };
 q('[data-reset]').onclick=()=>{
  if(busy)return;
  const id=slot.value,s=slotsById.get(id)!,base=initial.get(id)!;
  stop(id);activeClips.delete(id);kits.delete(id);s.anchor.clear();s.anchor.add(...base.original);if(studioCopySource(id))draft[id]=transform(id,base);else{delete draft[id];transform(id,base);}commit(id);show();note.textContent='Objek dikembalikan. Simpan untuk menyimpan perubahan.';
 };
 remove.onclick=()=>{
  const id=slot.value;if(busy||id==='actor')return;
  const entry=draft[id]??initial.get(id)!;
  draft[id]={x:entry.x,y:entry.y??0,z:entry.z,yaw:entry.yaw,scale:entry.scale,asset:draft[id]?.asset,clip:draft[id]?.clip,deleted:!draft[id]?.deleted};
  placing=false;place.textContent='Pilih titik di map';preview(id);commit(id);show();
  note.textContent=draft[id].deleted?'Objek dihapus dari draf. Tekan Urungkan hapus untuk memulihkannya.':'Objek dipulihkan. Belum disimpan.';
 };
 function addCopy(id:string,entry:Layout){
  const sourceId=studioCopySource(id),source=sourceId&&slotsById.get(sourceId);
  if(!source)return;
  const base=initial.get(source.id)!;
  const clone=copyStudioSlot(id,source,base.original);
  o.scene.add(clone.anchor);slots.push(clone);
  register(clone,entry,base.offset);
  return clone;
 }
 duplicate.onclick=async()=>{
  const from=slot.value,sourceId=studioCopySource(from)??from,source=slotsById.get(sourceId),s=slotsById.get(from);
  if(!source||!s||busy||from==='actor'||draft[from]?.deleted)return;
  const copyCount=slots.filter(slot=>studioCopySource(slot.id)).length;
  if(copyCount>=STUDIO_COPY_LIMIT*2||Object.keys(draft).filter(id=>studioCopySource(id)&&!draft[id].deleted).length>=STUDIO_COPY_LIMIT){
   note.textContent='Batas 80 duplikat aktif. Hapus salinan yang tidak diperlukan, lalu simpan dan muat ulang bila perlu.';return;
  }
  const current=draft[from]??initial.get(from)!;
  const radius=new THREE.Box3().setFromObject(s.anchor).getSize(new THREE.Vector3());
  const spread=Number.isFinite(radius.x+radius.z)?Math.max(1.25,Math.max(radius.x,radius.z)+.35):1.25;
  const {minX,maxX,minZ,maxZ}=o.bounds;
  const next=[[current.x+spread,current.z],[current.x-spread,current.z],[current.x,current.z+spread],[current.x,current.z-spread]]
   .sort((a,b)=>Math.hypot(clamp(b[0],minX,maxX)-current.x,clamp(b[1],minZ,maxZ)-current.z)-Math.hypot(clamp(a[0],minX,maxX)-current.x,clamp(a[1],minZ,maxZ)-current.z))[0];
  const id='copy:'+Array.from(crypto.getRandomValues(new Uint8Array(8)),byte=>byte.toString(16).padStart(2,'0')).join('')+':'+sourceId;
  const entry={x:clamp(next[0],minX,maxX),y:current.y??0,z:clamp(next[1],minZ,maxZ),yaw:current.yaw,scale:current.scale};
  const copy=addCopy(id,entry);if(!copy)return;
  busy=true;save.disabled=true;duplicate.disabled=true;placing=false;place.textContent='Pilih titik di map';
  try{
   const asset=draft[from]?.asset,clip=draft[from]?.clip;
   if(asset)await replace(id,asset);
   draft[id]={...transform(id,entry),asset,clip};
   if(clip)play(id,clip);
   slot.value=id;commit(id);note.textContent='Duplikat dipilih. Seret atau atur posisinya, lalu simpan.';
  }catch{
   copy.anchor.removeFromParent();slots.splice(slots.indexOf(copy),1);slotsById.delete(id);initial.delete(id);anchors.delete(copy.anchor);
   options.get(id)?.remove();options.delete(id);note.textContent='Model salinan gagal dibuat.';
  }finally{busy=false;save.disabled=playerBusy;show();}
 };
 q('[data-focus]').onclick=()=>o.focus(slotsById.get(slot.value)!.anchor.position);
 place.onclick=()=>{if(busy)return;terrainBrush?.disable();contourBrush?.disable();placing=!placing;place.textContent=placing?'Batalkan penempatan':'Pilih titik di map';note.textContent=placing?'Ketuk permukaan tanah untuk memindahkan objek.':''};
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 function aim(event:MouseEvent){
  const b=o.canvas.getBoundingClientRect();
  ray.setFromCamera(pointer.set((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1),o.camera);
 }
 const groundHit=()=>ray.intersectObject(o.ground,false)[0];
 function pick(event:PointerEvent){
  o.camera.updateMatrixWorld();aim(event);
  const ground=groundHit();
  const pickables=[...slots.filter(s=>s.anchor.visible&&s.anchor.children.length).map(s=>s.anchor),...batches.keys()];
  for(const hit of ray.intersectObjects(pickables,true)){
   if(ground&&ground.distance+.08<hit.distance)break;
   let target=hit.instanceId===undefined?undefined:batches.get(hit.object)?.get(hit.instanceId);
   for(let node:THREE.Object3D|null=hit.object;node&&!target;node=node.parent)target=anchors.get(node);
   if(target&&!draft[target.id]?.deleted&&target.anchor.visible
     &&!(target.instance?.mesh===hit.object&&kits.has(target.id)))return target;
  }
 }
 const brushPanel=q<HTMLDetailsElement>('[data-terrain-paint]');
 const terrainBrush=o.terrainPaint?mountStudioTerrainBrush({container:brushPanel,canvas:o.canvas,scene:o.scene,surface:(x,z)=>Math.max(o.surface(x,z),o.paintBankHeight?.(x,z)??-Infinity),terrain:o.terrainPaint,
  hit:(event)=>{o.camera.updateMatrixWorld();aim(event);return studioPaintHit(ray,o.ground,o.paintBank);},canEdit:()=>!busy&&!playing,
  enabled(){contourBrush?.disable();release();placing=false;place.textContent='Pilih titik di map';},note(message){note.textContent=message;}
 }):undefined;
 brushPanel.hidden=!terrainBrush;
 const contourPanel=q<HTMLDetailsElement>('[data-terrain-contour]');
 function applyContour(){
  for(const s of slots){
   const entry=draft[s.id]??initial.get(s.id)!,base=initial.get(s.id)!;
   const y=o.surface(entry.x,entry.z)+base.offset+(entry.y??0);
   if(Math.abs(s.anchor.position.y-y)<1e-6)continue;
   s.anchor.position.y=y;preview(s.id);s.settle?.();
  }
  syncColliders();o.onTerrainChanged?.();
 }
 const contourBrush=o.contour?mountStudioContourBrush({panel:contourPanel,canvas:o.canvas,scene:o.scene,layer:o.contour,surface:o.surface,
  hit(event){o.camera.updateMatrixWorld();aim(event);return groundHit()?.point;},canEdit:()=>!busy&&!playing,
  onEnable(){terrainBrush?.disable();release();placing=false;place.textContent='Pilih titik di map';},onCommit:applyContour,
  status(message){note.textContent=message;}
 }):undefined;
 contourPanel.hidden=!contourBrush;
 const dragPlane=new THREE.Plane(),dragPoint=new THREE.Vector3();
 let drag:{id:string;pointer:number;x:number;y:number;axis:StudioAxis;origin:THREE.Vector3;projected?:THREE.Vector2;startHit?:THREE.Vector3;shifted:boolean;before?:Draft[string]}|undefined;
 function release(cancel=false){
  if(!drag)return;
  const {pointer,id,before,shifted}=drag;drag=undefined;
  if(o.canvas.hasPointerCapture(pointer))o.canvas.releasePointerCapture(pointer);
  if(shifted&&cancel){if(before)draft[id]=before;else delete draft[id];transform(id,before??initial.get(id)!);show();note.textContent='Seretan dibatalkan.';}
  if(shifted)commit(id);
  o.canvas.style.cursor='';
 }
 o.canvas.addEventListener('pointerdown',event=>{
  if(contourBrush?.active()||terrainBrush?.active()||!dragEnabled.checked||placing||busy||playing||event.button!==0||!event.isPrimary)return;
  const s=pick(event);if(!s)return;
  slot.value=s.id;show();
  const axis=axisField.value as StudioAxis,origin=s.anchor.position.clone(),rect=o.canvas.getBoundingClientRect();
  dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0,1,0),origin);
  const startHit=axis==='xz'?ray.ray.intersectPlane(dragPlane,new THREE.Vector3())??undefined:undefined;
  if(axis==='xz'&&!startHit)return;
  drag={id:s.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,axis,origin,startHit,shifted:false,before:draft[s.id],
   projected:axis==='xz'?undefined:projectStudioAxis(axis,origin,o.camera,rect.width,rect.height)};
  o.canvas.setPointerCapture(event.pointerId);
  // Capture before OrbitControls so left-drag on an object never turns the camera.
  event.preventDefault();event.stopImmediatePropagation();
  o.canvas.style.cursor='grabbing';
 },true);
 o.canvas.addEventListener('pointermove',event=>{
  if(event.pointerId!==drag?.pointer)return;
  event.preventDefault();event.stopImmediatePropagation();
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.shifted&&Math.hypot(dx,dy)<4)return;
  const {axis,origin,id,before}=drag;
  const base=initial.get(id)!,current=before??base;
  let patch:Partial<Layout>;
  if(axis==='xz'){
   aim(event);const hit=ray.ray.intersectPlane(dragPlane,dragPoint);if(!hit||!drag.startHit)return;
   patch={x:origin.x+hit.x-drag.startHit.x,z:origin.z+hit.z-drag.startHit.z};
  }else{
   const delta=studioAxisDistance(dx,dy,drag.projected!,axis);
   if(axis==='y')patch={y:(current.y??0)+delta};
   else{
    const {minX,maxX,minZ,maxZ}=o.bounds;
    const x=axis==='x'?clamp(origin.x+delta,minX,maxX):origin.x,z=axis==='z'?clamp(origin.z+delta,minZ,maxZ):origin.z;
    // On a single horizontal axis, keep actual world Y fixed even across a slope.
    const y=origin.y-o.surface(x,z)-base.offset;
    if(Math.abs(y)>STUDIO_HEIGHT_LIMIT)return;
    patch={x,y,z};
   }
  }
  drag.shifted=true;slot.value=id;change(patch,false);
  for(const key of ['x','y','z'] as const)controls.get(key)!.value=String(Math.round(draft[id][key]*100)/100);
 },true);
 o.canvas.addEventListener('pointerup',event=>{if(event.pointerId===drag?.pointer){event.stopImmediatePropagation();release();show();}},true);
 o.canvas.addEventListener('pointercancel',event=>{if(event.pointerId===drag?.pointer)release(true);},true);
 o.canvas.addEventListener('lostpointercapture',event=>{if(event.pointerId===drag?.pointer)release(true);});
 o.canvas.addEventListener('click',event=>{
  if(contourBrush?.active()||terrainBrush?.active()||!placing||busy||playing)return;
  aim(event);
  const hit=groundHit();if(!hit)return;
  placing=false;place.textContent='Pilih titik di map';change({x:hit.point.x,z:hit.point.z});
 });
 syncColliders();
 save.disabled=true;
 save.onclick=async()=>{
  if(busy||playerBusy)return;terrainBrush?.stop();contourBrush?.stop();busy=true;save.disabled=true;
  try{await storage({objects:Object.fromEntries(Object.entries(draft).filter(([id,entry])=>!studioCopySource(id)||!entry.deleted||publishedCopies.has(id))),player:playerDraft,terrain:terrainBrush?.draft(),contour:contourBrush?.draft()});note.textContent='Draf disimpan di browser ini.'}
  catch{note.textContent='Browser gagal menyimpan draf. Periksa ruang penyimpanan.'}
  finally{busy=false;save.disabled=playerBusy}
 };
 publish.onclick=()=>{
  if(!o.release||busy||playerBusy||!playerConnection)return;
  try{
   if(!playerConnection.canPublishStudioSpawn())throw Error('Area mulai pemain tertutup objek. Geser objek sebelum Publish.');
   terrainBrush?.stop();contourBrush?.stop();
   const payload=emptyRelease(),paint=terrainBrush?.draft(),contour=contourBrush?.draft();
   if(contour!==undefined)payload.contour=contour;
   if(paint!==undefined)payload.terrain=paint;
   for(const [id,p] of Object.entries(draft)){
    if(id==='actor'||(studioCopySource(id)&&p.deleted))continue;
    if(p.asset)throw Error('Draf ini berisi model pengganti. Publish saat ini mendukung layout dan klip pemain saja.');
    const {x,y,z,yaw,scale,deleted}=p;payload.objects[id]={x,...(y?{y}:{}),z,yaw,scale,deleted};
   }
   for(const slot of playerClipSlots){const clip=playerClips[slot];if(clip)payload.clips[slot]=serializeReleaseClip(clip);}
   openReleasePortal(payload,publishBase,(n,version)=>{if(version){publishBase=version;publishedCopies=new Set(Object.keys(payload.objects).filter(studioCopySource));}note.textContent=n;});
  }catch(e){note.textContent=e instanceof Error?e.message:String(e);}
 };
 show();
 void (async()=>{
  let failed=false;
  try{const current=await saved;terrainBrush?.restore(current.terrain);contourBrush?.restore(current.contour);if(!playerConnection)playerDraft={...current.player};for(const [id,entry] of Object.entries({...o.release?.data.objects,...current.objects} as Draft)){
   if(!slotsById.has(id)&&!addCopy(id,{...entry,y:entry.y??0}))continue;
   try{if(entry.asset)await replace(id,entry.asset);draft[id]=entry;draft[id]={...entry,...transform(id,entry)};slotsById.get(id)!.settle?.();if(entry.clip)play(id,entry.clip);}
   catch{failed=true;}
  }}catch{failed=true;}
  finally{busy=false;save.disabled=playerBusy;for(const [id,opt] of options)if(draft[id]?.deleted)opt.textContent=slotsById.get(id)!.label+' (dihapus)';syncColliders();show();showPlayer();if(failed)note.textContent='Sebagian draf lokal tidak dapat dipulihkan.';}
 })();
 return {colliders,connectPlayer,finishTerrainStroke(){contourBrush?.stop();},isReady:()=>!busy&&!playerBusy,setPlaying(active:boolean){
  release();terrainBrush?.disable();contourBrush?.disable();playing=active;panel.hidden=active;placing=false;place.textContent='Pilih titik di map';
 },warn(message:string){note.textContent=message},update(dt:number){for(const mixer of mixers.values())mixer.update(dt)}};
}
