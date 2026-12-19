import * as T from 'three';
import {coast,riverWidth,riverX,spurWeight,terrainHeight} from './konsepLimaAreaLayout.ts';

const smooth=T.MathUtils.smoothstep;
function turfWeight(x:number,z:number){
 const west=spurWeight(x,z);
 const main=smooth(x,-7.5,-5)*smooth(-z,9.4,11);
 const east=smooth(x,20.3,22)*smooth(-z,-7,-4);
 const foot=smooth(x,-7.5,-4)*smooth(-x,-18,-15)*smooth(-z,3.45,5);
 const weight=Math.max(west,main,east,foot);
 return weight*(1-smooth(coast(x,z),.88,.95));
}

// A separate chart preserves the existing cliff UVs. One UV unit is a metre
// on the horizontal plane, shared by the trail and turf across all terraces.
export function mapTurfUV(g:T.BufferGeometry){
 const p=g.getAttribute('position'),uv=new Float32Array(3*p.count);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i);
  uv[3*i]=x;uv[3*i+1]=z;uv[3*i+2]=turfWeight(x,z);
 }
 g.setAttribute('turfChart',new T.BufferAttribute(uv,3));
}

type Lip={point:T.Vector3;out:T.Vector3;links:Lip[]};

// Trace the transition from shelf to wall through the final terrain triangles.
// Adjacent triangles share a single crossing, including at changes in grid size.
export function turfLip(g:T.BufferGeometry){
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('turfChart');
 const idx=g.getIndex()!,cut=.87,edges=new Map<number,Lip>();
 function crossing(a:number,b:number){
  const key=Math.min(a,b)*p.count+Math.max(a,b);
  let lip=edges.get(key);
  if(!lip){
   const t=(cut-n.getY(a))/(n.getY(b)-n.getY(a));
   const point=new T.Vector3().fromBufferAttribute(p,a).lerp(new T.Vector3().fromBufferAttribute(p,b),t);
   const out=new T.Vector3().fromBufferAttribute(n,a).lerp(new T.Vector3().fromBufferAttribute(n,b),t);
   out.y=0;out.normalize();
   lip={point,out,links:[]};edges.set(key,lip);
  }
  return lip;
 }
 for(let i=0;i<idx.count;i+=3){
  const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
  if(uv.getZ(a)<.4||uv.getZ(b)<.4||uv.getZ(c)<.4)continue;
  const A=n.getY(a)>cut,B=n.getY(b)>cut,C=n.getY(c)>cut;
  if(A===B&&B===C)continue;
  const l=A!==B?crossing(a,b):crossing(a,c),r=B!==C?crossing(b,c):crossing(a,c);
  const {point:{x,y,z},out}=l;
  if(y<2.2||(z> -25&&Math.abs(x-riverX(z))<riverWidth(z)+.35))continue;
  // Exclude toes and shallow banks. The ground must drop away downhill.
  if(y-terrainHeight(x+out.x*.48,z+out.z*.48)<.31)continue;
  l.links.push(r);r.links.push(l);
 }
 const positions:number[]=[],tex:number[]=[],indices:number[]=[],colors:number[]=[];
 const visited=new Set<Lip>();
 function trace(start:Lip){
  let node:Lip|undefined=start,dist=0;
  const chain:Lip[]=[];
  while(node&&!visited.has(node)){
   chain.push(node);visited.add(node);
   node=node.links.find(v=>!visited.has(v));
  }
  if(chain.length>2&&chain.at(-1)!.links.includes(start))chain.push(start);
  if(chain.length<2)return;
  const root=new T.Vector3(),previous=new T.Vector3();
  for(let i=0;i<chain.length;i++){
   const {point:{x,y,z},out}=chain[i],k=positions.length/3;
   root.copy(chain[i].point).addScaledVector(out,-.095);
   if(i)dist+=root.distanceTo(previous);
   previous.copy(root);
   const drop=.46+.056*Math.sin(3*x+z)+.035*Math.sin(7*z-x);
   // The root enters the soil. The fold brings the cutout in front of the rock.
   for(const [d,h,v] of [[-.095,-.022,1],[.073,.044,.9],[.365,-drop,.22]]){
    positions.push(x+d*out.x,y+h,z+d*out.z);
    tex.push(dist/4.25,v);
    const shade=.28+.72*v;
    colors.push(shade,shade,shade);
   }
   if(i)for(const j of [k,k+1])indices.push(j-3,j,j+1,j-3,j+1,j-2);
  }
 }
 for(const v of edges.values())if(v.links.length===1&&!visited.has(v))trace(v);
 for(const v of edges.values())if(v.links.length&&!visited.has(v))trace(v);
 const lip=new T.BufferGeometry();
 lip.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 lip.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
 lip.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 lip.setIndex(indices);
 return lip;
}
