import type {StudioGrassLayer} from './studioGrassBrushLayer.ts';
import {createIslandDraftPortal} from './studioIslandDraftClient.ts';
import {islandStudioCopySource,studioDraftDatabase,type StudioMap} from './studioMaps.ts';
import {createStudioTransformGizmo,type StudioGizmoMode} from './studioTransformGizmo.ts';
import {createStudioDraftGuard} from './studioDraftGuard.ts';
import {createStudioObjectHistory} from './studioObjectHistory.ts';
import {createStudioWorkbench} from './studioWorkbench.ts';
import {emptyRelease,validateTerrainPaint,isStudioMaterialMode,studioCopySource,STUDIO_COPY_LIMIT,STUDIO_HEIGHT_LIMIT,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {getPublishedRelease,loadPublishedStudioModel,openReleasePortal,readReleaseClip,serializeReleaseClip,RELEASE_ORIGIN,type ActiveRelease} from './studioReleaseClient.ts';

import {diffStudioDraft,type CompareDraft,type CompareObject} from './studioCompare.ts';
import {studioSolid,type StudioSolid} from './masterplanStudioCollision.ts';
import {PLAYER_CLIP_LABELS,playerClipSlots,readPlayerClips,type PlayerClipSlot,type PlayerClipDraft,type PlayerClips} from './studioPlayerClips.ts';
import {canEditStudioSlotMaterial,copyStudioSlot,showStudioSlotMaterial,type StudioSlot} from './masterplanStudioSlots.ts';
import {projectStudioAxis,studioAxisDistance,type StudioAxis} from './studioDragAxis.ts';
import * as THREE from 'three';
import {mountStudioContourBrush} from './studioContourBrush.ts';
import type {StudioContourLayer} from './studioContourLayer.ts';
import {studioPaintHit} from './studioTerrainBrushHit.ts';
import {islandLandContains} from './duplicateIslandLayout.ts';
import {ISLAND_LAKE,lakeRadius} from './duplicateIslandLake.ts';
import {nearestIslandWater} from './duplicateIslandWatershed.ts';
import {mountStudioTerrainBrush} from './studioTerrainBrush.ts';
import type {StudioTerrainLayer} from './studioTerrainLayer.ts';
import {STUDIO_SCALE_LIMIT,STUDIO_GLB_SCALE_LIMIT,STUDIO_MODEL_BYTES,STUDIO_PROP_LIMIT,STUDIO_HASH,studioGlbHash,studioPropId} from './studioAssetData.ts';
import {createStudioPropSlot,fitStudioModel,readStudioModel,type ModelKit,type StudioModel} from './studioModelKit.ts';
import {makeStudioCatTexture} from './studioCatTexture.ts';
import {applyStudioMaterial,hasStudioMaterial,type StudioMaterialMode,type StudioMaterialSlots} from './studioMaterial.ts';
import {writeStudioGlbMaterialSlots} from './studioMaterialSlotsData.ts';
type Layout={x:number;y:number;z:number;yaw:number;scale:number};
type Draft=Record<string,Layout & {asset?:File;model?:string;label?:string;height?:number;clip?:string;deleted?:boolean;materialMode?:StudioMaterialMode;materialSlots?:StudioMaterialSlots}>;
type Kit=ModelKit;
type StoredDraft={objects:Draft;player:PlayerClipDraft;terrain?:ReleaseTerrainPaint|null;grass3d?:ReleaseTerrainPaint|null;palette?:ReleaseTerrainPaint|null;riverPaint?:ReleaseTerrainPaint|null;contour?:ReleaseTerrainPaint|null};
function storage(map:StudioMap,write?:StoredDraft|'discard'):Promise<StoredDraft>{
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open(studioDraftDatabase(map),1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('draft',write?'readwrite':'readonly');
   const store=tx.objectStore('draft');
   tx.onerror=tx.onabort=()=>{db.close();reject(tx.error)};
   if(write==='discard'){
    // Remove overrides instead of saving null terrain layers, which mask live layers.
    tx.oncomplete=()=>{db.close();resolve({objects:{},player:{}})};
    for(const key of ['masterplan','player-animation','masterplan-terrain-paint','masterplan-river-paint','masterplan-contour','konsep-lama-grass3d','konsep-lama-palet'])store.delete(key);
    return;
   }
   const entry=write?store.put(write.objects,'masterplan'):store.get('masterplan');
   const player=write?store.put(write.player,'player-animation'):store.get('player-animation');
   const paint=write?store.put(write.terrain,'masterplan-terrain-paint'):store.get('masterplan-terrain-paint');
   const riverPaint=write?store.put(write.riverPaint,'masterplan-river-paint'):store.get('masterplan-river-paint');
   const contour=write?store.put(write.contour,'masterplan-contour'):store.get('masterplan-contour');
   const grass3d=write?store.put(write.grass3d,'konsep-lama-grass3d'):store.get('konsep-lama-grass3d');
   const palette=write?store.put(write.palette,'konsep-lama-palet'):store.get('konsep-lama-palet');
   tx.oncomplete=()=>{db.close();resolve(write??{objects:entry.result??{},player:player.result??{},terrain:paint.result,palette:palette.result,grass3d:grass3d.result,riverPaint:riverPaint.result,contour:contour.result})};
  };
 });
}
export function mountMasterplanStudio(o:{
 host:HTMLElement;map?:StudioMap;pickGround?:THREE.Mesh[];viewTools?:HTMLElement;lockCamera?:(locked:boolean)=>void;canvas:HTMLCanvasElement;camera:THREE.Camera;ground:THREE.Mesh;
 scene:THREE.Scene;surface:(x:number,z:number)=>number;
 bounds:{minX:number;maxX:number;minZ:number;maxZ:number};
 slots:StudioSlot[];initialSelection?:string;release?:ActiveRelease;terrainPaint?:StudioTerrainLayer;grass3d?:StudioGrassLayer;paintBank?:THREE.Mesh;paintBanks?:THREE.Mesh[];paintBankHeight?:(x:number,z:number)=>number|undefined;contour?:StudioContourLayer;onTerrainChanged?:()=>void;testPlayer:(slot:PlayerClipSlot)=>void;testWalk?:()=>void;loadRelease?:()=>Promise<ActiveRelease|undefined>;focus:(p:THREE.Vector3,close?:boolean)=>void;markCaster:(m:THREE.Object3D)=>void;onCollidersChanged:(spec:readonly StudioSolid[])=>void;checkPlacement?:()=>string|undefined;
}){
 const map=o.map??'baru',island=map==='lama';
 const copySource=island?islandStudioCopySource:studioCopySource;
 const workbench=createStudioWorkbench(o.host,o.viewTools,map,!!o.terrainPaint),panel=workbench.panel;
 o.host.dataset.studioView='draft';
 const q=<T extends HTMLElement>(sel:string)=>panel.querySelector<T>(sel)!;
 const slot=q<HTMLSelectElement>('[data-slot]'),clip=q<HTMLSelectElement>('[data-clip]'),file=q<HTMLInputElement>('[data-file]'),note=q('[data-note]'),place=q<HTMLButtonElement>('[data-place]');
 const modelInfo=q('[data-model-info]'),propFile=q<HTMLInputElement>('[data-prop-file]'),reuse=q<HTMLSelectElement>('[data-reuse]'),reuseAdd=q<HTMLButtonElement>('[data-reuse-add]');
 const material=q<HTMLSelectElement>('[data-material]'),materialRow=q('[data-material-row]');
 const materialPart=q<HTMLSelectElement>('[data-material-part]'),materialPartRow=q('[data-material-part-row]'),materialCount=q('[data-material-count]');
 const finishOptions:Array<[string,string]>=Array.from(material.options,o=>[o.value,o.textContent??'']);
 let materialObject='';

 const catTextureRow=q('[data-cat-texture-row]'),catTextureFile=q<HTMLInputElement>('[data-cat-texture]'),catRestoreTexture=q<HTMLButtonElement>('[data-cat-restore-texture]');
 const discardDraft=q<HTMLButtonElement>('[data-discard-draft]');
 const rename=q<HTMLInputElement>('[data-rename]'),renameForm=q<HTMLFormElement>('[data-rename-form]'),renameSubmit=q<HTMLButtonElement>('[data-rename-submit]');
 const save=q<HTMLButtonElement>('[data-save]'),remove=q<HTMLButtonElement>('[data-delete]'),dragEnabled=q<HTMLInputElement>('[data-drag]');
 const axisField=q<HTMLSelectElement>('[data-axis]'),duplicate=q<HTMLButtonElement>('[data-duplicate]');
 const dummy=new THREE.Group();dummy.position.set(-25,o.surface(-25,4),4);o.scene.add(dummy);
 const slots:StudioSlot[]=island?[...o.slots]:[...o.slots,{id:'actor',label:'Panggung animasi',anchor:dummy,height:1.68}];
 const slotsById=new Map<string,StudioSlot>();
 const initial=new Map<string,Layout & {offset:number;original:THREE.Object3D[]}>();
 const clamp=(x:number,min:number,max:number)=>Math.min(max,Math.max(min,x));
 const select=(s:HTMLSelectElement,options:[string,string][])=>s.replaceChildren(...options.map(([value,label])=>new Option(label,value)));
 const options=new Map<string,HTMLOptionElement>(),groups=new Map<string,HTMLOptGroupElement>();
 const anchors=new Map<THREE.Object3D,StudioSlot>(),batches=new Map<THREE.Object3D,Map<number,StudioSlot>>();
 const locked=(s:StudioSlot|undefined)=>!!s?.appearanceOnly||!!s?.fixedSpan&&!s.movableSpan;
 const slotGround=(id:string,x:number,z:number)=>slotsById.get(id)?.movableSpan?0:o.surface(x,z);
 function register(s:StudioSlot,override?:Layout,offset=s.anchor.position.y-(s.movableSpan?0:o.surface(s.anchor.position.x,s.anchor.position.z))){
  slotsById.set(s.id,s);
  initial.set(s.id,{...(override??{x:s.anchor.position.x,y:0,z:s.anchor.position.z,yaw:THREE.MathUtils.radToDeg(s.anchor.rotation.y),scale:1}),offset,original:[...s.anchor.children]});
  const group=s.group??'Objek utama';let target=groups.get(group);
  if(!target){target=document.createElement('optgroup');target.label=group;groups.set(group,target);slot.append(target);}
  const opt=new Option(s.label,s.id);options.set(s.id,opt);target.append(opt);
  anchors.set(s.anchor,s);
  if(s.instance){const {mesh,index}=s.instance;let byIndex=batches.get(mesh);if(!byIndex){byIndex=new Map();batches.set(mesh,byIndex);}byIndex.set(index,s);}
 }

 for(const s of slots)register(s);
 if(o.initialSelection&&slotsById.has(o.initialSelection))slot.value=o.initialSelection;
 // A listbox does not select its first option automatically.
 if(slot.selectedIndex<0)slot.selectedIndex=0;

 const controls=new Map<keyof Layout,HTMLInputElement>();
 for(const [k,label,step] of [['x','X','0.1'],['y','Y (tinggi dari tanah)','0.1'],['z','Z','0.1'],['yaw','Putar °','5'],['scale','Skala (×)','0.1']] as const){
  const l=document.createElement('label'),input=document.createElement('input');
  l.dataset.axis=k;l.textContent=label;input.type='number';input.step=step;l.append(input);q('[data-layout]').append(l);controls.set(k,input);
 }
 let draft:Draft={},placing=false,busy=true,playing=false,liveView=false;
 const guard=createStudioDraftGuard(q('[data-draft-status]'));
 let propertyTab='object',gizmoMode:StudioGizmoMode|'off'='translate';
 let gizmoEdit:{id:string;before:Draft[string]|undefined}|undefined;
 const gizmoModes=Array.from(panel.querySelectorAll<HTMLButtonElement>('[data-gizmo-mode]'));
 const gizmo=createStudioTransformGizmo({scene:o.scene,camera:o.camera,canvas:o.canvas,onCameraLock:o.lockCamera,
  onBegin(){finishField();gizmoEdit={id:slot.value,before:snapshot(slot.value)};},
  onUpdate(pose){
   const edit=gizmoEdit;if(!edit||edit.id!==slot.value)return;
   const base=initial.get(edit.id)!;
   if(pose.mode==='rotate')change({yaw:pose.yaw},false);
   else if(pose.axis==='y')change({y:pose.y-slotGround(edit.id,pose.x,pose.z)-base.offset},false);
   else {
    const {minX,maxX,minZ,maxZ}=o.bounds,x=clamp(pose.x,minX,maxX),z=clamp(pose.z,minZ,maxZ);
    const y=pose.y-slotGround(edit.id,x,z)-base.offset;
    if(Math.abs(y)<=STUDIO_HEIGHT_LIMIT)change({x,y,z},false);
   }
   const state=draft[edit.id]??base;
   for(const [k,input] of controls)input.value=String(Math.round(state[k]*100)/100);
  },
  onEnd(cancelled){
   const edit=gizmoEdit;gizmoEdit=undefined;if(!edit)return;
   const {id,before}=edit;
   if(!same(before,draft[id])){
    if(cancelled){if(before)draft[id]=before;else delete draft[id];transform(id,before??initial.get(id)!);}
    else record(id,before);
    commit(id);
   }
   show();
  }
 });
 function syncGizmo(){
  const s=slotsById.get(slot.value),enabled=!!s&&!locked(s)&&s.id!=='actor'&&!draft[s.id]?.deleted&&!busy&&!playing&&!liveView;
  for(const b of gizmoModes){b.disabled=!enabled||!!s?.movableSpan&&b.dataset.gizmoMode==='rotate';b.setAttribute('aria-pressed',String(b.dataset.gizmoMode===gizmoMode));}
  const visible=enabled&&propertyTab==='object'&&gizmoMode!=='off'&&!(s.movableSpan&&gizmoMode==='rotate')&&!placing&&!terrainBrush?.active()&&!contourBrush?.active();
  gizmo.setTarget(visible?s.anchor.position:null,visible?(draft[s.id]?.yaw??initial.get(s.id)!.yaw):0);
 }
 for(const b of gizmoModes)b.onclick=()=>{
  if(gizmo.active())return;
  gizmoMode=b.dataset.gizmoMode as StudioGizmoMode|'off';
  if(gizmoMode!=='off')gizmo.setMode(gizmoMode);
  syncGizmo();
 };
 
 const history=createStudioObjectHistory<Draft[string]>();
 const undo=q<HTMLButtonElement>('[data-history-undo]'),redo=q<HTMLButtonElement>('[data-history-redo]');
 const snapshot=(id:string)=>draft[id]?{...draft[id]}:undefined;
 const same=(a:Draft[string]|undefined,b:Draft[string]|undefined)=>!a||!b?a===b:
  a.x===b.x&&a.y===b.y&&a.z===b.z&&a.yaw===b.yaw&&a.scale===b.scale&&a.asset===b.asset&&a.model===b.model&&
  a.clip===b.clip&&a.height===b.height&&a.label===b.label&&a.materialMode===b.materialMode&&a.materialSlots===b.materialSlots&&!!a.deleted===!!b.deleted;
 function record(id:string,before:Draft[string]|undefined){
  const after=snapshot(id);
  if(same(before,after))return;
  history.record({id,before,after});guard.markDirty();refreshHistory();
 }
 const publish=q<HTMLButtonElement>('[data-publish]');q<HTMLAnchorElement>('[data-publish-history]').href=RELEASE_ORIGIN+'/studio-release';
 let publishBase=o.release?.version;
 let publishedCopies=new Set(Object.keys(o.release?.data.objects??{}).filter(id=>copySource(id)||studioPropId(id)));
 if(!o.release){publish.title='Layanan rilis belum terhubung.';}
 const saved=storage(map);let playerDraft:PlayerClipDraft={},playerClips:PlayerClips={},playerBusy=false;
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
  discardDraft.disabled=busy||playerBusy;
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
   guard.markDirty();playerDraft={...playerDraft,[slot]:{file,index}};playerClips={...playerClips,[slot]:bound};playerConnection.setStudioClips(playerClips);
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
  const slot=selectedPlayerSlot();if(playerDraft[slot]||playerClips[slot])guard.markDirty();delete playerDraft[slot];playerClips={...playerClips};delete playerClips[slot];candidates=undefined;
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
   const fitted=kits.get(s.id)?.footprint;
   if(s.authoredSolids&&!fitted)return s.authoredSolids(s.id,a);
   const spec=studioSolid(s.id,{x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.rotation.y,scale:a.scale.x},fitted,s.footprint,s.trunk);
   return spec?[spec]:[];
  });
 }
 function syncColliders(){
  const specs=colliders();boxGroup.clear();
  for(const s of specs){
   const outline=new THREE.LineSegments(boxGeo,boxMat);outline.name=s.id;outline.position.set(s.x,s.y,s.z);if(s.rotation)outline.quaternion.fromArray(s.rotation);else outline.rotation.y=s.yaw;
   outline.scale.set(s.halfX*2,s.halfY*2,s.halfZ*2);outline.renderOrder=30;boxGroup.add(outline);
  }
  o.onCollidersChanged(specs);
 }
 const activeClips=new Map<string,string>();
 const mixers=new Map<string,THREE.AnimationMixer>();
 function transform(id:string,values:Layout,glb=isGlb(draft[id])){
  const s=slotsById.get(id)!,base=initial.get(id)!;
  if(locked(s)){preview(id);return {x:base.x,y:0,z:base.z,yaw:base.yaw,scale:1};}
  const {minX,maxX,minZ,maxZ}=o.bounds;
  const x=clamp(values.x,minX,maxX),z=clamp(values.z,minZ,maxZ),yaw=s.movableSpan?base.yaw:((values.yaw+180)%360+360)%360-180,scale=s.movableSpan?1:clamp(values.scale,.1,glb?STUDIO_GLB_SCALE_LIMIT:STUDIO_SCALE_LIMIT);
  const y=clamp(values.y??0,-STUDIO_HEIGHT_LIMIT,STUDIO_HEIGHT_LIMIT);
  s.anchor.position.set(x,slotGround(id,x,z)+base.offset+y,z);s.anchor.rotation.y=THREE.MathUtils.degToRad(yaw);s.anchor.scale.setScalar(scale);
  preview(id);
  return {x,y,z,yaw,scale};
 }
 function preview(id:string){
  const s=slotsById.get(id)!;
  s.anchor.visible=!!s.essential||!draft[id]?.deleted;
  showStudioSlotMaterial(s,s.anchor.visible,kits.has(id),draft[id]?.materialMode);
  if(!s.instance||kits.has(id)||draft[id]?.materialMode)o.markCaster(s.anchor);
 }
 function commit(id:string){slotsById.get(id)!.settle?.();syncColliders();}
 const displayName=(id:string)=>draft[id]?.label?.trim()||slotsById.get(id)?.label||id;
 function show(){
  if(slot.selectedIndex<0)slot.selectedIndex=0;
  const id=slot.value,value=draft[id]??initial.get(id)!;
  const chosen=slotsById.get(id)!;
  if(chosen.movableSpan&&gizmoMode==='rotate')gizmoMode='translate';
  const frozen=locked(chosen);
  const deleted=Boolean(draft[id]?.deleted);remove.disabled=id==='actor'||frozen||!!chosen.essential;remove.textContent=deleted?'Urungkan hapus':'Hapus objek';
  options.get(id)!.textContent=displayName(id)+(deleted?' (dihapus)':'');
  workbench.showSelection(options.get(id)!.textContent??displayName(id),chosen.group??'Objek utama');
  rename.disabled=renameSubmit.disabled=id==='actor'||deleted||busy||playing||liveView;
  if(rename.dataset.object!==id||document.activeElement!==rename)rename.value=displayName(id);
  rename.dataset.object=id;
  for(const [key,input] of controls){input.value=String(Math.round(value[key]*100)/100);input.disabled=deleted||frozen||!!chosen.movableSpan&&(key==='yaw'||key==='scale')}
  file.disabled=deleted||busy||!!chosen.appearanceOnly||island&&!!chosen.fixedSpan;place.disabled=deleted||frozen;duplicate.disabled=deleted||id==='actor'||frozen||!!chosen.essential||busy;
  propFile.disabled=busy;refreshLibrary();refreshHistory();syncGizmo();
  const kit=kits.get(id),entry=draft[id],dims=kit?.footprint;
  const scaleInput=controls.get('scale')!,scaleMax=isGlb(entry)?STUDIO_GLB_SCALE_LIMIT:STUDIO_SCALE_LIMIT;
  scaleInput.min='0.1';scaleInput.max=String(scaleMax);scaleInput.title='Skala maksimal '+scaleMax+'×';
  modelInfo.textContent=(chosen.appearanceOnly?'Posisi, rig, dan animasi NPC tidak berubah. ':chosen.movableSpan?'Jembatan, ramp, dan pijakan ikut bergeser. Cek lewat Uji jalan. ':frozen?'Bentang tetap. ':dims?'Ukuran model: '+[dims.halfX,dims.halfY,dims.halfZ].map(n=>(n*2*value.scale).toFixed(2)).join(' × ')+' m (X × Y × Z). ':'')+(entry?.asset?.name??entry?.label??'');
  materialRow.hidden=id==='actor'||!(kit?hasStudioMaterial(kit.root):canEditStudioSlotMaterial(chosen));
  const parts=isGlb(entry)?kit?.materials??[]:[];
  const part=materialObject===id?materialPart.value:'';materialObject=id;
  materialPartRow.hidden=materialCount.hidden=!parts.length;
  const edits=entry?.materialSlots??kit?.embeddedMaterialSlots;
  select(materialPart,[['','Seluruh model'],...parts.map(p=>[p.id,p.name+(edits?.[p.id]?' · diedit':'')] as [string,string])]);
  materialPart.value=parts.some(p=>p.id===part)?part:'';
  materialCount.textContent=parts.length+' material dari GLB'+(parts.length&&materialPart.value===''&&Object.keys(edits??{}).length?' · perubahan per bagian tetap berlaku':'');
  materialPart.disabled=materialRow.hidden||deleted||busy||playing||liveView;
  showMaterialMode(id);
  catTextureRow.hidden=!chosen.appearanceOnly;
  catTextureFile.disabled=catTextureRow.hidden||busy||playing||liveView;
  catRestoreTexture.disabled=catTextureFile.disabled||!isGlb(entry);
  const clips=chosen.appearanceOnly?[]:kits.get(id)?.clips??[];
  select(clip,[['','Diam'],...clips.map((c,i)=>[String(i),c.name||'Klip '+(i+1)] as [string,string])]);clip.value=activeClips.get(id)??'';clip.disabled=deleted||!clips.length;
 }
 renameForm.onsubmit=event=>{
  event.preventDefault();
  const id=slot.value,label=rename.value.trim();
  if(rename.disabled||busy||playerBusy||playing||liveView||!label||label===displayName(id))return;
  finishField();const before=snapshot(id),current=before??initial.get(id)!;
  const {x,y=0,z,yaw,scale}=current;
  draft[id]={...before,x,y,z,yaw,scale,label:label.slice(0,80)};
  record(id,before);show();note.textContent='Nama objek diubah. Belum disimpan.';
 };
 rename.onkeydown=event=>{if(event.key==='Escape'){event.stopPropagation();rename.value=displayName(slot.value);rename.blur();}};
 function change(patch:Partial<Layout>,refresh=true){
  if(busy||playing||liveView||draft[slot.value]?.deleted||locked(slotsById.get(slot.value)))return;
  const id=slot.value,before=snapshot(id),current=before??initial.get(id)!;
  const next=transform(id,{...current,...patch});
  if(next.x===current.x&&next.y===(current.y??0)&&next.z===current.z&&next.yaw===current.yaw&&next.scale===current.scale)return;
  draft[id]={...before,...next};if(!gizmo.active())syncGizmo();
  if(refresh){commit(id);record(id,before);show();}
  note.textContent='Belum disimpan.';
 }
 let fieldEdit:{id:string;before:Draft[string]|undefined}|undefined;
 function finishField(){
  const edit=fieldEdit;fieldEdit=undefined;
  if(!edit||!slotsById.has(edit.id)||same(edit.before,draft[edit.id]))return;
  commit(edit.id);record(edit.id,edit.before);
 }
 for(const [key,input] of controls){
  input.oninput=()=>{if(Number.isFinite(input.valueAsNumber)&&!busy){
   if(!fieldEdit||fieldEdit.id!==slot.value){finishField();fieldEdit={id:slot.value,before:snapshot(slot.value)};}
   change({[key]:input.valueAsNumber},false);
  }};
  input.onchange=input.onblur=()=>{if(!busy){finishField();show();}};
 }
 slot.onchange=()=>{finishField();placing=false;place.textContent='Pilih titik di map';if(island)workbench.openObjectProperties();show()};
 function stop(id:string){const mixer=mixers.get(id),kit=kits.get(id);if(mixer&&kit){mixer.stopAllAction();mixer.uncacheRoot(kit.root)}mixers.delete(id);}
 function play(id:string,key:string){
  const kit=kits.get(id),action=key===''?undefined:kit?.clips[Number(key)];stop(id);activeClips.set(id,action?key:'');
  if(!kit||!action)return;
  const mixer=new THREE.AnimationMixer(kit.root);mixers.set(id,mixer);mixer.clipAction(action).play();
 }
 clip.onchange=()=>{
  if(busy)return;const id=slot.value,before=snapshot(id);play(id,clip.value);
  if(draft[id])draft[id].clip=activeClips.get(id)||undefined;record(id,before);
  note.textContent='Belum disimpan.';
 };
 function showMaterialMode(id:string){
  const kit=kits.get(id),part=materialPart.value,entry=draft[id];
  const item=kit?.materials.find(m=>m.id===part);
  select(material,part?[['','Ikuti seluruh model'],['original','Asli dari file'],...finishOptions.slice(1)]:
   [[ '',kit?'Asli dari file':'Bawaan objek'],...finishOptions.slice(1)]);
  material.value=part?(entry?.materialSlots??kit?.embeddedMaterialSlots)?.[part]??'':entry?.materialMode??'';
  material.disabled=materialRow.hidden||!!entry?.deleted||busy||playing||liveView||!!item&&!item.editable;
 }
 materialPart.onchange=()=>show();
 material.onchange=()=>{
  const id=slot.value,kit=kits.get(id),selected=slotsById.get(id),part=materialPart.value;
  if(material.disabled||busy||playing||liveView||!selected||draft[id]?.deleted)return;
  finishField();
  const before=snapshot(id),{x,y=0,z,yaw,scale}=before??initial.get(id)!;
  let materialMode=before?.materialMode, materialSlots=before?.materialSlots;
  const value=isStudioMaterialMode(material.value)?material.value:undefined;
  if(part&&kit){
   const current=materialSlots??kit.embeddedMaterialSlots??{};
   const mode=material.value==='original'?'original':value;
   if(current[part]===mode)return;
   const next={...current};if(mode)next[part]=mode;else delete next[part];
   materialSlots=next;
  }else{
   if(materialMode===value)return;
   materialMode=value;
  }
  draft[id]={...before,x,y,z,yaw,scale,materialMode,materialSlots};
  if(kit)applyStudioMaterial(kit.root,materialMode,materialSlots??kit.embeddedMaterialSlots);
  preview(id);record(id,before);show();
  note.textContent=part?'Material bagian ini diubah. Belum disimpan.':'Material seluruh model diubah. Belum disimpan.';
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
 async function replace(id:string,asset?:File,model?:string,prepared?:StudioModel,materialMode?:StudioMaterialMode,materialSlots?:StudioMaterialSlots){
  const s=slotsById.get(id)!;
  const source=prepared??(asset?await readLocalModel(asset):model?await loadPublishedStudioModel(model):undefined);
  if(!source)throw Error('Model tidak tersedia.');
  const kit=fitStudioModel(source,s,materialMode,materialSlots);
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
 function isGlb(p:Draft[string]|undefined){return !!p?.model||!!p?.asset&&/\.glb$/i.test(p.asset.name);}
 async function materialTravelFile(entry:Draft[string]){
  const {asset,model,materialSlots}=entry;
  if(!materialSlots)return asset;
  let source=asset;
  if(!source&&model&&STUDIO_HASH.test(model)){
   const res=await fetch(RELEASE_ORIGIN+'/api/model/'+model,{mode:'cors',credentials:'omit',signal:AbortSignal.timeout(8000)});
   if(!res.ok)throw Error('GLB publik tidak bisa disalin untuk menyimpan material.');
   source=new File([await res.arrayBuffer()],(entry.label??'model')+'.glb',{type:'model/gltf-binary'});
  }
  if(!source||!/\.glb$/i.test(source.name))throw Error('Perubahan per material memerlukan file GLB.');
  return new File([writeStudioGlbMaterialSlots(await source.arrayBuffer(),materialSlots)],source.name,{type:'model/gltf-binary'});
 }
 function refreshLibrary(){
  const previous=reuse.value,listed=new Set<string>();
  select(reuse,Object.entries(draft).filter(([id,p])=>id!=='cat'&&!p.deleted&&isGlb(p)).flatMap(([id,p])=>{
   const key=p.model??[p.asset?.name,p.asset?.size,p.asset?.lastModified].join('/');
   if(listed.has(key))return [];listed.add(key);
   return [[id,p.label??p.asset?.name??slotsById.get(id)?.label??id] as [string,string]];
  }));
  if(Array.from(reuse.options).some(o=>o.value===previous))reuse.value=previous;
  reuseAdd.disabled=busy||!reuse.value;
 }
 async function replaceFromFile(asset:File,id:string){
  if(busy||playerBusy||playing||liveView||draft[id]?.deleted||id==='actor'||!slotsById.has(id)||(slotsById.get(id)?.appearanceOnly||island&&slotsById.get(id)?.fixedSpan))return;
  finishField();const before=snapshot(id);busy=true;save.disabled=true;note.textContent='Memuat model…';
  try{await replace(id,asset);const current=draft[id]??initial.get(id)!;
   draft[id]={...transform(id,current,isGlb({...current,asset,model:undefined})),height:draft[id]?.height,asset,label:before?.label??asset.name.slice(0,80)};preview(id);commit(id);record(id,before);
   note.textContent=island?'Model siap. Cek collision lewat Uji jalan, lalu simpan draf lokal.':/\.glb$/i.test(asset.name)?'Model siap di pratinjau. Cek ukuran dan collision, lalu simpan atau publish.':'FBX siap untuk draf lokal. Gunakan GLB untuk publish.';}
  catch(e){note.textContent='Model gagal dimuat: '+(e instanceof Error?e.message:String(e));}
  finally{busy=false;save.disabled=playerBusy;show();showPlayer();}
 }
 catTextureFile.onchange=async()=>{
  const image=catTextureFile.files?.[0];catTextureFile.value='';
  if(!image||catTextureFile.disabled||slot.value!=='cat'||busy||playing||liveView)return;
  finishField();const before=snapshot('cat'),base=initial.get('cat')!;
  busy=true;save.disabled=true;show();note.textContent='Memuat tekstur kucing…';
  try{
   const materialSlots=before?.materialSlots??kits.get('cat')?.embeddedMaterialSlots;
   const asset=await makeStudioCatTexture(image);
   await replace('cat',asset,undefined,undefined,before?.materialMode,materialSlots);
   draft.cat={...(before??transform('cat',base)),asset,model:undefined,clip:undefined,materialSlots};
   preview('cat');record('cat',before);note.textContent='Tekstur kucing diterapkan. Simpan draf atau Publish jika sudah cocok.';
  }catch(e){note.textContent=e instanceof Error?e.message:String(e);}
  finally{busy=false;save.disabled=playerBusy;show();}
 };
 async function resetCatLook(alsoMaterial=false){
  if(busy||playing||liveView||!slotsById.has('cat'))return;
  finishField();const before=snapshot('cat');if(!before)return;
  busy=true;save.disabled=true;show();
  try{
   const next={...before,asset:undefined,model:undefined,clip:undefined,materialSlots:undefined,materialMode:alsoMaterial?undefined:before.materialMode};
   await restoreObject('cat',next);record('cat',before);note.textContent='Tekstur asli kucing dipulihkan. Belum disimpan.';
  }catch(e){note.textContent=e instanceof Error?e.message:String(e);}
  finally{busy=false;save.disabled=playerBusy;show();}
 }
 catRestoreTexture.onclick=()=>{if(slot.value==='cat')void resetCatLook();};
 file.onchange=()=>{const asset=file.files?.[0];file.value='';if(asset)void replaceFromFile(asset,slot.value);};
 async function insertProp(asset?:File,model?:string,label?:string,at?:Layout,height?:number,clip?:string,materialMode?:StudioMaterialMode,materialSlots?:StudioMaterialSlots){
  if(busy||(!asset&&!model))return;
  if(Object.entries(draft).filter(([id,p])=>studioPropId(id)&&!p.deleted).length>=STUDIO_PROP_LIMIT){note.textContent='Batas '+STUDIO_PROP_LIMIT+' objek GLB aktif.';return;}
  busy=true;save.disabled=true;note.textContent='Memuat aset GLB…';let id:string|undefined;
  try{
   const source=asset?await readLocalModel(asset):await loadPublishedStudioModel(model!);
   const selected=draft[slot.value]??initial.get(slot.value)!,{minX,maxX,minZ,maxZ}=o.bounds;
   const entry=at??{x:clamp(selected.x+3,minX,maxX),y:0,z:clamp(selected.z+2,minZ,maxZ),yaw:0,scale:1};
   id='prop:'+Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,'0')).join('');
   height=height??clamp(source.bounds.getSize(new THREE.Vector3()).y,.1,16);
   addProp(id,{...entry,height,label});await replace(id,asset,model,source,materialMode,materialSlots);
   draft[id]={...transform(id,entry,true),height,label,asset,model,clip,materialMode,materialSlots};
   if(clip)play(id,clip);slot.value=id;commit(id);record(id,undefined);o.focus(slotsById.get(id)!.anchor.position);note.textContent='Objek ditambahkan. Seret atau pilih titik di map untuk menempatkannya.';
  }catch(e){if(id)forgetProp(id);note.textContent=e instanceof Error?e.message:String(e);}
  finally{busy=false;save.disabled=playerBusy;show();showPlayer();}
 }
 propFile.onchange=()=>{const asset=propFile.files?.[0];propFile.value='';if(asset&&/\.glb$/i.test(asset.name))void insertProp(asset,undefined,asset.name.slice(0,80));};
 reuseAdd.onclick=()=>{const entry=draft[reuse.value];if(entry&&isGlb(entry))void insertProp(entry.asset,entry.model,entry.label??entry.asset?.name,undefined,undefined,undefined,entry.materialMode,entry.materialSlots);};
 q('[data-reset]').onclick=()=>{
  if(busy)return;
  finishField();const id=slot.value,s=slotsById.get(id)!,base=initial.get(id)!,before=snapshot(id);
  if(s.appearanceOnly){void resetCatLook(true);return;}
  if(studioPropId(id)){remove.click();return;}
  stop(id);activeClips.delete(id);kits.delete(id);s.anchor.clear();s.anchor.add(...base.original);if(copySource(id))draft[id]=transform(id,base);else{delete draft[id];transform(id,base);}commit(id);record(id,before);show();note.textContent='Objek dikembalikan. Simpan untuk menyimpan perubahan.';
 };
 remove.onclick=()=>{
  const id=slot.value;if(busy||id==='actor'||slotsById.get(id)?.fixedSpan||slotsById.get(id)?.essential)return;
  finishField();const before=snapshot(id),entry=draft[id]??initial.get(id)!;
  draft[id]={...draft[id],x:entry.x,y:entry.y??0,z:entry.z,yaw:entry.yaw,scale:entry.scale,deleted:!draft[id]?.deleted};
  placing=false;place.textContent='Pilih titik di map';preview(id);commit(id);record(id,before);show();
  note.textContent=draft[id].deleted?'Objek dihapus dari draf. Tekan Urungkan hapus untuk memulihkannya.':'Objek dipulihkan. Belum disimpan.';
 };
 function addCopy(id:string,entry:Layout){
  const sourceId=copySource(id),source=sourceId&&slotsById.get(sourceId);
  if(!source||source.essential)return;
  const base=initial.get(source.id)!;
  const clone=copyStudioSlot(id,source,base.original);
  o.scene.add(clone.anchor);slots.push(clone);
  register(clone,entry,base.offset);
  return clone;
 }
 duplicate.onclick=async()=>{
  const from=slot.value,sourceId=copySource(from)??from,source=slotsById.get(sourceId),s=slotsById.get(from);
  if(!source||!s||busy||from==='actor'||s.fixedSpan||s.essential||draft[from]?.deleted)return;
  const copyCount=slots.filter(slot=>copySource(slot.id)).length;
  if(copyCount>=STUDIO_COPY_LIMIT*2||Object.keys(draft).filter(id=>copySource(id)&&!draft[id].deleted).length>=STUDIO_COPY_LIMIT){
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
  const copyName=(name:string)=>name.slice(0,69)+' · Salinan';
  if(studioPropId(from)){const p=draft[from];if(p)await insertProp(p.asset,p.model,copyName(displayName(from)),entry,p.height,p.clip,p.materialMode,p.materialSlots);return;}
  const copy=addCopy(id,entry);if(!copy)return;
  busy=true;save.disabled=true;duplicate.disabled=true;placing=false;place.textContent='Pilih titik di map';
  try{
   const {asset,model,clip,label,materialMode,materialSlots}=draft[from]??{};
   if(asset||model)await replace(id,asset,model,undefined,materialMode,materialSlots);
   draft[id]={...transform(id,entry,isGlb({...entry,asset,model})),asset,model,clip,label:label?copyName(label):undefined,materialMode,materialSlots};
   preview(id);if(clip)play(id,clip);
   slot.value=id;commit(id);record(id,undefined);note.textContent='Duplikat dipilih. Seret atau atur posisinya, lalu simpan.';
  }catch{
   copy.anchor.removeFromParent();slots.splice(slots.indexOf(copy),1);slotsById.delete(id);initial.delete(id);anchors.delete(copy.anchor);
   options.get(id)?.remove();options.delete(id);note.textContent='Model salinan gagal dibuat.';
  }finally{busy=false;save.disabled=playerBusy;show();}
 };
 function refreshHistory(){
  const blocked=busy||playerBusy||playing||liveView;
  const brush=island&&propertyTab==='terrain'?
   (panel.querySelector<HTMLInputElement>('[data-contour-enabled]')?.checked?'contour':'paint'):undefined;
  undo.disabled=blocked||(brush?q<HTMLButtonElement>(`[data-${brush}-undo]`)?.disabled!==false:!history.canUndo);
  redo.disabled=blocked||(brush?q<HTMLButtonElement>(`[data-${brush}-redo]`)?.disabled!==false:!history.canRedo);
 }
 async function restoreObject(id:string,entry:Draft[string]|undefined){
  let s=slotsById.get(id);const previous=draft[id],added=studioPropId(id)||!!copySource(id);
  if(!entry&&added){
   if(s&&publishedCopies.has(id)&&previous){draft[id]={...previous,deleted:true};preview(id);commit(id);}
   else if(s){forgetProp(id);syncColliders();}
   return;
  }
  const modelChanged=previous?.asset!==entry?.asset||previous?.model!==entry?.model||!kits.has(id);
  const source=entry&&modelChanged?(entry.asset?await readLocalModel(entry.asset):entry.model?await loadPublishedStudioModel(entry.model):undefined):undefined;
  if(!s&&entry)s=studioPropId(id)?addProp(id,entry):addCopy(id,entry);
  if(!s)throw Error('Objek tidak ditemukan.');
  if(source)await replace(id,entry?.asset,entry?.model,source,entry?.materialMode,entry?.materialSlots);
  else if(!entry?.asset&&!entry?.model&&kits.has(id)){stop(id);kits.delete(id);s.anchor.clear();s.anchor.add(...initial.get(id)!.original);}
  if(entry)draft[id]={...entry};else delete draft[id];
  const kit=kits.get(id);if(kit)applyStudioMaterial(kit.root,entry?.materialMode,entry?.materialSlots??kit.embeddedMaterialSlots);
  transform(id,entry??initial.get(id)!);play(id,entry?.clip??'');commit(id);slot.value=id;
 }
 async function stepHistory(direction:'undo'|'redo'){
  if(busy||playerBusy||playing||liveView)return;
  finishField();release();terrainBrush?.disable();contourBrush?.disable();syncTool();
  placing=false;place.textContent='Pilih titik di map';
  busy=true;save.disabled=true;refreshHistory();showPlayer();
  try{if(await history.step(direction,restoreObject)){guard.markDirty();note.textContent=direction==='undo'?'Edit objek dibatalkan.':'Edit objek diulangi.';}}
  catch(e){note.textContent='Riwayat edit gagal dipulihkan: '+(e instanceof Error?e.message:String(e));}
  finally{busy=false;save.disabled=playerBusy;show();showPlayer();}
 }
 function toolbarHistory(direction:'undo'|'redo'){
  if(island&&propertyTab==='terrain'){
   (contourBrush?.active()?contourBrush:terrainBrush)?.stepHistory(direction);
   return;
  }
  void stepHistory(direction);
 }
 undo.onclick=()=>toolbarHistory('undo');
 redo.onclick=()=>toolbarHistory('redo');
 const shortcutHost=o.host;
 const quickMenu=q('[data-quick-menu]'),quickAdd=q<HTMLButtonElement>('[data-quick-add]'),quickReplace=q<HTMLButtonElement>('[data-quick-replace]');
 let contextSlot:string|undefined,contextAt:Layout|undefined,quickFileAt:Layout|undefined,quickReplaceId:string|undefined;
 const quickFile=q<HTMLInputElement>('[data-quick-file]'),quickReplaceFile=q<HTMLInputElement>('[data-quick-replace-file]');
 const quickDuplicate=q<HTMLButtonElement>('[data-quick-duplicate]'),quickDelete=q<HTMLButtonElement>('[data-quick-delete]');
 function closeQuickMenu(){quickMenu.hidden=true;contextSlot=undefined;contextAt=undefined;}
 const canQuickEdit=()=>shortcutHost.isConnected&&!busy&&!playerBusy&&!playing&&!liveView&&!placing&&!gizmo.active()&&!terrainBrush?.active()&&!contourBrush?.active();
 window.addEventListener('keydown',event=>{
  if(!shortcutHost.isConnected||event.defaultPrevented||event.repeat||event.altKey||busy||playerBusy||playing||liveView)return;
  if(event.key==='Escape'&&!quickMenu.hidden){event.preventDefault();closeQuickMenu();return;}
  if(event.target instanceof HTMLElement&&event.target.closest('input:not([type=checkbox],[type=radio],[type=range],[type=file]),textarea,[contenteditable]'))return;
  if(!event.ctrlKey&&!event.metaKey){
   if(!canQuickEdit()||!quickMenu.hidden||event.target instanceof Element&&event.target.closest('select:not([data-slot])'))return;
   if(event.key==='F2'&&!event.shiftKey&&!rename.disabled){event.preventDefault();workbench.openObjectProperties();rename.focus();rename.select();}
   else if(propertyTab==='object'&&event.shiftKey&&event.key.toLowerCase()==='d'&&!duplicate.disabled){event.preventDefault();duplicate.click();}
   else if(propertyTab==='object'&&!event.shiftKey&&event.key==='Delete'&&!remove.disabled&&!draft[slot.value]?.deleted){event.preventDefault();remove.click();}
   return;
  }
  const k=event.key.toLowerCase(),direction=k==='y'||k==='z'&&event.shiftKey?'redo':k==='z'?'undo':undefined;
  if(!direction)return;
  const brush=contourBrush?.active()?contourBrush:terrainBrush?.active()||island&&propertyTab==='terrain'?terrainBrush:undefined;
  if(brush){event.preventDefault();brush.stepHistory(direction);return;}
  if(direction==='undo'?history.canUndo:history.canRedo){event.preventDefault();void stepHistory(direction);}
 });
 q('[data-focus]').onclick=()=>{const s=slotsById.get(slot.value)!;o.focus(s.anchor.position,s.appearanceOnly);};
 place.onclick=()=>{if(busy)return;terrainBrush?.disable();contourBrush?.disable();placing=!placing;syncGizmo();place.textContent=placing?'Batalkan penempatan':'Pilih titik di map';note.textContent=placing?'Ketuk permukaan tanah untuk memindahkan objek.':''};
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();
 function aim(event:MouseEvent){
  const b=o.canvas.getBoundingClientRect();
  ray.setFromCamera(pointer.set((event.clientX-b.left)/b.width*2-1,-(event.clientY-b.top)/b.height*2+1),o.camera);
 }
 const groundHit=()=>o.pickGround?ray.intersectObjects(o.pickGround,false)[0]:ray.intersectObject(o.ground,false)[0];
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
 // Tap the secondary button to open actions; right-drag stays camera pan.
 let contextPress:{pointer:number;x:number;y:number;moved:boolean;tool:'right'|'touch';at:number}|undefined;
 o.canvas.addEventListener('pointerdown',event=>{
  const tool=event.button===2?'right':island&&event.pointerType==='touch'&&event.isPrimary?'touch':undefined;
  if(tool&&canQuickEdit())contextPress={pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false,tool,at:performance.now()};
 },true);
 window.addEventListener('pointermove',event=>{
  if(contextPress&&event.pointerId===contextPress.pointer&&Math.hypot(event.clientX-contextPress.x,event.clientY-contextPress.y)>5)contextPress.moved=true;
 },true);
 window.addEventListener('pointerup',event=>{
  if(!contextPress||event.pointerId!==contextPress.pointer)return;
  const start=contextPress;contextPress=undefined;
  if(start.moved||Math.hypot(event.clientX-start.x,event.clientY-start.y)>5||!canQuickEdit()||
   (start.tool==='touch'?performance.now()-start.at<470:event.button!==2))return;
  const b=o.canvas.getBoundingClientRect();
  if(event.clientX<b.left||event.clientX>b.right||event.clientY<b.top||event.clientY>b.bottom)return;
  const target=pick(event),hit=groundHit();finishField();
  const {minX,maxX,minZ,maxZ}=o.bounds;
  contextAt=hit?{x:clamp(hit.point.x,minX,maxX),y:0,z:clamp(hit.point.z,minZ,maxZ),yaw:0,scale:1}:undefined;
  contextSlot=target&&target.id!=='actor'?target.id:undefined;
  if(contextSlot){if(island)workbench.openObjectProperties();slot.value=contextSlot;show();}
  quickReplace.hidden=quickDuplicate.hidden=quickDelete.hidden=!contextSlot;
  quickReplace.disabled=!!target?.appearanceOnly||island&&!!target?.fixedSpan;quickDuplicate.disabled=duplicate.disabled;quickDelete.disabled=remove.disabled;
  const lock=!!target?.essential||locked(target);
  quickDuplicate.title=quickDelete.title=lock?'Objek utama tidak bisa dihapus atau diduplikat.':'';
  quickMenu.hidden=false;
  const pad=6;quickMenu.style.left=Math.max(pad,Math.min(event.clientX,innerWidth-quickMenu.offsetWidth-pad))+'px';
  quickMenu.style.top=Math.max(pad,Math.min(event.clientY,innerHeight-quickMenu.offsetHeight-pad))+'px';
  quickAdd.focus({preventScroll:true});
 },true);
 window.addEventListener('pointercancel',event=>{if(contextPress?.pointer===event.pointerId)contextPress=undefined;},true);
 window.addEventListener('pointerdown',event=>{if(!(event.target instanceof Node&&quickMenu.contains(event.target)))closeQuickMenu();},true);
 o.canvas.addEventListener('contextmenu',event=>{if(canQuickEdit())event.preventDefault();});
 if(island)q('[data-toolbar-add]').onclick=()=>{
  if(busy||playerBusy||playing||liveView)return;
  terrainBrush?.disable();contourBrush?.disable();closeQuickMenu();
  workbench.openObjectProperties();quickFileAt=undefined;quickFile.click();
 };
 quickAdd.onclick=()=>{if(!canQuickEdit())return;quickFileAt=contextAt;closeQuickMenu();if(island)workbench.openObjectProperties();quickFile.click();};
 quickFile.onchange=()=>{const f=quickFile.files?.[0],at=quickFileAt;quickFile.value='';quickFileAt=undefined;
  if(f&&/\.glb$/i.test(f.name)&&canQuickEdit())void insertProp(f,undefined,f.name.slice(0,80),at);
 };
 quickFile.addEventListener('cancel',()=>{quickFileAt=undefined;});
 quickReplace.onclick=()=>{
  const id=contextSlot;if(!id||!canQuickEdit()||draft[id]?.deleted||slotsById.get(id)?.appearanceOnly)return;
  quickReplaceId=id;closeQuickMenu();quickReplaceFile.click();
 };
 quickReplaceFile.onchange=()=>{
  const f=quickReplaceFile.files?.[0],id=quickReplaceId;quickReplaceFile.value='';quickReplaceId=undefined;
  if(f&&id&&/\.glb$/i.test(f.name))void replaceFromFile(f,id);
 };
 quickReplaceFile.addEventListener('cancel',()=>{quickReplaceId=undefined;});
 quickDuplicate.onclick=()=>{if(contextSlot&&canQuickEdit()&&!quickDuplicate.disabled){slot.value=contextSlot;closeQuickMenu();duplicate.click();}};
 quickDelete.onclick=()=>{if(contextSlot&&canQuickEdit()&&!quickDelete.disabled&&!draft[contextSlot]?.deleted){slot.value=contextSlot;closeQuickMenu();remove.click();}};
 const brushPanel=q<HTMLDetailsElement>('[data-terrain-paint]');
 const terrainBrush=o.terrainPaint?mountStudioTerrainBrush({container:brushPanel,canvas:o.canvas,scene:o.scene,surface:(x,z)=>Math.max(o.surface(x,z),o.paintBankHeight?.(x,z)??-Infinity),terrain:o.terrainPaint,grass3d:o.grass3d,bankTools:!island||!!o.paintBanks?.length,onDirty:()=>guard.markDirty(),
  hit:(event,bankOnly)=>{o.camera.updateMatrixWorld();aim(event);
   if(!island||!o.pickGround)return studioPaintHit(ray,o.ground,o.paintBank,bankOnly);
   const picked=ray.intersectObjects([...o.pickGround,...(o.paintBanks??[])],false)[0];
   const bank=!!picked&&!!o.paintBanks?.includes(picked.object as THREE.Mesh);
   if(bankOnly&&!bank)return;
   const hit=picked?.point;
   if(!hit||(!bank&&!islandLandContains(hit.x,hit.z)))return;
   const stream=nearestIslandWater(hit.x,hit.z);
   if(lakeRadius(hit.x,hit.z)<1&&hit.y<ISLAND_LAKE.y+.015)return;
   if((bank||stream.distance<stream.width)&&hit.y<stream.y+.015)return;
   return hit;
  },canEdit:()=>!busy&&!playing&&!liveView,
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
 const contourBrush=o.contour?mountStudioContourBrush({panel:contourPanel,canvas:o.canvas,scene:o.scene,layer:o.contour,surface:o.surface,onDirty:()=>guard.markDirty(),
  hit(event){o.camera.updateMatrixWorld();aim(event);return groundHit()?.point;},canEdit:()=>!busy&&!playing&&!liveView,
  onEnable(){terrainBrush?.disable();release();placing=false;place.textContent='Pilih titik di map';},onCommit:applyContour,
  status(message){note.textContent=message;}
 }):undefined;
 contourPanel.hidden=!contourBrush;
 const syncTool=()=>{workbench.setTool(terrainBrush?.active()?'Kuas tekstur':contourBrush?.active()?'Kuas kontur':'Mode edit');syncGizmo();refreshHistory();};
 if(island){
  panel.addEventListener('studio-close-edit',()=>{terrainBrush?.disable();contourBrush?.disable();syncTool();});
  const observer=new MutationObserver(refreshHistory);
  for(const b of panel.querySelectorAll('[data-paint-undo],[data-paint-redo],[data-contour-undo],[data-contour-redo]'))
   observer.observe(b,{attributes:true,attributeFilter:['disabled']});
 }
 panel.addEventListener('studio-property-tab',event=>{
  closeQuickMenu();finishField();propertyTab=(event as CustomEvent<string>).detail;
  if(propertyTab!=='terrain'){terrainBrush?.disable();contourBrush?.disable();}
  else {release();placing=false;place.textContent='Pilih titik di map';}
  syncTool();
 });
 brushPanel.addEventListener('change',syncTool);
 contourPanel.addEventListener('change',syncTool);
 const dragPlane=new THREE.Plane(),dragPoint=new THREE.Vector3();
 let drag:{id:string;pointer:number;x:number;y:number;axis:StudioAxis;origin:THREE.Vector3;projected?:THREE.Vector2;startHit?:THREE.Vector3;shifted:boolean;before?:Draft[string]}|undefined;
 function release(cancel=false){
  if(!drag)return;
  const {pointer,id,before,shifted}=drag;drag=undefined;
  if(o.canvas.hasPointerCapture(pointer))o.canvas.releasePointerCapture(pointer);
  if(shifted&&cancel){if(before)draft[id]=before;else delete draft[id];transform(id,before??initial.get(id)!);show();note.textContent='Seretan dibatalkan.';}
  if(shifted){commit(id);if(!cancel)record(id,before);}
  o.canvas.style.cursor='';
 }
 let terrainTap:{pointer:number;x:number;y:number}|undefined;
 o.canvas.addEventListener('pointerdown',event=>{
  terrainTap=undefined;
  if(contourBrush?.active()||terrainBrush?.active()||placing||busy||playing||liveView||event.button!==0||!event.isPrimary)return;
  if(gizmo.willHandle(event))return;
  const s=pick(event);
  if(!s){
   if(island&&groundHit())terrainTap={pointer:event.pointerId,x:event.clientX,y:event.clientY};
   return;
  }
  if(island)workbench.openObjectProperties();
  slot.value=s.id;show();if(locked(s)||!dragEnabled.checked)return;
  const axis=axisField.value as StudioAxis,origin=s.anchor.position.clone(),rect=o.canvas.getBoundingClientRect();
  dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0,1,0),origin);
  const startHit=axis==='xz'?ray.ray.intersectPlane(dragPlane,new THREE.Vector3())??undefined:undefined;
  if(axis==='xz'&&!startHit)return;
  drag={id:s.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,axis,origin,startHit,shifted:false,before:snapshot(s.id),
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
    const y=origin.y-slotGround(id,x,z)-base.offset;
    if(Math.abs(y)>STUDIO_HEIGHT_LIMIT)return;
    patch={x,y,z};
   }
  }
  drag.shifted=true;slot.value=id;change(patch,false);
  for(const key of ['x','y','z'] as const)controls.get(key)!.value=String(Math.round(draft[id][key]*100)/100);
 },true);
 o.canvas.addEventListener('pointerup',event=>{
  if(event.pointerId===drag?.pointer){event.stopImmediatePropagation();release();show();return;}
  if(event.pointerId!==terrainTap?.pointer)return;
  const start=terrainTap;terrainTap=undefined;
  if(!busy&&!playing&&!liveView&&quickMenu.hidden&&Math.hypot(event.clientX-start.x,event.clientY-start.y)<=5)workbench.openTerrainProperties();
 },true);
 o.canvas.addEventListener('pointercancel',event=>{if(event.pointerId===terrainTap?.pointer)terrainTap=undefined;if(event.pointerId===drag?.pointer)release(true);},true);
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
  if(busy||playerBusy)return;finishField();release();terrainBrush?.stop();contourBrush?.stop();const savedRevision=guard.revision;busy=true;save.disabled=true;
  try{await storage(map,{objects:Object.fromEntries(Object.entries(draft).filter(([id,entry])=>(!copySource(id)&&!studioPropId(id))||!entry.deleted||publishedCopies.has(id))),player:playerDraft,terrain:terrainBrush?.draft(),palette:terrainBrush?.paletteDraft(),grass3d:terrainBrush?.grassDraft(),riverPaint:terrainBrush?.riverDraft(),contour:contourBrush?.draft()});guard.markSaved(savedRevision);note.textContent='Draf disimpan di browser ini.'}
  catch{note.textContent='Browser gagal menyimpan draf. Periksa ruang penyimpanan.'}
  finally{busy=false;save.disabled=playerBusy}
 };
 if(island){
  type OnlineEntry=Omit<Draft[string],'asset'> & {assetName?:string};
  let recentlySent:{revision:number;objects:Draft;terrain?:ReleaseTerrainPaint|null;grass3d?:ReleaseTerrainPaint|null;palette?:ReleaseTerrainPaint|null;riverPaint?:ReleaseTerrainPaint|null}|undefined;
  const cloud=q<HTMLButtonElement>('[data-island-cloud]');
  const portal=createIslandDraftPortal({
   note:message=>{note.textContent=message;},
   async snapshot(){
    if(busy||playerBusy||playing||liveView)throw Error('Selesaikan edit atau Uji jalan dulu, lalu simpan lagi.');
    finishField();release();terrainBrush?.stop();
    const terrain=o.terrainPaint?.encode(),grass3d=terrainBrush?.grassDraft(),palette=terrainBrush?.paletteDraft(),riverPaint=terrainBrush?.riverDraft();
    // The existing owner portal has not advertised these new mask fields.
    // Do not let an online save silently discard a local painting.
    if(palette!==undefined||riverPaint!==undefined)throw Error('Palet tekstur dan cat tepian baru tersimpan lewat Simpan draf lokal. Penyimpanan online untuk dua lapisan ini belum aktif.');
    const revision=guard.revision;
    const current=Object.fromEntries(Object.entries(draft).filter(([id,p])=>(!copySource(id)&&!studioPropId(id))||!p.deleted));
    const objects:Record<string,OnlineEntry>={},files:Record<string,File>={};
    let bytes=0;
    for(const [id,p] of Object.entries(current)){
     const {asset:original,materialSlots,...state}=p;
     const asset=materialSlots?await materialTravelFile(p):original;
     if(state.model&&!asset)throw Error('File GLB tidak ikut dalam draf. Muat ulang atau tambahkan kembali modelnya.');
     if(asset){
      if(!/\.glb$/i.test(asset.name))throw Error('Draf online hanya menerima GLB, bukan FBX.');
      const hash=await studioGlbHash(await asset.arrayBuffer());
      if(!files[hash]){files[hash]=asset;bytes+=asset.size;}
      if(bytes>32*1024*1024||Object.keys(files).length>40)throw Error('Draf online maksimal 40 GLB berbeda atau total 32 MiB.');
      objects[id]={...state,model:hash,assetName:asset.name.slice(0,-4).slice(0,251)+'.glb'};
     }else objects[id]=state;
    }
    recentlySent={revision,objects:current,terrain,grass3d,palette,riverPaint};
    return {draft:{schema:1,objects,terrain,grass3d,palette,riverPaint},files};
   },
   saved(changedAt){
    const sent=recentlySent;recentlySent=undefined;
    note.textContent='Draf online tersimpan. Game publik tidak berubah.';
    if(!sent||guard.revision!==sent.revision)return;
    // Serialize the matching snapshot locally only while no other editor transaction is running.
    if(busy)return;
    busy=true;
    void storage(map,{objects:sent.objects,player:{},terrain:sent.terrain,grass3d:sent.grass3d,palette:sent.palette,riverPaint:sent.riverPaint}).then(()=>guard.markSaved(sent.revision)).catch(()=>{
     note.textContent='Draf online tersimpan, tetapi salinan di browser gagal disimpan.';
    }).finally(()=>{busy=false;show();});
   },
   async restore(raw,rawFiles){
    if(busy||playerBusy||playing||liveView)throw Error('Kembali ke mode edit sebelum membuka draf online.');
    const incoming=raw as {schema?:number;objects?:Record<string,OnlineEntry>;terrain?:unknown;grass3d?:unknown;palette?:unknown;riverPaint?:unknown}|null;
    if(incoming?.schema!==1||!incoming.objects||!rawFiles||typeof rawFiles!=='object')throw Error('Format draf online tidak valid.');
    finishField();release();
    if(!window.confirm('Buka draf online dan ganti draf lokal Konsep Lama di perangkat ini? Perubahan lokal yang belum disimpan online akan tertimpa.'))throw Error('Pemuatan dibatalkan. Draf lokal tetap utuh.');
    busy=true;panel.inert=true;syncGizmo();
    try{
     const files=rawFiles as Record<string,Blob>,objects:Draft={};
     const checked=new Set<string>();
     for(const [id,p] of Object.entries(incoming.objects)){
      const {model,assetName,...state}=p;
      if(!slotsById.has(id)&&!islandStudioCopySource(id)&&!studioPropId(id))throw Error('Draf memakai objek dari versi map berbeda. Draf lokal tidak ditimpa.');
      if(!model){objects[id]=state;continue;}
      const blob=files[model];
      if(!(blob instanceof Blob)||typeof assetName!=='string'||blob.size>STUDIO_MODEL_BYTES)throw Error('Ada aset GLB draf yang gagal dimuat.');
      const asset=new File([blob],assetName,{type:'model/gltf-binary'});
      if(!checked.has(model)){
       if(await studioGlbHash(await asset.arrayBuffer())!==model)throw Error('Ada aset draf yang rusak. Draf lokal tetap utuh.');
       await readLocalModel(asset);checked.add(model);
      }
      objects[id]={...state,asset};
     }
     const terrain=incoming.terrain==null?incoming.terrain as null|undefined:validateTerrainPaint(incoming.terrain);
     const grass3d=incoming.grass3d==null?incoming.grass3d as null|undefined:validateTerrainPaint(incoming.grass3d);
     const palette=incoming.palette==null?incoming.palette as null|undefined:validateTerrainPaint(incoming.palette);
     const riverPaint=incoming.riverPaint==null?incoming.riverPaint as null|undefined:validateTerrainPaint(incoming.riverPaint);
     await storage(map,{objects,player:{},terrain,grass3d,palette,riverPaint});guard.dispose();
     window.setTimeout(()=>window.location.reload(),100);
    }catch(e){busy=false;panel.inert=false;show();throw e;}
   }
  });
  cloud.onclick=()=>{if(!busy&&!playing&&!liveView)portal();};
  q<HTMLButtonElement>('[data-island-publish]').onclick=()=>{
   if(busy||playing||liveView)return;
   if(window.confirm('Buka halaman Publish Konsep Lama? Draf tidak akan terbit sampai kamu konfirmasi di halaman tersebut.'))portal();
  };
 }
 discardDraft.onclick=async()=>{
  if(busy||playerBusy||playing)return;
  if(!window.confirm(island?'Reset draf Konsep Lama di browser ini? Draf Map Baru dan versi publik tetap utuh.':'Hapus semua draf Studio di browser ini, termasuk perubahan yang belum disimpan? Versi publik dan progres bermain tidak berubah.'))return;
  finishField();release();terrainBrush?.disable();contourBrush?.disable();
  busy=true;panel.inert=true;showPlayer();syncGizmo();
  note.textContent='Memeriksa versi live…';
  let discarded=false;
  try{
   if(!island){const live=await (o.loadRelease??getPublishedRelease)();
    if(!live)throw Error('Versi live tidak dapat diperiksa. Draf tetap utuh; coba lagi.');}
   await storage(map,'discard');discarded=true;
   // The discard was confirmed and committed. Do not ask about unsaved edits again.
   guard.dispose();
   window.location.reload();
  }catch(e){
   note.textContent=discarded?'Draf sudah dihapus. Muat ulang halaman untuk membuka versi live.':
    e instanceof Error?e.message:'Draf gagal dihapus. Coba lagi.';
  }finally{
   if(!discarded){busy=false;panel.inert=false;show();showPlayer();discardDraft.focus();}
  }
 };
 publish.onclick=async()=>{
  if(!o.release||busy||playerBusy||!playerConnection||liveView)return;
  finishField();release();
  // Open the popup synchronously before hashing any files; the browser otherwise blocks it.
  let tab:Window|null=window.open(RELEASE_ORIGIN+'/studio-release','lembahAsriRelease');
  if(!tab){note.textContent='Izinkan pop-up untuk membuka konfirmasi rilis.';return;}
  let early:MessageEvent|undefined;
  const capture=(e:MessageEvent)=>{if(e.source===tab&&e.origin===RELEASE_ORIGIN&&e.data?.type==='la-ready')early=e;};
  window.addEventListener('message',capture);
  busy=true;save.disabled=true;showPlayer();
  try{
   const placementIssue=o.checkPlacement?.();if(placementIssue)throw Error(placementIssue);
   if(!playerConnection.canPublishStudioSpawn())throw Error('Area mulai pemain tertutup objek. Geser objek sebelum Publish.');
   terrainBrush?.stop();contourBrush?.stop();
   const files:Record<string,File>={};
   const crossing=draft.bridge,bridgeBase=initial.get('bridge');
   if(!o.release.structureMoves&&(draft.house||crossing&&bridgeBase&&(crossing.x!==bridgeBase.x||crossing.z!==bridgeBase.z||!!crossing.y)))
    throw Error('Layanan rilis posisi rumah dan jembatan belum siap. Simpan draf lokal dulu.');
   const payload=emptyRelease(),paint=terrainBrush?.draft(),contour=contourBrush?.draft();
   if(contour!==undefined)payload.contour=contour;
   if(paint!==undefined)payload.terrain=paint;
   const riverPaint=terrainBrush?.riverDraft();
   if(riverPaint!==undefined)payload.riverPaint=riverPaint;
   for(const [id,p] of Object.entries(draft)){
    if(id==='actor'||((copySource(id)||studioPropId(id))&&p.deleted))continue;
    if(id==='cat'&&!o.release.catAppearance)throw Error('Layanan publish tampilan kucing belum tersedia. Simpan draf lokal dulu.');
    if(!p.deleted&&p.asset&&!isGlb(p))throw Error('Ubah FBX pada '+(slotsById.get(id)?.label??id)+' menjadi GLB sebelum Publish.');
    const {x,y,z,yaw,scale,deleted,height,label,clip,materialMode}=p;
    const outgoing=deleted?undefined:await materialTravelFile(p);
    const model=deleted?undefined:outgoing?await hashModel(outgoing):p.model;
    if(model&&!o.release.models)throw Error('Layanan publish GLB belum tersedia. Draf bisa disimpan lokal.');
    if(model&&scale>(o.release.glbScaleMax??STUDIO_SCALE_LIMIT))throw Error('Layanan publish belum mendukung skala GLB ini. Simpan draf lokal dulu.');
    if(!deleted&&materialMode&&!(model&&materialMode==='hand-painted'?o.release.materialModes:o.release.objectMaterials))throw Error('Layanan publish material belum tersedia. Simpan draf lokal dulu.');
    if(model&&outgoing)files[model]=outgoing;
    payload.objects[id]={x,...(y?{y}:{}),z,yaw,scale:deleted?Math.min(scale,STUDIO_SCALE_LIMIT):scale,deleted,
     ...(label?{label}:{}),...(!deleted&&materialMode?{materialMode}:{}),...(model?{model,height,...(clip?{clip}:{})}:{})};
   }
   for(const slot of playerClipSlots){const clip=playerClips[slot];if(clip)payload.clips[slot]=serializeReleaseClip(clip);}
   openReleasePortal(payload,publishBase,(n,version)=>{if(version){publishBase=version;publishedCopies=new Set(Object.keys(payload.objects).filter(id=>copySource(id)||studioPropId(id)));}note.textContent=n;},files,tab,!!early);
  }catch(e){tab.close();note.textContent=e instanceof Error?e.message:String(e);}
  finally{window.removeEventListener('message',capture);busy=false;save.disabled=playerBusy;show();showPlayer();}
 };
 show();
 void (async()=>{
  let failed=false;
  try{const current=await saved;terrainBrush?.restore(current.terrain,current.riverPaint,current.grass3d,current.palette);contourBrush?.restore(current.contour);if(!playerConnection)playerDraft={...current.player};for(const [id,entry] of Object.entries({...o.release?.data.objects,...current.objects} as Draft)){
   if(!slotsById.has(id)){if(studioPropId(id)&&(entry.model||entry.asset)){addProp(id,{...entry,y:entry.y??0});}else if(!addCopy(id,{...entry,y:entry.y??0}))continue;}
   try{draft[id]=entry;if(entry.asset||entry.model)await replace(id,entry.asset,entry.model,undefined,entry.materialMode,entry.materialSlots);draft[id]={...entry,...transform(id,entry)};slotsById.get(id)!.settle?.();if(entry.clip)play(id,entry.clip);}
   catch{failed=true;}
  }}catch{failed=true;}
  finally{busy=false;save.disabled=playerBusy;for(const [id,opt] of options)opt.textContent=displayName(id)+(draft[id]?.deleted?' (dihapus)':'');syncColliders();show();showPlayer();if(failed)note.textContent='Sebagian draf lokal tidak dapat dipulihkan.';}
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
   showStudioSlotMaterial(s,s.anchor.visible,!!state.kit,draft[id]?.materialMode);play(id,state.clip);if(state.time!==undefined)mixers.get(id)?.setTime(state.time);
  }
  liveView=false;boxGroup.visible=before.boxes;refreshVisuals();syncColliders();show();
  workbench.setReviewOnly(false);compareButton.textContent='Lihat versi live';compareButton.setAttribute('aria-pressed','false');
  compareStatus.textContent='Tampilan: draf lokal.';o.host.dataset.studioView='draft';
 }
 async function showDiff(live:CompareDraft){
  const clips:CompareDraft['clips']={};
  for(const slot of playerClipSlots){const c=playerClips[slot];if(c)clips[slot]=serializeReleaseClip(c);}
  const objects:CompareDraft['objects']={...draft};
  await Promise.all(Object.entries(draft).map(async([id,p])=>{
   const asset=p.asset,model=live.objects[id]?.model;
   if(!p.deleted&&p.materialSlots){try{const changed=await materialTravelFile(p);if(changed){const hash=await comparisonAssetHash(changed);objects[id]={...p,asset:undefined,model:hash};}}catch{objects[id]={...p,model:undefined};}return;}
   if(!p.deleted&&asset&&model&&/\.glb$/i.test(asset.name)){
    try{if(await comparisonAssetHash(asset)===model)objects[id]={...p,asset:undefined,model};}catch{/* Treat unreadable assets as differences. */}
   }
  }));
  const next:CompareDraft={schema:1,objects,terrain:o.terrainPaint?.encode(),riverPaint:compareTerrain?.encodeRiver?.(),contour:o.contour?.encode(),clips};
  const diff=diffStudioDraft(next,live,Object.fromEntries(initial));
  const entries:Array<[string,string[]]>=[['Objek baru',diff.objects.added],['Objek dihapus',diff.objects.removed],['Objek berubah',diff.objects.changed]];
  const lines=entries.filter(([,ids])=>ids.length).map(([label,ids])=>label+' ('+ids.length+'): '+ids.slice(0,4).map(id=>slotsById.get(id)?.label??slotsById.get(copySource(id)??'')?.label??id).join(', ')+(ids.length>4?', …':''));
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
  closeQuickMenu();finishField();release();terrainBrush?.disable();contourBrush?.disable();placing=false;place.textContent='Pilih titik di map';
  busy=true;syncGizmo();workbench.setReviewOnly(true);compareButton.disabled=compareWalk.disabled=true;compareDiff.hidden=true;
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
    if(!locked(s)){s.anchor.position.set(p.x,slotGround(s.id,p.x,p.z)+base.offset+(p.y??0),p.z);s.anchor.rotation.y=THREE.MathUtils.degToRad(s.movableSpan?base.yaw:p.yaw);s.anchor.scale.setScalar(s.movableSpan?1:p.scale);}
    s.anchor.visible=!!s.fixedSpan||!!s.essential||s.id!=='actor'&&(entry?!entry.deleted:!copySource(s.id)&&!studioPropId(s.id));
    showStudioSlotMaterial(s,s.anchor.visible,!!entry?.model,entry?.materialMode);if(entry?.materialMode)o.markCaster(s.anchor);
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
   returnToDraft();workbench.setReviewOnly(false);
   compareStatus.textContent=e instanceof Error?e.message:'Versi live gagal dimuat. Draf tetap utuh.';
  }finally{busy=false;compareButton.disabled=compareWalk.disabled=false;save.disabled=playerBusy;show();showPlayer();}
 };
 return {colliders,connectPlayer,returnToDraft,finishTerrainStroke(){contourBrush?.stop();},isReady:()=>!busy&&!playerBusy,setPlaying(active:boolean){
  closeQuickMenu();finishField();release();terrainBrush?.disable();contourBrush?.disable();playing=active;panel.hidden=active;placing=false;place.textContent='Pilih titik di map';syncGizmo();
 },warn(message:string){note.textContent=message},update(dt:number){for(const mixer of mixers.values())mixer.update(dt)}};
}
