import * as T from 'three';
export const ISLAND_BACKDROP='konsep-lama-langit-jawa-v2';
const tau=2*Math.PI;
export function islandDistantRidge(layer:number){
 const count=112,radius=146+layer*49,vertices:number[]=[],rgb:number[]=[],tris:number[]=[];
 const low=new T.Color(layer===0?'#759f9b':'#8fb4b4'),high=new T.Color(layer===0?'#5b8683':'#7ea5af'),c=new T.Color();
 for(let i=0;i<=count;i++){
  const a=i/count*tau,n=.51+.22*Math.sin(a*4+layer*1.17)+.15*Math.cos(a*9+layer*1.5)+.10*Math.sin(a*15+.59);
  const ground=.88+Math.sin(a*3+layer)*.083;
  const front=radius*ground;
  const ridge=4+layer*2+(9+layer*3)*Math.max(0,n);
  for(const [r,h,m] of [[front-5,-3,.28],[front,ridge*.27,.48],[front+5,ridge,.88]]) {
   vertices.push(r*Math.cos(a),h,r*Math.sin(a));
   c.copy(low).lerp(high,m*(.76+.24*n));rgb.push(c.r,c.g,c.b);
  }
  if(i)for(let j=0;j<2;j++){const v=i*3+j;tris.push(v-3,v,v-2,v-2,v,v+1);}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(tris);
 return g;
}
export function mountIslandBackdrop(scene:T.Scene){
 const root=new T.Group();root.name='Horizon bukit dan awan Konsep Lama';scene.add(root);
 // The ridges stay in world space for parallax. Only the distant sky follows the camera.
 const skyMaterial=new T.MeshBasicMaterial({
  side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false,fog:false,color:'#9fd6f0',
 });
 const dome=new T.SphereGeometry(414,64,32);
 const uv=dome.getAttribute('uv');
 for(let i=0;i<uv.count;i++){
  // Concentrate the panorama around the horizon and extend its edge colors to the poles.
  uv.setY(i,Math.max(0,Math.min(1,(uv.getY(i)-.5)*2.9+.19)));
 }
 const sky=new T.Mesh(dome,skyMaterial);
 sky.renderOrder=-20;sky.frustumCulled=false;root.add(sky);
 new T.TextureLoader().load('./textures/konsep-lama/langit-jawa.webp',texture=>{
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=T.RepeatWrapping;
  skyMaterial.map=texture;
  skyMaterial.color.set(0xffffff);
  skyMaterial.needsUpdate=true;
 });
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:true});
 for(let i=0;i<3;i++){const ridge=new T.Mesh(islandDistantRidge(i),mat);ridge.name='Siluet bukit jauh '+(i+1);root.add(ridge);}
 sky.rotation.y=-1.5;
 return (camera:T.Camera,_time:number)=>{
  sky.position.copy(camera.position);
 };
}
