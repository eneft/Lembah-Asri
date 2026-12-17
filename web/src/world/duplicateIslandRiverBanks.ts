import {studioSurfaceGLSL} from './studioSurfacePalette.ts';
import {BRIDGE_SHORE_COBBLES,BRIDGE_SHORE_ROCKS,bridgeShorePlants} from './duplicateIslandBridgeShore.ts';
import {fallFootStoneGLSL,islandSpringPaintFor} from './duplicateIslandSurfaceArt.ts';
import * as T from 'three';
import {ISLAND_WATER_PATH} from './duplicateIslandWatershed.ts';
import {islandLandContains} from './duplicateIslandLayout.ts';
import {CONCEPT_BRIDGE_X,CONCEPT_NATURAL_BANK,usesNaturalVillageBank} from './duplicateConceptLayout.ts';
import {batch} from './duplicateConceptDressing.ts';
import {findCuratedRockVariant,loadCuratedRockSource} from './homeRocks.ts';
import {loadPlainRockPaint,ROCK_PAINT_GLSL,projectRockExportUV} from './masterplanRockPaint.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {terrainMaskGLSL,riverMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';

export const ISLAND_RIVER_REACH='konsep-lama-tepian-hulu-jembatan-v1';
export const ISLAND_REFINED_RUNOFF='konsep-lama-runoff-joined-v1';
export const ISLAND_RIVER_BANKS='konsep-lama-sculpted-riverbanks-v5';
const {start:lowerStart,end:lowerEnd,bridgeGap}=CONCEPT_NATURAL_BANK;
const swell=(t:number)=>{const u=Math.min(1,Math.max(0,t));return u*u*(3-2*u);};
const wave=(s:number)=>.13*Math.sin(s*1.17)+.071*Math.cos(s*2.9)+.043*Math.sin(s*5.1);
// Shared seam at the bend, from the submerged toe to the buried turf edge.
const bendSection=[[1.76,-.81],[1.03,-.66],[.63,-.445],[.31,-.205],[.09,-.064],[-.22,-.002],[-.78,-.008]] as const;
export function riverReachWeight(x:number){
 return swell((x-lowerStart)/2.2)*swell((CONCEPT_BRIDGE_X-bridgeGap-x)/2.1);
}
export const ISLAND_BANK_BLEND='konsep-lama-tepian-menyatu-v1';
const nearCrossing=(x:number)=>Math.abs(x-7)<2.1;

export function islandRiverBanksGeometry(naturalVillageBank=true,riverReach=false,tied=false){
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
    const flow=riverReach?riverReachWeight(x):0;
    // Give the dry shoulder a staggered edge and a gentler, wider middle slope.
    // Everything tapers out before the bamboo bridge approach.
    const ripple=wave(x*.71+sign*23);
    const spread=[0,.03,.05,.06,-.11,-.16,-.22][i];
    const h=[0,-.015,-.036,-.042,-.01,-.004,-.007][i];
    const yy=y+h*flow;
    // Sink the outer edge into the flat land (-.019), and leave the inside
    // shoulder just above it. This makes the surfaces actually intersect.
    pos.push(x,tied&&i===6?Math.min(yy,-.057):tied&&i===5?Math.max(yy,-.009):yy,z-sign*(d+flow*(spread+ripple*[0,.16,.27,.31,.63,.76,.60][i])));
    const c=tones[i].clone().lerp(naturalTones[i],natural).multiplyScalar(.94+.08*Math.sin(s*.98+i*.6));
    col.push(c.r,c.g,c.b);uv.push(x*.64,y*1.65+d*.26);ground.push(T.MathUtils.lerp(i>=5?1:i===4?T.MathUtils.lerp(1,.64,natural):0,[0,0,.02,.13,.52,.88,1][i],flow));naturalMask.push(natural);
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
export function islandFallRunoffBanksGeometry(surface:(x:number,z:number)=>number,refined=false,riverReach=false,tied=false){
 const pos:number[]=[],colors:number[]=[],uv:number[]=[],turf:number[]=[],indices:number[]=[],wet:number[]=[];
 const colorset=['#495c53','#817663','#9e8769','#a08865','#6f8b47','#789e52','#77994e'].map(c=>new T.Color(c));
 const path=ISLAND_WATER_PATH,start=16,end=32;
 const stride=.22;
 const lerp=T.MathUtils.lerp;
 for(const side of [-1,1]){
  let last=-1;
  for(let i=start;i<end;i++){
   const a=path[i],b=path[i+1],before=path[i-1],after=path[i+2];
   const endT=riverReach&&i===end-1?(lowerStart-a.x)/(b.x-a.x):1;
   const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*endT/stride);
   for(let j=i===start?0:1;j<=n;j++){
    const t=j/n*endT,x=lerp(a.x,b.x,t),y=lerp(a.y,b.y,t),z=lerp(a.z,b.z,t),w=lerp(a.halfWidth,b.halfWidth,t);
    const dx=lerp(b.x-before.x,after.x-a.x,t),dz=lerp(b.z-before.z,after.z-a.z,t),d=Math.hypot(dx,dz);
    const nx=-dz/d*side,nz=dx/d*side;
    const ripple=wave(z+x*.25+side*19)+.13*Math.sin(z*.79+x*.45+side*2.5);
    const tie=swell((x+19.75)/3.14);
    const head=swell(Math.hypot(x-path[start].x,z-path[start].z)/(refined?2.2:1.5));
    const cut=w+.09+ripple*.37*(1-tie),shoulder=cut+(refined?.77:.56)+(1-tie)*.22*Math.sin(z*1.11+side);
    const edgeTop=surface(x+nx*shoulder,z+nz*shoulder);
    const raise=lerp(.16+.10*(.5+.5*Math.sin(z*.88+side)),.31,swell((-z-11)/8));
    const crest=Math.max(y+raise,edgeTop+.045);
    const rim=refined?Math.min(edgeTop+.024,y+.36):lerp(crest-Math.max(0,ripple)*.14,Math.max(edgeTop+.02,y+.30),tie);
    const profile=[
     [w*.54,y-.29],[w*.81,y-.16],[cut-.035,y-.021],[cut+(refined?.23:.12),lerp(y,rim,refined?.55:.72)],
     [shoulder,rim],[shoulder+.32,lerp(rim,surface(x+nx*(shoulder+.32),z+nz*(shoulder+.32)),.70)],
     [shoulder+.74,surface(x+nx*(shoulder+.74),z+nz*(shoulder+.74))-.033],
    ];
    const reach=riverReach?swell((z+16.60)/2.4):0;
    const merge=riverReach&&i===end-1?swell(j/n):0;
    const row=pos.length/3;
    for(let k=0;k<profile.length;k++){
     const [offset,height]=profile[k];
     const X=x+nx*offset,Z=z+nz*offset;
     const terrain=surface(X,Z);
     // Sink the outside edge into the sampled hill. Near the plunge pool the
     // ridge tapers into the terrain instead of ending as a raised green blade.
     const overlap=Math.max(.0,terrain-y-.24);
     const trim=swell(overlap/.30);
     const simpleStrip=k<3?height:k===6?height:
       k===3?lerp(Math.min(terrain-.035,y+.045),height,head):
             lerp(terrain-.055,Math.min(height,terrain+.028),head);
     // Leave steep faces to the original hill: do not overlay two nearly
     // coplanar surfaces where the stream-side shoulder meets the cliff.
     let Height=refined?(k>=3&&k<6?lerp(simpleStrip,Math.min(simpleStrip,y-.058),trim):simpleStrip):
      k>2?lerp(Math.max(y-.018,terrain-.018),height,.55+.45*head):height;
     // Bring the berm into the hill by following sampled land at the outer
     // shoulder. The next band stays low and wet, rather than forming a wall.
     const shoulderY=k===3?lerp(y,Math.max(y+.02,Math.min(y+.38,surface(x+nx*(shoulder+.32),z+nz*(shoulder+.32))+.01)),.46):
       k===4?Math.min(y+.39,Math.max(y+.01,terrain+.029)):
       k===5?terrain+.010:terrain-.044;
     const dryBlend=k>=3?reach*(1-swell(overlap/.63)):0;
     Height=lerp(Height,shoulderY,dryBlend);
     const shoreZ=side===-1?2.50:8.50;
     const [seamD,seamY]=bendSection[k];
     if(tied&&k===6)Height=Math.min(Height,terrain-.056);
     if(tied&&k===5&&overlap<.4)Height=Math.max(Height,terrain+.012);
     const joinedY=tied&&k===6?-.057:tied&&k===5?-.002:seamY;
     Height=lerp(Height,joinedY,merge);
     pos.push(lerp(X,x,merge),Height,lerp(Z,shoreZ-side*seamD,merge));
     const c=colorset[k].clone().multiplyScalar(.91+.13*Math.sin(z*.84+x*.62+k*.28+side)+.04*Math.sin(z*4.1+k*1.8));
     colors.push(c.r,c.g,c.b);uv.push((z+x*.39)*.63,Height*1.6+offset*.45);turf.push(refined?[0,0,0,.13,.56,.88,1][k]:k>=4?1:k===3?.20:0);wet.push(refined?[1,1,.85,.44,.10,0,0][k]:0);
    }
    if(last>=0)for(let k=0;k<6;k++){
     // Use the actual hill for the outer crest at the plunge pool. Only
     // the submerged/near-water rows of the added strip are needed here.
     if(refined&&z < -16.60&&k>=3)continue;
     const l=last+k,m=row+k;indices.push(l,m,l+1,l+1,m,m+1);
    }
    last=row;
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('bankTurf',new T.Float32BufferAttribute(turf,1));
 g.setAttribute('naturalBank',new T.Float32BufferAttribute(new Float32Array(pos.length/3),1));
 g.setAttribute('runoffWet',new T.Float32BufferAttribute(wet,1));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
// A few low, landward clumps break up the outline without a continuous hedge.
export function riverReachPlants(upper:T.BufferGeometry,lower:T.BufferGeometry,surface:(x:number,z:number)=>number){
 const positions:number[]=[],colors:number[]=[];
 const root=new T.Color('#546b31'),tips=['#8da448','#849341','#a0a650','#789249'].map(c=>new T.Color(c));
 const rand=(i:number)=>{const t=Math.sin(i*7.931+.8)*18971.317;return t-Math.floor(t);};
 const group=(g:T.BufferGeometry,up:boolean,side:number)=>{
  const attr=g.getAttribute('position'),count=attr.count/14;
  const p=new T.Vector3(),q=new T.Vector3();
  for(let i=0;i<count;i++){
   const j=(i+count*side)*7+5;
   p.fromBufferAttribute(attr,j);q.fromBufferAttribute(attr,j+1);
   if(up?(p.z< -16.3||p.z>3.1):(p.x< -15.9||p.x> -2.9))continue;
   const u=i+side*179+(up?0:319);
   if(rand(u+103)<.56||(.5+.5*Math.sin((up?p.z:p.x)*1.11+side*1.6))<.34)continue;
   for(let k=0;k<7;k++){
    const seed=u*17+k,t=.40+.55*rand(seed+67),a=rand(seed+2)*Math.PI*2;
    const x=T.MathUtils.lerp(p.x,q.x,t)+(rand(seed+3)-.5)*.28;
    const z=T.MathUtils.lerp(p.z,q.z,t)+(rand(seed+8)-.5)*.28;
    if(!islandLandContains(x,z))continue;
    const h=.095+rand(seed+13)*.21,dx=Math.cos(a),dz=Math.sin(a),w=.010+.017*rand(seed+8);
    const y=Math.max(T.MathUtils.lerp(p.y,q.y,t),surface(x,z))-.014;
    const v=(x:number,y:number,z:number,c:T.Color)=>{positions.push(x,y,z);colors.push(c.r,c.g,c.b);};
    const c=tips[Math.floor(rand(seed+6)*tips.length)];
    v(x-dz*w,y,z+dx*w,root);v(x+dz*w,y,z-dx*w,root);v(x+dx*h*.37,y+h,z+dz*h*.37,c);
   }
  }
 };
 for(const side of [0,1]){group(upper,true,side);group(lower,false,side);}
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const decoration=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 decoration.name='Rumpun pendek yang berakar di tepian hulu';
 return decoration;
}
export function mountIslandRiverBanks(scene:T.Scene,sea:T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>,soil?:T.Texture,grass?:T.Texture,paint?:StudioTerrainLayer,surface?:(x:number,z:number)=>number,naturalVillageBank=true,spring=false,refinedRunoff=false,runoffRock?:T.Texture,riverReach=false,tied=false,mapBaruGrass=false,matchGrassLook=false){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
 if(soil&&grass){
  m.customProgramCacheKey=()=>ISLAND_RIVER_BANKS+(paint?'|paint':'')+(spring?'|spring':'')+(riverReach?'|reach':'')+(tied?'|tied':'')+(mapBaruGrass?'|map-baru-turf':'')+(matchGrassLook?'|map-baru-pigment':'')+(paint?.palette?'|palette':'');
  m.onBeforeCompile=shader=>{
   shader.uniforms.bankSoil={value:soil};shader.uniforms.bankGrass={value:grass};if(paint)Object.assign(shader.uniforms,paint.uniforms);
   const vary='varying vec3 oldBankPoint;varying vec2 oldBankUv;varying float oldBankTurf; varying float villageBank;\n';
   shader.vertexShader='attribute float bankTurf; attribute float naturalBank;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\noldBankPoint=position;oldBankUv=uv;oldBankTurf=bankTurf;villageBank=naturalBank;');
   shader.fragmentShader=vary+'uniform sampler2D bankSoil,bankGrass;\n'+(spring?islandSpringPaintFor(mapBaruGrass,matchGrassLook):'')+(paint?terrainMaskGLSL+riverMaskGLSL+(paint.palette?studioSurfaceGLSL:'')+'\n':'')+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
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
    ${riverReach?`float reach=1.-smoothstep(3.6,5.67,xz.x);
    float clipped=smoothstep(.23,.94,edge+irregular*.32);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(mud*1.13,villageTurf,clipped),reach);`:''}
    ${tied&&spring?'diffuseColor.rgb=mix(diffuseColor.rgb,springGrass(bankGrass,xz)*.78,smoothstep(.66,.88,oldBankTurf));':''}
    ${paint?'float wetEdit=studioRiverAt(xz);diffuseColor.rgb=mix(diffuseColor.rgb,mix(loam*.54,soil*vec3(1.09,1.06,1.00),step(0.,wetEdit)),abs(wetEdit));':''}
    ${paint?.palette?'diffuseColor.rgb=studioSurfaceColor(diffuseColor.rgb,oldBankPoint,step(abs(dFdx(oldBankPoint.z)),abs(dFdy(oldBankPoint.x))));':''}
   `);
  };
 }
 const bank=new T.Mesh(islandRiverBanksGeometry(naturalVillageBank,riverReach,tied),m);bank.name='Bibir rumput, dinding tanah, dan dasar tepian sungai';bank.receiveShadow=true;scene.add(bank);
 const paintMeshes:T.Mesh[]=[bank];
 if(naturalVillageBank)scene.add(bridgeShorePlants());
 if(surface){
  const upperMat=refinedRunoff&&soil&&grass&&runoffRock?new T.MeshStandardMaterial({roughness:.94,side:T.DoubleSide}):m;
  if(upperMat!==m&&soil&&grass&&runoffRock){
   upperMat.customProgramCacheKey=()=>ISLAND_REFINED_RUNOFF+'|'+(paint?'draft':'base')+(riverReach?'|reach':'')+(tied?'|tied':'')+(mapBaruGrass?'|map-baru-turf':'')+(matchGrassLook?'|map-baru-pigment':'')+(paint?.palette?'|palette':'');
   upperMat.onBeforeCompile=shader=>{
    shader.uniforms.runoffSoil={value:soil};shader.uniforms.runoffGrass={value:grass};shader.uniforms.runoffRock={value:runoffRock};
    if(paint)Object.assign(shader.uniforms,paint.uniforms);
    const varying='varying vec3 streamPoint;varying vec2 streamMix;\n';
    shader.vertexShader='attribute float runoffWet;attribute float bankTurf;\n'+varying+
     shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstreamPoint=position;streamMix=vec2(bankTurf,runoffWet);');
    shader.fragmentShader=varying+'uniform sampler2D runoffSoil,runoffGrass,runoffRock;\n'+islandSpringPaintFor(mapBaruGrass,matchGrassLook)+fallFootStoneGLSL+(paint?terrainMaskGLSL+riverMaskGLSL+(paint.palette?studioSurfaceGLSL:'')+'\n':'')+
     shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
       vec2 streamXZ=streamPoint.xz;
       float mottled=sin(streamXZ.x*4.1+streamXZ.y*3.8)*cos(streamXZ.y*6.8-streamXZ.x*2.1);
       float grassEdge=streamMix.x+.10*mottled;
       ${paint?'grassEdge-=studioTerrainAt(streamXZ)*.70;':''}
       vec3 mineral=springEarth(runoffSoil,streamXZ)*vec3(.54,.51,.47);
       vec3 damp=mineral*vec3(.57,.64,.65)+vec3(.015,.013,.010);
       vec3 grassColor=springGrass(runoffGrass,streamXZ)*.78;
       vec3 shoulder=mix(mix(mineral,damp,smoothstep(.06,.98,streamMix.y)),
                            grassColor,smoothstep(.40,.93,grassEdge));
       vec3 rock=texture2D(runoffRock,streamPoint.zy*vec2(.139,.112)+vec2(.39,.22)).rgb;
       diffuseColor.rgb=mix(shoulder,rock*vec3(.68,.61,.56),fallFootStoneBlend(streamPoint));
       ${tied?`diffuseColor.rgb=mix(diffuseColor.rgb,grassColor,smoothstep(.72,.93,streamMix.x));
        float elbow=smoothstep(-19.3,-16.6,streamPoint.x)*smoothstep(3.0,5.2,streamPoint.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(mineral*.65,grassColor,smoothstep(.27,.88,grassEdge)),elbow*.70);`:''}
       ${paint?'float wetEdit=studioRiverAt(streamXZ);diffuseColor.rgb=mix(diffuseColor.rgb,mix(damp,mineral*1.24,step(0.,wetEdit)),abs(wetEdit));':''}
       ${paint?.palette?'diffuseColor.rgb=studioSurfaceColor(diffuseColor.rgb,streamPoint,step(abs(dFdx(streamPoint.z)),abs(dFdy(streamPoint.x))));':''}
     `);
   };
  }
  const upper=new T.Mesh(islandFallRunoffBanksGeometry(surface,refinedRunoff,riverReach,tied),upperMat);
  upper.name=refinedRunoff?ISLAND_REFINED_RUNOFF:'Tepian menerus dari kaki air terjun hingga belokan sungai';
  upper.receiveShadow=true;scene.add(upper);paintMeshes.push(upper);
  if(riverReach)scene.add(riverReachPlants(upper.geometry,bank.geometry,surface));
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
 bank.userData.paintMeshes=paintMeshes;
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
