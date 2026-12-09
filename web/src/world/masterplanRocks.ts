import * as THREE from 'three';
import {findCuratedRockVariant,loadCuratedRockSource} from './homeRocks.ts';
import {PLAN,RIVER,planHeight,riverAt,earthWeight,grassZone} from './masterplanLayout.ts';
import {studioInstance,type StudioSlot} from './masterplanStudioSlots.ts';
import {buildContactFoam} from './rockContactFoam.ts';
import {loadPlainRockPaint,ROCK_PAINT_GLSL,projectRockExportUV} from './masterplanRockPaint.ts';

export type RockSite={x:number,z:number,size:number,yaw:number,wet:boolean,base:number,height:number};

/** Preserve the original seeded candidates; thinning must never move a retained rock. */
export function originalRockSites(){
 const sites:RockSite[]=[];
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
   const ground=planHeight(x,z),rise=size*(.34+random()*.32);
   const base=ground-size*.23;
   // Restore prominent mossy boulders and keep the smaller stones visible just under the water.
   // All rocks are anchored to the bed, including the ones visible through the surface.
   const inChannel=river&&r.distance<r.half&&ground<r.water;
   const top=inChannel?(size<.46?Math.min(r.water-.035,Math.max(base+rise+size*.23,r.water-.16)):r.water+rise):Math.max(ground,wet?r.water:ground)+rise;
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

/** Channel stones keep their exact meshes and placements but never use moss. */
export function isChannelStone(p:RockSite):boolean{
 const r=riverAt(p.x,p.z);
 return r.distance<r.half || (p.wet&&p.base+p.height<=r.water);
}

/** Spatially spread a deterministic subset, with a mild preference for larger accents.
 * Retain original object identity, transform, size, height and wet/dry classification. */
function spreadRocks(rows:RockSite[],limit:number,required:RockSite[]=[]):RockSite[]{
 const kept=required.slice(),remaining=rows.filter(p=>!kept.includes(p));
 while(kept.length<limit&&remaining.length){
  let best=-Infinity,at=0;
  for(let i=0;i<remaining.length;i++){
   const p=remaining[i];
   const distance=kept.length?Math.min(...kept.map(q=>Math.hypot(p.x-q.x,p.z-q.z))):1;
   const score=Math.min(distance,20)*(.75+.25*Math.min(1,p.size));
   if(score>best){best=score;at=i}
  }
  kept.push(remaining.splice(at,1)[0]);
 }
 return kept;
}

export function rockSites():RockSite[]{
 const original=originalRockSites();
 const channel=original.filter(isChannelStone);
 const submerged=channel.filter(p=>p.base+p.height<riverAt(p.x,p.z).water);
 const exposed=channel.filter(p=>!submerged.includes(p));
 const bank=original.filter(p=>p.wet&&!isChannelStone(p));
 const yard=original.filter(p=>!p.wet&&!isChannelStone(p)&&grassZone(p.x,p.z)==='yard');
 const meadow=original.filter(p=>!p.wet&&!isChannelStone(p)&&grassZone(p.x,p.z)!=='yard');
 const nearWell=yard.filter(p=>Math.hypot(p.x-PLAN.well.x,p.z-PLAN.well.z)<4).sort((a,b)=>b.size-a.size)[0];
 const landmark=exposed.filter(p=>p.size>1).sort((a,b)=>b.size-a.size)[0];
 const selected=new Set([
  ...spreadRocks(submerged,35),...spreadRocks(exposed,30,landmark?[landmark]:[]),
  ...spreadRocks(bank,20),...spreadRocks(yard,15,nearWell?[nearWell]:[]),...spreadRocks(meadow,85)
 ]);
 return original.filter(p=>selected.has(p));
}

// The base is now actual land variant 02 paint. Channel stones never add moss.
export const CLEAN_CHANNEL_ROCK_FRAGMENT=`
    #include <color_fragment>
    diffuseColor.rgb*= (.84+.16*max(mossUp,0.))*vec3(.93,.95,.96);
`;

export async function addMasterplanRocks(scene:THREE.Scene,studio?:StudioSlot[]){
 const edits=new Map<RockSite,RockSite|null>();
 let refreshShadow=()=>{};
 const solid=(p:RockSite)=>p.size>=.65&&!(p.base+p.height<riverAt(p.x,p.z).water&&riverAt(p.x,p.z).distance<riverAt(p.x,p.z).half);
 const [source,plainPaint]=await Promise.all([loadCuratedRockSource(),loadPlainRockPaint()]),sites=rockSites();
 for(const style of ['channel','bank','field'] as const){
  const clean=style==='channel',wet=style!=='field';
  const cells=new Map<string,ReturnType<typeof rockSites>>();
  for(const p of sites.filter(p=>clean?isChannelStone(p):!isChannelStone(p)&&p.wet===wet)){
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
  if(wet)projectRockExportUV(geometry);
  const material=new THREE.MeshBasicMaterial({map:wet?plainPaint:mat.map,toneMapped:false});
  material.userData.rockPaintSource=wet?'original-variant-02-projected':'original-variant-02-uv';
  // Keep the original painted grain. Grow irregular moss on upper faces,
  // using world coordinates so repeated instances have different patches.
  material.customProgramCacheKey=()=>clean?'river-original-land-02-no-moss-v3':wet?'river-land-02-waterline-moss-v3':'field-moss-v2';
  material.onBeforeCompile=shader=>{
   const vary='varying vec3 mossP; varying float mossUp;\n'+(wet?'varying vec3 rockLocal; varying vec3 rockNormal; varying float waterGap;\n':'');
   shader.vertexShader=vary+(wet?'attribute float rockWaterY;\n':'')+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    mossP=position;
    mossUp=normal.y;
    #ifdef USE_INSTANCING
     mossP=(instanceMatrix*vec4(position,1.)).xyz;
    #endif
    ${wet?'rockLocal=position / vec3('+Math.max(dims.x,.001).toFixed(8)+','+Math.max(dims.y,.001).toFixed(8)+','+Math.max(dims.z,.001).toFixed(8)+'); rockNormal=normal; waterGap=mossP.y-rockWaterY;':''}
   `);
   shader.fragmentShader=vary+(wet?ROCK_PAINT_GLSL:'')+`
    float mossHash(vec3 p){
     p=fract(p*vec3(.1031,.11369,.13787));
     p+=dot(p,p.yzx+19.19);
     return fract((p.x+p.y)*p.z);
    }
    float mossNoise(vec3 p){
     vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
     vec3 a=vec3(1,0,0),b=a.yxy,c=a.yyx;
     return mix(mix(mix(mossHash(i),mossHash(i+a),f.x),mix(mossHash(i+b),mossHash(i+a+b),f.x),f.y),
                mix(mix(mossHash(i+c),mossHash(i+c+a),f.x),mix(mossHash(i+c+b),mossHash(i+c+a+b),f.x),f.y),f.z);
    }
   `+shader.fragmentShader.replace('#include <map_fragment>',wet?'diffuseColor.rgb *= originalStonePaint(map,rockLocal,rockNormal);':'#include <map_fragment>').replace('#include <color_fragment>',clean?CLEAN_CHANNEL_ROCK_FRAGMENT:`
    #include <color_fragment>
    float broad=mossNoise(mossP*3.6);
    float fleck=mossNoise(mossP*15.+broad*1.8);
    float grain=mossNoise(mossP*39.);
    float patchiness=.58*broad+.30*fleck+.12*grain;
    float cover=smoothstep(.63,.74,patchiness+.29*mossUp+${wet?'.075':'(-.095)'});
    ${wet?'cover*=smoothstep(.025,.16,waterGap); diffuseColor.rgb*=mix(vec3(.93,.95,.96),vec3(1.),smoothstep(.0,.16,waterGap));':''}
    vec3 moss=mix(vec3(.039,.077,.022),vec3(.24,.34,.075),smoothstep(.31,.78,patchiness));
    moss*=.63+.32*grain+.42*diffuseColor.g;
    diffuseColor.rgb=mix(diffuseColor.rgb*(.84+.16*max(mossUp,0.)),moss,cover*.84);
   `);
  };
  for(const rows of cells.values()){
  const localGeometry=wet?geometry.clone():geometry;
  if(wet)localGeometry.setAttribute('rockWaterY',new THREE.InstancedBufferAttribute(new Float32Array(rows.map(p=>riverAt(p.x,p.z).water)),1));
  const batch=new THREE.InstancedMesh(localGeometry,material,rows.length);
  batch.name=wet?'River boulders':'Meadow stones';
  batch.userData.rockMaterialStyle=clean?'original-uv-no-moss':wet?'bank-moss':'field-moss';
  const obj=new THREE.Object3D();
  rows.forEach((p,i)=>{
   const scale=p.size/Math.max(dims.x,dims.z);
   obj.position.set(p.x,p.base,p.z);obj.rotation.y=p.yaw;
   obj.scale.set(scale,p.height/dims.y,scale);obj.updateMatrix();
   batch.setMatrixAt(i,obj.matrix);
   batch.setColorAt(i,new THREE.Color('#efdfc9').multiplyScalar(.81+.19*(i%7)/6));
  });
  batch.computeBoundingSphere();scene.add(batch);
  let foam:THREE.Mesh|undefined;
  const refreshFoam=()=>{
   if(!clean)return;
   if(foam){scene.remove(foam);foam.geometry.dispose();(foam.material as THREE.Material).dispose();}
   foam=buildContactFoam(batch,(x,z)=>riverAt(x,z).water,(x,z)=>{const n=riverAt(x,z),a=RIVER[n.index-1],b=RIVER[n.index];return {x:b[0]-a[0],z:b[1]-a[1]}},.009,i=>edits.get(rows[i])!==null);
   if(foam.userData.waterlineContacts>0){foam.name='Masterplan stone waterline ripples';foam.userData.masterplanRuntimeOnly=true;foam.material instanceof THREE.MeshBasicMaterial&&(foam.material.opacity=.43);scene.add(foam)}
   else{foam.geometry.dispose();(foam.material as THREE.Material).dispose();foam=undefined;}
  };
  refreshFoam();
  if(studio)rows.forEach((p,i)=>{
   const n=sites.indexOf(p)+1,info=studioInstance(batch,i,{
    id:'rock:'+p.x.toFixed(5)+':'+p.z.toFixed(5),label:'Batu '+(clean?'sungai':wet?'tepi sungai':'padang')+' '+n,group:'Batu',
    height:p.height,footprint:solid(p)?{halfX:p.size*.39,halfY:p.height/2,halfZ:p.size*.39,cylinder:true}:undefined,
   });
   const preview=info.preview!;
   info.preview=visible=>{
    preview(visible);
    const {x,y,z}=info.anchor.position,scale=info.anchor.scale.x;
    if(wet){const attr=localGeometry.getAttribute('rockWaterY');attr.setX(i,riverAt(x,z).water);attr.needsUpdate=true;}
    edits.set(p,visible?{...p,x,z,base:y,height:p.height*scale,size:p.size*scale}:null);
   };
   info.settle=()=>{refreshFoam();refreshShadow()};
   studio.push(info);
  });
  }
 }
 // Soft contact shadows follow both the bank slope and the opaque water surface.
 const shadowGeometry=()=>{
 const xyz:number[]=[],rgba:number[]=[],indices:number[]=[];
 for(const original of sites){
  const p=edits.get(original)===undefined?original:edits.get(original);if(!p)continue;
  const local=riverAt(p.x,p.z);
  if(p.base+p.height<local.water&&local.distance<local.half)continue;
  const start=xyz.length/3,n=12;
  for(let ring=0;ring<=3;ring++)for(let j=0;j<n;j++){
   const angle=j*2*Math.PI/n,r=ring/3;
   const x=p.x+p.size*(.10+.76*r*Math.cos(angle));
   const z=p.z+p.size*(.06+.57*r*Math.sin(angle));
   const stream=riverAt(x,z),ground=planHeight(x,z);
   xyz.push(x,Math.max(ground,stream.water)+.018,z);
   rgba.push(.025,.033,.022,[.51,.41,.16,0][ring]);
   if(ring){
    const a=start+(ring-1)*n+j,b=start+(ring-1)*n+(j+1)%n;
    indices.push(a,b,a+n,b,b+n,a+n);
   }
  }
 }
 const shade=new THREE.BufferGeometry();
 shade.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 shade.setAttribute('color',new THREE.Float32BufferAttribute(rgba,4));
 shade.setIndex(indices);
 return shade;
 };
 const contact=new THREE.Mesh(shadowGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 contact.name='Stone contact shadows';contact.userData.masterplanRuntimeOnly=true;
 scene.add(contact);
 refreshShadow=()=>{const old=contact.geometry;contact.geometry=shadowGeometry();old.dispose()};
 return sites.filter(solid);
}

