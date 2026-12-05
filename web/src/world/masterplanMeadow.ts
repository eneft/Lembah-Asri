import * as THREE from 'three';
import {MEADOW_STYLE} from './masterplanMeadowStyle.ts';
import {BLADE_PIGMENT,MEADOW_PIGMENT,makeMeadowPigmentSampler} from './masterplanMeadowPigment.ts';
import {PLAN} from './masterplanLayout.ts';
import {MEADOW,scatterMasterplanMeadow,meadowLOD,triangleHeight,type MeadowRoot} from './masterplanMeadowLayout.ts';
import {createBananaGeometry} from './bananaGeometry.ts';
import {makeBroadLeafGeometry,makePaintedLeafAlbedo} from './homeArtPass.ts';
import {MASTERPLAN_BANANAS} from './masterplanMeadowLayout.ts';
import {BLADE_LENGTHS,MEADOW_STRUCTURE} from './masterplanMeadowStructure.ts';
import {randomMeadow} from './masterplanMeadowLayout.ts';

/** Mixed-length actual curved grass blades. The first three blades include
 * a tall, short and middle silhouette; LOD uses a stable prefix, no height pop.
 * Preserve the previous 5 triangles per blade and 8–12/5/3 blade budgets. */
export function masterplanBladeGeometry(variant:number,level:0|1|2){
 const rng=randomMeadow(18030+variant*7919),count=level===0?8+variant%5:level===1?5:3;
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 const root=new THREE.Color().setRGB(...BLADE_PIGMENT.root as [number,number,number]),mid=new THREE.Color().setRGB(...BLADE_PIGMENT.mid as [number,number,number]),tip=new THREE.Color().setRGB(...BLADE_PIGMENT.tip as [number,number,number]),color=new THREE.Color();
 for(let i=0;i<count;i++){
  const theta=i*2.399963+(rng()-.5)*1.05,dx=Math.cos(theta),dz=Math.sin(theta),rx=-dz,rz=dx;
  const h=i===0?1:BLADE_LENGTHS[i]*(.9+rng()*.18);
  const radius=.028+rng()*.16,ox=dx*radius,oz=dz*radius;
  const width=(.005+rng()*.009)*(.48+.52*h)*(level===0?1:level===1?1.18:1.35);
  const bend=(.024+rng()*.10)*(.35+.65*h),base=positions.length/3;
  for(const t of [0,.38,.74,1]){
   const sides=t===1?[0]:[-1,1],b=bend*t*t;
   for(const side of sides){
    const taper=t===1?0:width*(1-.52*t)*Math.pow(1-t,.32);
    positions.push(ox+dx*b+rx*side*taper,h*t,oz+dz*b+rz*side*taper);
    color.copy(t<.5?root:mid).lerp(t<.5?mid:tip,t<.5?t*2:(t-.5)*2);
    colors.push(color.r,color.g,color.b);
   }
  }
  indices.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4,base+3,base+5,base+4,base+4,base+5,base+6);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
 g.userData={masterplanStructure:MEADOW_STRUCTURE,variant,level,blades:count};return g;
}
function groundSampler(terrain:THREE.BufferGeometry){
 const b=PLAN.bounds,cols=(b.maxX-b.minX)*2+1,rows=(b.maxZ-b.minZ)*2+1;
 const p=terrain.getAttribute('position');
 if(p.count!==cols*rows)throw Error('Unexpected masterplan terrain grid');
 return (x:number,z:number)=>{
  const gx=(x-b.minX)*2,gz=(z-b.minZ)*2,ix=Math.min(cols-2,Math.max(0,Math.floor(gx))),iz=Math.min(rows-2,Math.max(0,Math.floor(gz))),i=iz*cols+ix;
  return triangleHeight(p.getY(i),p.getY(i+1),p.getY(i+cols),p.getY(i+cols+1),gx-ix,gz-iz);
 };
}
/** Small sculpted leaf and flower geometry, not camera-facing billboards. */
function accentGeometry(flower:boolean){
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 const color=new THREE.Color();
 function face(points:number[][],shade:string){const i=positions.length/3;color.set(shade);for(const p of points){positions.push(...p);colors.push(color.r,color.g,color.b)}for(let j=1;j<points.length-1;j++)indices.push(i,i+j,i+j+1)}
 for(let leaf=0;leaf<(flower?3:7);leaf++){
  const a=leaf*2.399963,dx=Math.cos(a),dz=Math.sin(a),rx=-dz,rz=dx,h=flower?.12:.19+.06*(leaf%3),l=flower?.09:.19+.045*(leaf%3);
  const mid=[dx*l*.48,h*.78,dz*l*.48],tip=[dx*l,h,dz*l];
  const left=[mid[0]+rx*l*.22,mid[1]-.025,mid[2]+rz*l*.22],right=[mid[0]-rx*l*.22,mid[1]-.025,mid[2]-rz*l*.22];
  face([[0,0,0],left,mid,tip],'#618c43');face([[0,0,0],mid,right,tip],'#8eae5b');
 }
 if(flower){
  for(const [dx,dz] of [[1,0],[0,1]])face([[-dx*.009,0,-dz*.009],[dx*.009,0,dz*.009],[dx*.006,.28,dz*.006],[-dx*.006,.28,-dz*.006]],'#688d47');
  for(let j=0;j<5;j++){
   const a=j*Math.PI*2/5,dx=Math.cos(a),dz=Math.sin(a),rx=-dz,rz=dx;
   face([[0,.28,0],[dx*.028+rx*.027,.295,dz*.028+rz*.027],[dx*.06,.31,dz*.06],[dx*.028-rx*.027,.295,dz*.028-rz*.027]],j%2?'#fff0c5':'#fff9e4');
  }
  face([[-.014,.303,-.014],[.014,.303,-.014],[.014,.303,.014],[-.014,.303,.014]],'#dfb44d');
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function createMasterplanMeadow(terrain:THREE.BufferGeometry,atlas:THREE.CanvasTexture){
 const roots=scatterMasterplanMeadow(),sample=groundSampler(terrain),pigment=makeMeadowPigmentSampler(atlas),group=new THREE.Group();group.name='Masterplan meadow — stable 3D roots';
 const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
 const wind={value:0};material.onBeforeCompile=shader=>{
  shader.uniforms.meadowWind=wind;
  shader.vertexShader='uniform float meadowWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vec2 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;
  // A shared travelling gust remains coherent across chunk and LOD boundaries.
  float phase=dot(root,vec2(.83,.38))-meadowWind*2.45;
  float gust=sin(phase+.48*sin(dot(root,vec2(.21,-.36))-meadowWind*.86));
  float ripple=sin(phase*1.73+root.y*.71-meadowWind*.65);
  float h=clamp(position.y,0.,1.);
  float flex=h*(.42+.58*h);
  float height=instanceMatrix[1].y;
  vec2 drift=vec2(.92,.39)*(.13+.69*gust+.14*ripple)
            +vec2(-.39,.92)*(.12*ripple);
  vec2 offset=drift*(.028+.43*height)*flex;
  // Undo each tuft's random yaw and width so adjacent tips bend together.
  vec2 axisX=instanceMatrix[0].xz,axisZ=instanceMatrix[2].xz;
  transformed.xz+=vec2(dot(offset,axisX),dot(offset,axisZ))/dot(axisX,axisX);
  transformed.y-=.10*dot(drift,drift)*flex*h;
  // Moving highlights keep the gust readable at gameplay zoom.
  vColor.rgb*=1.+(.17*gust+.035*ripple)*flex;
  `);
 };material.customProgramCacheKey=()=>MEADOW.revision+'-wind-v2';
 const levels=Array.from({length:MEADOW.variants},(_,v)=>([0,1,2] as const).map(l=>masterplanBladeGeometry(v,l)));
 const buckets=new Map<string,{ix:number;iz:number;variant:number;roots:MeadowRoot[]}>();
 // One geometry variant per spatial chunk, not 8 draw calls in each chunk.
 for(const p of roots){const ix=Math.floor((p.x-PLAN.bounds.minX)/MEADOW.chunk),iz=Math.floor((p.z-PLAN.bounds.minZ)/MEADOW.chunk),key=ix+':'+iz;
  let b=buckets.get(key);if(!b){b={ix,iz,variant:(ix*3+iz*5)%MEADOW.variants,roots:[]};buckets.set(key,b)}b.roots.push(p)}
 const chunks:{mesh:THREE.InstancedMesh;variant:number;x:number;z:number;level:0|1|2}[]=[];
 const dummy=new THREE.Object3D(),color=new THREE.Color();
 for(const b of buckets.values()){
  const x=PLAN.bounds.minX+(b.ix+.5)*MEADOW.chunk,z=PLAN.bounds.minZ+(b.iz+.5)*MEADOW.chunk,mesh=new THREE.InstancedMesh(levels[b.variant][2],material,b.roots.length);
  mesh.position.set(x,0,z);mesh.name='Masterplan grass chunk '+b.ix+':'+b.iz;
  b.roots.forEach((p,i)=>{dummy.position.set(p.x-x,sample(p.x,p.z)-.012,p.z-z);dummy.rotation.set(0,p.yaw,0);dummy.scale.set(p.width,p.height,p.width);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,pigment(p.x,p.z,p.tint,color))});
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius+=.45;
  mesh.userData={masterplanMeadow:MEADOW.revision,capacity:b.roots.length,variant:b.variant,lod:2};
  group.add(mesh);chunks.push({mesh,variant:b.variant,x,z,level:2});
 }
 const accentMat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
 for(const [kind,label] of [['flower','Wildflower colonies'],['leaf','Tropical leafy understory']] as const){
  const plants=roots.filter(r=>r.accent===kind),mesh=new THREE.InstancedMesh(accentGeometry(kind==='flower'),accentMat,plants.length);mesh.name=label;
  plants.forEach((p,i)=>{dummy.position.set(p.x,sample(p.x,p.z)-.01,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(kind==='flower' ? .56+p.tint*.34 : .78+p.tint*.58);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);
 }
 const bananas=new THREE.InstancedMesh(createBananaGeometry(makeBroadLeafGeometry),new THREE.MeshBasicMaterial({map:makePaintedLeafAlbedo(),color:'#c2dba3',vertexColors:true,side:THREE.DoubleSide,toneMapped:false}),MASTERPLAN_BANANAS.length);
 bananas.name='Existing painted banana clumps';
 MASTERPLAN_BANANAS.forEach((p,i)=>{dummy.position.set(p.x,sample(p.x,p.z)-.01,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();bananas.setMatrixAt(i,dummy.matrix)});
 bananas.instanceMatrix.needsUpdate=true;bananas.computeBoundingSphere();group.add(bananas);
 group.userData={revision:MEADOW.revision,meadowStyle:MEADOW_STYLE.revision,structure:MEADOW_STRUCTURE,pigment:MEADOW_PIGMENT,roots:roots.length,chunks:chunks.length,flowers:roots.filter(r=>r.accent==='flower').length,leaves:roots.filter(r=>r.accent==='leaf').length,bananas:MASTERPLAN_BANANAS.length};
 return {group,roots:roots.length,update(camera:THREE.Camera,time:number){
  wind.value=time;
  for(const c of chunks){const distance=camera.position.distanceTo(dummy.position.set(c.x,0,c.z));const next=meadowLOD(distance,c.level);
   if(next!==c.level){c.level=next;c.mesh.geometry=levels[c.variant][next];c.mesh.userData.lod=next}
   // Keep count, root matrices and visibility fixed; only the blade mesh changes.
  }
 }};
}
