import * as THREE from 'three';
import {OBJLoader} from 'three/examples/jsm/loaders/OBJLoader.js';
import {type ImportedTreePlacement} from './importedTreeLayout.ts';
import {planHeight} from './masterplanLayout.ts';

export const TREE_03_SOURCE='./models/environment/imported/tree_03.obj';
export const TREE_03_MATERIAL='temporary-uv-foliage-v1';
/** Missing original tex_crp_frt_907_03_01.png. Repaint only the known UV
 * regions, keeping the user's exact geometry, normals and UV coordinates.
 * This is a temporary original procedural material, not the missing artwork. */
export function createTree03FallbackAtlas(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d')!;
 let seed=90703;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 // UV v>.57 contains the woody trunk and branches; v=.504–.655 and
 // u=.012–.145 is the small foliage card. The broad cards use v<.479.
 const bark=ctx.createLinearGradient(0,0,512,0);bark.addColorStop(0,'#806044');bark.addColorStop(.5,'#98724c');bark.addColorStop(1,'#63482e');
 ctx.fillStyle=bark;ctx.fillRect(0,0,512,Math.ceil(.51*512));
 for(let i=0;i<240;i++){
  const x=rng()*512,y=rng()*260;ctx.strokeStyle=i%3===0?'rgba(193,155,93,.25)':'rgba(64,42,25,.22)';ctx.lineWidth=.6+rng()*2.4;
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+(rng()-.5)*7,y+12,x+(rng()-.5)*5,y+22+rng()*50);ctx.stroke();
 }
 const leaf=(x:number,y:number,rx:number,ry:number,angle:number,shade:string)=>{
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const gradient=ctx.createLinearGradient(-rx,-ry,rx,ry);gradient.addColorStop(0,shade);gradient.addColorStop(1,'#426e35');
  ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(-rx,0);ctx.quadraticCurveTo(0,-ry*1.65,rx,0);ctx.quadraticCurveTo(0,ry*1.65,-rx,0);ctx.fill();
  ctx.strokeStyle='rgba(194,215,116,.24)';ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(-rx*.7,0);ctx.lineTo(rx*.72,0);ctx.stroke();ctx.restore();
 };
 const palette=['#729c46','#87ac4f','#63933e','#9dba57','#54883a','#a8c564'];
 function cluster(x:number,y:number,w:number,h:number,count:number){
  ctx.clearRect(x,y,w,h);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  for(let i=0;i<count;i++){
   const a=rng()*Math.PI*2,r=Math.sqrt(rng())*.74;
   const cx=x+w*.5+Math.cos(a)*w*.5*r,cy=y+h*.5+Math.sin(a)*h*.5*r;
   const rx=w*(.073+rng()*.095),ry=h*(.042+rng()*.06);
   leaf(cx,cy,rx,ry,a+(rng()-.5)*1.3,palette[i%palette.length]);
  }
  ctx.restore();
 }
 cluster(5,266,225,239,100);
 cluster(5,175,71,80,27);
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.name='Tree 03 temporary UV atlas';map.anisotropy=4;return map;
}
export function prepareImportedTree03(source:THREE.Group,map:THREE.Texture){
 let triangles=0;
 const material=new THREE.MeshBasicMaterial({map,alphaTest:.45,side:THREE.DoubleSide,toneMapped:false});
 material.name=TREE_03_MATERIAL;
 source.traverse(o=>{if(o instanceof THREE.Mesh){
  const g=o.geometry;if(!g.getAttribute('uv'))throw Error('Tree 03 missing original UV');
  triangles+=(g.index?.count??g.getAttribute('position').count)/3;o.material=material;
 }});
 if(triangles!==1008)throw Error('Tree 03 source triangle mismatch: '+triangles);
 const box=new THREE.Box3().setFromObject(source),height=box.max.y-box.min.y;
 if(!Number.isFinite(height)||height<=0)throw Error('Tree 03 invalid bounds');
 source.userData.tree03Triangles=triangles;source.userData.tree03SourceHeight=height;source.userData.tree03MinY=box.min.y;
 return source;
}
export async function loadImportedTree03(){
 const source=await new OBJLoader().loadAsync(TREE_03_SOURCE);
 return prepareImportedTree03(source,createTree03FallbackAtlas());
}
export function placeImportedTree03(source:THREE.Group,p:ImportedTreePlacement,index:number){
 const model=source.clone(true),scale=p.height/Number(source.userData.tree03SourceHeight);
 model.scale.setScalar(scale);model.position.y=-Number(source.userData.tree03MinY)*scale;
 const anchor=new THREE.Group();anchor.name='Imported tree 03 — '+(index+1);anchor.position.set(p.x,planHeight(p.x,p.z),p.z);anchor.rotation.y=p.yaw;
 anchor.userData={importedTree03:true,sourceTriangles:1008,materialStatus:'temporary',height:p.height};anchor.add(model);return anchor;
}
