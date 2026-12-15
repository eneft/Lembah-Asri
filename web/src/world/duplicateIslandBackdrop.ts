import * as T from 'three';
export const ISLAND_BACKDROP='konsep-lama-layered-horizon-v1';
const rand=(n:number)=>{const s=Math.sin(n*73.381+9.31)*15331.95;return s-Math.floor(s);};
const tau=2*Math.PI;
export function islandDistantRidge(layer:number){
 const count=112,radius=146+layer*49,vertices:number[]=[],rgb:number[]=[],tris:number[]=[];
 const low=new T.Color(layer===0?'#759f9b':'#8fb4b4'),high=new T.Color(layer===0?'#5b8683':'#7ea5af'),c=new T.Color();
 for(let i=0;i<=count;i++){
  const a=i/count*tau,n=.51+.22*Math.sin(a*4+layer*1.17)+.15*Math.cos(a*9+layer*1.5)+.10*Math.sin(a*15+.59);
  const ground=.88+Math.sin(a*3+layer)*.083;
  const front=radius*ground;
  const ridge=8+layer*5+(15+layer*5)*Math.max(0,n);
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
function cloudAtlas(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
 const ctx=canvas.getContext('2d')!;
 const rings=[[55,66,33],[91,48,39],[128,48,45],[161,62,32],[196,71,24],[117,73,46]];
 for(const [x,y,r] of rings){
  ctx.save();ctx.translate(x,y);ctx.scale(1.27,.77);
  const g=ctx.createRadialGradient(-.10*r,-.12*r,.35*r,0,0,r);
  g.addColorStop(0,'rgba(255,255,244,.9)');g.addColorStop(.70,'rgba(245,251,236,.76)');
  g.addColorStop(1,'rgba(239,249,241,0)');
  ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 return map;
}
export function mountIslandBackdrop(scene:T.Scene){
 const root=new T.Group();root.name='Horizon bukit dan awan Konsep Lama';scene.add(root);
 const sky=new T.Mesh(new T.SphereGeometry(414,24,12),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,depthTest:false,toneMapped:false,
  vertexShader:'varying vec3 skyDirection; void main(){skyDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 skyDirection;void main(){
   vec3 ray=normalize(skyDirection);
   float h=smoothstep(-.09,.78,ray.y);
   vec3 c=mix(vec3(.72,.87,.83),vec3(.31,.64,.83),h);
   float sun=pow(max(0.,dot(ray,normalize(vec3(-.5,.38,.63)))),12.);
   gl_FragColor=vec4(mix(c,vec3(.98,.92,.70),sun*.35),1.);
   #include <colorspace_fragment>
  }`,
 }));
 sky.renderOrder=-20;sky.frustumCulled=false;root.add(sky);
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:true});
 for(let i=0;i<3;i++){const ridge=new T.Mesh(islandDistantRidge(i),mat);ridge.name='Siluet bukit jauh '+(i+1);root.add(ridge);}
 const atlas=cloudAtlas(),clouds:{sprite:T.Sprite;x:number;z:number;phase:number}[]=[];
 for(let i=0;i<12;i++){
  const a=i/12*tau+rand(i+123)*.22,r=179+rand(i+87)*84;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:atlas,opacity:.68+rand(i+48)*.20,depthWrite:false,toneMapped:false,fog:false}));
  sprite.scale.set(31+rand(i+91)*54,11+rand(i+69)*18,1);
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  sprite.position.set(x,40+rand(i+17)*54,z);root.add(sprite);
  clouds.push({sprite,x,z,phase:rand(i+200)*Math.PI*2});
 }
 return (camera:T.Camera,t:number)=>{
  sky.position.copy(camera.position);
  for(const {sprite,x,z,phase} of clouds){sprite.position.x=x+15*Math.sin(t*.018+phase);sprite.position.z=z+7*Math.sin(t*.013+phase);}
 };
}
