import * as T from 'three';
import {LAKE,LAKE_Y,rimDistance,lakeRadius,riverX,riverWidth,terrainHeight} from './konsepLimaAreaLayout.ts';

const noise=(i:number)=>T.MathUtils.euclideanModulo(Math.sin(51.73*i+3.2)*39263.81,1);
const tau=2*Math.PI;
// Leave a broad channel for the current at the outlet.
const coves=[[7,-29,15],[10,-33,9],[16,-34.3,8],[22.6,-31,11],
 [23,-26.8,17],[8,-23.8,14],[10,-21.2,7],[19,-24.3,6]] as const;

function clearWater(x:number,z:number,r:number){
 for(let j=0;j<16;j++){
  const a=tau*j/16,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
  if(terrainHeight(px,pz)>LAKE_Y-.13||lakeRadius(px,pz)>.91)return false;
 }
 return true;
}

export function lilySites(){
 const pads:{x:number;z:number;r:number;flower:boolean}[]=[];
 for(const [i,[cx,cz,count]] of coves.entries()){
  let placed=0;
  for(let j=0;j<count*4&&placed<count;j++){
   const k=i*100+j,a=j*2.4+i,d=.28*Math.sqrt(j);
   const x=cx+Math.cos(a)*d*1.24,z=cz+Math.sin(a)*d;
   const r=j===0 ? .38 : .125+.23*noise(k);
   if(lakeRadius(x,z)>.88||terrainHeight(x,z)>LAKE_Y-.25||
      (z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+1.1+r)||
      pads.some(p=>Math.hypot(p.x-x,p.z-z)<1.03*(r+p.r))||!clearWater(x,z,r*1.08))continue;
   pads.push({x,z,r,flower:placed===0||(placed===6&&r>.24)});
   placed++;
  }
 }
 return pads;
}

// One batch of notched, cupped leaves and two whorls of tapered petals.
export function pondPlants(){
 const positions:number[]=[],colors:number[]=[],indices:number[]=[];
 const color=new T.Color();
 function vertex(x:number,y:number,z:number,tint:string,light=1){
  positions.push(x,LAKE_Y+y,z);
  color.set(tint).multiplyScalar(light);colors.push(color.r,color.g,color.b);
  return positions.length/3-1;
 }
 lilySites().forEach(({x,z,r,flower},i)=>{
  const top=.027+.012*noise(i+31),turn=i*2.39;
  const pigment=['#709e32','#558736','#92ae3a','#629435','#9dbd43'][i%5];
  const center=vertex(x,top,z,pigment,.56);
  for(let j=0;j<=24;j++){
   const a=turn+j*(tau-.38)/24,d=r*(1+.043*Math.cos(5*a));
   const edge=vertex(x+d*Math.cos(a),top+.02+.012*Math.sin(3*a),z+d*.91*Math.sin(a),
    pigment,j%3===0?1.27:.92+.18*Math.cos(a));
   if(j)indices.push(center,edge,edge-1);
  }
  if(!flower)return;
  const pollen=vertex(x,top+r*.43,z,'#ffca32');
  for(let j=0;j<15;j++){
   const a=j<9?tau*j/9:tau*(j-9)/6+.24,dx=Math.cos(a),dz=Math.sin(a);
   const l=r*(j<9 ? .77 : .46),w=l*.33;
   const base=vertex(x,top+.012,z,'#f69864');
   vertex(x+l*.51*dx-w*dz,top+l*.32,z+l*.51*dz+w*dx,'#f873ac');
   vertex(x+l*.51*dx+w*dz,top+l*.32,z+l*.51*dz-w*dx,'#ffa4c9');
   vertex(x+l*dx,top+r*(j<9 ? .48 : .8),z+l*dz,'#fff7ed',1.43);
   vertex(x+l*.58*dx,top+l*.24,z+l*.58*dz,'#ffe8f1');
   indices.push(base,base+1,base+4,base,base+4,base+2,base+1,base+3,base+4,base+2,base+4,base+3);
   if(j<9){
    const tip=vertex(x+r*.17*dx,top+r*.39,z+r*.17*dz,'#ffce27',1.4);
    if(j)indices.push(pollen,tip,base-1);
    if(j===8)indices.push(pollen,pollen+6,tip);
   }
  }
 });
 // Root reed fans just below the actual waterline, avoiding the outlet.
 for(const a of [.08,.47,.79,2.39,2.87,3.26,3.39,3.86,4.43,5.08,5.73]){
  const dx=11.8*Math.cos(a),dz=8.6*Math.sin(a);
  let lo=.4,hi=1.5;
  for(let i=0;i<12;i++){
   const m=(lo+hi)/2;
   if(terrainHeight(LAKE[0]+m*dx,LAKE[1]+m*dz)<LAKE_Y-.19)lo=m;else hi=m;
  }
  for(let j=0;j<52;j++){
   const k=411*a+j,angle=j*2.4,d=.64*Math.sqrt(noise(k));
   const x=LAKE[0]+lo*dx+d*Math.cos(angle),z=LAKE[1]+lo*dz+d*Math.sin(angle);
   const y=terrainHeight(x,z)-LAKE_Y;
   if(y<-.62||y>.09||rimDistance(x,z)>-1.36||(z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+1.4))continue;
   const h=.41+.55*noise(k+311)-.36*d,u=Math.cos(angle),v=Math.sin(angle);
   const b=vertex(x-.045*v,y-.08,z+.045*u,'#366b28');
   vertex(x+.045*v,y-.08,z-.045*u,'#387634');
   vertex(x+.08*u-.038*v,h*.56,z+.08*v+.038*u,'#57922e');
   vertex(x+.08*u+.038*v,h*.56,z+.08*v-.038*u,'#689d35');
   vertex(x+.29*u,h,z+.29*v,'#bbce54');
   indices.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83}));
 mesh.name='Teratai telaga';mesh.receiveShadow=true;
 return mesh;
}
