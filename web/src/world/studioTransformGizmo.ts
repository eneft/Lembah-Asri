import * as THREE from 'three';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';
export type StudioGizmoMode='translate'|'rotate';
export type StudioGizmoPose={x:number;y:number;z:number;yaw:number;axis:'x'|'y'|'z';mode:StudioGizmoMode};
export function createStudioTransformGizmo(o:{scene:THREE.Scene;camera:THREE.Camera;canvas:HTMLCanvasElement;onBegin:()=>void;onUpdate:(pose:StudioGizmoPose)=>void;onEnd:(cancelled:boolean)=>void;onCameraLock?:(locked:boolean)=>void}){
 const {canvas,scene,camera}=o,win=canvas.ownerDocument.defaultView??window;
 // Studio arbitrates pointer events so the gizmo will not capture normal orbit/drag.
 const controls=new TransformControls(camera),helper=controls.getHelper(),proxy=new THREE.Object3D();
 helper.name='Studio Transform Gizmo';proxy.name='Studio Transform Pivot';proxy.userData.masterplanRuntimeOnly=true;
 helper.traverse(node=>{node.userData.masterplanRuntimeOnly=true;
  if(/^(XY|XZ|YZ|XYZ|XYZE|E)$/.test(node.name))node.layers.disableAll();
 });
 controls.setSpace('world');controls.setSize(.94);controls.detach();scene.add(proxy,helper);
 let target=false,mode:StudioGizmoMode='translate',pointerId:number|undefined;
 const point=(e:PointerEvent,button:number)=>{
  const r=canvas.getBoundingClientRect();
  return {x:(e.clientX-r.left)/Math.max(1,r.width)*2-1,y:1-(e.clientY-r.top)/Math.max(1,r.height)*2,button} as PointerEvent;
 };
 function hover(e:PointerEvent){
  camera.updateMatrixWorld();helper.updateMatrixWorld(true);controls.pointerHover(point(e,0));
  if(mode==='rotate'&&controls.axis!=='Y')controls.axis=null;
  return controls.axis!==null;
 }
 function finish(cancelled:boolean){
  if(pointerId===undefined)return;
  const id=pointerId;pointerId=undefined;controls.pointerUp(null);
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  o.onCameraLock?.(false);o.onEnd(cancelled);
 }
 function willHandle(e:PointerEvent){
  if(!target||pointerId!==undefined||e.button!==0||!e.isPrimary||!hover(e))return false;
  controls.pointerDown(point(e,0));if(!controls.dragging)return false;
  pointerId=e.pointerId;
  try{canvas.setPointerCapture(pointerId);}catch{/* Window listeners still track release. */}
  e.preventDefault();e.stopImmediatePropagation();o.onCameraLock?.(true);o.onBegin();return true;
 }
 function move(e:PointerEvent){
  if(pointerId===undefined){if(target&&e.target===canvas&&e.pointerType!=='touch')hover(e);return;}
  if(e.pointerId!==pointerId)return;
  e.preventDefault();e.stopImmediatePropagation();controls.pointerMove(point(e,-1));
 }
 function up(e:PointerEvent){if(e.pointerId===pointerId){e.stopImmediatePropagation();finish(e.type!=='pointerup');}}
 function leave(){if(pointerId===undefined)controls.axis=null;}
 function blur(){finish(true);}
 controls.addEventListener('objectChange',()=>{
  const {axis}=controls;if(pointerId===undefined||(axis!=='X'&&axis!=='Y'&&axis!=='Z'))return;
  const p=proxy.position,q=proxy.quaternion;
  const yaw=THREE.MathUtils.radToDeg(Math.atan2(2*q.w*q.y,1-2*q.y*q.y));
  if([p.x,p.y,p.z,yaw].every(Number.isFinite))o.onUpdate({x:p.x,y:p.y,z:p.z,yaw,axis:axis.toLowerCase() as StudioGizmoPose['axis'],mode});
 });
 win.addEventListener('pointermove',move,true);win.addEventListener('pointerup',up,true);
 win.addEventListener('pointercancel',up,true);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('pointerleave',leave);win.addEventListener('blur',blur);
 return {
  willHandle,active:()=>pointerId!==undefined,cancel:()=>finish(true),
  setMode(next:StudioGizmoMode){if(mode===next)return;finish(true);mode=next;controls.setMode(next);controls.showX=controls.showZ=next==='translate';controls.showY=true;controls.axis=null;},
  setTarget(position:THREE.Vector3|null,yaw=0){
   if(!position){finish(true);target=false;controls.detach();return;}
   if(pointerId!==undefined)return;
   proxy.position.copy(position);proxy.rotation.set(0,THREE.MathUtils.degToRad(yaw),0);
   proxy.updateMatrixWorld();
   if(!target)controls.attach(proxy);target=true;
  },
  dispose(){
   finish(true);target=false;controls.detach();helper.removeFromParent();proxy.removeFromParent();
   win.removeEventListener('pointermove',move,true);win.removeEventListener('pointerup',up,true);win.removeEventListener('pointercancel',up,true);win.removeEventListener('blur',blur);
   canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('pointerleave',leave);
   const touch=canvas.style.touchAction;controls.domElement=canvas;controls.dispose();canvas.style.touchAction=touch;
  }
 };
}
