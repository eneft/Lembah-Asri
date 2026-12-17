import {MEADOW_STYLE} from './masterplanMeadowStyle.ts';

// Same paint function for the global atlas and live detail. The coordinate
// blend is continuous across the entire world, including inside/outside fences.
// Keep the shared atlas and near detail softly colored across the world.
export const masterplanMeadowPaint=`
vec3 masterplanMeadowPigment(sampler2D grassMap,vec2 q,vec2 meadowStyle){
 vec2 rotated=mat2(.81,-.39,.39,.81)*q;
 float meadowVariation=.5+.5*sin(q.x*.087+sin(q.y*.105)*1.7)*cos(q.y*.091-q.x*.047);
 vec3 a=mix(texture2D(grassMap,q*.25).rgb,texture2D(grassMap,rotated*.61).rgb,.26+.16*meadowVariation);
 a=mix(a,texture2D(grassMap,mat2(.56,.83,-.83,.56)*q*.115+vec2(.23,.47)).rgb,.13);
 vec3 pigment=mix(vec3(${MEADOW_STYLE.low.join(',')}),vec3(${MEADOW_STYLE.high.join(',')}),meadowStyle.x);
 a=mix(pigment,a,${MEADOW_STYLE.textureWeight});
 a*=1.-${MEADOW_STYLE.shelterDarken}*meadowStyle.y;
 return a;
}
`;
export const masterplanGroundPaint=`
uniform sampler2D grass,earth;
${masterplanMeadowPaint}
vec3 terrainPaint(vec2 q,float dirt,vec3 n,vec2 meadowStyle){
 vec3 a=masterplanMeadowPigment(grass,q,meadowStyle);
 vec3 b=mix(texture2D(earth,q*.40).rgb,texture2D(earth,q*.83+vec2(.41,.17)).rgb,.32);
 // Break the painted edge only; retain the centre and all gameplay masks.
 float edgeNoise=.55*sin(q.x*2.7+sin(q.y*1.8))+.45*sin(q.y*3.1+q.x*1.3);
 float ragged=clamp(dirt+.48*dirt*(1.-dirt)*edgeNoise,0.,1.);
 vec3 c=mix(a,b,smoothstep(.06,.94,ragged));
 float slope=.85+.15*max(0.,dot(normalize(n),normalize(vec3(-.35,1.,.22))));
 return c*slope;
}
`;
