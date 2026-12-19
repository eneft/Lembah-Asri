import {mapCliffUV,paintFallStones} from './konsepLimaAreaUV.ts';
import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {roundedIslandStone} from './duplicateIslandRoundedStones.ts';
import {applyIslandRockArt} from './duplicateIslandRockArt.ts';
import {FALLS_TOP,FALLS_BOTTOM,LAKE,LAKE_Y,ROUTES,areaAt,spurWeight,rimDistance,rimPoint,coast,lakeRadius,pathDistance,riverWidth,riverX,terrainHeight,waterY} from './konsepLimaAreaLayout.ts';

const noise=(seed:number)=>T.MathUtils.euclideanModulo(Math.sin(seed*63.51+9.265)*41772.2,1);
const path=ROUTES[6];
// Positions double as foam anchors. Heights follow the waterline so the wakes
// stay in contact where the upstream face of each stone breaks the current.
export const plungeStones=[
 [riverX(-13.2)-2.48,-13.2,.95],[riverX(-12.7)+2.57,-12.7,.84],
 [riverX(-10.6)+1.65,-10.6,.60],[riverX(-8.4)-1.66,-8.4,.64]
] as const;

// Shared anchors for outcrops, shrubs and flowers. Width is in metres.
const patches=[
 [-21,-20,2.25],[-16,-21,1.1],[-12,-18.6,1.5],[-18,-24.7,1.7],
 [-5,-12,1.65],[-2,-9.9,1.75],[.6,-10.4,2.25],[4,-10.1,2.4],[9.5,-11.8,2.6],[12.6,-10.3,2.1],
 [3,-16.1,1.5],[7.9,-16.7,1.13],[11.1,-17.9,1.25],[20.5,-17.7,1.74],[24,-16.3,1.2],
 [22.8,-11.4,1.65],[26.6,-8.1,2.72],[31,-10,1.56],[34,-12,3.2],[37.5,-16,1.83],
 [24.8,-5.1,2.24],[25,-1.5,1.25],[22.8,2.4,2.6],[30.8,1,2.1],[35,-3.1,3.3],
 [42,-5.5,3.3],[46,-11.4,1.84],[41,-21,2.4],[34,-21,1.52],[29,-23,2.14],
 [-2,-26,2.32],[3,-38,1.55],[14,-40.6,1.67],[26,-37,2.1],[29,-31,1.9],
 [23.7,-12.3,2.54],[8,-9.7,1.35],[26,-1.3,1.32],[39,-11,1.67]
] as const;

function patchGround(x:number,z:number,r:number){
 if((areaAt(x,z)!==4&&spurWeight(x,z)<.45)||coast(x,z)>.93||lakeRadius(x,z)<1||
    Math.abs(rimDistance(x,z))<1.19+r||pathDistance(x,z,path.points)<path.half+r+.25||
    (z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+r+.16))return null;
 const y=terrainHeight(x,z);
 return y>1.07?y:null;
}

// Move a tree off a steep cut to the nearest suitable shelf. Reject sites
// on either walking lane, the lake, or the spillway.
export function treeShelf(cx:number,cz:number){
 const zone=spurWeight(cx,cz)>0?areaAt(cx,cz):4;
 for(let i=0;i<36;i++){
  const reach=.46*Math.sqrt(i),x=cx+reach*Math.cos(i*2.4),z=cz+reach*Math.sin(i*2.4);
  if(areaAt(x,z)!==zone||Math.abs(rimDistance(x,z))<1.84||pathDistance(x,z,path.points)<2.36||
     coast(x,z)>.94||lakeRadius(x,z)<1.10||(z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+1.6))continue;
  const y=terrainHeight(x,z);
  const heights=[terrainHeight(x+.42,z),terrainHeight(x-.42,z),terrainHeight(x,z+.42),terrainHeight(x,z-.42)];
  if(y>1.25&&Math.max(...heights)-Math.min(...heights)<.72)return [x,y-.12,z] as const;
 }
}

// The GLBs already carry the scene's cutout leaves and flower atlas.
// Instance each primitive once per patch set, retaining the original material.
export function dressRim(scene:T.Scene,shrub:T.Group,flower:T.Group,tree:T.Group){
 const bushes:T.Matrix4[]=[],blooms:T.Matrix4[]=[];
 const up=new T.Vector3(0,1,0);
 function plant(x:number,z:number,scale:number,seed:number){
  if(areaAt(x,z)!==4||Math.abs(rimDistance(x,z))<1.17+.27*scale||
     pathDistance(x,z,path.points)<path.half+.46*scale||lakeRadius(x,z)<.985||
     (z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+.92))return;
  const y=terrainHeight(x,z);
  const grade=Math.hypot(terrainHeight(x+.3,z)-terrainHeight(x-.3,z),terrainHeight(x,z+.3)-terrainHeight(x,z-.3));
  if((z> -18&&z< -12&&y>4&&y<14.98)||grade>.58||y<1.12||coast(x,z)>.92)return;
  const isFlower=noise(seed+376)<.27;
  const size=isFlower?scale*.74:scale;
  const matrix=new T.Matrix4().compose(new T.Vector3(x,y-.09*size,z),
   new T.Quaternion().setFromAxisAngle(up,seed*2.41),new T.Vector3(size,size*1.28,size));
  (isFlower?blooms:bushes).push(matrix);
 }
 for(let i=0;i<94;i++){
  const [x,z]=i<43?rimPoint(i*2.4,i%3===0?-1.93:2.15):[-4+noise(i)*43,-19+noise(i+17)*9.5];
  const spread=.82+noise(i+43)*1.47;
  for(let j=0;j<6;j++){
   const seed=i*7+j,r=noise(seed+68)*spread;
   plant(x+r*Math.cos(j*2.4),z+r*Math.sin(j*2.4),.82+noise(seed+93)*1.33,seed);
  }
 }
 // Keep the centres of the rock groups visible between plants.
 const petals=batch(scene,false),bud=new T.IcosahedronGeometry(1,0);
 patches.forEach(([cx,cz,w],i)=>{
  for(let j=0;j<8;j++){
   const seed=1193+i*17+j,angle=i*1.73+j*2.4,r=w*.46+.45+noise(seed+88)*1.65;
   const x=cx+Math.cos(angle)*r,z=cz+Math.sin(angle)*r;
   const bloom=j%3===2,size=(bloom?1.04:1.28)+noise(seed)*.74;
   const y=patchGround(x,z,size*(bloom ? .34 : .68));
   if(y===null||Math.abs(terrainHeight(x+.36,z)-terrainHeight(x-.36,z))>.57||
      Math.abs(terrainHeight(x,z+.36)-terrainHeight(x,z-.36))>.57)continue;
   if(bloom){
    const tone=['#ffd557','#fff2ab','#fa9c83','#f7c646','#f88792'][i%5];
    for(let k=0;k<9;k++){
     const t=angle+k*2.4,d=.24*size*Math.sqrt(k/9),b=size*(.047+.04*noise(k+seed));
     petals.add(bud,x+d*Math.cos(t),y+size*(.38-.013*k+.07*noise(seed+5*k)),z+d*Math.sin(t),b,b*.87,b,t,tone);
    }
   }
   (bloom?blooms:bushes).push(new T.Matrix4().compose(new T.Vector3(x,y-.083*size,z),
    new T.Quaternion().setFromAxisAngle(up,angle),new T.Vector3(size,size*(bloom?1.1:1.52),size)));
  }
 });
 petals.flush('Bunga di sela batu');
 bud.dispose();
 function scatter(model:T.Group,matrices:T.Matrix4[]){
  model.updateMatrixWorld(true);
  model.traverse(o=>{
   if(!(o instanceof T.Mesh)||!matrices.length)return;
   const bark=model===tree&&o.material.name==='UV Painted Tree Bark';
   const group=new T.InstancedMesh(o.geometry,o.material,matrices.length);
   const transform=new T.Matrix4();
   matrices.forEach((m,i)=>{
    transform.multiplyMatrices(m,o.matrixWorld);
    if(bark)transform.scale(new T.Vector3(.72,1,.72));
    group.setMatrixAt(i,transform);
    const light=noise(i+15);
    group.setColorAt(i,bark?new T.Color(.77,.69,.59):model===tree
     ?new T.Color().setRGB(.42+2.16*light,.69+.49*light,.42+.39*noise(i))
     :new T.Color().setRGB(.61+.65*noise(i),.81+.36*light,.72));
   });
   group.castShadow=group.receiveShadow=true;
   scene.add(group);
  });
 }
 const canopy:T.Matrix4[]=[];
 const groves=[[-20,-20],[-13,-19.5],[-5.2,-11.8],[1,-11.4],[5.3,-12.8],[8.1,-11.9],[11.7,-10.6],
  [25,-10.4],[30.6,-11.8],[35,-15.4],[30,-22],[.6,-18.3],[6,-17.2],[24.2,-16.8],
  [25,-5],[23.4,.9],[32,1],[36,-3.7],[44,-7],[45,-14],[39,-23],
  [31,-30],[23,-39],[13,-40],[1,-35],[-3,-28.5]];
 groves.forEach(([x,z],i)=>{
  const site=treeShelf(x,z);
  if(!site)return;
  const size=.74+.63*noise(i+183);
  canopy.push(new T.Matrix4().compose(new T.Vector3(...site),
   new T.Quaternion().setFromAxisAngle(up,i*2.39),new T.Vector3(size*1.18,size,size*1.18)));
 });
 scatter(tree,canopy);
 scatter(shrub,bushes);
 scatter(flower,blooms);
}

export function dressHill(scene:T.Scene,stoneTile:T.Texture,bed:T.Texture,andesite:T.Texture){
 const stone=batch(scene),grass=batch(scene,false);
 const blade=new T.BufferGeometry();
 blade.setAttribute('position',new T.Float32BufferAttribute([-.055,0,0,.065,0,0,.105,.38,-.045],3));
 blade.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.7,1],2));
 blade.computeVertexNormals();
 const plantColors=['#648637','#819842','#99ac50','#749440'];
 for(let i=0;i<1450;i++){
  const x=-10+noise(i+810)*58,z=-41+noise(i+3051)*42,y=terrainHeight(x,z);
  if(Math.abs(rimDistance(x,z))<1.18||y<2.5||lakeRadius(x,z)<.995||coast(x,z)>.952||pathDistance(x,z,path.points)<path.half+.42||
     (z>=-23&&Math.abs(x-riverX(z))<riverWidth(z)+.68))continue;
  const slope=Math.hypot(terrainHeight(x+.5,z)-terrainHeight(x-.5,z),terrainHeight(x,z+.5)-terrainHeight(x,z-.5));
  if(slope>1.05||noise(i+912)>.66+.21*Math.sin(x*.47+z*.22))continue;
  const count=slope>.38?9:6,size=(.65+.65*noise(i+46))*(slope>.38?1.18:1);
  for(let j=0;j<count;j++){
   const turn=j*2.4+i*.9,r=.3*size*noise(i*17+j+4),px=x+r*Math.cos(turn),pz=z+r*Math.sin(turn);
   const high=areaAt(px,pz)===4;
   if(high&&z> -17&&z< -13&&y>4&&y<14.9)continue;
   if(high&&Math.abs(terrainHeight(px,pz+.22)-terrainHeight(px,pz-.22))>.32)continue;
   grass.add(blade,px,terrainHeight(px,pz)-.05,pz,high?size*.52:size,size*(.62+.55*noise(i*13+j)),size,turn,plantColors[(i+j)%4]);
  }
 }
 // Sparse tufts on the two orchard lips. Root each blade on level ground.
 for(let i=0;i<540;i++){
  const x=-23+13*noise(i+634),z=-25+10*noise(i+755);
  const y=terrainHeight(x,z);
  if(y<4||Math.abs(terrainHeight(x,z+.75)-y)<.48)continue;
  for(let j=0;j<9;j++){
   const id=i*9+j,px=x+.46*(noise(id)-.5),pz=z+.32*(noise(id+71)-.5);
   const h=terrainHeight(px,pz);
   if(Math.abs(h-terrainHeight(px,pz+.24))>.13||Math.abs(h-terrainHeight(px+.24,pz))>.13)continue;
   grass.add(blade,px,h-.06,pz,.55,.55+.51*noise(id+297),1,id*2.4,plantColors[id%4]);
  }
 }
 // One blade geometry, rooted individually along both edges of the trail.
 for(let i=0;i<1500;i++){
  const [cx,cz]=rimPoint(2*Math.PI*i/1500,(i%2?1:-1)*(1.27+.61*noise(i+712)));
  if((cz> -25&&Math.abs(cx-riverX(cz))<3.55)||pathDistance(cx,cz,path.points)<1.3)continue;
  for(let j=0;j<6;j++){
   const id=i*6+j,x=cx+.26*(noise(id)-.5),z=cz+.25*(noise(id+834)-.5),y=terrainHeight(x,z);
   if(y<LAKE_Y+.05||Math.abs(rimDistance(x,z))<1.13)continue;
   if(Math.abs(terrainHeight(x,z+.28)-terrainHeight(x,z-.28))>.36||
      Math.abs(terrainHeight(x+.28,z)-terrainHeight(x-.28,z))>.36)continue;
   grass.add(blade,x,y-.085,z,.52,.62+.52*noise(id+525),1,6.28*noise(id+372),plantColors[i%4]);
  }
 }
 // Broken tufts around the stones taper towards the trail.
 patches.forEach(([cx,cz,w],i)=>{
  for(let j=0;j<38;j++){
   const k=i*38+j,a=k*2.4,d=.44*w+noise(k+555)*2.8;
   const x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
   const y=patchGround(x,z,.21);
   if(y===null||Math.abs(y-terrainHeight(x,z+.31))>.19||Math.abs(y-terrainHeight(x+.31,z))>.19)continue;
   for(let b=0;b<6;b++){
    const t=a+b*2.4,px=x+.12*Math.cos(t),pz=z+.12*Math.sin(t);
    grass.add(blade,px,terrainHeight(px,pz)-.045,pz,.61,.54+.66*noise(7*k+b),1,t,plantColors[(k+b)%4]);
   }
  }
 });
 grass.flush('Rumpun pendek di undakan');
 // Reuse the blade in denser, wind-leaning clumps alongside the trail.
 // Vertex colour keeps the tips sunlit on both sides of a two-sided blade.
 const clumps:T.Matrix4[]=[];
 for(let i=0;i<390;i++){
  const [cx,cz]=patches[i%patches.length],angle=i*2.4,d=1.25+2.3*noise(i+65);
  const x=cx+d*Math.cos(angle),z=cz+d*Math.sin(angle);
  if(patchGround(x,z,.58)===null)continue;
  const size=.83+.74*noise(i+932);
  for(let j=0;j<68;j++){
   const k=i*68+j,turn=k*2.4,r=.61*Math.sqrt(noise(k+812));
   const px=x+r*Math.cos(turn),pz=z+.69*r*Math.sin(turn),h=terrainHeight(px,pz);
   if(Math.abs(h-terrainHeight(px+.24,pz))>.12||Math.abs(h-terrainHeight(px,pz+.24))>.12)continue;
   const height=size*(.96+.54*noise(k)-.64*r);
   clumps.push(new T.Matrix4().makeRotationY(.38+1.62*Math.sin(k*43))
    .scale(new T.Vector3(.66,height,1)).setPosition(px,h-.052,pz));
  }
 }
 // Dense pockets of grass on the shoulders, with taller blades rooted in
 // the shallows between stones. Both use the same tuft as the hillside.
 for(let i=0;i<540;i++){
  const a=i*2*Math.PI/540;
  const inner=i%3===0;
  if(Math.sin(5*a)+.57*Math.sin(13*a)<(inner?-.8:-.32))continue;
  const [cx,cz]=rimPoint(a,inner?-1.62-.64*noise(i+206):1.58+.59*noise(i+18));
  if(cz> -25&&Math.abs(cx-riverX(cz))<riverWidth(cz)+.81)continue;
  for(let j=0;j<32;j++){
   const k=i*32+j,x=cx+.76*(noise(k)-.5),z=cz+.72*(noise(k+185)-.5);
   if(Math.abs(rimDistance(x,z))<1.26||pathDistance(x,z,path.points)<1.5)continue;
   const y=terrainHeight(x,z);
   if(y<LAKE_Y-.12||Math.abs(y-terrainHeight(x+.18,z))>.18||Math.abs(y-terrainHeight(x,z+.18))>.18)continue;
   const height=.69+.76*noise(k+37)+.24*Math.sin(8*a);
   clumps.push(new T.Matrix4().makeRotationY(.4+1.63*Math.sin(k*43))
    .scale(new T.Vector3(.65,height,1)).setPosition(x,y-.05,z));
  }
 }
 const tuft=blade.clone();
 tuft.setAttribute('color',new T.Float32BufferAttribute([.11,.29,.007,.1,.26,.006,.4,.71,.033],3));
 const tuftMesh=new T.InstancedMesh(tuft,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),clumps.length);
 clumps.forEach((m,i)=>{
  tuftMesh.setMatrixAt(i,m);
  tuftMesh.setColorAt(i,new T.Color(.38+.81*noise(i),.7+.38*noise(i+33),1));
 });
 tuftMesh.name='Rumput lereng';scene.add(tuftMesh);
 // Irregular groups follow the submerged basin contour; leave open stretches
 // of shore between groups and keep the outlet and uphill path clear.
 for(let i=0;i<107;i++){
  const a=i*2*Math.PI/107+(noise(i+41)-.5)*.045,dx=Math.cos(a)*11.8,dz=Math.sin(a)*8.6;
  if(Math.sin(3*a+.5)+.65*Math.cos(7*a)<-.55)continue;
  let low=.45,high=1.6;
  for(let k=0;k<12;k++){const m=(low+high)/2;
   if(terrainHeight(LAKE[0]+dx*m,LAKE[1]+dz*m)<LAKE_Y)low=m;else high=m;
  }
  const t=low+(noise(i+736)-.34)*.055,x=LAKE[0]+dx*t,z=LAKE[1]+dz*t;
  if(rimDistance(x,z)> -1.65||(z>-24&&Math.abs(x-riverX(z))<riverWidth(z)+.65)||pathDistance(x,z,path.points)<path.half+.8)continue;
  const w=.42+noise(i+674)*1.41;
  stone.add(roundedIslandStone(i,true),x,terrainHeight(x,z)-w*.055,z,w,w*.62,w*.78,a+.46,'#998971');
 }
 // Use the painted shoreline kit elsewhere. The cascade has its own
 // charted set, including the short outcrops just above the lip.
 const cascade=batch(scene);
 const shapes=Array.from({length:4},(_,i)=>{
  const g=roundedIslandStone(i).clone(),p=g.getAttribute('position');
  for(let k=0;k<p.count;k++){
   const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
   const ridge=Math.min(y,.41+.14*x-.09*z);
   p.setXYZ(k,x*(1-.26*y)+.19*y*Math.sin(i*3.1+1),ridge,z*(1-.19*y));
  }
  g.computeVertexNormals();
  const n=g.getAttribute('normal'),soft=roundedIslandStone(i).getAttribute('normal');
  for(let k=0;k<n.count;k++){
   const v=new T.Vector3().fromBufferAttribute(n,k).lerp(new T.Vector3().fromBufferAttribute(soft,k),.42).normalize();
   n.setXYZ(k,v.x,v.y,v.z);
  }
  return g;
 });
 // Signed offset from the river centre, Z, width, height, depth, rotation.
 const clusters=[
  [-2.46,-18.25,1.52,1.54,1.48,.3],[-3.43,-18.49,1.11,.84,.93,1.3],
  [2.4,-18.58,1.61,1.31,1.24,-.6],[3.28,-18.84,.82,.71,.83,.83],
  [-3.91,-13.51,2.77,4.5,2.28,.55],[-2.57,-13.94,2.32,3.78,1.96,-.63],
  [-4.37,-12.62,2.12,2.08,1.82,.4],[-2.14,-12.26,1.36,1.31,1.23,1.3],
  [4.22,-13.56,2.36,3.21,1.91,-.14],[2.96,-13.69,2.18,3.12,1.76,.68],
  [3.91,-12.59,1.99,2.22,1.90,.83],[3.2,-12.05,1.05,1.13,.95,1.2],
  [-1.79,-13.55,1.28,2.18,1.46,.16],[1.94,-13.27,1.13,1.64,1.21,.37],
  [-1.77,-12.79,.69,.86,.8,.75],[-1.59,-12.4,.41,.63,.5,.28],
  [1.59,-12.84,.65,.78,.71,.15],[2.18,-12.14,.54,.76,.51,.52],
  [-3.02,-11.59,1.32,1.06,1.26,.84],[2.64,-11.42,1.35,1.19,1.27,-.21],
 ];
 function setRock(i:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,color:string){
  // Sink only the underside into the sampled bed. Keep the visible size
  // independent of depth so small stones can break the foam naturally.
  const g=shapes[i%4].clone(),p=g.getAttribute('position');
  const depth=Math.max(0,y-terrainHeight(x,z)+.1-.48*h);
  if(depth>0)for(let k=0;k<p.count;k++){
   const v=p.getY(k);
   if(v<0)p.setY(k,v*(1+2.2*depth/h));
  }
  cascade.add(g,x,y,z,w,h,d,yaw,color);
  g.dispose();
 }
 // Embed the base in the downhill side of each shelf.
 patches.forEach(([cx,cz,span],i)=>{
  for(let j=0;j<5;j++){
   const k=i*13+j,angle=i*2.4+j*1.79,r=j?span*(.46+.4*noise(k)):0;
   const x=cx+r*Math.cos(angle),z=cz+r*Math.sin(angle);
   const w=span*(j===0?1:j===1 ? .62 : .19+.24*noise(k+121)),h=w*(.99+.73*noise(k+17));
   const y=patchGround(x,z,.63*w);
   if(y===null)continue;
   const low=Math.min(y,terrainHeight(x+.29*w,z),terrainHeight(x-.29*w,z),
    terrainHeight(x,z+.29*w),terrainHeight(x,z-.29*w));
   if(y-low>.62*h)continue;
   setRock(k,x,y-.06*h-.52*(y-low),z,w,h,w*.87,angle,'#c8b89f');
  }
 });
 // Water-worn stones follow the bends and leave the current clear.
 for(const [i,[side,z,span]] of [[-1,-9.6,1.8],[1,-7.7,1.7],[-1,-5.6,1.5],[1,-3.2,2.1],[1,.6,1.64],[1,3.6,1.42]].entries()){
  for(let j=0;j<5;j++){
   const k=5*i+j,bz=z+.58*j,x=riverX(bz)+side*(riverWidth(bz)-.28+noise(k)*1.08);
   if(areaAt(x,bz)===3||pathDistance(x,bz,path.points)<2.3)continue;
   const w=span*(j===0?1:.23+.44*noise(k+62));
   setRock(k,x,Math.max(terrainHeight(x,bz)-w*.14,waterY(bz)-.06),bz,w,w*1.15,w*.82,k*2.4,'#ab9e87');
  }
 }
 for(const [i,[offset,z,w,h,d,yaw]] of clusters.entries()){
  const x=riverX(z)+offset,y=terrainHeight(x,z);
  setRock(i,x,Math.max(y-.08*h,waterY(z)-.09),z,w,h,d,yaw,'#a8977a');
 }
 for(let i=0;i<9;i++){
  const z=-9.1+noise(i+54)*6.2,x=riverX(z)+riverWidth(z)+noise(i+36)*1.46;
  const y=terrainHeight(x,z),w=.39+.97*noise(i+11);
  if(y>1.88||areaAt(x,z)!==4)continue;
  stone.add(roundedIslandStone(i),x,Math.max(y-.15*w,.81),z,w,w*.85,w*.96,i*2.4,'#918574');
 }
 for(const [i,[x,z,w]] of plungeStones.entries()){
  setRock(i,x,waterY(z)-.06,z,w*1.42,w*1.14,w*1.27,i*2.44,'#817e6e');
 }
 const sprayRocks=cascade.flush('Batu bibir dan kaki air terjun');
 if(sprayRocks)paintFallStones(sprayRocks,andesite,bed);
 for(const shape of shapes)shape.dispose();
 const rock=stone.flush('Batu tepian telaga dan sungai');
 if(rock)applyIslandRockArt(rock.material as T.MeshStandardMaterial,stoneTile,true,true);
}

// Subdivide only the highland cells. Neighbours share all edge samples,
// including where the dense patch meets the original 60 cm grid.
export function highlandGrid(){
 const ground=new T.PlaneGeometry(126,103,208,172).rotateX(-Math.PI/2);
 const positions=Array.from(ground.getAttribute('position').array);
 const indices:number[]=[],samples=new Map<number,number>();
 const stride=209;
 function vertex(i:number,j:number){
  if(i%4===0&&j%4===0)return (j*stride+i)/4;
  const key=j*stride*4+i;
  const existing=samples.get(key);
  if(existing!==undefined)return existing;
  const id=positions.length/3;
  samples.set(key,id);
  positions.push(126*(i/832-.5),0,103*(j/688-.5));
  return id;
 }
 // The fall and tight eastern bend use 15 cm spacing. Keep the standard grid beyond the walls.
 // Continue the fine terrain grid down both spurs.
 const dense=(i:number,j:number)=>(i>=61&&i<100&&j>=42&&j<70)||
  (i>=91&&i<133&&j>=68&&j<81)||
  (i>=145&&i<192&&j>=48&&j<92)||(i>=96&&i<157&&j>=53&&j<69)||
  (i>=135&&i<155&&j>=23&&j<52&&Math.abs(rimDistance(126*((i+.5)/208-.5),103*((j+.5)/172-.5)))<1.8);
 for(let j=0;j<172;j++)for(let i=0;i<208;i++){
  const u=i*4,v=j*4;
  const edges=[dense(i-1,j),dense(i,j+1),dense(i+1,j),dense(i,j-1)];
  if(!dense(i,j)&&edges.some(Boolean)){
   const corners=[[u,v],[u,v+4],[u+4,v+4],[u+4,v],[u,v]];
   const center=vertex(u+2,v+2);
   edges.forEach((split,k)=>{
    const [x,z]=corners[k],[endX,endZ]=corners[k+1],step=split?1:4;
    const point=(t:number)=>vertex(x+(endX-x)*t/4,z+(endZ-z)*t/4);
    for(let t=0;t<4;t+=step)indices.push(center,point(t),point(t+step));
   });
  }else{
   const step=dense(i,j)?1:4;
   for(let a=u;a<u+4;a+=step)for(let b=v;b<v+4;b+=step){
    const tl=vertex(a,b),bl=vertex(a,b+step),br=vertex(a+step,b+step),tr=vertex(a+step,b);
    indices.push(tl,bl,tr,bl,br,tr);
   }
  }
 }
 ground.setIndex(indices);
 ground.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 ground.deleteAttribute('uv');
 ground.deleteAttribute('normal');
 return ground;
}

export function addOuterLedges(scene:T.Scene,ground:T.Material){
 const positions:number[]=[],indices:number[]=[];
 // Broken bedrock ledges follow the local contour. Each wedge starts and
 // ends below grade, with a weathered top and a short, steeper exposed face.
 for(let i=0;i<150;i++){
  const x=-8+noise(41+i)*51,z=-35+noise(306+i)*26;
  const gx=terrainHeight(x+.5,z)-terrainHeight(x-.5,z),gz=terrainHeight(x,z+.5)-terrainHeight(x,z-.5);
  const slope=Math.hypot(gx,gz),length=1.35+noise(i+468)*1.45;
  if(spurWeight(x,z)>0||(x> -7.5&&x<17&&z> -10.8)||areaAt(x,z)===4||slope<1.05||terrainHeight(x,z)<3.7||coast(x,z)>.91||lakeRadius(x,z)<1.08||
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
 geo.setAttribute('layoutJoint',new T.BufferAttribute(new Float32Array(count),1));
 geo.setAttribute('layoutTrail',new T.BufferAttribute(new Float32Array(count).fill(2.4),1));
 geo.setAttribute('layoutBeach',new T.BufferAttribute(new Float32Array(count),1));
 geo.setIndex(indices);geo.computeVertexNormals();mapCliffUV(geo);
 const mesh=new T.Mesh(geo,ground);mesh.name='Batu di luar perbukitan';mesh.receiveShadow=true;scene.add(mesh);
}

// Use the existing ground triangles as the rock mass, making short, eroded
// bedding planes on steep faces. The small offsets taper to zero on the path.
export function terraceFaceOffset(x:number,y:number,z:number,slope:number){
 if(spurWeight(x,z)>0||(x> -7.5&&x<17&&z> -10.8&&z< -3.45)||areaAt(x,z)===4||y<2.5||z>2||x< -12||lakeRadius(x,z)<1.045||coast(x,z)>.95||slope<.52)return 0;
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
 vec3 deep=mix(vec3(.017,.31,.34),stroke,.30);
 vec3 gravel=texture2D(bed,p*.39).rgb;
 vec3 base=mix(deep,mix(vec3(.094,.49,.398),gravel*.65,.22),shallow*.82);
 float ripple=sin(p.y*8.+1.6*sin(p.x*1.9+t)-t*1.32)+.54*sin(p.y*13.-p.x*2.-t);
 float glint=smoothstep(1.32,1.54,ripple)*smoothstep(.15,.54,stroke.g);
 vec3 still=mix(base*vec3(.91,1.06,1.02),vec3(.64,.89,.8),glint*.64);
 // Upstream extension of the first river row, widening into the lake.
 float lane=(p.x-${riverX(-25).toFixed(4)}-.17*(p.y+25.))/(2.5+.26*max(0.,-25.-p.y));
 float entry=smoothstep(-32.,-24.,p.y)*(1.-smoothstep(-24.,-21.5,p.y));
 return mix(still,vec3(.74,.96,.96),.43*entry*runningCrests(lane,(p.y+25.)/1.55,t));
}`;
