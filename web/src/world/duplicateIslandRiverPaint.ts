import * as T from 'three';
export const ISLAND_RIVER_PAINT='konsep-lama-river-map-baru-v1';
export const MAP_BARU_WATER_ART=[
 'creek_water_painterly_illustrated.webp',
 'creek_cobbles.webp',
 'creek_foam_painterly_restored_v2.png',
] as const;
export type IslandRiverArt={paint:T.Texture;bed:T.Texture;foam:T.Texture};
export async function loadIslandRiverArt(anisotropy:number):Promise<IslandRiverArt>{
 const loader=new T.TextureLoader();
 const [paint,bed,foam]=await Promise.all(MAP_BARU_WATER_ART.map(async (name,i)=>{
  const map=await loader.loadAsync('./textures/terrain/'+name);
  map.colorSpace=i===2?T.NoColorSpace:T.SRGBColorSpace;
  map.wrapS=i===0?T.ClampToEdgeWrapping:T.RepeatWrapping;map.wrapT=T.RepeatWrapping;
  map.anisotropy=anisotropy;
  return map;
 }));
 return {paint,bed,foam};
}
/** Map Baru water, bed and foam artwork on the existing Konsep Lama watershed UVs.
 * Its UVs are [meters along the channel, normalized across]. Preserve the mouth
 * blend into seawater; concentrate whitewater only at the waterfall and edges. */
export function islandPaintedRiver(art:IslandRiverArt,time:{value:number}){
 return new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,
  uniforms:{time,paint:{value:art.paint},bed:{value:art.bed},foam:{value:art.foam}},
  vertexShader:`
   varying vec2 course; varying vec3 riverPoint;
   void main(){
    course=uv;riverPoint=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float time;
   uniform sampler2D paint,bed,foam;
   varying vec2 course;varying vec3 riverPoint;
   void main(){
    float x=course.y*2.-1.,s=course.x,drift=s-time*.35;
    float wave=sin(drift*4.+x*6.+sin(s*1.8-time));
    float edge=smoothstep(.42,.91,abs(x)+.015*wave);
    vec3 art=texture2D(paint,vec2(.5+.48*x+.009*wave,drift*.13+.009*sin(7.*x+s-time))).rgb;
    vec3 gravel=texture2D(bed,vec2(x*1.6,s*.29)+.004*wave).rgb;
    vec3 pool=mix(vec3(.026,.142,.157),art,.52);
    vec3 shallows=mix(vec3(.125,.345,.312),gravel*vec3(.56,.80,.74),.40);
    vec3 c=mix(pool,shallows,edge*.81);
    vec3 p=riverPoint;
    float fall=smoothstep(-20.86,-20.28,p.z)*(1.-smoothstep(-19.12,-18.86,p.z));
    fall*=smoothstep(1.23,1.67,p.y)*(1.-smoothstep(5.42,5.87,p.y));
    vec2 hit=vec2((p.x+22.46)*1.07,(p.z+18.98)*1.4);
    float plunge=(1.-smoothstep(.48,1.92,length(hit)))*(1.-smoothstep(1.24,1.56,p.y));
    vec2 foamUV=fract(vec2(x*.90,drift*.19));
    vec2 foamFade=smoothstep(vec2(.016),vec2(.11),min(foamUV,1.-foamUV));
    float froth=texture2D(foam,foamUV).a * foamFade.x*foamFade.y;
    float patches=smoothstep(.24,.91,sin(1.47*s+3.*x)+.32*sin(s*3.1));
    c=mix(c,vec3(.82,.95,.91),clamp(froth*(patches*edge*.67+plunge*.86),0.,.85));
    vec3 curtain=mix(vec3(.41,.65,.65),vec3(.84,.94,.89),smoothstep(.08,.61,art.g*.88+froth*.55));
    c=mix(c,curtain,fall*.96);
    c=mix(c,vec3(.89,.97,.94),plunge*(.12+froth*.44));
    float estuary=smoothstep(25.5,37.0,p.x);
    float shoreFade=1.-smoothstep(.73,1.,abs(x));
    float a=mix(.89,.69,edge)*(1.-estuary)*mix(1.,shoreFade,smoothstep(27.,32.,p.x));
    gl_FragColor=vec4(c,mix(a,.93*(1.-estuary),fall));
    #include <colorspace_fragment>
   }`
 });
}
