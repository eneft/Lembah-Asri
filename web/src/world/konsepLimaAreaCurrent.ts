import {FALLS_TOP,FALLS_BOTTOM,LAKE_Y,riverX,waterY} from './konsepLimaAreaLayout.ts';

// Integrate travel time independently of the distance UVs used by the bed.
export function travelSeconds(start:number,end:number){
 const z=(start+end)*.5;
 const distance=Math.hypot(end-start,riverX(end)-riverX(start),waterY(end)-waterY(start));
 const approach=Math.min(1,Math.max(0,(z+25)/(FALLS_TOP+25)));
 const speed=z<FALLS_TOP ? 1.55+2.35*approach*approach :
  z<FALLS_BOTTOM ? Math.sqrt(3.9**2+2*9.81*(LAKE_Y-waterY(z))) :
  2.45+2.25*Math.exp(-(z-FALLS_BOTTOM)*.51);
 return distance/speed;
}

// Delay near the banks curves each broken wave front downstream.
export const currentPaint=`
float waveEdge(float phase,float width){
 float d=abs(fract(phase+.5)-.5);
 float aa=min(.15,.55*fwidth(phase));
 return 1.-smoothstep(width*.21,width+aa,d);
}
float runningCrests(float x,float travel,float t){
 float parcel=travel-t;
 float arc=parcel+.34*x*x+.046*sin(10.*x+parcel*2.1)+.021*sin(23.*x-3.5*parcel);
 float gate=sin(x*8.+parcel*3.4)+.55*sin(x*16.-parcel*4.6);
 float first=waveEdge(arc*.91,.068)*smoothstep(-.37,.64,gate);
 float second=waveEdge(arc*1.37+.26+.09*sin(4.*x+parcel),.044)*smoothstep(-.5,.76,-gate);
 float tail=waveEdge(arc*.91+.126,.034)*smoothstep(.02,1.1,gate);
 return clamp(first+.69*second+.43*tail,0.,1.)*(1.-smoothstep(.71,.98,abs(x)));
}
`;
