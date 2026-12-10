import {emptyRelease,studioCopySource,STUDIO_COPY_LIMIT,STUDIO_HEIGHT_LIMIT,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {getPublishedRelease,loadPublishedStudioModel,openReleasePortal,readReleaseClip,serializeReleaseClip,RELEASE_ORIGIN,type ActiveRelease} from './studioReleaseClient.ts';

import {diffStudioDraft,type CompareDraft,type CompareObject} from './studioCompare.ts';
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
import {STUDIO_MODEL_BYTES,STUDIO_PROP_LIMIT,studioGlbHash,studioPropId} from './studioAssetData.ts';
import {createStudioPropSlot,fitStudioModel,readStudioModel,type ModelKit,type StudioModel} from './studioModelKit.ts';
import {applyStudioMaterial,type StudioMaterialMode} from './studioMaterial.ts';
type Layout={x:number;y:number;z:number;yaw:number;scale:number};
type Draft=Record<string,Layout & {asset?:File;model?:string;label?:string;height?:number;clip?:string;deleted?:boolean;materialMode?:StudioMaterialMode}>;
type Kit=ModelKit;
const ID='lembah-asri-studio-v1';
type StoredDraft={objects:Draft;player:PlayerClipDraft;terrain?:ReleaseTerrainPaint|null;riverPaint?:ReleaseTerrainPaint|null;contour?:ReleaseTerrainPaint|null};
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
   const riverPaint=write?store.put(write.riverPaint,'masterplan-river-paint'):store.get('masterplan-river-paint');
   const contour=write?store.put(write.contour,'masterplan-contour'):store.get('masterplan-contour');
   tx.oncomplete=()=>{db.close();resolve(write??{objects:entry.result??{},player:player.result??{},terrain:paint.result,riverPaint:riverPaint.result,contour:contour.result})};

   tx.onerror=tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
export function mountMasterplanStudio(o:{
 host:HTMLElement;canvas:HTMLCanvasElement;camera:THREE.Camera;ground:THREE.Mesh;
 scene:THREE.Scene;surface:(x:number,z:number)=>number;
 bounds:{minX:number;maxX:number;minZ:number;maxZ:number};
 slots:StudioSlot[];release?:ActiveRelease;terrainPaint?:StudioTerrainLayer;paintBank?:THREE.Mesh;paintBankHeight?:(x:number,z:number)=>number|undefined;contour?:StudioContourLayer;onTerrainChanged?:()=>void;testPlayer:(slot:PlayerClipSlot)=>void;testWalk?:()=>void;loadRelease?:()=>Promise<ActiveRelease|undefined>;focus:(p:THREE.Vector3)=>void;markCaster:(m:THREE.Object3D)=>void;onCollidersChanged:(spec:readonly StudioSolid[])=>void;
}){
 const panel=document.createElement('section');
 panel.setAttribute('aria-label','Studio Lembah Asri');
 panel.style.cssText='position:absolute;z-index:10;right:10px;bottom:10px;box-sizing:border-box;width:min(320px,calc(100vw - 20px));max-height:65%;overflow:auto;padding:12px;border:1px solid #bd9b68;border-radius:12px;background:#fff8e8;color:#332416;font:14px system-ui;box-shadow:0 3px 15px #0003';
 panel.innerHTML='<strong>Studio Lembah Asri</strong><details style="margin-top:8px" data-player><summary><strong>Animasi pemain</strong></summary><fieldset data-player-controls disabled style="margin:6px 0;padding:6px"><label>Gerakan <select data-player-slot></select></label><p>Gunakan klip dari rig karakter yang sama. Model, tekstur, dan fisika pemain tidak diganti.</p><label>File klip (.fbx, .glb, .json)<input data-player-file type="file" accept=".fbx,.glb,.json" style="width:100%"></label><label data-player-choice-row hidden>Klip dalam file <select data-player-choice></select></label><p data-player-current></p><button type="button" data-player-test>Coba animasi</button> <button type="button" data-player-reset>Pakai bawaan</button><p aria-live="polite" data-player-status>Menunggu karakter dimuat…</p></fieldset></details><details data-terrain-paint style="margin:8px 0"></details><details data-terrain-contour style="margin:8px 0"></details><p>Klik atau seret objek di map. Seret tanah kosong untuk memutar kamera.</p><label>Objek <select data-slot></select></label><div><label><input type="checkbox" data-drag checked> Seret objek di map</label></div><label>Kunci drag <select data-axis><option value="xz">XZ · ikuti tanah</option><option value="x">X saja</option><option value="y">Y saja · tinggi</option><option value="z">Z saja</option></select></label><div data-layout style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0"></div><button type="button" data-focus>Lihat objek</button> <button type="button" data-place>Pilih titik di map</button> <button type="button" data-duplicate>Duplikat objek</button> <button type="button" data-delete>Hapus objek</button><hr><details data-model-library><summary><strong>Pustaka aset GLB</strong></summary><p>GLB mandiri, maks. 8 MiB per file. FBX hanya untuk draf lokal.</p><label>Ganti model terpilih <input data-file style="width:100%" type="file" accept=".glb,.fbx"></label><label>Tambah objek GLB baru <input data-prop-file style="width:100%" type="file" accept=".glb"></label><label>Pakai ulang aset <select data-reuse></select></label> <button type="button" data-reuse-add>Tambah ke map</button><p data-model-info></p></details><label data-material-row hidden>Material GLB <select data-material><option value="">Asli dari GLB</option><option value="hand-painted">Hand-painted · warna lebih terjaga</option></select></label><label>Animasi model <select data-clip></select></label><hr><label><input type="checkbox" data-boxes> Lihat area tabrak</label><hr><button type="button" data-reset>Reset ke bawaan</button> <button type="button" data-save>Simpan draf lokal</button><hr><button type="button" data-publish disabled>Publish ke game</button> <a data-publish-history target="_blank" rel="noopener noreferrer">Versi &amp; rollback</a><p role="status" data-note></p>';

 const editor=document.createElement('div'),review=document.createElement('details');
 editor.append(...Array.from(panel.childNodes).slice(1));
 review.style.margin='8px 0 12px';review.innerHTML='<summary><strong>Sebelum Publish</strong></summary><p>Bandingkan dari kamera yang sama. Versi live hanya untuk dilihat; draf tidak disimpan atau dipublikasikan.</p><button type="button" data-compare-live>Lihat versi live</button> <button type="button" data-compare-walk>Uji jalan draf</button><p role="status" data-compare-status></p><ul data-compare-diff hidden></ul>';
 panel.append(review,editor);o.host.append(panel);
 o.host.dataset.studioView='draft';
 const q=<T extends HTMLElement>(sel:string)=>panel.querySelector<T>(sel)!;
 const slot=q<HTMLSelectElement>('[data-slot]'),clip=q<HTMLSelectElement>('[data-clip]'),file=q<HTMLInputElement>('[data-file]'),note=q('[data-note]'),place=q<HTMLButtonElement>('[data-place]');
 const modelInfo=q('[data-model-info]'),propFile=q<HTMLInputElement>('[data-prop-file]'),reuse=q<HTMLSelectElement>('[data-reuse]'),reuseAdd=q<HTMLButtonElement>('[data-reuse-add]');
 const material=q<HTMLSelectElement>('[data-material]'),materialRow=q('[data-material-row]');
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
 let draft:Draft={},placing=false,busy=true,playing=false,liveView=false;
 const publish=q<HTMLButtonElement>('[data-publish]');q<HTMLAnchorElement>('[data-publish-history]').href=RELEASE_ORIGIN+'/studio-release';
 let publishBase=o.release?.version;
 let publishedCopies=new Set(Object.keys(o.release?.data.objects??{}).filter(id=>studioCopySource(id)||studioPropId(id)));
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
 const mixers=new Map<string,THREE.AnimationMixer>();
 function transform(id:string,values:Layout){
  const s=slotsById.get(id)!,base=initial.get(id)!;
  if(s.fixedSpan){preview(id);return {x:base.x,y:0,z:base.z,yaw:base.yaw,scale:1};}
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
  const frozen=!!slotsById.get(id)?.fixedSpan;
  const deleted=Boolean(draft[id]?.deleted);remove.disabled=id==='actor'||frozen;remove.textContent=deleted?'Urungkan hapus':'Hapus objek';
  options.get(id)!.textContent=slotsById.get(id)!.label+(deleted?' (dihapus)':'');
  for(const [key,input] of controls){input.value=String(Math.round(value[key]*100)/100);input.disabled=deleted||frozen}
  file.disabled=deleted||busy;place.disabled=deleted||frozen;duplicate.disabled=deleted||id==='actor'||frozen||busy;
  propFile.disabled=busy;refreshLibrary();
  const kit=kits.get(id),entry=draft[id],dims=kit?.footprint;
  modelInfo.textContent=(frozen?'Jembatan menyesuaikan bentang lama; pijakan/ramp tetap. Cek keselarasan lewat Uji jalan. ':dims?'Ukuran model: '+[dims.halfX,dims.halfY,dims.halfZ].map(n=>(n*2*value.scale).toFixed(2)).join(' × ')+' m (X × Y × Z). ':'')+(entry?.asset?.name??entry?.label??'');
  materialRow.hidden=!entry||!isGlb(entry)||!kit;material.disabled=materialRow.hidden||deleted||busy;material.value=entry?.materialMode??'';
  const clips=kits.get(id)?.clips??[];
  select(clip,[['','Diam'],...clips.map((c,i)=>[String(i),c.name||'Klip '+(i+1)] as [string,string])]);clip.value=activeClips.get(id)??'';clip.disabled=deleted||!clips.length;
 }
 function change(patch:Partial<Layout>,refresh=true){
  if(busy||draft[slot.value]?.deleted||slotsById.get(slot.value)?.fixedSpan)return;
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
 material.onchange=()=>{
  const id=slot.value,entry=draft[id],kit=kits.get(id);
  if(busy||playing||liveView||!entry||entry.deleted||!isGlb(entry)||!kit)return;
  entry.materialMode=material.value==='hand-painted'?'hand-painted':undefined;
  applyStudioMaterial(kit.root,entry.materialMode);o.markCaster(slotsById.get(id)!.anchor);
  note.textContent='Material diterapkan ke objek ini. Belum disimpan.';
 };
 const hashes=new WeakMap<File,Promise<string>>();
 function hashModel(file:File){let hash=hashes.get(file);if(!hash){hash=file.arrayBuffer().then(studioGlbHash);hashes.set(file,hash);}return hash;}
 const localModels=new WeakMap<File,Promise<StudioModel>>();
 function readLocalModel(asset:File){
  let model=localModels.get(asset);
  if(!model){
   const glb=/\.glb$/i.test(asset.name);
   if(asset.size>(glb?STUDIO_MODEL_BYTES:32*1024*1024))throw Error(glb?'Batas GLB 8 MiB.':'Batas FBX lokal 32 MiB.');
   model=asset.arrayBuffer().then(buffer=>readStudioModel(buffer,asset.name,glb));localModels.set(asset,model);
  }
  return model;
 }
 async function replace(id:string,asset?:File,model?:string,prepared?:StudioModel,materialMode?:StudioMaterialMode){
  const s=slotsById.get(id)!;
  const source=prepared??(asset?await readLocalModel(asset):model?await loadPublishedStudioModel(model):undefined);
  if(!source)throw Error('Model tidak tersedia.');
  const kit=fitStudioModel(source,s,materialMode);
  if(!s.anchor.parent)o.scene.add(s.anchor);
  stop(id);activeClips.delete(id);s.anchor.clear();s.anchor.add(kit.pivot);o.markCaster(s.anchor);kits.set(id,kit);
 }
 function addProp(id:string,entry:Layout & {height?:number;label?:string}){
  const prop=createStudioPropSlot(id,entry.height??1,entry.label);prop.anchor.position.set(entry.x,o.surface(entry.x,entry.z),entry.z);
  o.scene.add(prop.anchor);slots.push(prop);register(prop,entry,0);return prop;
 }
 function forgetProp(id:string){
  const removed=slotsById.get(id);if(!removed)return;
  stop(id);activeClips.delete(id);kits.delete(id);removed.anchor.removeFromParent();
  slots.splice(slots.indexOf(removed),1);slotsById.delete(id);initial.delete(id);anchors.delete(removed.anchor);
  options.get(id)?.remove();options.delete(id);delete draft[id];
 }
 const isGlb=(p:Draft[string])=>!!p.model||!!p.asset&&/\.glb$/i.test(p.asset.name);
 function refreshLibrary(){
  const previous=reuse.value,listed=new Set<string>();
  select(reuse,Object.entries(draft).filter(([,p])=>!p.deleted&&isGlb(p)).flatMap(([id,p])=>{
   const key=p.model??[p.asset?.name,p.asset?.size,p.asset?.lastModified].join('/');
   if(listed.has(key))return [];listed.add(key);
   return [[id,p.label??p.asset?.name??slotsById.get(id)?.label??id] as [string,string]];
  }));
  if(Array.from(reuse.options).some(o=>o.value===previous))reuse.value=previous;
  reuseAdd.disabled=busy||!reuse.value;
 }
 file.onchange=async()=>{
  const asset=file.files?.[0];file.value='';if(!asset||busy)return;
  const id=slot.value;busy=true;save.disabled=true;note.textContent='Memuat model…';
  try{await replace(id,asset);const current=draft[id]??initial.get(id)!;
   draft[id]={...transform(id,current),height:draft[id]?.height,asset,label:asset.name.slice(0,80)};preview(id);commit(id);
   note.textContent=/\.glb$/i.test(asset.name)?'Model siap di pratinjau. Cek ukuran dan collision, lalu simpan atau publish.':'FBX siap untuk draf lokal. Gunakan GLB untuk publish.';}
  catch(e){note.textContent='Model gagal dimuat: '+(e instanceof Error?e.message:String(e));}
  finally{busy=false;save.disabled=playerBusy;show();showPlayer();}
 };
 async function insertProp(asset?:File,model?:string,label?:string,at?:Layout,height?:number,clip?:string,materialMode?:StudioMaterialMode){
  if(busy||(!asset&&!model))return;
  if(Object.entries(draft).filter(([id,p])=>studioPropId(id)&&!p.deleted).length>=STUDIO_PROP_LIMIT){note.textContent='Batas '+STUDIO_PROP_LIMIT+' objek GLB aktif.';return;}
  busy=true;save.disabled=true;note.textContent='Memuat aset GLB…';let id:string|undefined;
  try{
   const source=asset?await readLocalModel(asset):await loadPublishedStudioModel(model!);
   const selected=draft[slot.value]??initial.get(slot.value)!,{minX,maxX,minZ,maxZ}=o.bounds;
   const entry=at??{x:clamp(selected.x+3,minX,maxX),y:0,z:clamp(selected.z+2,minZ,maxZ),yaw:0,scale:1};
   id='prop:'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
   height=height??clamp(source.bounds.getSize(new THREE.Vector3()).y,.1,16);
   addProp(id,{...entry,height,label});await replace(id,asset,model,source,materialMode);
   draft[id]={...transform(id,entry),height,label,asset,model,clip,materialMode};
   if(clip)play(id,clip);slot.value=id;commit(id);o.focus(slotsById.get(id)!.anchor.position);note.textContent='Objek ditambahkan. Seret atau pilih titik di map untuk menempatkannya.';
  }catch(e){if(id)forgetProp(id);note.textContent=e instanceof Error?e.message:String(e);}
  finally{busy=false;save.disabled=playerBusy;show();showPlayer();}
 }
 propFile.onchange=()=>{const asset=propFile.files?.[0];propFile.value='';if(asset&&/\.glb$/i.test(asset.name))void insertProp(asset,undefined,asset.name.slice(0,80));};
 reuseAdd.onclick=()=>{const entry=draft[reuse.value];if(entry&&isGlb(entry))void insertProp(entry.asset,entry.model,entry.label??entry.asset?.name,undefined,undefined,undefined,entry.materialMode);};
 q('[data-reset]').onclick=()=>{
  if(busy)return;
  const id=slot.value,s=slotsById.get(id)!,base=initial.get(id)!;
  if(studioPropId(id)){remove.click();return;}
  stop(id);activeClips.delete(id);kits.delete(id);s.anchor.clear();s.anchor.add(...base.original);if(studioCopySource(id))draft[id]=transform(id,base);else{delete draft[id];transform(id,base);}commit(id);show();note.textContent='Objek dikembalikan. Simpan untuk menyimpan perubahan.';
 };
 remove.onclick=()=>{
  const id=slot.value;if(busy||id==='actor'||slotsById.get(id)?.fixedSpan)return;
  const entry=draft[id]??initial.get(id)!;
  draft[id]={...draft[id],x:entry.x,y:entry.y??0,z:entry.z,yaw:entry.yaw,scale:entry.scale,deleted:!draft[id]?.deleted};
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
  if(!source||!s||busy||from==='actor'||s.fixedSpan||draft[from]?.deleted)return;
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
  if(studioPropId(from)){const p=draft[from];if(p)await insertProp(p.asset,p.model,p.label,entry,p.height,p.clip,p.materialMode);return;}
  const copy=addCopy(id,entry);if(!copy)return;
  busy=true;save.disabled=true;duplicate.disabled=true;placing=false;place.textContent='Pilih titik di map';
  try{
   const {asset,model,clip,label,materialMode}=draft[from]??{};
   if(asset||model)await replace(id,asset,model,undefined,materialMode);
   draft[id]={...transform(id,entry),asset,model,clip,label,materialMode};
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
  hit:(event,bankOnly)=>{o.camera.updateMatrixWorld();aim(event);return studioPaintHit(ray,o.ground,o.paintBank,bankOnly);},canEdit:()=>!busy&&!playing&&!liveView,
  enabled(){contourBrush?.disable();release();placing=false;place.textContent='Pilih titik di map';},note(message){note.textContent=message;}
 }):undefined;
 brushPanel.hidden=!terrainBrush;
 const contourPanel=q<HTMLDetailsElement>('[data-terrain-contour]');
 function applyContour(){
  for(const s of slots){
   if(s.fixedSpan)continue;
   const entry=draft[s.id]??initial.get(s.id)!,base=initial.get(s.id)!;
   const y=o.surface(entry.x,entry.z)+base.offset+(entry.y??0);
   if(Math.abs(s.anchor.position.y-y)<1e-6)continue;
   s.anchor.position.y=y;preview(s.id);s.settle?.();
  }
  syncColliders();o.onTerrainChanged?.();
 }
 const contourBrush=o.contour?mountStudioContourBrush({panel:contourPanel,canvas:o.canvas,scene:o.scene,layer:o.contour,surface:o.surface,
  hit(event){o.camera.updateMatrixWorld();aim(event);return groundHit()?.point;},canEdit:()=>!busy&&!playing&&!liveView,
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
  if(contourBrush?.active()||terrainBrush?.active()||!dragEnabled.checked||placing||busy||playing||liveView||event.button!==0||!event.isPrimary)return;
  const s=pick(event);if(!s)return;
  slot.value=s.id;show();if(s.fixedSpan)return;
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
  if(contourBrush?.active()||terrainBrush?.active()||!placing||busy||playing||liveView)return;
  aim(event);
  const hit=groundHit();if(!hit)return;
  placing=false;place.textContent='Pilih titik di map';change({x:hit.point.x,z:hit.point.z});
 });
 syncColliders();
 save.disabled=true;
 save.onclick=async()=>{
  if(busy||playerBusy)return;terrainBrush?.stop();contourBrush?.stop();busy=true;save.disabled=true;
  try{await storage({objects:Object.fromEntries(Object.entries(draft).filter(([id,entry])=>(!studioCopySource(id)&&!studioPropId(id))||!entry.deleted||publishedCopies.has(id))),player:playerDraft,terrain:terrainBrush?.draft(),riverPaint:terrainBrush?.riverDraft(),contour:contourBrush?.draft()});note.textContent='Draf disimpan di browser ini.'}
  catch{note.textContent='Browser gagal menyimpan draf. Periksa ruang penyimpanan.'}
  finally{busy=false;save.disabled=playerBusy}
 };
 publish.onclick=async()=>{
  if(!o.release||busy||playerBusy||!playerConnection||liveView)return;
  // Open the popup synchronously before hashing any files; the browser otherwise blocks it.
  let tab:Window|null=window.open(RELEASE_ORIGIN+'/studio-release','lembahAsriRelease');
  if(!tab){note.textContent='Izinkan pop-up untuk membuka konfirmasi rilis.';return;}
  let early:MessageEvent|undefined;
  const capture=(e:MessageEvent)=>{if(e.source===tab&&e.origin===RELEASE_ORIGIN&&e.data?.type==='la-ready')early=e;};
  window.addEventListener('message',capture);
  busy=true;save.disabled=true;showPlayer();
  try{
   if(!playerConnection.canPublishStudioSpawn())throw Error('Area mulai pemain tertutup objek. Geser objek sebelum Publish.');
   terrainBrush?.stop();contourBrush?.stop();
   const files:Record<string,File>={};
   const payload=emptyRelease(),paint=terrainBrush?.draft(),contour=contourBrush?.draft();
   if(contour!==undefined)payload.contour=contour;
   if(paint!==undefined)payload.terrain=paint;
   const riverPaint=terrainBrush?.riverDraft();
   if(riverPaint!==undefined)payload.riverPaint=riverPaint;
   for(const [id,p] of Object.entries(draft)){
    if(id==='actor'||((studioCopySource(id)||studioPropId(id))&&p.deleted))continue;
    if(!p.deleted&&p.asset&&!isGlb(p))throw Error('Ubah FBX pada '+(slotsById.get(id)?.label??id)+' menjadi GLB sebelum Publish.');
    const {x,y,z,yaw,scale,deleted,height,label,clip,materialMode}=p;
    const model=deleted?undefined:p.asset?await hashModel(p.asset):p.model;
    if(model&&!o.release.models)throw Error('Layanan publish GLB belum tersedia. Draf bisa disimpan lokal.');
    if(model&&materialMode&&!o.release.materialModes)throw Error('Layanan publish material belum tersedia. Simpan draf lokal dulu.');
    if(model&&p.asset)files[model]=p.asset;
    payload.objects[id]={x,...(y?{y}:{}),z,yaw,scale,deleted,
     ...(model?{model,label,height,materialMode,...(clip?{clip}:{})}:{})};
   }
   for(const slot of playerClipSlots){const clip=playerClips[slot];if(clip)payload.clips[slot]=serializeReleaseClip(clip);}
   openReleasePortal(payload,publishBase,(n,version)=>{if(version){publishBase=version;publishedCopies=new Set(Object.keys(payload.objects).filter(id=>studioCopySource(id)||studioPropId(id)));}note.textContent=n;},files,tab,!!early);
  }catch(e){tab.close();note.textContent=e instanceof Error?e.message:String(e);}
  finally{window.removeEventListener('message',capture);busy=false;save.disabled=playerBusy;show();showPlayer();}
 };
 show();
 void (async()=>{
  let failed=false;
  try{const current=await saved;terrainBrush?.restore(current.terrain,current.riverPaint);contourBrush?.restore(current.contour);if(!playerConnection)playerDraft={...current.player};for(const [id,entry] of Object.entries({...o.release?.data.objects,...current.objects} as Draft)){
   if(!slotsById.has(id)){if(studioPropId(id)&&(entry.model||entry.asset)){addProp(id,{...entry,y:entry.y??0});}else if(!addCopy(id,{...entry,y:entry.y??0}))continue;}
   try{draft[id]=entry;if(entry.asset||entry.model)await replace(id,entry.asset,entry.model,undefined,entry.materialMode);draft[id]={...entry,...transform(id,entry)};slotsById.get(id)!.settle?.();if(entry.clip)play(id,entry.clip);}
   catch{failed=true;}
  }}catch{failed=true;}
  finally{busy=false;save.disabled=playerBusy;for(const [id,opt] of options)if(draft[id]?.deleted)opt.textContent=slotsById.get(id)!.label+' (dihapus)';syncColliders();show();showPlayer();if(failed)note.textContent='Sebagian draf lokal tidak dapat dipulihkan.';}
 })();
 const compareButton=q<HTMLButtonElement>('[data-compare-live]'),compareWalk=q<HTMLButtonElement>('[data-compare-walk]');
 const compareStatus=q('[data-compare-status]'),compareDiff=q('[data-compare-diff]');
 type CompareState={
  paint?:Uint8Array;riverPaint?:Uint8Array;contour?:Uint8Array;boxes:boolean;
  tempIds:string[];anchors:Map<string,{position:THREE.Vector3;quaternion:THREE.Quaternion;scale:THREE.Vector3;visible:boolean;children:THREE.Object3D[];
    kit:Kit|undefined;clip:string;time?:number}>;
 };
 let beforeCompare:CompareState|undefined;
 const compareTerrain=o.terrainPaint as (StudioTerrainLayer&{
  riverSnapshot?:()=>Uint8Array;replaceRiver?:(bytes:Uint8Array)=>void;
  encodeRiver?:()=>ReleaseTerrainPaint|null;applyRiver?:(data:ReleaseTerrainPaint|null)=>void;
 })|undefined;
 const comparisonHashes=new WeakMap<File,Promise<string>>();
 function comparisonAssetHash(file:File){
  let promise=comparisonHashes.get(file);
  if(!promise){promise=file.arrayBuffer().then(b=>crypto.subtle.digest('SHA-256',b)).then(b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join(''));comparisonHashes.set(file,promise);}
  return promise;
 }
 function refreshVisuals(){
  for(const settle of new Set(slots.flatMap(s=>s.settle?[s.settle]:[])))settle();
  o.onTerrainChanged?.();
 }
 function removeCompareCopy(id:string){
  const s=slotsById.get(id);if(!s)return;
  stop(id);kits.delete(id);activeClips.delete(id);anchors.delete(s.anchor);initial.delete(id);slotsById.delete(id);
  options.get(id)?.remove();options.delete(id);slots.splice(slots.indexOf(s),1);s.anchor.removeFromParent();
 }
 function returnToDraft(){
  const before=beforeCompare;
  if(!before)return;
  beforeCompare=undefined;
  if(before.paint)o.terrainPaint?.replace(before.paint);
  if(before.riverPaint)compareTerrain?.replaceRiver?.(before.riverPaint);
  if(before.contour){o.contour?.replace(before.contour);o.contour?.flush();}
  for(const id of before.tempIds)removeCompareCopy(id);
  for(const [id,state] of before.anchors){
   const s=slotsById.get(id)!;stop(id);s.anchor.clear();s.anchor.add(...state.children);
   if(state.kit)kits.set(id,state.kit);else kits.delete(id);
   s.anchor.position.copy(state.position);s.anchor.quaternion.copy(state.quaternion);s.anchor.scale.copy(state.scale);s.anchor.visible=state.visible;
   s.preview?.(s.anchor.visible&&!state.kit);play(id,state.clip);if(state.time!==undefined)mixers.get(id)?.setTime(state.time);
  }
  liveView=false;boxGroup.visible=before.boxes;refreshVisuals();syncColliders();show();
  editor.hidden=false;compareButton.textContent='Lihat versi live';compareButton.setAttribute('aria-pressed','false');
  compareStatus.textContent='Tampilan: draf lokal.';o.host.dataset.studioView='draft';
 }
 async function showDiff(live:CompareDraft){
  const clips:CompareDraft['clips']={};
  for(const slot of playerClipSlots){const c=playerClips[slot];if(c)clips[slot]=serializeReleaseClip(c);}
  const objects:CompareDraft['objects']={...draft};
  await Promise.all(Object.entries(objects).map(async([id,p])=>{
   const asset=p.asset,model=live.objects[id]?.model;
   if(!p.deleted&&asset&&model&&/\.glb$/i.test(asset.name)){
    try{if(await comparisonAssetHash(asset)===model)objects[id]={...p,asset:undefined,model};}catch{/* Treat unreadable assets as differences. */}
   }
  }));
  const next:CompareDraft={schema:1,objects,terrain:o.terrainPaint?.encode(),riverPaint:compareTerrain?.encodeRiver?.(),contour:o.contour?.encode(),clips};
  const diff=diffStudioDraft(next,live,Object.fromEntries(initial));
  const entries:Array<[string,string[]]>=[['Objek baru',diff.objects.added],['Objek dihapus',diff.objects.removed],['Objek berubah',diff.objects.changed]];
  const lines=entries.filter(([,ids])=>ids.length).map(([label,ids])=>label+' ('+ids.length+'): '+ids.slice(0,4).map(id=>slotsById.get(id)?.label??slotsById.get(studioCopySource(id)??'')?.label??id).join(', ')+(ids.length>4?', …':''));
  if(diff.terrain)lines.push('Tekstur terrain berubah');
  if(diff.riverPaint)lines.push('Tanah basah atau kerikil tepian berubah');
  if(diff.contour)lines.push('Kontur terrain berubah');
  if(diff.clips.length)lines.push('Klip pemain berubah: '+diff.clips.map(id=>PLAYER_CLIP_LABELS[id as PlayerClipSlot]??id).join(', '));
  const list=lines.length?lines:['Tidak ada perbedaan draf dan versi live.'];
  compareDiff.replaceChildren(...list.map(line=>{const li=document.createElement('li');li.textContent=line;return li;}));compareDiff.hidden=false;
 }
 compareButton.setAttribute('aria-pressed','false');
 compareWalk.hidden=!o.testWalk;
 compareWalk.onclick=()=>{if(!busy&&!playerBusy){returnToDraft();o.testWalk?.();}};
 compareButton.onclick=async()=>{
  if(busy||playerBusy||playing)return;
  if(liveView){returnToDraft();return;}
  release();terrainBrush?.disable();contourBrush?.disable();placing=false;place.textContent='Pilih titik di map';
  busy=true;editor.hidden=true;compareButton.disabled=compareWalk.disabled=true;compareDiff.hidden=true;
  compareStatus.textContent='Membaca versi live…';
  try{
   const release=await (o.loadRelease??getPublishedRelease)();
   if(!release)throw Error('Versi live tidak dapat diperiksa. Draf tetap utuh; coba lagi.');
   const live:CompareDraft=release.data;
   await showDiff(live);
   beforeCompare={
    paint:o.terrainPaint?.snapshot(),riverPaint:compareTerrain?.riverSnapshot?.(),contour:o.contour?.snapshot(),boxes:boxGroup.visible,tempIds:[],
    anchors:new Map(slots.map(s=>[s.id,{position:s.anchor.position.clone(),quaternion:s.anchor.quaternion.clone(),scale:s.anchor.scale.clone(),
     visible:s.anchor.visible,children:[...s.anchor.children],kit:kits.get(s.id),clip:activeClips.get(s.id)??'',time:mixers.get(s.id)?.time}]))
   };
   liveView=true;boxGroup.visible=false;
   o.terrainPaint?.apply(live.terrain??null);compareTerrain?.applyRiver?.(live.riverPaint??null);
   if(o.contour){o.contour.restore(live.contour??null);o.contour.flush();}
   for(const [id,entry] of Object.entries(live.objects)){
    if(!entry.deleted&&!slotsById.has(id)){const appended=studioPropId(id)&&entry.model?addProp(id,{...entry,y:entry.y??0}):addCopy(id,{...entry,y:entry.y??0});if(appended)beforeCompare.tempIds.push(id);}
   }
   for(const s of slots){
    const base=initial.get(s.id)!,entry=live.objects[s.id],p=entry??base;
    stop(s.id);activeClips.delete(s.id);kits.delete(s.id);s.anchor.clear();s.anchor.add(...base.original);
    if(!s.fixedSpan){s.anchor.position.set(p.x,o.surface(p.x,p.z)+base.offset+(p.y??0),p.z);s.anchor.rotation.y=THREE.MathUtils.degToRad(p.yaw);s.anchor.scale.setScalar(p.scale);}
    s.anchor.visible=!!s.fixedSpan||s.id!=='actor'&&(entry?!entry.deleted:!studioCopySource(s.id)&&!studioPropId(s.id));
    s.preview?.(s.anchor.visible&&!entry?.model);
   }
   // Published replacements use Studio's same model loader. Preserve original draft kits
   // above, so a toggle back never reparses or writes the owner's unpublished file.
   const modelResults=await Promise.allSettled(Object.entries(live.objects).map(async([id,p]:[string,CompareObject])=>{
    if(p.deleted||!p.model||!slotsById.has(id))return;
    await replace(id,undefined,p.model,undefined,p.materialMode);
    if(p.clip)play(id,p.clip);
   }));
   if(modelResults.some(result=>result.status==='rejected'))throw Error('Model versi live gagal dimuat. Draf tetap utuh; coba lagi.');
   refreshVisuals();
   compareButton.textContent='Kembali ke draf';compareButton.setAttribute('aria-pressed','true');
   compareStatus.textContent='Tampilan: versi live'+(release.version==='base'?' (map bawaan).':'.')+' Pilih Uji jalan draf untuk mencoba perubahan.';
   o.host.dataset.studioView='live';
  }catch(e){
   returnToDraft();editor.hidden=false;
   compareStatus.textContent=e instanceof Error?e.message:'Versi live gagal dimuat. Draf tetap utuh.';
  }finally{busy=false;compareButton.disabled=compareWalk.disabled=false;save.disabled=playerBusy;show();showPlayer();}
 };
 return {colliders,connectPlayer,returnToDraft,finishTerrainStroke(){contourBrush?.stop();},isReady:()=>!busy&&!playerBusy,setPlaying(active:boolean){
  release();terrainBrush?.disable();contourBrush?.disable();playing=active;panel.hidden=active;placing=false;place.textContent='Pilih titik di map';
 },warn(message:string){note.textContent=message},update(dt:number){for(const mixer of mixers.values())mixer.update(dt)}};
}
