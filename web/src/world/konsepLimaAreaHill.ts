import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import {FALLS_TOP,FALLS_BOTTOM,LAKE,LAKE_Y,ROUTES,coast,lakeRadius,pathDistance,riverWidth,riverX,terrainHeight,waterY} from './konsepLimaAreaLayout.ts';

const noise=(seed:number)=>T.MathUtils.euclideanModulo(Math.sin(seed*63.51+9.265)*41772.2,1);
const path=ROUTES[6];
// Positions double as foam anchors. Heights follow the waterline so the wakes
// stay in contact where the upstream face of each stone breaks the current.
export const plungeStones=[
 [riverX(-13.4)-1.27,-13.4,.78],[riverX(-12.9)+1.30,-12.9,.96],
 [riverX(-10.6)+1.65,-10.6,.60],[riverX(-8.4)-1.66,-8.4,.64]
] as const;

export function dressHill(scene:T.Scene,stoneTile:T.Texture,surfaces:T.Mesh[]){
 const stone=batch(scene),grass=batch(scene,false);
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([-.045,0,0,.047,0,0,-.036,.16,-.055,.042,.17,-.063,.082,.34,-.20],3));
 blade.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,.50,1,.55,.72,1],2));
 blade.setIndex([0,1,2,2,1,3,2,3,4]);
 blade.computeVertexNormals();
 const plantColors=['#6f8e42','#819a49','#95ab58','#789447','#597c3e'];
 for(let i=0;i<1950;i++){
  const x=-10+noise(i+810)*58,z=-41+noise(i+3051)*42,y=terrainHeight(x,z);
  if(y<2.5||lakeRadius(x,z)<.995||coast(x,z)>.952||pathDistance(x,z,path.points)<path.half+.42||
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
   if(gy<y-.13||gy>y+.20||lakeRadius(px,pz)<1.015||pathDistance(px,pz,path.points)<path.half+.26||
      (pz>=-23&&Math.abs(px-riverX(pz))<riverWidth(pz)+.52))continue;
   grass.add(blade,px,gy-.075,pz,size,size*(.61+.73*noise(i*13+j)),size,turn,plantColors[(i+j)%plantColors.length]);
  }
 }
 // Place readable silhouettes on the actual rendered bank, not just the
 // analytic terrain (which can be buried by the sculpted spillway mesh).
 const rays=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,64);
 const crest=(x:number,z:number,level:number,angle:number,seed:number)=>{
  if(ROUTES.some(r=>pathDistance(x,z,r.points)<r.half+.55))return false;
  rays.ray.origin.set(x,30,z);
  const land=rays.intersectObjects(surfaces,false)[0];
  if(!land||land.point.y<level+.13||(land.face?.normal.y??0)<.52)return false;
  const n=land.face!.normal;
  for(let j=0;j<8;j++){
   const t=angle+j*2.399,r=.24*noise(seed*23+j+21),dx=r*Math.cos(t),dz=r*Math.sin(t);
   const y=land.point.y-(n.x*dx+n.z*dz)/n.y-.038;
   const h=1.30+.85*noise(seed*13+j+90),w=1.22+.40*noise(seed*41+j+59);
   grass.add(blade,x+dx,y,z+dz,w,h,w,t,plantColors[(seed+j)%plantColors.length]);
  }
  return true;
 };
 // Keep open stretches of rock between clumps on both sides.
 for(const [k,side] of [-1,1].entries())for(let i=0;i<28;i++){
  const z=-22.3+i*.77+(noise(i+347+k*31)-.5)*.32;
  if(noise(i+88+k*67)<.22)continue;
  const w=riverWidth(z),x=riverX(z),y=waterY(z);
  for(const extra of [.50,1.15,1.80,2.45]){
   const bx=x+side*(w+extra+.12*noise(i+829));
   if(crest(bx,z,y,side*Math.PI*.5,i+k*28))break;
  }
 }
 for(let i=0;i<57;i++){
  const a=i*Math.PI*2/57;
  if(noise(i+8432)<.31)continue;
  const dz=Math.sin(a)*8.6,dx=Math.cos(a)*11.8-.32*dz;
  let lo=.85,hi=1.24;
  for(let j=0;j<12;j++){
   const q=(lo+hi)*.5;
   if(lakeRadius(LAKE[0]+dx*q,LAKE[1]+dz*q)<1.045)lo=q;else hi=q;
  }
  for(const q of [hi,hi+.035]){
   const x=LAKE[0]+dx*q,z=LAKE[1]+dz*q;
   if(z>-25&&Math.abs(x-riverX(z))<riverWidth(z)+1.45)break;
   if(crest(x,z,LAKE_Y,a,80+i))break;
  }
 }
 grass.flush('Rumpun melengkung di undakan dan bibir air');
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

// Two eroded lips tie the spillway to the shelf where the old terrain is
// below the headwater level. The outside vertices terminate inside the slope.
export function addSpillwayBanks(scene:T.Scene,ground:T.Material){
 const positions:number[]=[],indices:number[]=[];
 for(const side of [-1,1]){
  const base=positions.length/3,steps=42;
  for(let i=0;i<=steps;i++){
   const z=-23+10*i/steps,cx=riverX(z),w=riverWidth(z);
   const capture=T.MathUtils.smoothstep(z,-23,-20.2)*(1.-T.MathUtils.smoothstep(z,FALLS_BOTTOM,-13));
   const stream=waterY(z),jag=.14*Math.sin(z*1.73+side)+.08*Math.sin(z*3.8-side);
   const shoulder=.48+.30*Math.sin(z*.74+side);
   const sections=[[w-.32+jag,-.52],[w+.10+jag,.40],[w+shoulder+.28,.62],[w+1.46,.30],[w+2.46,-.4]];
   for(const [j,[d,rise]] of sections.entries()){
    const x=cx+side*d,land=terrainHeight(x,z);
    const y=j===4?land-.28:T.MathUtils.lerp(land-.32,Math.max(land-.12,stream+rise),capture);
    positions.push(x,y,z);
   }
   if(!i)continue;
   for(let j=0;j<4;j++){
    const a=base+(i-1)*5+j,b=a+1,c=a+5,d=c+1;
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
  if(slope<1.05||terrainHeight(x,z)<3.7||coast(x,z)>.91||lakeRadius(x,z)<1.08||
     (z>-25&&Math.abs(x-riverX(z))<riverWidth(z)+length+1.5)||pathDistance(x,z,path.points)<path.half+length+1)continue;
  const dx=-gx/slope,dz=-gz/slope,base=positions.length/3;
  for(let j=0;j<5;j++){
   const along=(j-2)*length*.5,px=x-dz*along,pz=z+dx*along;
   const tip=j===0||j===4,depth=tip?.1:.68+.32*noise(i*5+j);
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
 const mesh=new T.Mesh(geo,ground);mesh.name='Bahu batu ambang telaga';mesh.receiveShadow=true;scene.add(mesh);return mesh;
}

// Use the existing ground triangles as the rock mass, making short, eroded
// bedding planes on steep faces. The small offsets taper to zero on the path.
export function terraceFaceOffset(x:number,y:number,z:number,slope:number){
 if(y<2.5||z>2||x< -12||lakeRadius(x,z)<1.045||coast(x,z)>.95||slope<.52)return 0;
 if(z>FALLS_TOP-6&&Math.abs(x-riverX(z))<riverWidth(z)+2.6)return 0;
 const clear=T.MathUtils.smoothstep(pathDistance(x,z,path.points),path.half+.5,path.half+1.8);
 const bedding=y*.54+x*.052+.14*Math.sin(z*.52)+.18*Math.sin(x*.39+z*.23);
 const part=bedding-Math.floor(bedding),fold=.5+.5*Math.sin(x*.54+z*.81);
 return clear*T.MathUtils.smoothstep(slope,.52,1.25)*(.19+.26*fold)*(1.-T.MathUtils.smoothstep(part,.12,.60));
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
