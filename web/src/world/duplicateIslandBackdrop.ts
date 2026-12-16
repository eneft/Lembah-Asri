import * as T from 'three';

export const ISLAND_BACKDROP='konsep-lama-langit-jawa-v3';
const tau=2*Math.PI;
export const ISLAND_SKY_PROJECTION={repeat:2,offset:.42,yaw:-1.5,latScale:2.9,latOffset:.19} as const;
export const ISLAND_RIDGE_STYLES=[
 {radius:152,min:5.0,rise:8.8,floor:'#739f9f',face:'#65918a',crest:'#689793',phase:.7},
 {radius:222,min:9.0,rise:16.3,floor:'#8cb9c7',face:'#7ba8b8',crest:'#7caabd',phase:2.4},
] as const;

export function islandDistantRidge(layer:number){
 const style=ISLAND_RIDGE_STYLES[layer];
 const count=144,vertices:number[]=[],rgb:number[]=[],tris:number[]=[];
 const floor=new T.Color(style.floor),face=new T.Color(style.face),crest=new T.Color(style.crest),c=new T.Color();
 const rows=5;
 for(let i=0;i<=count;i++){
  const a=i/count*tau,phase=style.phase;
  // Different runs of rounded peaks and saddles, not concentric strips with the same silhouette.
  const broad=.53+.25*Math.sin(3*a+phase)+.19*Math.cos(5*a-phase)+.14*Math.sin(8*a+phase);
  const shoulder=.45+.35*Math.sin(4*a+phase)+.12*Math.cos(11*a-phase);
  const r=style.radius*(.94+.07*Math.sin(3*a+phase)+.035*Math.cos(7*a-phase));
  const summit=style.min+style.rise*Math.max(.04,broad)**1.22;
  const sun=.96+.045*Math.cos(a-.68)+.017*Math.sin(7*a+phase);
  for(const [radius,h,mix] of [[r-30,-6,0],[r-16,1.1+.08*summit,.48],[r-9,summit*(.29+.17*shoulder),.78],[r-3,summit*(.69+.09*shoulder),1],[r+4,summit,1.38]]){
   vertices.push(radius*Math.cos(a),h,radius*Math.sin(a));
   if(mix<=1)c.copy(floor).lerp(face,mix);
   else c.copy(face).lerp(crest,mix-1);
   // Keep broad face shading but blend the base into the hazier distance.
   c.multiplyScalar(T.MathUtils.lerp(1,sun,Math.min(1,mix)));
   rgb.push(c.r,c.g,c.b);
  }
  if(i)for(let j=0;j<rows-1;j++){const v=i*rows+j;tris.push(v-rows,v,v-rows+1,v-rows+1,v,v+1);}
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
 const dome=new T.SphereGeometry(414,96,48);
 const uv=dome.getAttribute('uv');
 for(let i=0;i<uv.count;i++){
  uv.setY(i,T.MathUtils.clamp((uv.getY(i)-.5)*ISLAND_SKY_PROJECTION.latScale+ISLAND_SKY_PROJECTION.latOffset,0,1));
 }
 const sky=new T.Mesh(dome,skyMaterial);
 sky.renderOrder=-20;sky.frustumCulled=false;root.add(sky);
 new T.TextureLoader().load('./textures/konsep-lama/langit-jawa.webp',texture=>{
  texture.colorSpace=T.SRGBColorSpace;
  // The original is a landscape, not a stitched 360° panorama. Mirror a half-turn
  // rather than joining mismatched left/right edges; double texels per degree.
  texture.wrapS=T.MirroredRepeatWrapping;
  texture.repeat.x=ISLAND_SKY_PROJECTION.repeat;
  texture.offset.x=ISLAND_SKY_PROJECTION.offset;
  texture.magFilter=T.LinearFilter;
  skyMaterial.map=texture;
  skyMaterial.color.set(0xffffff);
  skyMaterial.needsUpdate=true;
 });
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false});
 for(let i=0;i<ISLAND_RIDGE_STYLES.length;i++){const ridge=new T.Mesh(islandDistantRidge(i),mat);ridge.name='Lereng bukit jauh '+(i+1);root.add(ridge);}
 sky.rotation.y=ISLAND_SKY_PROJECTION.yaw;
 return (camera:T.Camera,_time:number)=>{sky.position.copy(camera.position);};
}
