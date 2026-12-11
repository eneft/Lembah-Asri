import * as THREE from 'three';
import type {ReleaseTerrainPaint} from './studioReleaseData.ts';
import type {StudioContourLayer} from './studioContourLayer.ts';
import {contourWeight,type SculptMode} from './studioContourData.ts';

export function mountStudioContourBrush(o:{
 panel:HTMLDetailsElement;canvas:HTMLCanvasElement;scene:THREE.Scene;layer:StudioContourLayer;
 onDirty?:()=>void;canEdit:()=>boolean;onEnable:()=>void;onCommit:()=>void;status:(s:string)=>void;
 hit:(e:PointerEvent)=>THREE.Vector3|undefined;surface:(x:number,z:number)=>number;
}){
 o.panel.innerHTML=`<summary><strong>Bentuk tanah</strong></summary>
 <label><input type="checkbox" data-contour-enabled> Aktifkan kuas kontur</label>
 <label style="display:block">Mode <select data-contour-mode>
 <option value="raise">Naikkan tanah</option><option value="lower">Turunkan tanah</option><option value="smooth">Haluskan</option><option value="erase">Pulihkan kontur bawaan</option>
 </select></label>
 <label style="display:block">Radius <output data-contour-size-label>4 m</output>
 <input data-contour-size aria-label="Radius kuas kontur" style="width:95%" type="range" min="2" max="14" step=".5" value="4"></label>
 <label style="display:block"><span data-contour-strength-name>Tinggi per sapuan</span> <output data-contour-strength-label>0.5 m</output>
 <input data-contour-strength aria-label="Tinggi per sapuan" style="width:95%" type="range" min=".15" max="1.5" step=".05" value=".5"></label>
 <button type="button" data-contour-undo>Urungkan kontur</button> <button type="button" data-contour-redo>Ulangi kontur</button>
 <p style="margin:4px 0">Klik atau seret di tanah. Haluskan meratakan puncak dan lekukan tanpa menghapus kontur. Perubahan maksimal ±3 m. Area sungai, jembatan, rumah, bedengan aktif, dan titik mulai dilindungi.</p>`;
 const q=<T extends HTMLElement>(k:string)=>o.panel.querySelector<T>('[data-contour-'+k+']')!;
 const toggle=q<HTMLInputElement>('enabled'),mode=q<HTMLSelectElement>('mode'),size=q<HTMLInputElement>('size'),strength=q<HTMLInputElement>('strength');
 const undo=q<HTMLButtonElement>('undo'),redo=q<HTMLButtonElement>('redo'),history:Uint8Array[]=[],future:Uint8Array[]=[];
 const positions=new THREE.BufferAttribute(new Float32Array(48*3),3),geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',positions);
 const material=new THREE.LineBasicMaterial({color:0xffdb85,depthTest:false});
 const ring=new THREE.LineLoop(geometry,material);ring.visible=false;ring.frustumCulled=false;ring.renderOrder=32;
 ring.name='Studio contour brush';ring.userData.masterplanRuntimeOnly=true;o.scene.add(ring);
 let enabled=false,edited=false;
 let stroke:{id:number;start:Uint8Array;last:THREE.Vector3;mode:SculptMode;radius:number;strength:number;changed:boolean}|undefined;
 const active=()=>enabled&&o.canEdit();
 function show(p?:THREE.Vector3){
  ring.visible=!!p&&active();if(!p||!ring.visible)return;
  material.color.set(contourWeight(p.x,p.z)>0?0xffdb85:0xea6961);
  for(let i=0;i<48;i++){
   const a=i/48*Math.PI*2,x=p.x+Math.cos(a)*size.valueAsNumber,z=p.z+Math.sin(a)*size.valueAsNumber;
   positions.setXYZ(i,x,o.surface(x,z)+.075,z);
  }
  positions.needsUpdate=true;
 }
 function buttons(){undo.disabled=!history.length;redo.disabled=!future.length;}
 function sync(){o.layer.flush();o.onCommit();}
 function commit(){
  o.onDirty?.();
  edited=true;sync();buttons();o.status('Kontur dan collision diperbarui. Simpan draf lokal atau Publish ke game.');
 }
 function stop(cancel=false){
  if(!stroke)return;
  const {id,start,changed}=stroke;stroke=undefined;
  if(o.canvas.hasPointerCapture(id))o.canvas.releasePointerCapture(id);
  if(!changed)return;
  if(cancel){o.layer.replace(start);o.layer.flush();return;}
  if(history.length>=24)history.shift();
  history.push(start);future.length=0;commit();
 }
 function disable(){stop();enabled=false;toggle.checked=false;show();}
 buttons();
 toggle.onchange=()=>{if(toggle.checked){o.onEnable();enabled=true;}else disable();};
 o.panel.ontoggle=()=>{if(!o.panel.open)disable();};
 size.oninput=()=>{q('size-label').textContent=size.value+' m';};
 function updateStrength(){
  const smoothing=mode.value==='smooth',label=smoothing?'Kekuatan haluskan':'Tinggi per sapuan';
  q('strength-name').textContent=label;strength.setAttribute('aria-label',label);
  q('strength-label').textContent=smoothing?Math.round(strength.valueAsNumber/1.5*100)+'%':strength.value+' m';
 }
 strength.oninput=mode.onchange=updateStrength;
 undo.onclick=()=>{if(stroke||!o.canEdit()||!history.length)return;future.push(o.layer.snapshot());o.layer.replace(history.pop()!);commit();};
 redo.onclick=()=>{if(stroke||!o.canEdit()||!future.length)return;history.push(o.layer.snapshot());o.layer.replace(future.pop()!);commit();};
 o.canvas.addEventListener('pointerdown',e=>{
  if(!active()||!e.isPrimary||e.button!==0)return;
  e.preventDefault();e.stopImmediatePropagation();
  const p=o.hit(e);if(!p)return;
  if(!contourWeight(p.x,p.z)){o.status('Area ini dilindungi. Geser kuas sedikit menjauh.');return;}
  const start=o.layer.snapshot(),r=size.valueAsNumber,h=strength.valueAsNumber,m=mode.value as SculptMode;
  stroke={id:e.pointerId,start,last:p.clone(),mode:m,radius:r,strength:h,changed:o.layer.stamp(start,p.x,p.z,r,h,m)};
  o.canvas.setPointerCapture(e.pointerId);show(p);
 },true);
 o.canvas.addEventListener('pointermove',e=>{
  if(!active()||!e.isPrimary)return;
  const p=o.hit(e);show(p);
  if(stroke?.id!==e.pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!p)return;
  const {last,radius,start,mode,strength}=stroke,dist=Math.hypot(p.x-last.x,p.z-last.z),spacing=Math.min(.55,radius*.25);
  const steps=Math.floor(dist/spacing);if(!steps)return;
  const dx=(p.x-last.x)*spacing/dist,dz=(p.z-last.z)*spacing/dist;
  for(let i=1;i<=steps;i++)stroke.changed=o.layer.stamp(start,last.x+i*dx,last.z+i*dz,radius,strength,mode)||stroke.changed;
  stroke.last.set(last.x+steps*dx,p.y,last.z+steps*dz);
 },true);
 o.canvas.addEventListener('pointerup',e=>{
  if(e.pointerId!==stroke?.id)return;
  e.stopImmediatePropagation();const p=o.hit(e);
  if(p)stroke.changed=o.layer.stamp(stroke.start,p.x,p.z,stroke.radius,stroke.strength,stroke.mode)||stroke.changed;
  stop();
 },true);
 o.canvas.addEventListener('pointerleave',()=>show());
 o.canvas.addEventListener('pointercancel',e=>{if(e.pointerId===stroke?.id)stop(true);},true);
 o.canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===stroke?.id)stop(true);});
 return {active,stepHistory(direction:'undo'|'redo'){(direction==='undo'?undo:redo).click();},disable,stop,restore(data?:ReleaseTerrainPaint|null){if(data!==undefined){edited=true;o.layer.restore(data);sync();}},
  draft:()=>edited?o.layer.encode():undefined};
}
