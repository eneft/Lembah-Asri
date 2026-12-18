import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import {makeIslandSurfaceMaterial,type IslandGroundTiles} from './duplicateIslandSurfaceArt.ts';
import {FALLS_TOP,FALLS_BOTTOM,LAKE,LAKE_Y,LAKE_RIM_ROUTES,ROUTES,coast,lakeRadius,pathDistance,riverWidth,riverX,terrainHeight,waterY} from './konsepLimaAreaLayout.ts';

const noise=(seed:number)=>T.MathUtils.euclideanModulo(Math.sin(seed*63.51+9.265)*41772.2,1);
const path=ROUTES[6];
export const hillTurfPigment=`
 float hill=smoothstep(1.8,4.9,islandWorld.y)*smoothstep(-15.,-7.,xz.x)*(1.-smoothstep(-1.,4.,xz.y));
 float grassPatch=(islandPatch-.5)*.40+.047*sin(xz.x*.81+sin(xz.y*.64))*cos(xz.y*.67);
 grassColor*=1.+hill*grassPatch*vec3(1.40,.99,.60);
`;
// Positions double as foam anchors. Heights follow the waterline so the wakes
// stay in contact where the upstream face of each stone breaks the current.
export const plungeStones=[
 [riverX(-13.4)-1.27,-13.4,.78],[riverX(-12.9)+1.30,-12.9,.96],
 [riverX(-10.6)+1.65,-10.6,.60],[riverX(-8.4)-1.66,-8.4,.64]
] as const;

export function dressHill(scene:T.Scene,stoneTile:T.Texture,surface:T.Mesh<T.PlaneGeometry>,tiles:IslandGroundTiles){
 const stone=batch(scene),grass=batch(scene,false);
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([-.045,0,0,.047,0,0,-.036,.16,-.055,.042,.17,-.063,.082,.34,-.20],3));
 blade.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,.50,1,.55,.72,1],2));
 blade.setIndex([0,1,2,2,1,3,2,3,4]);
 blade.computeVertexNormals();
 const plantColors=['#6f8e42','#819a49','#95ab58','#789447','#597c3e'];
 for(let i=0;i<1950;i++){
  const x=-10+noise(i+810)*58,z=-41+noise(i+3051)*42,y=terrainHeight(x,z);
  if(y<2.5||lakeRadius(x,z)<.995||coast(x,z)>.952||ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+.42)||
     (z>=-23&&Math.abs(x-riverX(z))<riverWidth(z)+.68))continue;
  const slope=Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
  const ledge=y-Math.min(terrainHeight(x+.93,z),terrainHeight(x-.93,z),terrainHeight(x,z+.93),terrainHeight(x,z-.93));
  const rim=ledge>.65&&slope<.82;
  const patch=.58+.17*Math.sin(x*.49+z*.22)+.13*Math.cos(z*.91-x*.45)+(rim?.17:0);
  if(slope>.82||noise(i+912)>patch)continue;
  const count=rim?8:5,size=(.64+.64*noise(i+46))*(rim?1.35:1);
  for(let j=0;j<count;j++){
   const turn=j*2.4+i*.9,r=.3*size*noise(i*17+j+4),px=x+r*Math.cos(turn),pz=z+r*Math.sin(turn);
   const gy=terrainHeight(px,pz);
   if(gy<y-.13||gy>y+.20||lakeRadius(px,pz)<1.015||ROUTES.some(r=>pathDistance(px,pz,r.points)<r.half+.26)||
      (pz>=-23&&Math.abs(px-riverX(pz))<riverWidth(pz)+.52))continue;
   grass.add(blade,px,gy-.075,pz,size,size*(.61+.73*noise(i*13+j)),size,turn,plantColors[(i+j)%plantColors.length]);
  }
 }
 grass.flush('Rumpun melengkung di undakan');
 addCliffGrass(scene,surface,tiles);
 blade.dispose();
 // Irregular groups follow the submerged basin contour; leave open stretches
 // of shore between groups and keep the outlet and uphill path clear.
 for(let i=0;i<78;i++){
  const a=i*2*Math.PI/78+(noise(i+41)-.5)*.045,dx=Math.cos(a)*11.8,dz=Math.sin(a)*8.6;
  if(Math.sin(3*a+.5)+.65*Math.cos(7*a)<-.55)continue;
  let low=.45,high=1.6;
  for(let k=0;k<12;k++){const m=(low+high)/2;
   if(terrainHeight(LAKE[0]+dx*m,LAKE[1]+dz*m)<LAKE_Y)low=m;else high=m;
  }
  const t=low+(noise(i+736)-.34)*.055,x=LAKE[0]+dx*t,z=LAKE[1]+dz*t;
  if((z>-24&&Math.abs(x-riverX(z))<riverWidth(z)+.65)||pathDistance(x,z,path.points)<path.half+.8)continue;
  const w=.45+noise(i+674)*1.17;
  stone.add(roundedIslandStone(i,true),x,terrainHeight(x,z)+w*.03,z,w,w*.62,w*.78,a+.46,'#998971');
 }
 for(const [i,[x,z,w]] of plungeStones.entries()){
  stone.add(roundedIslandStone(i),x,waterY(z)-.06,z,w*1.42,w,w*1.27,i*2.44,'#817e6e');
 }
 const rock=stone.flush('Batu tepian dan kolam jatuh');
 if(rock)applyIslandRockArt(rock.material as T.MeshStandardMaterial,stoneTile,true,true);
}

// Follow the top edge of open rock faces with a low, overhanging turf fringe.
function addCliffGrass(scene:T.Scene,surface:T.Mesh<T.PlaneGeometry>,tiles:IslandGroundTiles){
 const magnitude=(x:number,z:number)=>Math.hypot(terrainHeight(x+.46,z)-terrainHeight(x-.46,z),
  terrainHeight(x,z+.46)-terrainHeight(x,z-.46))/.92;
 const step=.52,width=111,depth=77,ox=-15,oz=-39,cut=.87;
 const field=Array.from({length:depth},(_,j)=>Array.from({length:width},(_,i)=>magnitude(ox+i*step,oz+j*step)));
 const {width:gw,height:gh,widthSegments:nx,heightSegments:nz}=surface.geometry.parameters;
 const ground=surface.geometry,points=ground.getAttribute('position'),index=ground.index!;
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
 const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),hit=new T.Vector3(),n=new T.Vector3();
 const tri=new T.Triangle(A,B,C),pos:number[]=[],roots:number[]=[];
 const grounded=(x:number,z:number)=>{
  ray.origin.set(x,33,z);
  const u=Math.floor((x/gw+.5)*nx),v=Math.floor((z/gh+.5)*nz);
  let y=-Infinity;
  // Rock faces displace vertices by less than a cell. Only test nearby faces.
  for(let j=Math.max(0,v-2);j<=Math.min(nz-1,v+2);j++)
   for(let i=Math.max(0,u-2);i<=Math.min(nx-1,u+2);i++)
    for(let f=0;f<6;f+=3){
     const k=(j*nx+i)*6+f;
     A.fromBufferAttribute(points,index.getX(k));B.fromBufferAttribute(points,index.getX(k+1));C.fromBufferAttribute(points,index.getX(k+2));
     if(ray.intersectTriangle(A,B,C,true,hit)&&hit.y>y){y=hit.y;tri.getNormal(n);}
    }
  return y;
 };
 const blade=(x:number,y:number,z:number,dx:number,dz:number,seed:number)=>{
  const w=.089+.047*noise(seed+12),lean=(noise(seed+45)-.43)*.27,reach=.27+.25*noise(seed+93),drop=.23+.27*noise(seed+881);
  const verts=[[-w,0,-.14],[w,0,-.14],[-w*.77,.09,.15],[w*.82,.08,.17],[lean,-drop,reach]];
  for(const i of [0,2,1,1,2,3,2,4,3]){
   const [u,h,v]=verts[i];
   pos.push(x-dz*u+dx*v,y+h,z+dx*u+dz*v);
   roots.push(x-dx*.18,y,z-dz*.18);
  }
 };
 const grid=[[0,0],[1,0],[1,1],[0,1]] as const;
 for(let j=0;j<depth-1;j++)for(let i=0;i<width-1;i++){
  const edges:number[][]=[];
  for(let k=0;k<4;k++){
   const [u,v]=grid[k],[a,b]=grid[(k+1)%4],f=field[j+v][i+u],g=field[j+b][i+a];
   if((f<cut)===(g<cut))continue;
   const t=(cut-f)/(g-f);
   edges.push([ox+(i+u+(a-u)*t)*step,oz+(j+v+(b-v)*t)*step]);
  }
  if(edges.length!==2)continue;
  const [[ax,az],[bx,bz]]=edges,x=(ax+bx)*.5,z=(az+bz)*.5,y=terrainHeight(x,z);
  if(y<4.6||lakeRadius(x,z)<1.075||coast(x,z)>.94||
   (z>=-25&&Math.abs(x-riverX(z))<riverWidth(z)+1.65)||
   ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+.55))continue;
  const gx=terrainHeight(x+.3,z)-terrainHeight(x-.3,z),gz=terrainHeight(x,z+.3)-terrainHeight(x,z-.3),len=Math.hypot(gx,gz);
  if(len<.1)continue;
  const dx=-gx/len,dz=-gz/len;
  if(y-terrainHeight(x+dx*1.08,z+dz*1.08)<1.12||
     terrainHeight(x-dx*.65,z-dz*.65)-y>.46)continue;
  const height=grounded(x,z);
  if(!Number.isFinite(height)||n.y<.46)continue;
  const run=Math.hypot(bx-ax,bz-az);
  for(let k=0,m=Math.max(1,Math.ceil(run/.15));k<m;k++){
   const f=(k+.5)/m,rx=T.MathUtils.lerp(ax,bx,f),rz=T.MathUtils.lerp(az,bz,f);
   const root=height-((rx-x)*n.x+(rz-z)*n.z)/n.y+.031;
   blade(rx,root,rz,dx,dz,(j*width+i)*5+k);
  }
 }
 if(!pos.length)return;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('turfRoot',new T.Float32BufferAttribute(roots,3));
 g.computeVertexNormals();
 // Read the exact grass pigment where each blade emerges from the plateau,
 // so the rim inherits the local turf's hue rather than a second palette.
 const turf=makeIslandSurfaceMaterial(tiles,'turf');
 turf.side=T.DoubleSide;
 const compile=turf.onBeforeCompile,key=turf.customProgramCacheKey();
 turf.onBeforeCompile=(shader,renderer)=>{
  compile.call(turf,shader,renderer);
  shader.vertexShader=shader.vertexShader
   .replace('#include <common>','#include <common>\nattribute vec3 turfRoot;')
   .replace('modelMatrix*vec4(position,1.)','modelMatrix*vec4(turfRoot,1.)');
  shader.fragmentShader=shader.fragmentShader.replace('diffuseColor.rgb=painted*.78;',tiles.spring?`
   ${hillTurfPigment}
   diffuseColor.rgb=grassColor*.78;
   ${tiles.mapBaruGrass&&tiles.matchGrassLook?'meadowFace=1.;':''}
  `:'diffuseColor.rgb=terrainPaint(xz,0.,vec3(0.,1.,0.),vec2(islandPatch,0.))*.78;');
 };
 turf.customProgramCacheKey=()=>key+'|area4-cliff-fringe-turf';
 const m=new T.Mesh(g,turf);
 m.name='Rumbai rumput pendek di bibir atas tebing';m.receiveShadow=true;scene.add(m);
}

// Two eroded lips tie the spillway to the shelf where the old terrain is
// below the headwater level. The outside vertices terminate inside the slope.
export function addSpillwayBanks(scene:T.Scene,ground:T.Material){
 const positions:number[]=[],indices:number[]=[];
 for(const side of [-1,1]){
  const base=positions.length/3,steps=50,cols=8;
  for(let i=0;i<=steps;i++){
   const z=-24+11*i/steps,cx=riverX(z),w=riverWidth(z);
   const capture=T.MathUtils.smoothstep(z,-24,-21.2)*(1.-T.MathUtils.smoothstep(z,FALLS_TOP+.18,-13));
   const stream=waterY(z);
   const shift=.09*Math.sin(z*.75+side)+.045*Math.cos(z*1.38-side);
   const spread=1+.065*Math.sin(z*.62+side);
   // Submerged toe, rounded roll-over, broad shoulder, and two points tying
   // the outer shelf into the hillside. The channel itself is not resized.
   const sections=[[-.34,-.65],[-.13,-.31],[.18,.13],[.50,.44],[1.05,.58],[1.82,.49],[2.65,.29],[3.67,-.35]];
   for(const [j,[d,rise]] of sections.entries()){
    const x=cx+side*(w+(d<0?d:d*spread)+shift),land=terrainHeight(x,z);
    const shoulder=j>=3&&j<=5?.17:j===6?.08:-.10;
    const y=j===cols-1?land-.35:T.MathUtils.lerp(land-.26,Math.max(land+shoulder,stream+rise),capture);
    const byTrail=LAKE_RIM_ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+.32);
    positions.push(x,byTrail?land-.16:y,z);
   }
   if(!i)continue;
   for(let j=0;j<cols-1;j++){
    const a=base+(i-1)*cols+j,b=a+1,c=a+cols,d=c+1;
    if(side===1)indices.push(a,c,b,b,c,d);else indices.push(a,b,c,b,d,c);
   }
  }
 }
 // Broken bedrock ledges follow the local contour. Each wedge starts and
 // ends below grade, with a weathered top and a short, steeper exposed face.
 for(let i=0;i<150;i++){
  const x=-8+noise(41+i)*51,z=-35+noise(306+i)*26;
  const gx=terrainHeight(x+.5,z)-terrainHeight(x-.5,z),gz=terrainHeight(x,z+.5)-terrainHeight(x,z-.5);
  const slope=Math.hypot(gx,gz),length=1.35+noise(i+468)*1.45;
  const byFalls=z>-26&&z< -12&&Math.abs(x-riverX(z))<riverWidth(z)+7.0;
  if(byFalls||slope<1.05||terrainHeight(x,z)<3.7||coast(x,z)>.91||lakeRadius(x,z)<1.08||
     (z>-25&&Math.abs(x-riverX(z))<riverWidth(z)+length+1.5)||ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+length+1))continue;
  const dx=-gx/slope,dz=-gz/slope,base=positions.length/3;
  for(let j=0;j<5;j++){
   const along=(j-2)*length*.5,px=x-dz*along,pz=z+dx*along;
   const tip=j===0||j===4,depth=tip?.14:.40+.20*noise(i*5+j);
   const y=terrainHeight(px,pz);
   for(const [run,rise] of [[-.3,-.32],[depth*.43,.11],[depth,.01],[depth*.96,-1.15]]){
    const xx=px+dx*run,zz=pz+dz*run;
    positions.push(xx,tip?terrainHeight(xx,zz)-.25:rise< -1?terrainHeight(xx,zz)-.25:y+rise,zz);
   }
   if(j)for(let k=0;k<3;k++){
    const a=base+(j-1)*4+k;
    indices.push(a,a+4,a+1,a+1,a+4,a+5);
   }
  }
 }
 const geo=new T.BufferGeometry(),count=positions.length/3;
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geo.setAttribute('layoutTrail',new T.BufferAttribute(new Float32Array(count).fill(2.4),1));
 geo.setAttribute('layoutBeach',new T.BufferAttribute(new Float32Array(count),1));
 geo.setIndex(indices);geo.computeVertexNormals();
 const mesh=new T.Mesh(geo,ground);mesh.name='Bahu batu ambang telaga';mesh.receiveShadow=true;scene.add(mesh);
}

// Use the existing ground triangles as the rock mass, making short, eroded
// bedding planes on steep faces. The small offsets taper to zero on the path.
export function terraceFaceOffset(x:number,y:number,z:number,slope:number){
 if(y<2.5||z>2||x< -12||lakeRadius(x,z)<1.045||coast(x,z)>.95||slope<.52)return 0;
 const waterfallEdge=T.MathUtils.smoothstep(z,-28,-24)*(1.-T.MathUtils.smoothstep(z,-13,-9))*
  (1.-T.MathUtils.smoothstep(Math.abs(x-riverX(z))-riverWidth(z),3.7,7.0));
 if(waterfallEdge>.995)return 0;
 const clear=ROUTES.reduce((a,r)=>Math.min(a,T.MathUtils.smoothstep(pathDistance(x,z,r.points),r.half+.5,r.half+1.8)),1);
 const bedding=y*.54+x*.052+.14*Math.sin(z*.52)+.18*Math.sin(x*.39+z*.23);
 const part=bedding-Math.floor(bedding),fold=.5+.5*Math.sin(x*.54+z*.81);
 return (1.-waterfallEdge)*clear*T.MathUtils.smoothstep(slope,.52,1.25)*(.19+.26*fold)*(1.-T.MathUtils.smoothstep(part,.12,.67));
}

export const lakeFlowPaint=`
vec3 lakeWater(vec2 p,float t){
 vec2 q=p*vec2(.105,.13)+vec2(t*.012,-t*.018);
 vec3 stroke=texture2D(paint,vec2(.15+.70*fract(q.x),q.y)).rgb;
 float basin=length(vec2((p.x-14.+.32*(p.y+28.))/11.8,(p.y+28.)/8.6));
 float shallow=smoothstep(.65,.97,basin+.035*sin(p.x*.83+p.y*.61));
 vec3 deep=mix(vec3(.025,.156,.17),stroke,.43);
 vec3 gravel=texture2D(bed,p*.39).rgb;
 return mix(deep,mix(vec3(.087,.265,.219),gravel*.62,.32),shallow*.82);
}`;
