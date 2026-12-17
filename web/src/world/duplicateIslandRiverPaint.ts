import {BRIDGE_SHORE_ROCKS} from './duplicateIslandBridgeShore.ts';
import * as T from 'three';
export const ISLAND_RIVER_PAINT='konsep-lama-river-map-baru-v1';
export const ISLAND_RIVER_CONTINUITY='konsep-lama-water-continuity-v1';
export const ISLAND_FRESHWATER_BASE='vec3(.038,.179,.197)';
export const ISLAND_FRESHWATER_PIGMENT_GLSL=`
vec3 islandFreshwaterPigment(sampler2D paintTexture, float across, float along, float seconds){
 float drift=along-seconds*.35;
 float wave=sin(drift*4.+across*6.+sin(along*1.8-seconds));
 vec3 art=texture2D(paintTexture,vec2(.5+.48*across+.009*wave,drift*.13+.009*sin(7.*across+along-seconds))).rgb;
 return mix(${ISLAND_FRESHWATER_BASE},art,.52);
}
`;
export const MAP_BARU_WATER_ART=[
 'creek_water_painterly_illustrated.webp',
 'creek_cobbles.webp',
 'creek_foam_painterly_restored_v2.png',
] as const;
export type IslandRiverArt={paint:T.Texture;bed:T.Texture;foam:T.Texture;current?:T.Texture};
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
export function islandPaintedRiver(art:IslandRiverArt,time:{value:number},continuous=true,bridgeShore=false,fallVolume=false){
 return new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,
  uniforms:{bridgeShore:{value:bridgeShore?1:0},bridgeStones:{value:BRIDGE_SHORE_ROCKS.map(([x,z,width])=>new T.Vector3(x,z,width))},time,paint:{value:art.paint},bed:{value:art.bed},foam:{value:art.foam},brush:{value:art.current}},
  vertexShader:`
   varying vec2 course; varying vec3 riverPoint;
   void main(){
    course=uv;riverPoint=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform float time,bridgeShore;
   uniform vec3 bridgeStones[${BRIDGE_SHORE_ROCKS.length}];
   uniform sampler2D paint,bed,foam;
   ${art.current?'uniform sampler2D brush;':''}
   varying vec2 course;varying vec3 riverPoint;
   ${ISLAND_FRESHWATER_PIGMENT_GLSL}
   ${fallVolume?`
   float sprayHash(vec2 cell){return fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);}
   float sprayNoise(vec2 v){
    vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);
    return mix(mix(sprayHash(i),sprayHash(i+vec2(1.,0.)),f.x),
     mix(sprayHash(i+vec2(0.,1.)),sprayHash(i+vec2(1.)),f.x),f.y);
   }`:''}
   void main(){
    float x=course.y*2.-1.,s=course.x,drift=s-time*.35;
    float wave=sin(drift*4.+x*6.+sin(s*1.8-time));
    float edge=smoothstep(.42,.91,abs(x)+.015*wave);
    vec3 art=texture2D(paint,vec2(.5+.48*x+.009*wave,drift*.13+.009*sin(7.*x+s-time))).rgb;
    vec3 gravel=texture2D(bed,vec2(x*1.6,s*.29)+.004*wave).rgb;
    vec3 pool=${continuous?'islandFreshwaterPigment(paint,x,s,time)':'mix(vec3(.026,.142,.157),art,.52)'};
    vec3 shallows=mix(vec3(.125,.345,.312),gravel*vec3(.56,.80,.74),.40);
    vec3 c=mix(pool,shallows,edge*.81);
    ${continuous?`// Keep the gravel under the shallows. The center loses substrate color
    // and transmits less light as depth increases, without moving the waterline.
    float channelDepth=1.-smoothstep(.24,.82,abs(x));
    c=mix(c,vec3(.019,.104,.129),channelDepth*.35);`:''}
    ${art.current?`
    vec2 strokes=texture2D(brush,vec2(drift*.20,course.y*1.7+.035*sin(s*.41))).rg;
    c=mix(c,vec3(.043,.274,.279)*(.84+.32*strokes.r),.32*(1.-edge));
    c+=vec3(.015,.036,.035)*strokes.g*(1.-edge);
    `:''}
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
    ${continuous?`
    // The falls keep the upstream pigment; thin white streaks follow the same
    // positive along-course direction all the way down. Foam stays at impact.
    float thread=pow(max(0.,sin(x*32.5+.86*sin(drift*1.58+x*3.))),5.);
    float pulse=.52+.48*pow(max(0.,sin(drift*6.2+x*16.)),3.);
    float fallingFoam=clamp(froth*.25+thread*pulse*.36,0.,.54);
    c=mix(mix(c,pool,.30*fall),vec3(.83,.95,.93),fall*fallingFoam);
    `:'c=mix(c,curtain,fall*.96);'}
    c=mix(c,vec3(.89,.97,.94),plunge*(.12+froth*.44));
    ${fallVolume?`
    float fallsAlpha=-1.;
    // Transparent turquoise gaps between the faster white streams. Whitewater
    // builds across the bend, flows vertically, then breaks up on the pool.
    float roundedLip=smoothstep(-21.02,-20.53,p.z)*(1.-smoothstep(-20.23,-19.81,p.z))*smoothstep(5.13,5.63,p.y);
    float dropMask=max(fall,roundedLip*.78);
    if(dropMask>.002 || plunge>.002){
     float flow=s-time*2.60;
     float torn=sprayNoise(vec2(x*22.0,flow*1.65));
     float broad=sprayNoise(vec2(x*12.+torn*1.25,flow*.37));
     float fine=sprayNoise(vec2(x*63.5+1.6*torn,flow*4.0));
     float strands=smoothstep(.36,.78,broad*.56+torn*.30+fine*.14);
     float atomized=smoothstep(.46,.77,fine*.64+torn*.36);
     float fade=1.-smoothstep(.84,1.0,abs(x));
     vec3 body=mix(pool,vec3(.078,.380,.402),.43+strands*.26);
     vec3 arcs=mix(body,vec3(.73,.94,.91),clamp(strands*.79+atomized*.48+roundedLip*.22,0.,.97));
     c=mix(c,arcs,dropMask*(.44+.56*fade));
     fallsAlpha=mix(.54,.94,fade)*(.90+.10*strands);
     float hitD=length(hit*vec2(.87,1.05));
     float turbulence=sprayNoise(hit*11.4+vec2(time*.29,-time*1.95));
     float surfaceFroth=sprayNoise(hit*29.0+vec2(-time*.42,-time*2.46));
     float churn=(1.-smoothstep(.24,1.52,hitD))*(.68+.32*surfaceFroth);
     float burst=(1.-smoothstep(.24,1.71,hitD+turbulence*.29))*smoothstep(.31,.72,turbulence*.48+surfaceFroth*.52);
     c=mix(c,vec3(.91,.99,.96),plunge*clamp(churn*.96+burst*.51,0.,1.));
    }`:''}
    ${art.current?'c=mix(c,vec3(.91,.99,.96),strokes.g*(.42*fall+.24*plunge));':''}
    // At the bridge, transparent green shallows reveal the real cobbles; the deep
    // channel stays blue. Animated broken crescents are tied to the large rocks.
    float bridgeReach=bridgeShore*smoothstep(-4.,.6,p.x)*(1.-smoothstep(14.8,19.,p.x));
    float clearEdge=smoothstep(.40,.82,abs(x)+.026*sin(s*2.8))*bridgeReach;
    c=mix(c,mix(vec3(.070,.294,.231),gravel*vec3(.46,.76,.55),.28),clearEdge*.37);
    float foamWake=0.;
    for(int i=0;i<${BRIDGE_SHORE_ROCKS.length};i++){
     vec3 stone=bridgeStones[i];
     vec2 q=(p.xz-stone.xy)/stone.z;
     float rad=length(vec2(q.x*.88,q.y*1.27));
     float mask=smoothstep(.02,.27,q.x+.26)*(1.-smoothstep(.82,1.25,q.x));
     float arc=1.-smoothstep(.020,.055,abs(rad-.60-.045*sin(q.x*10.-time*3.)));
     float broken=smoothstep(-.40,.50,sin(q.x*31.+q.y*13.-time*2.5));
     foamWake=max(foamWake,arc*mask*(.34+.66*broken));
    }
    foamWake*=bridgeShore;
    c=mix(c,vec3(.81,.93,.86),foamWake*.61);
    float estuary=smoothstep(25.5,37.0,p.x);
    float shoreFade=1.-smoothstep(.73,1.,abs(x));
    float a=mix(${continuous?'.96':'.89'},.69,edge)*(1.-estuary)*mix(1.,shoreFade,smoothstep(27.,32.,p.x));
    a=mix(a,.32,clearEdge*(1.-foamWake*.58));
    a=max(a,foamWake*.64);
    float streamAlpha=mix(a,${continuous?'.89':'.93'}*(1.-estuary),fall);
    ${fallVolume?'if(fallsAlpha>=0.)streamAlpha=mix(streamAlpha,fallsAlpha,dropMask);':''}
    gl_FragColor=vec4(c,streamAlpha);
    #include <colorspace_fragment>
   }`
 });
}
