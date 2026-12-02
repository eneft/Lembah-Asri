import * as THREE from 'three';

export type SkyMood='morning'|'night';
export function resolveSkyMood(search:string):SkyMood{return new URLSearchParams(search).get('waktu')==='malam'?'night':'morning'}
export function skyMoodURL(search:string,mood:SkyMood){
 const q=new URLSearchParams(search);if(mood==='night')q.set('waktu','malam');else q.delete('waktu');
 const s=q.toString();return s?'?'+s:'./';
}
export const MASTERPLAN_SKY='masterplan-painted-sky-v1';
export const MOON_OFFSET=new THREE.Vector3(-30,10,-36);
export const NIGHT_PIGMENT=new THREE.Vector3(.16,.24,.42);
/** Camera-centred atmospheric dome. Only background rendering, no gameplay mesh. */
export function createMasterplanSky(mood:SkyMood,sunOffset:THREE.Vector3){
 const night=mood==='night';
 const uniforms={
  horizon:{value:new THREE.Color(night?'#7885a8':'#dce9dd')},
  zenith:{value:new THREE.Color(night?'#172647':'#79b8df')},
  body:{value:(night?MOON_OFFSET:sunOffset).clone().normalize()},
  bodyColor:{value:new THREE.Color(night?'#f1ead9':'#fff4d0')},
  night:{value:night?1:0}
 };
 const material=new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,depthTest:true,toneMapped:false,fog:false,
 vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform vec3 horizon,zenith,body,bodyColor;uniform float night;varying vec3 ray;
 float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
 void main(){
  vec3 d=normalize(ray);float elevation=max(0.,d.y);
  vec3 c=mix(horizon,zenith,pow(smoothstep(0.,.90,elevation),.62));
  float alignment=dot(d,body);
  float glow=pow(max(0.,alignment),night>.5?240.:34.);
  float disc=smoothstep(.99955,.99976,alignment);
  c=mix(c,bodyColor,glow*(night>.5?.13:.24));
  if(night>.5){
   vec2 cell=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*55.;
   vec2 grid=floor(cell);float star=step(.994,hash(grid))*(1.-smoothstep(.035,.15,length(fract(cell)-.5)));
   c+=star*smoothstep(.04,.25,elevation)*vec3(.30,.36,.46);
  }
  c=mix(c,bodyColor,disc);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(190,40,24),material);
 mesh.name='Masterplan painted sky — '+mood;mesh.renderOrder=-30;mesh.frustumCulled=false;
 mesh.userData={masterplanRuntimeOnly:true,masterplanSky:MASTERPLAN_SKY,mood,celestial:night?'moon':'sun'};
 return mesh;
}
/** The night preview grades unlit painted materials at draw time, not their maps.
 * Chain existing terrain / vegetation shader callbacks rather than replace them. */
export function createNightPigmentPass(){
 const done=new WeakSet<THREE.Material>();
 return (root:THREE.Object3D)=>{
  root.traverse(o=>{
   if(!(o instanceof THREE.Mesh)||o.userData.masterplanRuntimeOnly)return;
   const materials=Array.isArray(o.material)?o.material:[o.material];
   for(const material of materials){
    if(done.has(material)||!(material instanceof THREE.MeshBasicMaterial||material instanceof THREE.MeshLambertMaterial||material instanceof THREE.MeshStandardMaterial||material instanceof THREE.MeshPhongMaterial))continue;
    done.add(material);
    const prior=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey();
    material.onBeforeCompile=(shader,renderer)=>{
     prior(shader,renderer);
     shader.uniforms.masterplanNightPigment={value:NIGHT_PIGMENT};
     shader.fragmentShader='uniform vec3 masterplanNightPigment;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight *= masterplanNightPigment;\n#include <opaque_fragment>');
    };
    material.customProgramCacheKey=()=>key+'|masterplan-night-v1';material.userData.masterplanNightGrade=true;material.needsUpdate=true;
   }
  });
 };
}
