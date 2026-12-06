import * as T from 'three';
import {PLAN,RIVER,riverAt,planHeight,smooth} from './masterplanLayout.ts';

export const BANK_NAME='Sculpted stream banks';
type P=[number,number,number];
function surface(name:string){
 const xyz:number[]=[],rgb:number[]=[],ix:number[]=[];
 function vertex(p:P,hex:number,light=1){
  const c=new T.Color(hex).multiplyScalar(light);
  rgb.push(c.r,c.g,c.b);xyz.push(...p);return xyz.length/3-1;
 }
 function quad(a:number,b:number,c:number,d:number){ix.push(a,b,c,a,c,d)}
 function build(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(ix);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  m.name=name;return m;
 }
 return {vertex,quad,ix,build};
}

export function createBanks(){
 const soil=surface(BANK_NAME),plants=surface('Trailing turf, ferns and rushes');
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
    const shore=.09+.17*Math.sin(s*.94)+.06*Math.sin(s*3.1);
    const lip=.83+.10*Math.sin(s*1.7)-.21*bluff;
    const back=point(1.48,0),land=planHeight(back[0],back[2]);
    const w=r.water,top=Math.max(w+.29+bluff*.46,land+.025)+.035*Math.sin(s*4);
    const toe=w+.10+.05*Math.sin(s*2.1),foot=lip+.11*bluff;
    const rim=toe+(top-toe)*(.34+.51*bluff);
    const profile:[number,number,number][]=[
     [shore-.31,w-.15,0x706353],[shore,w,0x927350],
     [shore+.15,w+.052,0xc49a66],[foot-.07,toe,0xb68854],
     [foot,toe+.025,0x795031],[foot+.025,(rim+toe)/2,0xa87041],
     [lip+.09,rim-.045,0x644329],[lip,rim,0x52652a],
     [lip+.035,rim+.055,0x91b642],[1.14,top,0x91b952],
     [1.51,land-.085,0x83ad52]];
    const row=profile.map(([d,h,c],k)=>soil.vertex(point(d,h-(1-clear)*(Math.abs(land-w)+1.2)),c,.92+.11*Math.sin(s*2+k*.47)+rand()*.12));
    if(last.length)for(let k=1;k<row.length;k++)soil.quad(last[k-1],last[k],row[k],row[k-1]);
    last=row;
    if(clear<1)continue;
    for(let k=0;k<(rand()<.45?2:1);k++){
     const f=rand(),d=shore+.15+f*(foot-.07-shore-.15);
     const h=w+.052+f*(toe-w-.052),size=.024+.12*Math.pow(rand(),4);
     obj.position.fromArray(point(d,h,rand()*.13-.065));
     obj.scale.set(size,size*(.35+.42*rand()),size*(.55+.42*rand()));
     obj.rotation.set(rand()*.35,rand()*6.28,0);obj.updateMatrix();
     gravel.push(obj.matrix.clone());colors.push(new T.Color([0x857767,0xab9174,0x756e60,0xc3ad8b,0x716655][Math.floor(rand()*5)]));
    }
    // Curved blades arch over the shaded undercut. Taller fans grow in pockets.
    function fan(d:number,h:number,hanging:boolean){
     const blades=hanging?7:13;
     for(let k=0;k<blades;k++){
      const length=hanging?.11+.17*rand():.32+.56*rand(),spread=rand()-.5;
      const reach=hanging?-.08-rand()*.16:spread*.63;
      const u=(rand()-.5)*(hanging?.15:.63),width=hanging?.024:.043;
      const shade=.75+.35*rand();
      const v=(q:number,y:number,b:number,c:number)=>plants.vertex(point(d+reach*q,h+y,u*q+b),c,shade);
      const l=v(0,0,-width,0x4e742b),rr=v(0,0,width,0x5d842d);
      const mid=hanging?.06:length*.68;
      const ml=v(.52,mid,-width,0x8eb333),mr=v(.52,mid,width,0xaac53e);
      plants.quad(l,rr,mr,ml);
      plants.ix.push(ml,mr,v(1,hanging?-length:length,0,0xc1d653));
      if(!hanging&&k%2===0)for(let m=1;m<=5;m++){
       const q=m*.14,size=.085*(1-q*.8);
       for(const sign of [-1,1])plants.ix.push(v(q,length*q,0,0x567b2e),v(q+.13,length*(q+.13),0,0x86ad41),v(q+.08,length*(q+.13),sign*size,0xb6ce52));
      }
     }
    }
    if(bluff>.17||rand()<.55)fan(lip+.035,rim+.047,true);
    if(rand()<.105)fan(foot-.09,toe-.025,false);
   }
   distance+=len;
  }
 }
 const bank=soil.build();
 // Fine mottling breaks up the painted soil bands without another texture load.
 bank.material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 bankP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbankP=position;');
  shader.fragmentShader='varying vec3 bankP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec3 p=bankP*vec3(13.,23.,17.);
   float fleck=sin(p.x+sin(p.y*2.)+p.z)*sin(p.z*.71-p.y+p.x*.38);
   diffuseColor.rgb*=1.+.15*fleck+.065*sin(4.*p.x+p.z*3.+sin(p.y*6.));
  `);
 };
 const pebble=new T.IcosahedronGeometry(1,0);
 const normals=pebble.getAttribute("normal"),shades:number[]=[];
 for(let i=0;i<normals.count;i++){const light=.74+.29*normals.getY(i)-.12*normals.getX(i);shades.push(light,light,light)}
 pebble.setAttribute("color",new T.Float32BufferAttribute(shades,3));
 const stones=new T.InstancedMesh(pebble,new T.MeshBasicMaterial({toneMapped:false,vertexColors:true}),gravel.length);
 stones.name='Shore gravel';
 gravel.forEach((m,i)=>{stones.setMatrixAt(i,m);stones.setColorAt(i,colors[i])});
 return [bank,plants.build(),stones];
}
