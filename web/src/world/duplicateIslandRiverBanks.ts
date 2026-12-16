import {BRIDGE_SHORE_COBBLES,BRIDGE_SHORE_ROCKS,bridgeShorePlants} from './duplicateIslandBridgeShore.ts';
import {islandSpringPaint} from './duplicateIslandSurfaceArt.ts';
import * as T from 'three';
import {ISLAND_WATER_PATH} from './duplicateIslandWatershed.ts';
import {islandLandContains} from './duplicateIslandLayout.ts';
import {CONCEPT_BRIDGE_X,CONCEPT_NATURAL_BANK,usesNaturalVillageBank} from './duplicateConceptLayout.ts';
import {batch} from './duplicateConceptDressing.ts';
import {findCuratedRockVariant,loadCuratedRockSource} from './homeRocks.ts';
import {loadPlainRockPaint,ROCK_PAINT_GLSL,projectRockExportUV} from './masterplanRockPaint.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {terrainMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';

export const ISLAND_RIVER_BANKS='konsep-lama-sculpted-riverbanks-v5';
const {start:lowerStart,end:lowerEnd,bridgeGap}=CONCEPT_NATURAL_BANK;
const swell=(t:number)=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
const wave=(s:number)=>.13*Math.sin(s*1.17)+.071*Math.cos(s*2.9)+.043*Math.sin(s*5.1);
const nearCrossing=(x:number)=>Math.abs(x-7)<2.1;

export function islandRiverBanksGeometry(naturalVillageBank=true){
 const pos:number[]=[],col:number[]=[],id:number[]=[],uv:number[]=[],ground:number[]=[],naturalMask:number[]=[];
 const tones=['#526b65','#897f6d','#85745a','#9c8869','#5f783a','#73964d','#7c9e55'].map(x=>new T.Color(x));
 const naturalTones=['#53695f','#6d7865','#81816b','#90815c','#6f8248','#819d53','#8caa58'].map(x=>new T.Color(x));
 for(const sign of [-1,1]){
  let prior:number|undefined;
  for(let x=lowerStart;x<=lowerEnd;x+=.27){
   const nominal=sign===-1?2.50:8.50;
   const z=!naturalVillageBank?nominal:sign===-1?nominal-Math.max(0,x-25)*(.85/4.9)
    :nominal+Math.max(0,Math.min(x,24)-18)*.01+Math.max(0,x-24)*(.60/4.4);
   const land=islandLandContains(x,z+sign*.58);
   if(!land){prior=undefined;continue;}
   const s=x+sign*19,fade=swell((x-lowerStart)/1.45)*swell((lowerEnd-x)/1.7);
   const stagger=(nearCrossing(x)?.27:1)*wave(s)*fade;
   // From underwater gravel and the damp lower slope to the grass that meets the
   // existing terrain at its actual height. No visual cap rises into the ramp.
   const natural=naturalVillageBank&&usesNaturalVillageBank(x,nominal)?fade*swell((Math.abs(CONCEPT_BRIDGE_X-x)-bridgeGap)/1.35):0;
   const profile=[
    [1.76,-.81],[1.03+stagger,-.66],[.63+stagger,-.445],[.31+stagger,-.205],
    [.09+stagger*.59,-.064],[-.22,-.002],[-.78,-.008],
   ];
   const from=pos.length/3;
   const erodedProfile=[[1.82,-.81],[1.15,-.66],[.81,-.445],[.49,-.205],[.22,-.064],[-.18,x>CONCEPT_BRIDGE_X?-.008:-.020],[-.59,-.035]];
   profile.forEach(([baseD,y],i)=>{
    const d=T.MathUtils.lerp(baseD,erodedProfile[i][0]+stagger*(i===0||i===6?0:.67),natural);
    y=T.MathUtils.lerp(y,erodedProfile[i][1],natural);
    pos.push(x,y,z-sign*d);
    const c=tones[i].clone().lerp(naturalTones[i],natural).multiplyScalar(.94+.08*Math.sin(s*.98+i*.6));
    col.push(c.r,c.g,c.b);uv.push(x*.64,y*1.65+d*.26);ground.push(i>=5?1:i===4?T.MathUtils.lerp(1,.64,natural):0);naturalMask.push(natural);
   });
   if(prior!==undefined)for(let i=0;i<6;i++){const a=prior+i,b=from+i;id.push(a,b,a+1,a+1,b,b+1);}
   prior=from;
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('bankTurf',new T.Float32BufferAttribute(ground,1));
 g.setAttribute('naturalBank',new T.Float32BufferAttribute(naturalMask,1));
 g.setIndex(id);g.computeVertexNormals();return g;
}
/**
 * Wet gravel, a cut dirt face, then a turf shoulder on both sides of the
 * original stream. Start at the splash pool (not across the vertical fall),
 * and join the existing floodplain at the bend before the main bridge.
 */
export function islandFallRunoffBanksGeometry(surface:(x:number,z:number)=>number){
 const pos:number[]=[],colors:number[]=[],uv:number[]=[],turf:number[]=[],indices:number[]=[];
 const colorset=['#495c53','#817663','#9e8769','#a08865','#6f8b47','#789e52','#77994e'].map(c=>new T.Color(c));
 const path=ISLAND_WATER_PATH,start=16,end=32;
 const stride=.22;
 const lerp=T.MathUtils.lerp;
 for(const side of [-1,1]){
  let last=-1;
  for(let i=start;i<end;i++){
   const a=path[i],b=path[i+1],before=path[i-1],after=path[i+2];
   const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/stride);
   for(let j=i===start?0:1;j<=n;j++){
    const t=j/n,x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t),w=lerp(a.halfWidth,b.halfWidth,t);
    const dx=lerp(b.x-before.x,after.x-a.x,t),dz=lerp(b.z-before.z,after.z-a.z,t),d=Math.hypot(dx,dz);
    const nx=-dz/d*side,nz=dx/d*side;
    const ripple=wave(z+x*.25+side*19)+.13*Math.sin(z*.79+x*.45+side*2.5);
    const tie=swell((x+19.75)/3.14);
    const head=swell(Math.hypot(x-path[start].x,z-path[start].z)/1.5);
    const cut=w+.09+ripple*.37*(1-tie),shoulder=cut+.56+(1-tie)*.22*Math.sin(z*1.11+side);
    const edgeTop=surface(x+nx*shoulder,z+nz*shoulder);
    const raise=lerp(.16+.10*(.5+.5*Math.sin(z*.88+side)),.31,swell((-z-11)/8));
    const crest=Math.max(y+raise,edgeTop+.045);
    const rim=lerp(crest-Math.max(0,ripple)*.14,Math.max(edgeTop+.02,y+.30),tie);
    const profile=[
     [w*.54,y-.29],[w*.81,y-.16],[cut-.035,y-.015],[cut+.12,lerp(y,rim,.72)],
     [shoulder,rim],[shoulder+.32,lerp(rim,surface(x+nx*(shoulder+.32),z+nz*(shoulder+.32)),.70)],
     [shoulder+.74,surface(x+nx*(shoulder+.74),z+nz*(shoulder+.74))-.033],
    ];
    const row=pos.length/3;
    for(let k=0;k<profile.length;k++){
     const [offset,height]=profile[k];
     const X=x+nx*offset,Z=z+nz*offset;
     const Height=k>2?lerp(Math.max(y-.018,surface(X,Z)-.018),height,.55+.45*head):height;
     pos.push(X,Height,Z);
     const c=colorset[k].clone().multiplyScalar(.91+.13*Math.sin(z*.84+x*.62+k*.28+side)+.04*Math.sin(z*4.1+k*1.8));
     colors.push(c.r,c.g,c.b);uv.push((z+x*.39)*.63,Height*1.6+offset*.45);turf.push(k>=4?1:k===3?.20:0);
    }
    if(last>=0)for(let k=0;k<6;k++){const l=last+k,m=row+k;indices.push(l,m,l+1,l+1,m,m+1);}
    last=row;
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('bankTurf',new T.Float32BufferAttribute(turf,1));
 g.setAttribute('naturalBank',new T.Float32BufferAttribute(new Float32Array(pos.length/3),1));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
export function mountIslandRiverBanks(scene:T.Scene,sea:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>,soil?:T.Texture,grass?:T.Texture,paint?:StudioTerrainLayer,surface?:(x:number,z:number)=>number,naturalVillageBank=true,spring=false){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 if(soil&&grass){
  m.customProgramCacheKey=()=>ISLAND_RIVER_BANKS+(paint?'|paint':'')+(spring?'|spring':'');
  m.onBeforeCompile=shader=>{
   shader.uniforms.bankSoil={value:soil};shader.uniforms.bankGrass={value:grass};if(paint)Object.assign(shader.uniforms,paint.uniforms);
   const vary='varying vec3 oldBankPoint;varying vec2 oldBankUv;varying float oldBankTurf; varying float villageBank;\n';
   shader.vertexShader='attribute float bankTurf; attribute float naturalBank;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noldBankPoint=position;oldBankUv=uv;oldBankTurf=bankTurf;villageBank=naturalBank;');
   shader.fragmentShader=vary+'uniform sampler2D bankSoil,bankGrass;\n'+(spring?islandSpringPaint:'')+(paint?terrainMaskGLSL+'\n':'')+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 soil=texture2D(bankSoil,oldBankUv).rgb;
    vec3 turf=texture2D(bankGrass,oldBankPoint.xz*.25).rgb;
    float edge=oldBankTurf+.17*sin(oldBankPoint.x*6.5+oldBankPoint.z*8.3)*cos(oldBankPoint.x*3.2);
    ${paint?'edge-=studioTerrainAt(oldBankPoint.xz)*.7;':''}
    vec3 bank=mix(soil*vec3(1.07,1.03,.90),turf,smoothstep(.28,.92,edge));
    vec2 xz=oldBankPoint.xz;
    float bankPatch=clamp(.5+.34*sin(xz.x*.19+sin(xz.y*.14)*.9)*cos(xz.y*.17-xz.x*.11)+.23*sin(xz.x*.39-xz.y*.31),0.,1.);
    vec2 turfUV=xz*.22+vec2(.035*sin(xz.y*.61),.041*cos(xz.x*.49));
    vec3 villageTurf=mix(texture2D(bankGrass,turfUV).rgb,texture2D(bankGrass,mat2(.61,-.79,.79,.61)*xz*.09).rgb,.36)
      *mix(vec3(.80,.92,.85),vec3(1.12,1.06,.86),bankPatch)*.78;
    ${spring?'villageTurf=springGrass(bankGrass,xz)*.78;':''}
    vec3 loam=texture2D(bankSoil,oldBankUv*vec2(.86,1.28)).rgb;
    float damp=smoothstep(.08,.59,-oldBankPoint.y);
    vec3 mud=mix(loam*.48+vec3(.022,.022,.008),loam*.25+vec3(.029,.045,.036),damp);
    float irregular=.14*sin(xz.x*3.7+xz.y*6.1)+.070*sin(xz.x*13.1+xz.y*12.);
    float grassLip=smoothstep(.24,.91,edge+irregular*(1.-oldBankTurf));
    diffuseColor.rgb=mix(mix(diffuseColor.rgb,bank,.44),mix(mud,villageTurf,grassLip),villageBank);
    ${spring?'diffuseColor.rgb=mix(diffuseColor.rgb,villageTurf,smoothstep(.85,1.,oldBankTurf)*grassLip);':''}
   `);
  };
 }
 const bank=new T.Mesh(islandRiverBanksGeometry(naturalVillageBank),m);bank.name='Bibir rumput, dinding tanah, dan dasar tepian sungai';bank.receiveShadow=true;scene.add(bank);
 if(naturalVillageBank)scene.add(bridgeShorePlants());
 if(surface){
  const upper=new T.Mesh(islandFallRunoffBanksGeometry(surface),m);
  upper.name='Tepian menerus dari kaki air terjun hingga belokan sungai';upper.receiveShadow=true;scene.add(upper);
 }

 // Remove the ocean plane only under this inland reach, never at the sea
 // outlet. An opaque creek bed remains under the banks and the surface.
 const bottom=new T.Mesh(new T.PlaneGeometry(lowerEnd-lowerStart,7.7).rotateX(-Math.PI/2),
  new T.MeshStandardMaterial({color:'#5b6c5d',map:soil??null,roughness:1}));
 bottom.position.set((lowerStart+lowerEnd)*.5,-1.03,5.5);bottom.name='Dasar sungai pedalaman';scene.add(bottom);
 const before=sea.material.onBeforeCompile;
 sea.material.customProgramCacheKey=()=>ISLAND_RIVER_BANKS+'-ocean';
 sea.material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.vertexShader='varying vec2 oldSeaXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noldSeaXZ=(modelMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader='varying vec2 oldSeaXZ;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
  if(oldSeaXZ.x>${lowerStart.toFixed(1)}&&oldSeaXZ.x<${lowerEnd.toFixed(1)}&&oldSeaXZ.y>2.47&&oldSeaXZ.y<8.53)discard;
  `);
 };
 sea.material.needsUpdate=true;
 const stones=batch(scene,false);
 for(const sign of [-1,1])for(let j=0;j<34;j++){
  const x=-15.9+j*1.21+.23*Math.sin(j*6.14),z=(sign===-1?2.5:8.5)-sign*(.68+.20*Math.sin(j*2.3));
  const shore=sign===-1?2.5:8.5;
  if(nearCrossing(x)||(naturalVillageBank&&usesNaturalVillageBank(x,shore))||!islandLandContains(x,shore+sign*.58))continue;
  const w=.18+.15*(.5+.5*Math.sin(j*3.26+sign));
  stones.add(roundedIslandStone(j,true),x,-.48,z,w,w*.66,w*.81,j*.8,'#8d8574');
 }
 stones.flush('Kerikil setengah terendam di tepian sungai');
 return bank;
}

// Map Baru's river mesh (variant 00) and projected original variant 02 pigment.
// Small deposits sit in the cut bank instead of recreating a continuous retaining wall.
const villageBankDeposits=[
 [-14.6,2.5,.89,.56,.36],[-14.13,2.5,1.17,.28,.18],[-8.8,2.5,.78,.43,.32],
 [-3.25,2.5,.86,.65,.37],[-2.75,2.5,1.23,.27,.19],[1.8,2.5,1.14,.46,.26],
 [-14.9,8.5,1.10,.49,.25],[-11.5,8.5,.82,.70,.43],[-10.88,8.5,1.09,.34,.25],
 [-5.35,8.5,1.12,.51,.29],[-.92,8.5,.86,.66,.34],[-.31,8.5,1.27,.28,.18],
 [3.4,8.5,1.08,.51,.26],[-9.6,2.5,1.68,.61,.34],[.25,8.5,1.79,.60,.34],
 // The reach beyond the bridge: leave long stretches open between deposits.
 [10.0,2.5,.90,.62,.34],[10.46,2.5,1.24,.28,.21],[14.3,2.5,1.09,.50,.30],
 [18.0,2.5,.88,.74,.42],[18.48,2.5,1.19,.31,.25],[22.7,2.5,1.13,.56,.31],
 [9.6,8.5,1.11,.50,.32],[12.8,8.5,.89,.61,.39],[13.2,8.5,1.15,.30,.24],
 [16.6,8.5,1.20,.48,.32],[20.8,8.5,.93,.71,.39],[21.2,8.5,1.26,.30,.26],
 [23.4,8.5,1.12,.54,.32]
] as const;
export async function mountVillageBankRocks(scene:T.Scene){
 const [source,paint]=await Promise.all([loadCuratedRockSource(),loadPlainRockPaint()]);
 const geometry=findCuratedRockVariant(source,0).geometry.clone();
 geometry.computeBoundingBox();
 const bounds=geometry.boundingBox!,center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
 geometry.translate(-center.x,-bounds.min.y,-center.z);
 projectRockExportUV(geometry);
 const material=new T.MeshBasicMaterial({map:paint,toneMapped:false});
 material.customProgramCacheKey=()=>'island-shared-masterplan-rock-paint-v1';
 material.onBeforeCompile=shader=>{
  const vary='varying vec3 bankRockLocal; varying vec3 bankRockNormal;\n';
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   bankRockLocal=position/vec3(${size.x.toFixed(8)},${size.y.toFixed(8)},${size.z.toFixed(8)});
   bankRockNormal=normal;
  `);
  shader.fragmentShader=vary+ROCK_PAINT_GLSL+shader.fragmentShader.replace('#include <map_fragment>',
   'diffuseColor.rgb *= originalStonePaint(map,bankRockLocal,bankRockNormal)*(.84+.16*max(bankRockNormal.y,0.))*vec3(.93,.95,.96);');
 };
 const rocks=new T.InstancedMesh(geometry,material,villageBankDeposits.length+BRIDGE_SHORE_ROCKS.length+BRIDGE_SHORE_COBBLES.length);
 const transform=new T.Object3D();
 villageBankDeposits.forEach(([x,z,d,w,h],i)=>{
  const side=z<5?-1:1;
  const offset=d+wave(x+side*19)*.62;
  const surface=T.MathUtils.lerp(-.445,-.66,T.MathUtils.clamp((d-.81)/.34,0,1.3));
  transform.position.set(x,surface-h*.24,z-side*offset);
  transform.rotation.set(0,i*2.39,0);
  transform.scale.set(w/Math.max(size.x,size.z),h/size.y,w/Math.max(size.x,size.z));
  transform.updateMatrix();rocks.setMatrixAt(i,transform.matrix);
 });
 BRIDGE_SHORE_ROCKS.forEach(([x,z,w,h],i)=>{
  transform.position.set(x,-.355-h*.18,z);
  transform.rotation.set(0,1.4+i*2.09,0);
  transform.scale.set(w/Math.max(size.x,size.z),h/size.y,w*.83/Math.max(size.x,size.z));
  transform.updateMatrix();
  rocks.setMatrixAt(villageBankDeposits.length+i,transform.matrix);
 });
 BRIDGE_SHORE_COBBLES.forEach(([x,z,w,h],i)=>{
  transform.position.set(x,-.756,z);
  transform.rotation.set(0,i*2.39,0);
  transform.scale.set(w/Math.max(size.x,size.z),h/size.y,w*.73/Math.max(size.x,size.z));
  transform.updateMatrix();
  rocks.setMatrixAt(villageBankDeposits.length+BRIDGE_SHORE_ROCKS.length+i,transform.matrix);
 });
 rocks.computeBoundingSphere();
 rocks.name='Batu tepian dari Map Baru';
 scene.add(rocks);
 return rocks;
}
