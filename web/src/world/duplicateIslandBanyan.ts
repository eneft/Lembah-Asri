import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {ISLAND_PLAZA} from './duplicateIslandPlazaLayout.ts';

export const ISLAND_BANYAN_REVISION='konsep-lama-beringin-cahaya-lembut-v1';
export const ISLAND_BANYAN_FILE='./models/duplicate-scene/Beringin_Alun_Alun_Batang_Tegas.glb';
export const ISLAND_BANYAN_HEIGHT=5.8;
export const ISLAND_BANYAN_TRUNK={type:'cylinder',center:[0,.76,0],radius:.95,height:1.56} as const;
export const ISLAND_BANYAN_TARGET=[ISLAND_PLAZA.x,2.55,ISLAND_PLAZA.z] as const;
const fract=(x:number)=>x-Math.floor(x);
const noise=(i:number)=>fract(Math.sin(i*72.115+1.96)*19347.7);
const clamp=T.MathUtils.clamp;
export function banyanGust(t:number){
 // One low-frequency gust drives both canopy and falling leaves.
 return .43+.36*Math.sin(t*.59-.7)+.18*Math.sin(t*.93+1.8);
}
export function banyanLeafPose(i:number,t:number,count:number){
 const span=8.4+2.6*noise(i+9),life=t+(i+.28)*10.35/count;
 const phase=fract(life/span),seed=i+19*Math.floor(life/span);
 const fall=.67+.07*noise(seed+3),land=Math.min(phase/fall,1);
 const angle=noise(seed)*Math.PI*2,rad=1.95+.89*noise(seed+7);
 const size=.095+.075*noise(seed+6);
 const h=(3.05+1.73*noise(seed+2))*(1-land)**1.18;
 const wander=(Math.sin(land*8+seed)-Math.sin(seed))*.21*(1-.5*land);
 return {
  x:Math.cos(angle)*rad+land*(.81+.28*banyanGust(Math.floor(life/span)*span-(i+.28)*10.35/count))+wander,
  y:.043+h,
  z:Math.sin(angle)*rad+land*.42+wander*.48,
  rx:(1-land)*Math.sin(land*16+seed)*1.8,
  ry:angle+land*4.8, rz:(1-land)*(1.09+.7*Math.sin(land*14+seed)),
  size:size*Math.min(1,phase*19,Math.max(0,(1-phase)*10)),
 };
}
export async function loadIslandBanyan(){
 return (await new GLTFLoader().loadAsync(ISLAND_BANYAN_FILE)).scene;
}
function fallenLeafGeometry(){
 // A folded, pointed leaf with a dark underside and a soft centre rib.
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-.58,0,0,-.27,0,.32,.08,0,.38,.60,0,.035,.13,0,-.35,-.26,0,-.27,.03,.09,.02],3));
 g.setAttribute('color',new T.Float32BufferAttribute([.58,.52,.38,.82,.81,.65,1,.96,.81,.78,.74,.50,.69,.69,.50,.58,.59,.43,1,.99,.82],3));
 g.setIndex([6,1,0,6,2,1,6,3,2,6,4,3,6,5,4,6,0,5]);g.computeVertexNormals();
 return g;
}
export function mountIslandBanyan(scene:T.Scene,source:T.Group,{reduced=false,small=false}={}){
 const anchor=new T.Group();
 anchor.name='Beringin Alun-alun';anchor.position.set(ISLAND_PLAZA.x,-.022,ISLAND_PLAZA.z);
 // The model's roots are already centred, so the visual and collider share a pivot.
 source.scale.setScalar(ISLAND_BANYAN_HEIGHT);source.rotation.y=.15;
 anchor.add(source);scene.add(anchor);
 const foliage:{position:T.BufferAttribute;rest:Float32Array;cards:{x:number;z:number;weight:number}[]}[]=[];
 source.traverse(node=>{
  if(!(node instanceof T.Mesh))return;
  node.castShadow=true;node.receiveShadow=true;
  const material=node.material;
  if(!(material instanceof T.MeshStandardMaterial)||!material.map)return;
  const vine=node.userData.staticClimbingPlant||material.userData.staticClimbingPlant||material.name==='VinePlane_Static';
  // Texture-coloured bounce lifts deep shade under the crown without an extra scene light.
  // Reuse the sRGB base map and its alpha mask; the sunlight and shadow still shape the tree.
  const lit=material.clone();
  lit.emissiveMap=material.map;
  lit.emissive.set(vine?'#ffefda':material.alphaTest>0?'#fff6dd':'#ffe8ce');
  lit.emissiveIntensity=vine?.14:material.alphaTest>0?.26:.23;
  node.material=lit;
  if(material.alphaTest<=0||vine)return;
  // Detached cards share one wind offset per quad, so the two triangles never tear.
  node.geometry=node.geometry.clone();
  const position=node.geometry.getAttribute('position') as T.BufferAttribute;
  const rest=new Float32Array(position.array), cards=[];
  for(let i=0;i+3<position.count;i+=4){
   let x=0,y=0,z=0;for(let k=i;k<i+4;k++){x+=rest[3*k]*.25;y+=rest[3*k+1]*.25;z+=rest[3*k+2]*.25;}
   cards.push({x,z,weight:clamp(.4+y*.55+Math.hypot(x,z)*.44,.58,1.1)});
  }
  position.setUsage(T.DynamicDrawUsage);
  node.geometry.computeBoundingSphere();
  if(node.geometry.boundingSphere)node.geometry.boundingSphere.radius+=.032;
  foliage.push({position,rest,cards});
 });
 const count=small?8:13;
 const flakes=reduced?undefined:new T.InstancedMesh(fallenLeafGeometry(),new T.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,side:T.DoubleSide,vertexColors:true}),count);
 const pose=new T.Object3D(),worldAt=new T.Vector3(),viewAt=new T.Vector3(),worldScale=new T.Vector3(),worldQuat=new T.Quaternion();
 const colors=['#969345','#aba055','#b5964b','#6a7840','#ad7840'];
 if(flakes){
  const color=new T.Color();
  for(let i=0;i<count;i++)flakes.setColorAt(i,color.set(colors[i%5]));
  flakes.instanceMatrix.setUsage(T.DynamicDrawUsage);
  flakes.name='Daun gugur beringin';flakes.visible=false;flakes.frustumCulled=false;
  flakes.userData.masterplanRuntimeOnly=true;flakes.raycast=()=>{};
  // Runtime effects are outside the selectable Studio model and aren't copied or saved into a draft.
  scene.add(flakes);
 }
 let previous=-1;
 const visible=()=>{for(let o:T.Object3D|null=anchor;o;o=o.parent)if(!o.visible)return false;return !!anchor.parent&&source.parent===anchor;};
 function update(t:number,camera:T.Camera){
  anchor.getWorldPosition(worldAt);camera.getWorldPosition(viewAt);
  const distance=worldAt.distanceToSquared(viewAt);
  const moving=!reduced&&visible()&&distance<46*46;
  if(flakes)flakes.visible=moving&&distance<31*31;
  if(!moving||t-previous<1/(small?22:30))return false;
  previous=t;
  const gust=banyanGust(t);
  for(const {position,rest,cards} of foliage){
   for(const [i,c] of cards.entries()){
    const wave=Math.sin(t*2.2-c.x*8+c.z*5);
    const nudge=(gust*.0105+wave*.0045)*c.weight;
    const dip=Math.sin(t*2.3+c.x*7+c.z*3)*.003*c.weight;
    for(let k=i*4;k<i*4+4;k++)position.setXYZ(k,rest[k*3]+nudge,rest[k*3+1]+dip,rest[k*3+2]+nudge*.49);
   }
   position.needsUpdate=true;
  }
  if(flakes?.visible){
   anchor.matrixWorld.decompose(worldAt,worldQuat,worldScale);
   flakes.position.copy(worldAt);flakes.quaternion.copy(worldQuat);flakes.scale.copy(worldScale);
   for(let i=0;i<count;i++){
    const a=banyanLeafPose(i,t,count);
    pose.position.set(a.x,a.y,a.z);pose.rotation.set(a.rx,a.ry,a.rz);
    pose.scale.setScalar(a.size);pose.updateMatrix();flakes.setMatrixAt(i,pose.matrix);
   }
   flakes.instanceMatrix.needsUpdate=true;
  }
  return true;
 }
 return {anchor,update,leafCount:reduced?0:count};
}
