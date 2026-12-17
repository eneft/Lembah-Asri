import {curvedPlazaTile} from './duplicateIslandPlazaArt.ts';
import * as T from 'three';
import {batch,type HitBox} from './duplicateConceptDressing.ts';
import {ISLAND_CLINIC as CLINIC} from './duplicateIslandPlazaLayout.ts';

const cube=new T.BoxGeometry(1,1,1);
const pipe=new T.CylinderGeometry(.5,.5,1,6);
const wall='#e2d3ae',jade='#4d786c',deep='#35574e',trim='#779783',plinth='#a49b85';
const tiles=['#a55f49','#aa674d','#ad694f','#af6c53','#b57257'];

export function mountVillageClinic(scene:T.Scene,plazaArt=false){
 const building=new T.Group();building.name='Puskesmas Desa';building.position.set(CLINIC.x,0,CLINIC.z);scene.add(building);
 const parts=batch(building,true);
 const hits:HitBox[]=[];
 const put=(x:number,y:number,z:number,w:number,h:number,d:number,col:string)=>parts.add(cube,x,y,z,w,h,d,0,col);
 const solid=(x:number,y:number,z:number,w:number,h:number,d:number)=>hits.push({x:CLINIC.x+x,y,z:CLINIC.z+z,hx:w/2,hy:h/2,hz:d/2,yaw:0});
 // Set the shaded waiting porch only a half-step above the connecting path.
 put(0,.064,.20,6.88,.128,4.83,plinth);solid(0,.064,.20,6.88,.128,4.83);
 put(0,1.34,-.44,6.41,2.43,3.44,wall);solid(0,1.34,-.44,6.41,2.43,3.44);
 put(0,.43,1.292,6.43,.6,.045,trim);
 put(0,2.5,1.31,6.47,.12,.11,jade);
 for(const side of [-1,1]){
  put(side*3.212,.43,-.45,.042,.60,3.46,trim);
  put(side*3.22,1.47,-.82,.06,.94,1.24,deep);
  put(side*3.255,1.47,-.82,.026,.82,1.12,'#abc1b1');
  for(const x of [side*2.98,side*1.54]){
   put(x,1.22,2.31,.13,2.19,.13,jade);solid(x,1.22,2.31,.13,2.19,.13);
   put(x,.196,2.31,.2,.135,.2,plinth);
  }
  const x=side*2.09;
  put(x,1.44,1.329,1.61,1.06,.092,jade);
  put(x,1.44,1.387,1.46,.91,.028,'#b5cabb');
  put(x,1.457,1.41,1.46,.055,.034,deep);
  put(x,1.44,1.41,.055,.91,.034,deep);
  put(x,.524,1.873,1.36,.092,.38,'#a58053');solid(x,.32,1.873,1.36,.57,.38);
  put(x,.735,1.716,1.38,.28,.065,'#966d48');
  for(const q of [-.47,.47])put(x+q,.305,1.872,.105,.39,.28,jade);
 }
 put(0,1.102,1.34,1.44,1.95,.075,deep);
 for(const s of [-1,1]){
  put(s*.335,1.107,1.39,.641,1.85,.045,jade);
  put(s*.335,1.51,1.417,.49,.68,.02,'#a9beb0');
  put(s*.10,1.063,1.432,.042,.16,.024,'#d4bb7e');
 }
 // Shallow canopy and clay gable make it read as a village facility, not a second limasan house.
 put(0,2.389,1.95,6.74,.17,1.41,deep);
 put(0,2.48,2.23,6.77,.095,1.06,'#849e8b');
 const rise=1.21,span=2.06,center=-.48,y0=2.52,rot=Math.atan2(rise,span),step=span/8;
 for(const s of [-1,1]){
  const p=[-3.20,y0,center+s*span,-3.20,y0,center, -3.20,y0+rise,center,3.20,y0,center+s*span,3.20,y0,center,3.20,y0+rise,center];
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,0,1,1],2));g.setIndex([0,1,2,3,4,5]);g.computeVertexNormals();
  parts.add(g,0,0,0,1,1,1,0,wall);g.dispose();
  for(let r=0;r<8;r++)for(let c=0;c<14;c++){
   const t=(r+.5)*step;
   const color=tiles[(r*13+c*7+s+6)%5];
   if(plazaArt){
    const tile=curvedPlazaTile((u,d)=>[(s===1?u:1-u)*.507*14-3.549,y0+rise*(1-d)+.027,center+s*d*span],c/14+.0008,(c+1)/14-.0008,r/8,Math.min(1,(r+1.07)/8),.065);
    parts.add(tile,0,0,0,1,1,1,0,color);tile.dispose();
   }else parts.add(cube,(c-6.5)*.507,y0+rise*(1-t/span),center+s*t,.506,.052,step/Math.cos(rot)*1.053,0,tiles[(r*13+c*7+s+6)%5],0,s*rot);
  }
  put(0,y0-.035,center+s*span,7.13,.096,.097,'#804d3d');
 }
 put(0,y0+rise+.01,center,7.16,.12,.17,'#93604a');
 put(0,2.055,2.49,2.69,.43,.082,jade);
 // A small green first-aid cross is geometry so the landmark works even without Canvas.
 put(-1.08,2.055,2.54,.24,.073,.024,'#e5e6cc');
 put(-1.08,2.055,2.54,.073,.24,.024,'#e5e6cc');
 for(const x of [-2.8,2.8]){
  parts.add(pipe,x,.245,2.04,.36,.24,.36,0,'#a96b4e');
  parts.add(pipe,x,.416,2.04,.31,.21,.31,0,'#7c8e55');
 }
 parts.flush('Bangunan Puskesmas, kanopi, dan bangku tunggu');
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=92;
  const ctx=canvas.getContext('2d');
  if(ctx){
   ctx.fillStyle=jade;ctx.fillRect(0,0,512,92);ctx.fillStyle='#f8ecd0';ctx.textAlign='center';
   ctx.font='bold 44px sans-serif';ctx.fillText('PUSKESMAS',256,47);
   ctx.font='bold 16px sans-serif';ctx.fillText('DESA LEMBAH ASRI',256,75);
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
   const sign=new T.Mesh(new T.PlaneGeometry(2.12,.381),new T.MeshBasicMaterial({map,toneMapped:false}));
   sign.name='Papan Puskesmas';sign.position.set(.2,2.055,2.535);building.add(sign);
  }
 }
 return {building,hits};
}
