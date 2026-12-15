import * as THREE from 'three';
import type {StudioTerrainLayer} from './studioTerrainLayer.ts';
import {isRiverPaint,type PaintLayer,type PaintBrush} from './studioTerrainMask.ts';
import type {ReleaseTerrainPaint} from './studioReleaseData.ts';

export function mountStudioTerrainBrush(o:{
 container:HTMLElement;canvas:HTMLCanvasElement;scene:THREE.Scene;surface:(x:number,z:number)=>number;
 terrain:StudioTerrainLayer;bankTools?:boolean;hit:(event:PointerEvent,bankOnly?:boolean)=>THREE.Vector3|undefined;
 onDirty?:()=>void;canEdit:()=>boolean;enabled:()=>void;note:(message:string)=>void;
}){
 const field=o.container;
 field.innerHTML=`<summary><strong>Cat tekstur terrain</strong></summary>
  <label><input type="checkbox" data-paint-enable> Aktifkan kuas di map</label>
  <label style="display:block">Tekstur <select data-paint-layer>
   <option value="grass">Rumput</option><option value="earth">Tanah</option><option value="wet-earth">Tanah basah · tepian</option><option value="gravel">Kerikil · tepian</option><option value="erase">Penghapus · tekstur bawaan</option>
  </select></label>
  <label style="display:block">Radius <output data-paint-size-label>3 m</output>
   <input aria-label="Radius kuas" data-paint-size type="range" min="1" max="14" step=".5" value="3" style="width:96%">
  </label>
  <label style="display:block">Kekuatan
   <input aria-label="Kekuatan kuas" data-paint-strength type="range" min="10" max="100" value="100" style="width:96%">
  </label>
  <label style="display:block">Tepi kuas
   <input aria-label="Ketegasan tepi kuas" data-paint-hardness type="range" min="0" max="95" value="45" style="width:96%">
  </label>
  <button type="button" data-paint-undo>Urungkan cat</button> <button type="button" data-paint-redo>Ulangi cat</button>
  <button type="button" data-paint-clear>Pulihkan semua tekstur</button>
  <p style="margin:4px 0">Seret di tanah untuk mengecat. Klik kanan + seret untuk geser kamera. ${o.bankTools===false?'':'Tanah basah dan Kerikil hanya untuk tepian di atas air. '}Kuas tidak mengubah bentuk terrain atau objek.</p>`;
 const q=<T extends HTMLElement>(key:string)=>field.querySelector<T>('[data-paint-'+key+']')!;
 const enable=q<HTMLInputElement>('enable'),layer=q<HTMLSelectElement>('layer'),size=q<HTMLInputElement>('size');
 const strength=q<HTMLInputElement>('strength'),hardness=q<HTMLInputElement>('hardness');
 const undo=q<HTMLButtonElement>('undo'),redo=q<HTMLButtonElement>('redo'),clear=q<HTMLButtonElement>('clear');
 type PaintState={base:Uint8Array;river:Uint8Array};
 const snapshot=():PaintState=>({base:o.terrain.snapshot(),river:o.terrain.riverSnapshot()});
 const replace=(state:PaintState)=>{o.terrain.replace(state.base);o.terrain.replaceRiver(state.river);};
 const history:PaintState[]=[],future:PaintState[]=[];
 let edited=false,riverEdited=false;
 let stroke:{id:number;before:PaintState;last:THREE.Vector3;brush:PaintBrush;changed:boolean;interrupted?:boolean}|undefined;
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
  o.onDirty?.();
  refresh();o.note('Cat terrain berubah. Simpan draf lokal atau Publish ke game.');
 }
 function stamp(x:number,z:number,brush:PaintBrush,before:PaintState){
  if(isRiverPaint(brush.layer))return o.terrain.stampRiver(x,z,brush,before.river);
  const base=o.terrain.stamp(x,z,brush,before.base);
  const river=o.terrain.stampRiver(x,z,{...brush,layer:'erase'},before.river);
  return base||river;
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
 clear.onclick=()=>{if(!o.canEdit()||stroke||(!o.terrain.encode()&&!o.terrain.encodeRiver()))return;const before=snapshot();o.terrain.apply(null);o.terrain.applyRiver(null);commit(before);};
 o.canvas.addEventListener('pointerdown',e=>{
  if(!active()||!e.isPrimary||e.button!==0)return;
  e.preventDefault();e.stopImmediatePropagation();
  const brush={layer:layer.value as PaintLayer,radius:size.valueAsNumber,strength:strength.valueAsNumber/100,hardness:hardness.valueAsNumber/100};
  const bankOnly=isRiverPaint(brush.layer),p=o.hit(e,bankOnly);
  if(!p){if(bankOnly)o.note('Arahkan kuas ke tepian sungai yang terlihat di atas air.');return;}
  const before=snapshot();
  stroke={id:e.pointerId,before,last:p.clone(),brush,changed:stamp(p.x,p.z,brush,before)};
  o.terrain.flush();draw(p);o.canvas.setPointerCapture(e.pointerId);
 },true);
 o.canvas.addEventListener('pointermove',e=>{
  if(!active()||!e.isPrimary)return;
  const p=o.hit(e,isRiverPaint(stroke?.brush.layer??layer.value as PaintLayer));draw(p);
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
  const p=o.hit(e,isRiverPaint(stroke.brush.layer));
  if(p&&stamp(p.x,p.z,stroke.brush,stroke.before)){stroke.changed=true;o.terrain.flush();}
  stop();
 }},true);
 o.canvas.addEventListener('pointercancel',e=>{if(e.pointerId===stroke?.id)stop(true);},true);
 o.canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===stroke?.id)stop(true);});
 return {active,stepHistory(direction:'undo'|'redo'){(direction==='undo'?undo:redo).click();},stop,disable:()=>toggle(false),restore(data?:ReleaseTerrainPaint|null,river?:ReleaseTerrainPaint|null){
  if(data!==undefined){o.terrain.apply(data);edited=true;}
  if(river!==undefined){o.terrain.applyRiver(river);riverEdited=true;}
 },draft:()=>edited?o.terrain.encode():undefined,riverDraft:()=>riverEdited?o.terrain.encodeRiver():undefined};
}
