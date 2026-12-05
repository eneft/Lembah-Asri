import * as THREE from 'three';
import {findCuratedRockVariant,loadCuratedRockSource} from './homeRocks.ts';
import {PLAN,RIVER,planHeight,riverAt,earthWeight,grassZone} from './masterplanLayout.ts';

export function rockSites(){
 const sites:{x:number,z:number,size:number,yaw:number,wet:boolean,base:number,height:number}[]=[];
 let seed=8127;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function cluster(cx:number,cz:number,width:number,river:boolean){
  const angle=random()*6.28;
  for(const [i,f] of [1,.56,.36,.23,.16].entries()){
   const a=angle+i*2.4,d=i===0?0:width*(.56+random()*.44);
   const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,size=width*f;
   if(Math.abs(x-PLAN.bridge.x)<2.1+size/2&&Math.abs(z-PLAN.bridge.z)<5)continue;
   const garden=PLAN.garden;
   if(Math.abs(x-garden.x)<garden.width*.53&&Math.abs(z-garden.z)<garden.depth*.53)continue;
   if(earthWeight(x,z)>.05)continue;
   const r=riverAt(x,z),wet=r.distance<r.half+.55;
   if(!river&&!['yard','meadow'].includes(grassZone(x,z)))continue;
   const ground=planHeight(x,z),top=Math.max(ground,wet?r.water:ground)+size*(.34+random()*.32);
   const base=ground-size*.23;
   sites.push({x,z,size,wet,base,height:top-base,yaw:random()*6.28});
  }
 }
 // Offset irregular groups along the local bank normal, leaving open pools.
 for(let i=2;i<RIVER.length-2;i+=2+Math.floor(random()*4)){
  const [x,z]=RIVER[i],[ax,az]=RIVER[i-1],dx=x-ax,dz=z-az;
  const offset=(random()<.5?-1:1)*riverAt(x,z).half*(.32+random()*1.12)/Math.hypot(dx,dz);
  cluster(x-dz*offset,z+dx*offset,.74+random()*.87,true);
 }
 cluster(-35,23.1,1.32,true);cluster(-25,25.7,1.06,true);
 for(const [x,z,w] of [[-37, -1,.83],[-28,-1,.76],[-42,5.5,.91],[-41,10,1.05],[-35,14,.67],[-23,13,.84],[-12,9,.71],[-22,3,.64],[-14,-6,.95],[-43,-10,1.18]])cluster(x,z,w,false);
 for(let i=0;i<70;i++)cluster(-76+random()*112,-61+random()*101,1+random()*1.65,false);
 return sites;
}

export async function addMasterplanRocks(scene:THREE.Scene){
 const source=await loadCuratedRockSource(),sites=rockSites();
 for(const wet of [true,false]){
  const cells=new Map<string,ReturnType<typeof rockSites>>();
  for(const p of sites.filter(p=>p.wet===wet)){
   const key=Math.floor(p.x/24)+','+Math.floor(p.z/24);
   if(!cells.has(key))cells.set(key,[]);
   cells.get(key)!.push(p);
  }
  const original=findCuratedRockVariant(source,wet?0:2);
  const mat=(Array.isArray(original.material)?original.material[0]:original.material) as THREE.MeshStandardMaterial;
  const geometry=original.geometry.clone();
  geometry.computeBoundingBox();
  const box=geometry.boundingBox!,dims=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  geometry.translate(-center.x,-box.min.y,-center.z);
  const material=new THREE.MeshBasicMaterial({map:mat.map,toneMapped:false});
  // Keep the original painted grain. Grow irregular moss on upper faces,
  // using world coordinates so repeated instances have different patches.
  material.customProgramCacheKey=()=>wet?'river-moss-v1':'field-moss-v1';
  material.onBeforeCompile=shader=>{
   const vary='varying vec3 mossP; varying float mossUp;\n';
   shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mossP=position;
    mossUp=normal.y;
    #ifdef USE_INSTANCING
     mossP=(instanceMatrix*vec4(position,1.)).xyz;
    #endif
   `);
   shader.fragmentShader=vary+`
    float mossHash(vec2 p){return fract(sin(dot(p,vec2(41.7,93.1)))*13758.53);}
    float mossNoise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     return mix(mix(mossHash(i),mossHash(i+vec2(1,0)),f.x),
                mix(mossHash(i+vec2(0,1)),mossHash(i+vec2(1)),f.x),f.y);
    }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 mp=mossP.xz+mossP.y*vec2(.37,.68);
    float speck=mossNoise(mp*48.);
    float patchiness=.54*mossNoise(mp*3.)+.29*mossNoise(mp*12.)+.17*speck;
    float cover=smoothstep(.58,.74,patchiness+.43*mossUp+${wet?'.08':'(-.18)'});
    vec3 moss=mix(vec3(.047,.092,.021),vec3(.31,.43,.085),smoothstep(.32,.75,patchiness));
    moss*=.62+.45*speck+.55*diffuseColor.g;
    diffuseColor.rgb=mix(diffuseColor.rgb,moss,cover*.89);
   `);
  };
  for(const rows of cells.values()){
  const batch=new THREE.InstancedMesh(geometry,material,rows.length);
  batch.name=wet?'River boulders':'Meadow stones';
  const obj=new THREE.Object3D();
  rows.forEach((p,i)=>{
   const scale=p.size/Math.max(dims.x,dims.z);
   obj.position.set(p.x,p.base,p.z);obj.rotation.y=p.yaw;
   obj.scale.set(scale,p.height/dims.y,scale);obj.updateMatrix();
   batch.setMatrixAt(i,obj.matrix);
   batch.setColorAt(i,new THREE.Color(wet?'#c4d4bd':'#efdfc9').multiplyScalar(.81+.19*(i%7)/6));
  });
  batch.computeBoundingSphere();scene.add(batch);
  }
 }
 return sites.filter(p=>p.size>=.65);
}
