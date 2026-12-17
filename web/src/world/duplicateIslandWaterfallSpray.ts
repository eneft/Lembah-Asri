import * as T from 'three';
import {ISLAND_WATER_PATH} from './duplicateIslandWatershed.ts';

export const ISLAND_WATERFALL_SPRAY='konsep-lama-air-terjun-buih-v1';
const rnd=(i:number)=>{const f=Math.sin(i*74.219+3.21)*17854.75;return f-Math.floor(f);};
const rim=ISLAND_WATER_PATH[12], impact=ISLAND_WATER_PATH[16];

export function waterfallSprayGeometry(small=false){
 const n=small?245:420,seeds:number[]=[],xyz:number[]=[];
 for(let i=0;i<n;i++){
  // Both emitters use the actual flow path. Seed is phase, angle, lateral spawn.
  const at=i<n*.77?impact:rim;
  xyz.push(at.x,at.y,at.z);
  seeds.push(rnd(i+.3),rnd(i+91),rnd(i+711),at===impact?0:1);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 geo.setAttribute('spraySeed',new T.Float32BufferAttribute(seeds,4));
 geo.boundingSphere=new T.Sphere(new T.Vector3(impact.x,3.25,impact.z),4.35);
 return geo;
}

export function mountIslandWaterfallSpray(scene:T.Scene,time:{value:number},small=false){
 const material=new T.ShaderMaterial({
  uniforms:{time,brightness:{value:small?1.12:1}},
  transparent:true,depthTest:true,depthWrite:false,
  vertexShader:`
   uniform float time,brightness;
   attribute vec4 spraySeed;
   varying float opacity, haze;
   void main(){
    float a=spraySeed.x,b=spraySeed.y,c=spraySeed.z,kind=spraySeed.w;
    float age=fract(time*mix(.74,1.61,b)+a),angle=b*6.2831853;
    float speed=.42+c*.94;
    vec3 p=position;
    if(kind<.5){
     // A low fan radiates from the impact; the droplets fall back into the pool.
     p.x+=(a-.5)*1.19+cos(angle)*age*speed;
     p.z+=.15+(.59+sin(angle)*.56)*age*speed;
     p.y+=.048+4.*age*(1.-age)*(.18+c*.72);
    }else{
     // Trace the arc as the stream rounds the lip and turns into a curtain.
     p.x+=(a-.5)*1.38+cos(angle)*age*.16;
     p.z+=.075+age*.52;
     p.y+=.055+sin(angle)*.10*age-age*age*(.48+c*.98);
    }
    float born=smoothstep(.0,.12,age),dies=1.-smoothstep(.35+c*.21,1.,age);
    haze=step(.78,c);
    opacity=born*dies*mix(.76,.31,haze)*brightness*mix(1.,.72,kind);
    vec4 pos=modelViewMatrix*vec4(p,1.);
    float size=mix(.062,.15,b)+haze*.14;
    gl_PointSize=clamp(size*430./max(1.,-pos.z)*(1.+age*.54),1.1,20.);
    gl_Position=projectionMatrix*pos;
   }`,
  fragmentShader:`
   varying float opacity, haze;
   void main(){
    vec2 uv=gl_PointCoord*2.-1.;
    float r=length(uv);
    float cloud=1.-smoothstep(.14,.985,r);
    float fleck=1.-smoothstep(.26,.92,r+.11*sin(uv.x*9.+uv.y*5.));
    gl_FragColor=vec4(mix(vec3(.86,.97,.95),vec3(.59,.83,.83),haze*.40),opacity*mix(fleck,cloud*.62,haze));
    #include <colorspace_fragment>
   }`
 });
 const spray=new T.Points(waterfallSprayGeometry(small),material);
 spray.name='Percikan air terjun dan kabut tipis dari kolam';
 spray.renderOrder=4;spray.raycast=()=>{};spray.userData.masterplanRuntimeOnly=true;
 scene.add(spray);
 return spray;
}
