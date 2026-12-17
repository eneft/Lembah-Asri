import * as T from 'three';
import {islandMeadowClear} from './duplicateIslandMeadow.ts';
import {islandMeadowPatch} from './duplicateIslandSurfaceArt.ts';
import {WORLD_ALBEDO_FILES} from './worldTerrainMaterial.ts';
export const ISLAND_HANGING_GRASS='konsep-lama-cliff-grass-rim-v2';
export const ISLAND_CLIFF_GRASS_TEXTURE='konsep-lama-rumput-bibir-albedo-map-baru-v1';
export const MAP_BARU_CLIFF_GRASS_ALBEDO=WORLD_ALBEDO_FILES.grass;
const rand=(n:number)=>{const r=Math.sin(n*42.197+13.81)*15439.83;return r-Math.floor(r);};
type Surface=(x:number,z:number)=>number;
interface Crest {x:number;y:number;z:number;dx:number;dz:number;seed:number;drop:number}
const base=new T.Color('#7e943e'),leaf=new T.Color('#94aa43'),edge=new T.Color('#597338');
const slope=(h:Surface,x:number,z:number,dx:number,dz:number)=>
 (h(x-.18*dx,z-.18*dz)-h(x+.18*dx,z+.18*dz))/.36;

/** Find the break on the uphill side of a steep face, not the foot of the slope. */
export function islandGrassCrests(h:Surface){
 const points:Crest[]=[],minSpacing=.18,stride=.28;
 const cells=new Map<string,Crest[]>();
 const key=(x:number,z:number)=>x+':'+z;
 for(let iz=0,z=-72;z<=-16;iz++,z+=stride)for(let ix=0,x=-64;x<=-8;ix++,x+=stride){
  const seed=iz*311+ix,px=x+(rand(seed+90)-.5)*.12,pz=z+(rand(seed+35)-.5)*.12,y=h(px,pz);
  if(y<1.7)continue;
  const sx=slope(h,px,pz,1,0),sz=slope(h,px,pz,0,1),g=Math.hypot(sx,sz);
  if(g<.22||g>1.5)continue;
  const dx=sx/g,dz=sz/g;
  if(slope(h,px-.40*dx,pz-.40*dz,dx,dz)>.58||slope(h,px+.48*dx,pz+.48*dz,dx,dz)<1.03)continue;
  let a=-.40,b=.48;
  for(let step=0;step<6;step++){
   const t=(a+b)*.5;
   if(slope(h,px+t*dx,pz+t*dz,dx,dz)<.63)a=t;else b=t;
  }
  const X=px+a*dx,Z=pz+a*dz,Y=h(X,Z),drop=Y-h(X+.68*dx,Z+.68*dz);
  if(drop<.61||!islandMeadowClear(X-.11*dx,Z-.11*dz)||!islandMeadowClear(X+.31*dx,Z+.31*dz))continue;
  const i=Math.floor(X/minSpacing),j=Math.floor(Z/minSpacing);
  let overlap=false;
  for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++)for(const p of cells.get(key(u,v))??[])
   if((p.x-X)**2+(p.z-Z)**2<minSpacing**2)overlap=true;
  if(overlap)continue;
  const p={x:X,y:Y,z:Z,dx,dz,seed,drop},bucket=key(i,j);
  points.push(p);
  const local=cells.get(bucket);
  if(local)local.push(p);else cells.set(bucket,[p]);
 }
 return points;
}

export function islandCliffRim(h:Surface,maxBlades=2800){
 const positions:number[]=[],colors:number[]=[],indices:number[]=[],uv:number[]=[];
 const hue=new T.Color();
 const crests=islandGrassCrests(h);
 // Along the cliffs, not along the walkable road. Keep the density in contiguous runs.
 const ranked=crests.sort((a,b)=>{
  const distance=(p:Crest)=>Math.hypot((p.x+22.4)*.9,p.z+21.4);
  return distance(a)-distance(b);
 });
 let blades=0,sites=0;
 for(const {x,z,dx,dz,seed} of ranked){
  if(blades+3>maxBlades)break;
  let used=false;
  for(let j=0;j<3;j++){
   const s=seed+953*j,along=(j-1)*.076+(rand(s+10)-.5)*.06;
   const X=x-dz*along,Z=z+dx*along,reach=.17+rand(s+74)*.14,drop=.16+rand(s+481)*.21;
   const lean=(rand(s+51)-.5)*.16,width=.058+rand(s+31)*.037;
   const rx=X-dx*.15,rz=Z-dz*.15,cx=X+dx*.018,cz=Z+dz*.018;
   const mx=X+dx*reach*.54-dz*lean*.4,mz=Z+dz*reach*.54+dx*lean*.4;
   const tx=X+dx*reach-dz*lean,tz=Z+dz*reach+dx*lean;
   if(!islandMeadowClear(rx,rz)||!islandMeadowClear(tx,tz))continue;
   const root=h(rx,rz)-.012,crest=h(cx,cz)+.046,face=h(tx,tz);
   if(crest-face<.16)continue;
   // Rest the whole root row on the actual terrain, then roll the blade over the lip.
   const mid=Math.max(h(mx,mz)+.030,crest-drop*.38);
   const tip=Math.max(face+.018,crest-drop);
   if(crest-tip<.085||mid-tip<.022)continue;
   const at=positions.length/3;
   const append=(px:number,py:number,pz:number,across:number,shade:T.Color,grounded=false)=>{
    const ax=px-dz*across,az=pz+dx*across;
    const y=grounded?h(ax,az)-.015:py;
    positions.push(ax,y,az);
    // Project in metres across the rim and unfold the downward curve into UV.
    // Each shared turf pattern continues across blades instead of repeating per blade.
    uv.push((ax+az*.21)*1.35,(az-ax*.18)*1.35+Math.max(0,crest-y)*.62);
    colors.push(shade.r,shade.g,shade.b);
   };
   const variegation=.91+.13*islandMeadowPatch(X,Z)+.10*rand(s+42);
   hue.copy(base).multiplyScalar(variegation);
   append(rx,root,rz,-width,hue,true);append(rx,root,rz,width,hue,true);
   hue.copy(leaf).multiplyScalar(variegation);
   append(cx,crest,cz,-width,hue);append(cx,crest+.012,cz,width,hue);
   hue.lerp(edge,.36);
   append(mx,mid,mz,-width*.60,hue);append(mx,mid+.011,mz,width*.55,hue);
   hue.copy(edge).multiplyScalar(variegation);
   append(tx,tip,tz,0,hue);
   indices.push(at,at+2,at+1,at+1,at+2,at+3,at+2,at+4,at+3,at+3,at+4,at+5,at+4,at+6,at+5);
   blades++;used=true;
  }
  if(used)sites++;
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 return {geometry,sites,blades};
}
export function mountIslandHangingGrass(parent:T.Scene,surface:Surface,albedo?:T.Texture){
 const {geometry,sites}=islandCliffRim(surface);
 if(!sites){geometry.dispose();return 0;}
 const mat=new T.MeshLambertMaterial({map:albedo??null,vertexColors:true,side:T.DoubleSide,toneMapped:false});
 if(albedo){
  // Keep the exact green of the source tile; use the blade's vertex values only
  // as a neutral shadow gradient so they do not replace the new albedo.
  mat.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',
    'diffuseColor.rgb *= mix(.70,1.12,smoothstep(.12,.44,vColor.g));');
  };
  mat.customProgramCacheKey=()=>ISLAND_CLIFF_GRASS_TEXTURE;
 }
 const object=new T.Mesh(geometry,mat);object.name='Renda rumput yang menyatu dengan bibir tebing';
 object.receiveShadow=true;
 parent.add(object);
 return sites;
}
