import * as THREE from 'three';
import {GRASS_ROOT_LIMIT,type StudioGrassLayer} from './studioGrassBrushLayer.ts';
import type {StudioTerrainLayer} from './studioTerrainLayer.ts';
import {isRiverPaint,type PaintLayer,type PaintBrush} from './studioTerrainMask.ts';
import type {ReleaseTerrainPaint} from './studioReleaseData.ts';

import {STUDIO_SURFACES,STUDIO_SURFACE_ATLAS} from './studioSurfacePalette.ts';

export function mountStudioTerrainBrush(o:{
 container:HTMLElement;canvas:HTMLCanvasElement;scene:THREE.Scene;surface:(x:number,z:number)=>number;
 terrain:StudioTerrainLayer;grass3d?:StudioGrassLayer;bankTools?:boolean;hit:(event:PointerEvent,bankOnly?:boolean)=>THREE.Vector3|undefined;
 onDirty?:()=>void;canEdit:()=>boolean;enabled:()=>void;note:(message:string)=>void;
}){
 const field=o.container;
 field.innerHTML=`<summary><strong>Cat tekstur terrain${o.grass3d?' &amp; rumput 3D':''}</strong></summary>
  <label><input type="checkbox" data-paint-enable> Aktifkan kuas di map</label>
  <label style="display:block">Mode kuas <select data-paint-layer>
   <option value="grass">Warna rumput</option>${o.grass3d?'<option value="grow">Tanam / atur tinggi rumput 3D</option><option value="trim">Hapus rumput 3D tambahan</option>':''}<option value="earth">Tanah</option>${o.terrain.palette?'<option value="palette">Palet tekstur proyek</option>':''}<option value="wet-earth">Tanah basah · tepian</option><option value="gravel">Kerikil · tepian</option><option value="erase">Penghapus · tekstur bawaan</option>
  </select></label>
  ${o.terrain.palette?`<div data-paint-palette hidden><label>Koleksi tekstur <select data-paint-material>${['Rumput','Tanah','Tebing','Tepian'].map(group=>`<optgroup label="${group} (${STUDIO_SURFACES.filter(v=>v[0]===group).length})">${STUDIO_SURFACES.map(([g,name],i)=>g===group?`<option value="${i}">${name}</option>`:'').join('')}</optgroup>`).join('')}</select></label>
  <div data-paint-swatch aria-hidden="true" style="margin:6px 0;width:112px;height:54px;border-radius:8px;background-image:url('${STUDIO_SURFACE_ATLAS}');background-size:400% 400%"></div></div>`:''}
  ${o.grass3d?'<label data-paint-height-row hidden>Panjang rumput <output data-paint-height-label>60 cm</output><input aria-label="Panjang rumput" data-paint-height type="range" min="15" max="120" step="5" value="60" style="width:96%"></label>':''}
  <label style="display:block">Radius <output data-paint-size-label>3 m</output>
   <input aria-label="Radius kuas" data-paint-size type="range" min="1" max="14" step=".5" value="3" style="width:96%">
  </label>
  <label data-paint-strength-row>Kekuatan
   <input aria-label="Kekuatan kuas" data-paint-strength type="range" min="10" max="100" value="100" style="width:96%">
  </label>
  <label data-paint-hardness-row>Tepi kuas
   <input aria-label="Ketegasan tepi kuas" data-paint-hardness type="range" min="0" max="95" value="45" style="width:96%">
  </label>
  <button type="button" data-paint-undo>Urungkan cat</button> <button type="button" data-paint-redo>Ulangi cat</button>
  <button type="button" data-paint-clear>Pulihkan semua tekstur</button>
  ${o.grass3d?'<p data-paint-grass-help hidden>Sapu tanah untuk menanam. Sapu ulang dengan panjang lain untuk mengubah rumpun yang sudah ditanam. Jalan dan air tetap bersih.</p>':''}
  <p style="margin:4px 0">Seret di tanah untuk mengecat. Klik kanan + seret untuk geser kamera. ${o.bankTools===false?'':'Tanah basah dan Kerikil hanya untuk tepian di atas air. '}Kuas tidak mengubah bentuk terrain atau objek.</p>
  ${o.terrain.palette?'<p>Palet dan lapisan tepian baru: gunakan <strong>Simpan draf lokal</strong>.</p>':''}`;
 const q=<T extends HTMLElement>(key:string)=>field.querySelector<T>('[data-paint-'+key+']')!;
 const enable=q<HTMLInputElement>('enable'),layer=q<HTMLSelectElement>('layer'),size=q<HTMLInputElement>('size');
 const strength=q<HTMLInputElement>('strength'),hardness=q<HTMLInputElement>('hardness');
 const undo=q<HTMLButtonElement>('undo'),redo=q<HTMLButtonElement>('redo'),clear=q<HTMLButtonElement>('clear');
 const height=field.querySelector<HTMLInputElement>('[data-paint-height]');
 const heightRow=field.querySelector<HTMLElement>('[data-paint-height-row]');
 const grassHelp=field.querySelector<HTMLElement>('[data-paint-grass-help]');
 const material=field.querySelector<HTMLSelectElement>('[data-paint-material]');
 const palette=field.querySelector<HTMLElement>('[data-paint-palette]');
 const swatch=field.querySelector<HTMLElement>('[data-paint-swatch]');
 function showSwatch(){const i=Number(material?.value??0);if(swatch)swatch.style.backgroundPosition=`${i%4/3*100}% ${(3-Math.floor(i/4))/3*100}%`;}
 if(material)material.onchange=showSwatch;
 const isGrassBrush=(value:string)=>value==='grow'||value==='trim';
 const displayBrush=()=>{if(heightRow)heightRow.hidden=layer.value!=='grow';if(grassHelp)grassHelp.hidden=layer.value!=='grow';
  if(palette)palette.hidden=layer.value!=='palette';showSwatch();
  for(const key of ['strength-row','hardness-row'])q(key).style.display=isGrassBrush(layer.value)?'none':'block';
 };
 displayBrush();
 layer.onchange=displayBrush;if(height)height.oninput=()=>{q('height-label').textContent=height.value+' cm';};
 type PaintState={base:Uint8Array;river:Uint8Array;palette?:Uint8Array;grass?:ReleaseTerrainPaint|null};
 type StudioBrush=Omit<PaintBrush,'layer'>&{layer:PaintLayer|'grow'|'trim'|'palette';height:number;material:number};
 const snapshot=():PaintState=>({base:o.terrain.snapshot(),river:o.terrain.riverSnapshot(),palette:o.terrain.palette?o.terrain.paletteSnapshot():undefined,grass:o.grass3d?.encode()});
 const replace=(state:PaintState)=>{o.terrain.replace(state.base);o.terrain.replaceRiver(state.river);if(state.palette)o.terrain.replacePalette(state.palette);o.grass3d?.apply(state.grass);};
 const history:PaintState[]=[],future:PaintState[]=[];
 let edited=false,riverEdited=false,paletteEdited=false,grassEdited=false;
 let stroke:{id:number;before:PaintState;last:THREE.Vector3;brush:StudioBrush;changed:boolean;interrupted?:boolean}|undefined;
 let point:THREE.Vector3|undefined,brushEnabled=false;
 const segments=48,positions=new THREE.BufferAttribute(new Float32Array(segments*3),3);
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',positions);
 const ring=new THREE.LineLoop(geo,new THREE.LineBasicMaterial({color:0xffffff,depthTest:false,transparent:true,opacity:.82}));
 ring.renderOrder=31;ring.visible=false;ring.frustumCulled=false;
 ring.name='Studio terrain brush';ring.userData.masterplanRuntimeOnly=true;o.scene.add(ring);
 const active=()=>brushEnabled&&o.canEdit();
 function draw(p?:THREE.Vector3){
  point=p;ring.visible=!!p&&active();if(!p||!ring.visible)return;
  for(let i=0;i<segments;i++){
   const angle=i/segments*Math.PI*2,x=p.x+Math.cos(angle)*size.valueAsNumber,z=p.z+Math.sin(angle)*size.valueAsNumber;
   positions.setXYZ(i,x,o.surface(x,z)+.05,z);
  }
  positions.needsUpdate=true;
 }
 function refresh(){undo.disabled=!history.length;redo.disabled=!future.length;}
 refresh();
 function changeMarker(before:PaintState){
  edited||=o.terrain.snapshot().some((value,i)=>value!==before.base[i]);
  riverEdited||=o.terrain.riverSnapshot().some((value,i)=>value!==before.river[i]);
  if(before.palette)paletteEdited||=o.terrain.paletteSnapshot().some((v,i)=>v!==before.palette![i]);
  const grassChanged=JSON.stringify(o.grass3d?.encode())!==JSON.stringify(before.grass);
  grassEdited||=grassChanged;
  o.onDirty?.();
  refresh();o.note(grassChanged?(o.grass3d?.count()===GRASS_ROOT_LIMIT?'Batas rumput tambahan tercapai. Hapus sebagian rumpun untuk menambah lagi.':'Rumput 3D berubah. Simpan draf lokal atau online.'):'Cat terrain berubah. Simpan draf lokal atau Publish ke game.');
 }
 function stamp(x:number,z:number,brush:StudioBrush,before:PaintState){
  if(isGrassBrush(brush.layer))return o.grass3d?.stamp(x,z,brush.radius,brush.height,brush.layer==='trim')??false;
  if(brush.layer==='palette'&&before.palette)return o.terrain.stampPalette(x,z,brush,before.palette);
  const clearPalette=brush.layer==='erase'&&before.palette?o.terrain.stampPalette(x,z,{...brush,material:-1},before.palette):false;
  const paint={...brush,layer:brush.layer as PaintLayer};
  if(isRiverPaint(paint.layer))return o.terrain.stampRiver(x,z,paint,before.river);
  const base=o.terrain.stamp(x,z,paint,before.base);
  const river=o.terrain.stampRiver(x,z,{...brush,layer:'erase'},before.river);
  return base||river||clearPalette;
 }
 function commit(before:PaintState){
  if(history.length>=24)history.shift();
  history.push(before);future.length=0;changeMarker(before);
 }
 function stop(cancel=false){
  if(!stroke)return;
  const {id,before,changed}=stroke;stroke=undefined;
  if(o.canvas.hasPointerCapture(id))o.canvas.releasePointerCapture(id);
  if(cancel&&changed)replace(before);else if(changed)commit(before);
 }
 function toggle(on:boolean){stop();brushEnabled=on;enable.checked=on;if(on)o.enabled();else draw();}
 enable.onchange=()=>toggle(enable.checked);
 field.ontoggle=()=>{if(!(field as HTMLDetailsElement).open)toggle(false);};
 size.oninput=()=>{q('size-label').textContent=size.value+' m';draw(point);};
 undo.onclick=()=>{if(!o.canEdit()||stroke||!history.length)return;const before=snapshot();future.push(before);replace(history.pop()!);changeMarker(before);};
 redo.onclick=()=>{if(!o.canEdit()||stroke||!future.length)return;const before=snapshot();history.push(before);replace(future.pop()!);changeMarker(before);};
 clear.onclick=()=>{if(!o.canEdit()||stroke||(!o.terrain.encode()&&!o.terrain.encodeRiver()&&!o.terrain.encodePalette()))return;const before=snapshot();o.terrain.apply(null);o.terrain.applyRiver(null);o.terrain.applyPalette(null);commit(before);};
 o.canvas.addEventListener('pointerdown',e=>{
  if(!active()||!e.isPrimary||e.button!==0)return;
  e.preventDefault();e.stopImmediatePropagation();
  const brush:StudioBrush={material:Number(material?.value??0),height:height?.valueAsNumber??60,layer:layer.value as StudioBrush['layer'],radius:size.valueAsNumber,strength:strength.valueAsNumber/100,hardness:hardness.valueAsNumber/100};
  const bankOnly=isRiverPaint(brush.layer as PaintLayer),p=o.hit(e,bankOnly);
  if(!p){if(bankOnly)o.note('Arahkan kuas ke tepian sungai yang terlihat di atas air.');return;}
  const before=snapshot();
  stroke={id:e.pointerId,before,last:p.clone(),brush,changed:stamp(p.x,p.z,brush,before)};
  if(isGrassBrush(brush.layer)&&brush.layer==='grow'&&!stroke.changed&&o.grass3d?.count()===GRASS_ROOT_LIMIT)o.note('Batas rumput tambahan tercapai. Hapus sebagian rumpun dulu.');
  o.terrain.flush();draw(p);o.canvas.setPointerCapture(e.pointerId);
 },true);
 o.canvas.addEventListener('pointermove',e=>{
  if(!active()||!e.isPrimary)return;
  const p=o.hit(e,isRiverPaint((stroke?.brush.layer??layer.value) as PaintLayer));draw(p);
  if(stroke?.id!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!p){stroke.interrupted=true;return;}
  if(stroke.interrupted){stroke.last.copy(p);stroke.interrupted=false;if(stamp(p.x,p.z,stroke.brush,stroke.before)){stroke.changed=true;o.terrain.flush();}return;}
  const {last,brush}=stroke,length=Math.hypot(p.x-last.x,p.z-last.z);
  const spacing=Math.min(.5,brush.radius*.25);if(length<spacing)return;
  const steps=Math.floor(length/spacing);
  const dx=(p.x-last.x)/length*spacing,dz=(p.z-last.z)/length*spacing;let changed=false;
  for(let i=1;i<=steps;i++)changed=stamp(last.x+i*dx,last.z+i*dz,brush,stroke.before)||changed;
  stroke.last.set(last.x+steps*dx,p.y,last.z+steps*dz);
  if(changed){stroke.changed=true;o.terrain.flush();}
 },true);
 o.canvas.addEventListener('pointerleave',()=>draw());
 o.canvas.addEventListener('pointerup',e=>{if(e.pointerId===stroke?.id){
  e.stopImmediatePropagation();
  const p=o.hit(e,isRiverPaint(stroke.brush.layer as PaintLayer));
  if(p&&stamp(p.x,p.z,stroke.brush,stroke.before)){stroke.changed=true;o.terrain.flush();}
  stop();
 }},true);
 o.canvas.addEventListener('pointercancel',e=>{if(e.pointerId===stroke?.id)stop(true);},true);
 o.canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===stroke?.id)stop(true);});
 return {active,stepHistory(direction:'undo'|'redo'){(direction==='undo'?undo:redo).click();},stop,disable:()=>toggle(false),restore(data?:ReleaseTerrainPaint|null,river?:ReleaseTerrainPaint|null,grass?:ReleaseTerrainPaint|null,palette?:ReleaseTerrainPaint|null){
  if(data!==undefined){o.terrain.apply(data);edited=true;}
  if(river!==undefined){o.terrain.applyRiver(river);riverEdited=true;}
  if(palette!==undefined){o.terrain.applyPalette(palette);paletteEdited=true;}
  if(grass!==undefined){o.grass3d?.apply(grass);grassEdited=true;}
 },draft:()=>edited?o.terrain.encode():undefined,paletteDraft:()=>paletteEdited?o.terrain.encodePalette():undefined,riverDraft:()=>riverEdited?o.terrain.encodeRiver():undefined,grassDraft:()=>grassEdited?o.grass3d?.encode():undefined};
}
