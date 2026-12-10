import {MEADOW_STYLE,sampleMeadowStyle} from './masterplanMeadowStyle.ts';
import * as T from 'three';
import {terrainMaskGLSL,riverMaskGLSL,type StudioTerrainLayer} from './studioTerrainLayer.ts';
import {ROCK_PAINT_GLSL} from './masterplanRockPaint.ts';
import {PLAN,RIVER,riverAt,planHeight,smooth} from './masterplanLayout.ts';

export const BANK_NAME='Sculpted stream banks';
type P=[number,number,number];
function surface(name:string){
 const xyz:number[]=[],rgb:number[]=[],ix:number[]=[],flex:number[]=[];
 function vertex(p:P,hex:number,light=1,bend=0){
  const c=new T.Color(hex).multiplyScalar(light);
  rgb.push(c.r,c.g,c.b);xyz.push(...p);flex.push(bend);return xyz.length/3-1;
 }
 function quad(a:number,b:number,c:number,d:number){ix.push(a,b,c,a,c,d)}
 function build(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('bankFlex',new T.Float32BufferAttribute(flex,1));
  g.setIndex(ix);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  m.name=name;return m;
 }
 return {vertex,quad,ix,build};
}

export function createBanks(paint?:{soil:T.Texture,grass:T.Texture,gravel:T.Texture,rockPaint?:T.Texture},studioPaint?:StudioTerrainLayer){
 const soil=surface(BANK_NAME),plants=surface('Trailing turf, ferns and rushes');
 // Texture coordinates only: original station distance, cross-bank UV and height relative to water.
 const bankPaintUV:number[]=[];
 const gravel:T.Matrix4[]=[],colors:T.Color[]=[];
 let seed=7261;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const obj=new T.Object3D();
 for(const side of [-1,1]){
  let last:number[]=[],distance=0;
  for(let i=1;i<RIVER.length;i++){
   const a=RIVER[i-1],b=RIVER[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
   const count=Math.ceil(len/.14);
   for(let j=0;j<=count;j++){
    if(i>1&&j===0)continue;
    const t=j/count,x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
    const prev=RIVER[Math.max(0,i-2)],next=RIVER[Math.min(RIVER.length-1,i+1)];
    let dx=(b[0]-prev[0])*(1-t)+(next[0]-a[0])*t,dz=(b[1]-prev[1])*(1-t)+(next[1]-a[1])*t;
    const norm=Math.hypot(dx,dz);dx/=norm;dz/=norm;
    const nx=-side*dz,nz=side*dx,r=riverAt(x,z),s=distance+t*len+side*17;
    const point=(d:number,h:number,u=0):P=>[x+nx*(r.half+d)+dx*u,h,z+nz*(r.half+d)+dz*u];
    const clear=smooth(1.85,3.45,Math.abs(x-PLAN.bridge.x));
    const bluff=smooth(-.65,.64,Math.sin(s*.62)+.45*Math.sin(s*1.39));
    const shore=.04+.21*Math.sin(s*.94)+.09*Math.sin(s*3.1)+.045*Math.sin(s*8.2);
    const lip=.86+.11*Math.sin(s*1.7)-.29*bluff+.055*Math.sin(5.7*s);
    const back=point(1.48,0),land=planHeight(back[0],back[2]);
    const w=r.water,naturalTop=Math.max(w+.29+bluff*.46,land+.025)+.035*Math.sin(s*4);
    // At crossings only flatten the grassy crest into the approach; never sink the bank wall.
    const crossingTop=Math.max(w+.14,Math.min(naturalTop,land+.025));
    const top=crossingTop+(naturalTop-crossingTop)*clear;
    const toe=w-.035+.025*Math.sin(s*2.1),foot=lip+.11*bluff;
    const rim=toe+(top-toe)*(.23+.70*bluff);
    const profile:[number,number,number][]=[
     [shore-.31,w-.23,0x62665b],[shore,w-.12,0x737665],
     [shore+.15,w-.075,0x85816a],[foot-.07,toe,0x817963],
     [foot,toe+.025,0x57574b],[foot+.025,(rim+toe)/2,0x77705a],
     [lip+.09,rim-.045,0x616c42],[lip,rim,0x657f3c],
     [lip+.035,rim+.055,0x789b43],[1.14,top,0x80a84c],
     [1.51,land-.085,0x81aa52]];
    // Continuous soil geometry runs under the entire bridge. Clearance applies only to plants.
    const row=profile.map(([d,h,c],k)=>{
     bankPaintUV.push(1-k/(profile.length-1),distance+t*len,h-w);
     return soil.vertex(point(d,h),c,1);
    });
    if(last.length)for(let k=1;k<row.length;k++)soil.quad(last[k-1],last[k],row[k],row[k-1]);
    last=row;
    for(let k=0;k<(rand()<.45?2:1);k++){
     const f=rand(),d=shore+.15+f*(foot-.07-shore-.15);
     const h=w-.075+f*(toe-w+.075),size=.024+.12*Math.pow(rand(),4);
     obj.position.fromArray(point(d,h,rand()*.13-.065));
     obj.scale.set(size,size*(.35+.42*rand()),size*(.55+.42*rand()));
     obj.rotation.set(rand()*.35,rand()*6.28,0);obj.updateMatrix();
     gravel.push(obj.matrix.clone());colors.push(new T.Color([0x857767,0xab9174,0x756e60,0xc3ad8b,0x716655][Math.floor(rand()*5)]));
    }
    // Only vegetation and larger outcrops need crossing clearance.
    if(clear<1)continue;
    // Curved blades arch over the shaded undercut. Taller fans grow in pockets.
    function fan(d:number,h:number,hanging:boolean){
     const blades=hanging?9:15;
     for(let k=0;k<blades;k++){
      const length=hanging?.055+.21*rand():(d>foot-.04?.10+.21*rand():.32+.56*rand()),spread=rand()-.5;
      const reach=hanging?-.08-rand()*.16:spread*.63;
      const u=(rand()-.5)*(hanging?.15:.63),width=hanging?.009:.012;
      const shade=.57+.48*rand();
      const v=(q:number,y:number,b:number,c:number)=>plants.vertex(point(d+reach*q,h+y,u*q+b),c,shade,q*q);
      const l=v(0,0,-width,0x4e742b),rr=v(0,0,width,0x5d842d);
      const mid=hanging?.06:length*.68;
      const ml=v(.52,mid,-width,0x8eb333),mr=v(.52,mid,width,0x91b542);
      plants.quad(l,rr,mr,ml);
      plants.ix.push(ml,mr,v(1,hanging?-length:length,0,0xacca56));
      if(!hanging&&k%2===0)for(let m=1;m<=5;m++){
       const q=m*.14,size=.085*(1-q*.8);
       for(const sign of [-1,1])plants.ix.push(v(q,length*q,0,0x567b2e),v(q+.13,length*(q+.13),0,0x86ad41),v(q+.08,length*(q+.13),sign*size,0xb6ce52));
      }
     }
    }
    if(bluff+.22*Math.sin(s*4)>.22||rand()<.33)fan(lip+.035,rim+.047,true);
    if(rand()<.72)fan(lip+.07,rim+.03,false);
    if(rand()<.23)fan(1.14,top-.035,false);
    // Outcrops interrupt the shoreline, with the lower half embedded in soil.
    if(Math.sin(s*1.73)+.55*Math.sin(s*.47)>1.02&&rand()<.39){
     const size=.23+.42*rand();
     obj.position.fromArray(point(shore+.14,w+.04));
     obj.scale.set(size,size*(.65+.58*rand()),size*.83);
     obj.rotation.set(rand()*.4,rand()*6.28,rand()*.35);obj.updateMatrix();
     gravel.push(obj.matrix.clone());colors.push(new T.Color(0x827f67));
    }
    if(rand()<.105)fan(foot-.09,toe-.025,false);
   }
   distance+=len;
  }
 }
 const bank=soil.build();
 bank.geometry.setAttribute('bankPaintUV',new T.Float32BufferAttribute(bankPaintUV,3));
 const leaves=plants.build();
 const low=new T.Color(...MEADOW_STYLE.low),high=new T.Color(...MEADOW_STYLE.high);
 for(const mesh of [bank,leaves]){
  const {position,color}=mesh.geometry.attributes;
  const field=new Float32Array(position.count*2);
  const tint=new T.Color();
  for(let i=0;i<position.count;i++){
   const {patch,shelter}=sampleMeadowStyle(position.getX(i),position.getZ(i));
   field.set([patch,shelter],2*i);
   if(mesh===leaves){
    // Retain blade shading while taking hue from the surrounding meadow.
    tint.copy(low).lerp(high,patch).multiplyScalar((.38+color.getY(i))*(1-MEADOW_STYLE.shelterDarken*shelter));
    color.setXYZ(i,tint.r,tint.g,tint.b);
   }
  }
  if(mesh===bank)mesh.geometry.setAttribute('fieldStyle',new T.BufferAttribute(field,2));
 }
 // Project the painted textures onto the bank in world space. Vertical
 // faces use height as well as horizontal distance to avoid stretched streaks.
 if(studioPaint)bank.material.customProgramCacheKey=()=>'river-bank-studio-paint-v2';
 if(paint)bank.material.onBeforeCompile=shader=>{
  if(studioPaint)Object.assign(shader.uniforms,studioPaint.uniforms);
  shader.uniforms.bankSoil={value:paint.soil};
  shader.uniforms.bankGrass={value:paint.grass};
  shader.uniforms.bankStones={value:paint.gravel};
  shader.vertexShader='attribute vec2 fieldStyle; attribute vec3 bankPaintUV; varying vec2 meadow; varying vec3 bankP; varying vec3 oldBankUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbankP=position; meadow=fieldStyle; oldBankUV=bankPaintUV;');
  shader.fragmentShader='varying vec2 meadow; varying vec3 bankP; varying vec3 oldBankUV; uniform sampler2D bankSoil,bankGrass,bankStones;\n'+(studioPaint?terrainMaskGLSL+riverMaskGLSL+'\n':'')+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 base=diffuseColor.rgb;
   vec3 n=abs(normalize(cross(dFdx(bankP),dFdy(bankP))));
   vec2 q=bankP.xz;
   // Original 23 November painterly bank: dual-scale cross-section UV, no terrain displacement.
   float crossBank=clamp(oldBankUV.x,0.,1.), s=oldBankUV.y;
   float warp=.025*sin(s*.21+q.x*.10)+.012*sin(s*.46-q.x*.08);
   vec2 detailUV=vec2(clamp(crossBank+warp,.015,.985),s/7.7+.09*sin(s*.09+q.x*.10));
   vec2 macroUV=vec2(clamp(crossBank*.82+.09-warp*.65,.015,.985),s/29.3+.37+.09*sin(s*.045+q.x*.16));
   detailUV.y=1.-abs(mod(detailUV.y,2.)-1.);
   macroUV.y=1.-abs(mod(macroUV.y,2.)-1.);
   vec3 dirt=mix(texture2D(bankSoil,detailUV).rgb,texture2D(bankSoil,macroUV).rgb,.31+.06*sin(s*.068+q.x*.15));
   vec2 stoneUV=mat2(.87,-.49,.49,.87)*q*.47+vec2(.072*sin(q.y*.64),.060*sin(q.x*.87));
   stoneUV.y+=oldBankUV.z*.42;
   stoneUV=1.-abs(mod(stoneUV,2.)-1.);
   vec3 pebbles=texture2D(bankStones,stoneUV).rgb;
   vec2 rotated=mat2(.81,-.39,.39,.81)*q;
   float variation=.5+.5*sin(q.x*.087+sin(q.y*.105)*1.7)*cos(q.y*.091-q.x*.047);
   vec3 art=mix(texture2D(bankGrass,q*.25).rgb,texture2D(bankGrass,rotated*.61).rgb,.26+.16*variation);
   art=mix(art,texture2D(bankGrass,mat2(.56,.83,-.83,.56)*q*.115+vec2(.23,.47)).rgb,.13);
   vec3 pigment=mix(vec3(${MEADOW_STYLE.low.join(',')}),vec3(${MEADOW_STYLE.high.join(',')}),meadow.x);
   vec3 turf=mix(pigment,art,${MEADOW_STYLE.textureWeight})*(1.-${MEADOW_STYLE.shelterDarken}*meadow.y);
   turf*=.85+.15*max(0.,dot(n,normalize(vec3(-.35,1.,.22))));
   // Restore the cool, wet, brush-painted stone face from the pre-PR91 material.
   // Preserve the new meadow pigment at the crest while strengthening the cliff relief.
   float dry=smoothstep(-.03,.245,oldBankUV.z);
   vec3 wetStone=pebbles*mix(vec3(.49,.69,.64),vec3(.94,.88,.72),dry);
   // Painted relief only: actual mesh slope, recessed turf lip and directional
   // texture gradients create depth without moving a single vertex.
   float wall=1.-smoothstep(.22,.83,n.y);
   vec2 cliffUV=vec2(clamp(crossBank+warp,.015,.985),s/3.85);
   cliffUV.y=1.-abs(mod(cliffUV.y,2.)-1.);
   vec3 cliffArt=texture2D(bankSoil,cliffUV).rgb;
   vec3 luma=vec3(.299,.587,.114);
   float groove=dot(cliffArt,luma);
   float grooveNext=dot(texture2D(bankSoil,clamp(cliffUV+vec2(.012,.004),.002,.998)).rgb,luma);
   float relief=clamp((groove-grooveNext)*3.2,-.27,.28);
   float recess=(crossBank-.46)/.13;
   float undercut=exp(-recess*recess);
   float footShade=1.-smoothstep(-.04,.22,oldBankUV.z);
   float contour=.72+.28*n.y+.10*n.x-.10*n.z;
   vec3 earth=mix(dirt,wetStone,.78);
   earth=mix(earth,mix(wetStone,cliffArt,.64),wall*.62);
   earth*=clamp(contour+relief*wall-.20*undercut-.13*footShade+.10*wall*smoothstep(.28,.72,groove),.46,1.20);
   float green=base.g-base.r;
   float grassMask=smoothstep(.012,.105,green+(dirt.g-dirt.r)*.10);
   diffuseColor.rgb=mix(earth,turf,grassMask);
   ${studioPaint?`
    float paintedBank=studioTerrainAt(bankP.xz);
    // Keep wet/submerged stones, foam and the waterline intact.
    float bankDry=smoothstep(.015,.14,oldBankUV.z);
    float bankCoverage=min(1.,abs(paintedBank))*bankDry;
    vec3 exposedSoil=mix(dirt,cliffArt,wall*.45)*clamp(contour+.55*relief*wall,.52,1.18);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(turf,exposedSoil,step(0.,paintedBank)),bankCoverage);
    float paintedRiver=studioRiverAt(bankP.xz);
    vec3 wetEarth=exposedSoil*vec3(.53,.61,.68);
    vec3 pebbleBase=mix(pebbles,texture2D(bankStones,1.-abs(mod(stoneUV*2.3+vec2(.17,.43),2.)-1.)).rgb,.35);
    vec3 gravelPaint=pebbleBase*vec3(1.10,1.05,.98)*clamp(contour+.35*relief*wall,.56,1.12);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(wetEarth,gravelPaint,step(0.,paintedRiver)),min(1.,abs(paintedRiver))*bankDry);
   `:''}
  `);
 };
 // Thin only finished stone instances, not the seeded bank/vegetation generator.
 // Stratify along the original station order; retain existing transforms and colours.
 const small:number[]=[],large:number[]=[];
 gravel.forEach((m,i)=>(Math.hypot(m.elements[0],m.elements[1],m.elements[2])>=.20?large:small).push(i));
 function sampleIndices(rows:number[],limit:number){
  if(rows.length<=limit)return rows;
  return Array.from({length:limit},(_,i)=>rows[Math.floor((i+.5+.30*Math.sin(i*2.399963))*rows.length/limit)]);
 }
 const retained=[...sampleIndices(small,1200),...sampleIndices(large,45)].sort((a,b)=>a-b);
 const selectedGravel=retained.map(i=>gravel[i]),selectedColors=retained.map(i=>colors[i]);
 const pebble=new T.IcosahedronGeometry(1,0);
 const normals=pebble.getAttribute("normal"),shades:number[]=[];
 for(let i=0;i<normals.count;i++){const light=.74+.29*normals.getY(i)-.12*normals.getX(i);shades.push(light,light,light)}
 pebble.setAttribute("color",new T.Float32BufferAttribute(shades,3));
 const stones=new T.InstancedMesh(pebble,new T.MeshBasicMaterial({toneMapped:false,vertexColors:true}),selectedGravel.length);
 // Every small shore/bed stone gets mineral grain rather than a flat vertex tint.
 // Local-space detail scales with each existing instance; no moss tint here.
 stones.material.customProgramCacheKey=()=>'shore-gravel-mineral-v1';
 stones.material.onBeforeCompile=shader=>{
  const v='varying vec3 gravelLocal; varying vec3 gravelSeed;\n';
  shader.vertexShader=v+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   gravelLocal=position;
   gravelSeed=vec3(0.);
   #ifdef USE_INSTANCING
    gravelSeed=instanceMatrix[3].xyz;
   #endif
  `);
  shader.fragmentShader=v+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=gravelLocal;
   float brush=.5+.5*sin(9.*p.x+6.*p.y+4.*p.z+1.7*sin(8.*p.z)+gravelSeed.x);
   float fleck=.5+.5*sin(37.*p.x+23.*p.y+31.*p.z+2.*sin(19.*p.y+gravelSeed.z));
   float vein=1.-smoothstep(.025,.12,abs(sin(5.*p.y+2.*p.x+sin(p.z*6.))));
   float value=dot(diffuseColor.rgb,vec3(.299,.587,.114));
   vec3 mineral=mix(diffuseColor.rgb,vec3(value)*vec3(.98,1.,1.035),.68);
   diffuseColor.rgb=mineral*(.78+.28*brush+.13*fleck+.09*vein);
  `);
 };
 if(paint?.rockPaint){
  // Preserve the selected original instances and cheap small gravel. Larger outcrops
  // use the same authored land-rock paint as the river boulders.
  const previous=stones.material.onBeforeCompile;
  stones.material.customProgramCacheKey=()=>'shore-gravel-original-land-02-v2';
  stones.material.onBeforeCompile=(shader,renderer)=>{
   previous.call(stones.material,shader,renderer);
   shader.uniforms.landStonePaint={value:paint.rockPaint};
   shader.vertexShader='varying float largeGravel; varying vec3 gravelNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    gravelNormal=normal;
    largeGravel=0.;
    #ifdef USE_INSTANCING
     largeGravel=step(.20,length(instanceMatrix[0].xyz));
    #endif
   `);
   shader.fragmentShader='varying float largeGravel; varying vec3 gravelNormal; uniform sampler2D landStonePaint;\n'+ROCK_PAINT_GLSL+shader.fragmentShader.replace('diffuseColor.rgb=mineral*(.78+.28*brush+.13*fleck+.09*vein);',`if(largeGravel>.5){diffuseColor.rgb=originalStonePaint(landStonePaint,gravelLocal,gravelNormal)*(.84+.16*max(gravelNormal.y,0.));}else{diffuseColor.rgb=mineral*(.78+.28*brush+.13*fleck+.09*vein);}`);
  };
  stones.userData.largePaintSource='original-variant-02';
  stones.userData.largePaintCount=selectedGravel.filter(m=>Math.hypot(m.elements[0],m.elements[1],m.elements[2])>=.20).length;
 }
 stones.name='Shore gravel';
 stones.userData.originalStoneCount=gravel.length;
 stones.userData.retainedLargeCount=retained.filter(i=>Math.hypot(gravel[i].elements[0],gravel[i].elements[1],gravel[i].elements[2])>=.20).length;
 selectedGravel.forEach((m,i)=>{stones.setMatrixAt(i,m);stones.setColorAt(i,selectedColors[i])});
 return [bank,leaves,stones];
}

/** Spatial culling and fixed-root wind, retaining every authored triangle. */
export function chunkBankVegetation(source:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>){
 const g=source.geometry,p=g.getAttribute('position'),ix=g.getIndex()!,buckets=new Map<string,number[]>();
 for(let i=0;i<ix.count;i+=3){
  const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2),x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
  const key=Math.floor(x/12)+':'+Math.floor(z/12);let list=buckets.get(key);if(!list){list=[];buckets.set(key,list)}list.push(a,b,c);
 }
 const wind={value:0},material=source.material;
 material.customProgramCacheKey=()=>'masterplan-bank-rooted-wind-v1';
 material.onBeforeCompile=shader=>{
  shader.uniforms.bankWind=wind;
  shader.vertexShader='attribute float bankFlex; uniform float bankWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float phase=dot(position.xz,vec2(.83,.38))-bankWind*2.45;
   float gust=sin(phase+.48*sin(dot(position.xz,vec2(.21,-.36))-bankWind*.86));
   float ripple=sin(phase*1.73+position.z*.71-bankWind*.65);
   transformed.xz+=vec2(.92,.39)*(.025+.085*gust+.018*ripple)*bankFlex;
  `);
 };
 const meshes:T.Mesh[]=[];
 for(const [key,indices] of buckets){
  const remap=new Map<number,number>(),ids:number[]=[],local=indices.map(id=>{let n=remap.get(id);if(n===undefined){n=ids.length;ids.push(id);remap.set(id,n)}return n});
  const chunk=new T.BufferGeometry();
  for(const name of ['position','color','normal','bankFlex']){
   const attr=g.getAttribute(name);if(!attr)continue;
   const a=new Float32Array(ids.length*attr.itemSize);for(let i=0;i<ids.length;i++)for(let j=0;j<attr.itemSize;j++)a[i*attr.itemSize+j]=attr.array[ids[i]*attr.itemSize+j];
   chunk.setAttribute(name,new T.BufferAttribute(a,attr.itemSize));
  }
  chunk.setIndex(local);chunk.computeBoundingSphere();if(chunk.boundingSphere)chunk.boundingSphere.radius+=.15;
  const mesh=new T.Mesh(chunk,material);mesh.name='Trailing turf, ferns and rushes '+key;mesh.userData.bankVegetationChunk=true;meshes.push(mesh);
 }
 return {meshes,update(time:number){wind.value=time}};
}
