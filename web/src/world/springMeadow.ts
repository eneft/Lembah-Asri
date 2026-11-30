import * as THREE from 'three';
import { WORLD_TERRAIN, sampleWorldTerrain, MEADOW_EDGE, meadowFringeWeight } from './worldTerrainMasks.ts';
import { homeLandscapeHeight } from './homeLandscape.ts';
import { creekCenterX, creekWidth } from './creekCourse.ts';
import { isHomeGroundDetailAllowed } from './homeGroundDetails.ts';
import { isWorkedGarden } from './gardenLayout.ts';
import {sampleMeadowShade} from './meadowDepth.ts';

export const SPRING_MEADOW = Object.freeze({
  revision: 'spring-meadow-real-blades-v1',
  variants: 8, chunkMetres: 16, desktopSpacing: .43, mobileSpacing: .58,
  lodNear: 15, lodMid: 35, lodFar: 66, bladeHeight: [.10,.35] as const
});
export const SPRING_MEADOW_NAME = 'Continuous spring meadow — real grass geometry';
type MeadowPoint = {x:number;z:number;scale:number;yaw:number;tint:number;rank:number};
type Chunk = {mesh:THREE.InstancedMesh; geometries:THREE.BufferGeometry[];x:number;z:number;level:number};
type Runtime = {chunks:Chunk[]; geometries:THREE.BufferGeometry[][];material:THREE.MeshBasicMaterial;wind:{value:number}};
const runtime = new WeakMap<THREE.Group,Runtime>();

function random(seed:number){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
}

/** All points share one world mask. Only approved home garden exclusions apply
 * in the isolated home; legacy village plaza coordinates must not bald the hills. */
export function springGrassAllowed(x:number,z:number){
  if(x<WORLD_TERRAIN.minX+.3||x>WORLD_TERRAIN.maxX-.3||z<WORLD_TERRAIN.minZ+.3||z>WORLD_TERRAIN.maxZ-.3)return false;
  if(Math.abs(x-creekCenterX(z))<creekWidth(z)*.5+4.3)return false;
  if(x>-54&&x<-40&&Math.abs(z-8.6)<2.6)return false;
  if(isWorkedGarden(x,z))return false;
  const yard=x>=-43.15&&x<=-17.35&&z>=-15.45&&z<=14.3;
  if(yard&&!isHomeGroundDetailAllowed(x,z))return false;
  // Hard clearances extend across the courtyard boundary.
  if(Math.abs(x+32.5)<6.6&&Math.abs(z+9.4)<6.7)return false;
  if(x>=-27.5&&x<=-16.5&&z>=-3&&z<=4.2)return false;
  if(Math.abs(x+22)<2.8&&Math.abs(z+10.4)<2.6)return false;
  if(Math.hypot(x+39,z-4)<1.85||Math.hypot(x+29.5,z-7.4)<2.2)return false;
  const w=sampleWorldTerrain(x,z);
  return w.dirt<MEADOW_EDGE.grassDirtLimit&&w.roots<.42;
}

/** Root on the actual 1m triangulation of the visible unified ground, not an
 * independently sampled curved height field that can float above a triangle. */
export function springGroundHeight(x:number,z:number){
  const a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;
  const h00=homeLandscapeHeight(a,b),h10=homeLandscapeHeight(a+1,b);
  const h01=homeLandscapeHeight(a,b+1),h11=homeLandscapeHeight(a+1,b+1);
  return u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
}

export function scatterSpringMeadow(mobile:boolean,seed=20261130):MeadowPoint[]{
  const rng=random(seed),step=mobile?SPRING_MEADOW.mobileSpacing:SPRING_MEADOW.desktopSpacing;
  const result:MeadowPoint[]=[];
  for(let z=WORLD_TERRAIN.minZ+step/2;z<WORLD_TERRAIN.maxZ;z+=step){
    for(let x=WORLD_TERRAIN.minX+step/2;x<WORLD_TERRAIN.maxX;x+=step){
      const px=x+(rng()-.5)*step*.94,pz=z+(rng()-.5)*step*.94;
      if(!springGrassAllowed(px,pz))continue;
      const w=sampleWorldTerrain(px,pz);
      const patch=.5+.24*Math.sin(px*.73+pz*.31)*Math.cos(pz*.54-px*.18)+.20*Math.sin(px*.22-pz*.38);
      const fringe=meadowFringeWeight(w.dirt);
      // Extra clumps on the grass side of the boundary, not the bare track.
      const density=THREE.MathUtils.clamp((.62+.35*patch)*(1-w.dirt*2.1)+fringe*.29,.12,.97);
      if(rng()>density)continue;
      const scale=(.72+patch*.60+rng()*.48)*(1-w.dirt*.75)*(1+fringe*.16);
      result.push({x:px,z:pz,scale,yaw:rng()*Math.PI*2,tint:rng(),rank:rng()});
    }
  }
  return result;
}

/** Curved tapered blades, not triangles standing on edge or alpha billboards.
 * Each blade has two bent quad segments plus a pointed final segment.
 * Lower LODs retain actual blade geometry and use slightly wider silhouettes. */
export function makeSpringGrassGeometry(variant:number,lod:0|1|2):THREE.BufferGeometry{
  const rng=random(18030+variant*7919);
  const count=lod===0?8+variant%5:lod===1?5:3;
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const root=new THREE.Color('#426f36'),mid=new THREE.Color('#76a64a'),tip=new THREE.Color('#a9cb72');
  const color=new THREE.Color();
  for(let blade=0;blade<count;blade++){
    const theta=blade*2.399963+(rng()-.5)*.65;
    const dx=Math.cos(theta),dz=Math.sin(theta),rx=-dz,rz=dx;
    const radius=.025+rng()*.16,ox=dx*radius,oz=dz*radius;
    const h=.105+rng()*.19+(variant%3)*.018;
    const width=(.012+rng()*.018)*(lod===0?1:lod===1?1.22:1.5);
    const bend=.07+rng()*.20;
    const base=positions.length/3;
    for(const t of [0,.38,.74,1]){
      const sides=t===1?[0]:[-1,1];
      const b=bend*t*t;
      for(const side of sides){
        const taper=t===1?0:width*(1-.78*t);
        positions.push(ox+dx*b+rx*side*taper,h*t,oz+dz*b+rz*side*taper);
        color.copy(t<.5?root:mid).lerp(t<.5?mid:tip,t<.5?t*2:(t-.5)*2);
        colors.push(color.r,color.g,color.b);
      }
    }
    indices.push(base,base+1,base+2,base+1,base+3,base+2,
      base+2,base+3,base+4,base+3,base+5,base+4,base+4,base+5,base+6);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();
  g.userData={springMeadow:SPRING_MEADOW.revision,variant,lod,blades:count};
  return g;
}

export function meadowTuftProfile(tint:number){
  return tint<.38?{tier:0,height:.55+tint*.45,width:.88}:
    tint<.85?{tier:1,height:.85+(tint-.38)*.50,width:1.0}:
      {tier:2,height:1.30+(tint-.85)*1.0,width:1.18};
}

export function createSpringMeadow(mobile:boolean,allowPaintedGround:(x:number,z:number)=>boolean=()=>true):THREE.Group{
  const group=new THREE.Group();group.name=SPRING_MEADOW_NAME;
  const points=scatterSpringMeadow(mobile).filter(p=>allowPaintedGround(p.x,p.z));
  const geometries=Array.from({length:SPRING_MEADOW.variants},(_,v)=>
    ([0,1,2] as const).map(lod=>makeSpringGrassGeometry(v,lod)));
  const wind={value:0};
  const material=new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  material.name='Spring meadow — painted root to tip';
  material.onBeforeCompile=shader=>{
    shader.uniforms.uSpringWind=wind;
    shader.vertexShader='uniform float uSpringWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n'+
      'vec2 meadowRoot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;\n'+
      'float meadowSway=sin(uSpringWind*1.6+dot(meadowRoot,vec2(.32,.21)));\n'+
      'transformed.xz+=vec2(.065,.028)*meadowSway*pow(clamp(position.y/.35,0.,1.),2.);');
  };
  material.customProgramCacheKey=()=>SPRING_MEADOW.revision;
  const buckets=new Map<string,{ix:number;iz:number;points:MeadowPoint[]}>();
  for(const p of points){
    const ix=Math.floor((p.x-WORLD_TERRAIN.minX)/SPRING_MEADOW.chunkMetres);
    const iz=Math.floor((p.z-WORLD_TERRAIN.minZ)/SPRING_MEADOW.chunkMetres);
    const key=ix+':'+iz;
    let bucket=buckets.get(key);
    if(!bucket){bucket={ix,iz,points:[]};buckets.set(key,bucket);}
    bucket.points.push(p);
  }
  const chunks:Chunk[]=[];
  const dummy=new THREE.Object3D(),color=new THREE.Color();
  for(const {ix,iz,points:local} of buckets.values()){
    const variant=(ix*3+iz*5)%SPRING_MEADOW.variants,levels=geometries[variant];
    const x=WORLD_TERRAIN.minX+(ix+.5)*SPRING_MEADOW.chunkMetres;
    const z=WORLD_TERRAIN.minZ+(iz+.5)*SPRING_MEADOW.chunkMetres;
    // Stable rank prefix means LOD density changes never reshuffle positions.
    local.sort((a,b)=>a.rank-b.rank);
    const mesh=new THREE.InstancedMesh(levels[0],material,local.length);
    mesh.name='Spring meadow geometry chunk '+ix+':'+iz;
    mesh.position.set(x,0,z);
    for(let i=0;i<local.length;i++){
      const p=local[i];
      dummy.position.set(p.x-x,springGroundHeight(p.x,p.z)-.018,p.z-z);
      dummy.rotation.set(0,p.yaw,0);
      const profile=meadowTuftProfile(p.tint);
      dummy.scale.set(p.scale*profile.width,p.scale*profile.height,p.scale*profile.width);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      const shade=sampleMeadowShade(p.x,p.z);
      const tint=(.78+p.tint*.29)*shade;
      color.setRGB(tint*(.92+p.tint*.12),tint,Math.min(1,tint*(1.06-p.tint*.14)));mesh.setColorAt(i,color);
    }
    mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
    // Include possible wind deflection and slightly wider distant blades.
    if(mesh.boundingSphere)mesh.boundingSphere.radius+=.35;
    mesh.castShadow=false;mesh.receiveShadow=false;
    mesh.userData={springMeadow:SPRING_MEADOW.revision,capacity:local.length,variant,lod:0};
    group.add(mesh);chunks.push({mesh,geometries:levels,x,z,level:0});
  }
  group.userData={springMeadow:SPRING_MEADOW.revision,instances:points.length,chunks:chunks.length,mobile};
  runtime.set(group,{chunks,geometries,material,wind});
  return group;
}

function findMeadow(scene:THREE.Scene){
  const group=scene.children.find(o=>o.name===SPRING_MEADOW_NAME);
  return group instanceof THREE.Group?group:undefined;
}

/** Single batch per chunk; camera LOD swaps geometry rather than allocating
 * new meshes every frame. Hysteresis avoids oscillation at LOD thresholds. */
export function updateSpringMeadow(scene:THREE.Scene,camera:THREE.Camera,time:number){
  const group=findMeadow(scene),r=group&&runtime.get(group);
  if(!r)return;
  r.wind.value=time;
  for(const chunk of r.chunks){
    const distance=Math.hypot(camera.position.x-chunk.x,camera.position.z-chunk.z);
    const h=2;
    const near=SPRING_MEADOW.lodNear+(chunk.level===0?h:-h);
    const mid=SPRING_MEADOW.lodMid+(chunk.level<=1?h:-h);
    const level=distance<near?0:distance<mid?1:2;
    chunk.mesh.visible=distance<SPRING_MEADOW.lodFar;
    if(level!==chunk.level){
      chunk.level=level;chunk.mesh.geometry=chunk.geometries[level];
      chunk.mesh.userData.lod=level;
      chunk.mesh.count=Math.max(1,Math.floor(chunk.mesh.userData.capacity*(level===0?1:level===1?.82:.62)));
    }
  }
}
export function disposeSpringMeadow(scene:THREE.Scene){
  const group=findMeadow(scene),r=group&&runtime.get(group);
  if(!group||!r)return;
  for(const chunk of r.chunks)chunk.mesh.dispose();
  for(const levels of r.geometries)for(const g of levels)g.dispose();
  r.material.dispose();scene.remove(group);runtime.delete(group);
}
