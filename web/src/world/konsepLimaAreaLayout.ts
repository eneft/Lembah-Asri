// Layout draft from the approved north-up concept. One coordinate system throughout.
export type Point=readonly [number,number];
export const FIVE_AREAS=[
 {id:1,name:'Rumah & Kebun',at:[-34,-15]},
 {id:2,name:'Alun-alun & Permukiman',at:[-17,6]},
 {id:3,name:'Pasar Tradisional',at:[3,10]},
 {id:4,name:'Sungai, Air Terjun & Bukit',at:[32,-19]},
 {id:5,name:'Kampung Nelayan',at:[38,28]},
] as const;
export const HOME:Point=[-35,-20],PLAZA:Point=[-21,6],LAKE:Point=[14,-28],MOSQUE:Point=[-40,7];
export const BRIDGE={x:16,z:10,halfX:4.4,halfZ:1.30,y:1.43};
export const DOCK={x:40,min:31.45,max:43,y:.76};
export const MOUTH_Z=46;
const s=(a:number,b:number,v:number)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q);};
export const riverX=(z:number)=>16+1.95*Math.sin((z-10)*.12)+.64*Math.sin((z-10)*.29);
export const riverWidth=(z:number)=>2.1+.34*Math.cos(z*.23)+s(29,46,z)*1.65;
export const waterY=(z:number)=>z< -17?9.4:z< -14?9.4-8.91*s(-17,-14,z):.49-.49*s(-14,45,z);
export const lakeRadius=(x:number,z:number)=>Math.hypot((x-LAKE[0])/11.7,(z-LAKE[1])/9);
export function coast(x:number,z:number){const a=Math.atan2(z/45,x/57);return Math.hypot(x/57,z/45)-(.032*Math.sin(a*5)+.022*Math.cos(a*9));}
export const ROUTES:{name:string;points:Point[];half:number}[]=[
 {name:'Rumah–Alun-alun',half:1.16,points:[[-35,-15],[-35,-10],[-30,-5],[-28,-1],[-28,6],[-28,11],[-22,12],[-17,12],[-12,10]]},
 {name:'Gerbang pasar',half:1.29,points:[[-12,10],[-8,10],[-5,10],[0,10],[7.6,10],[11.6,10],[20.4,10],[23,10],[26,10]]},
 {name:'Lorong pasar utara',half:1.16,points:[[-5,10],[-5,4],[-2,4],[2,4],[6.9,4],[7.6,10]]},
 {name:'Lorong pasar selatan',half:1.16,points:[[-5,10],[-5,16],[-2,16],[2,16],[6.9,16],[7.6,10]]},
 {name:'Masjid',half:1.03,points:[[-28,11],[-32,14],[-36,14],[-40,12],[-40,10]]},
 {name:'Puskesmas',half:1,points:[[-28,6],[-28,0],[-21,-1],[-16,-1],[-13,-1],[-13,-5]]},
 {name:'Bukit & telaga',half:1.12,points:[[26,10],[26,4],[28,-2],[29,-8],[33,-12],[34,-18],[32,-22],[29,-25],[27,-27]]},
 {name:'Kampung nelayan',half:1.17,points:[[26,10],[26,15],[27,21],[32,24],[37,27],[40,31],[40,38],[40,42]]},
 {name:'Lorong kampung nelayan',half:.82,points:[[30,30],[35,30],[40,31],[44,29],[46,26]]},
];
export const STALLS=[
 'ikan','sayur','buah','telur','bumbu','jajanan','tempe','beras','kelapa','jamu','gerabah','kerupuk',
].map((goods,i)=>{
 const row=Math.floor(i/3),x=-2.5+(i%3)*3.8,z=[1,7,13,19][row],front=[1,-1,1,-1][row];
 return {goods,x,z,front,counter:[x,z+front*2.55] as Point};
});
export function pathDistance(x:number,z:number,points:readonly Point[]){
 let d=Infinity;
 for(let i=1;i<points.length;i++){
  const [a,b]=[points[i-1],points[i]],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)));
  d=Math.min(d,Math.hypot(x-a[0]-t*u,z-a[1]-t*v));
 }
 return d;
}
export function terrainHeight(x:number,z:number){
 const n=coast(x,z),pond=lakeRadius(x,z),r=Math.abs(x-riverX(z)),w=riverWidth(z);
 const rise=(1-s(.62,1.45,Math.hypot((x-15)/22,(z+28)/15)));
 let y=1.24+.24*Math.sin(.17*x+.6)*Math.cos(.27*z)+9.2*rise;
 const track=pathDistance(x,z,ROUTES[6].points);
 if(track<3&&z<1){
  const gradient=1.42+8.31*s(0,1,(-z+1)/30);
  y+=(gradient-y)*(1-s(.9,3,track));
 }
 if(pond<1.1)y+=(7.9+2.2*s(.83,1.07,pond)-y)*(1-s(.99,1.11,pond));
 // Cut the entire channel into the same mesh used by foot placement.
 if(z>=-25&&r<w+2.1){
  const bed=waterY(z)-.84;
  y=bed+(y-bed)*s(w*.79,w+2.04,r);
 }
 if(Math.abs(z-10)<2.2&&Math.abs(x-16)>3){
  const foot=(1-s(1.1,2.2,Math.abs(z-10)))*(1-s(4.4,7,Math.abs(x-16)));
  y+=(BRIDGE.y-y)*foot;
 }
 if(n>.90)y+=(.75-y)*s(.90,1.0,n);
 if(n>1)y-=3.5*s(1,1.07,n);
 if(z>34&&r<w+1.4)y=Math.min(y,-.55+2.25*s(w*.91,w+1.4,r));
 return y;
}
export function walkSurface(x:number,z:number):number|null{
 if(Math.abs(z-BRIDGE.z)<=BRIDGE.halfZ&&Math.abs(x-BRIDGE.x)<=BRIDGE.halfX)return BRIDGE.y;
 if(Math.abs(x-DOCK.x)<.95&&z>=DOCK.min&&z<=DOCK.max)return DOCK.y;
 if(coast(x,z)>1||lakeRadius(x,z)<.98||(z>=-25&&Math.abs(x-riverX(z))<riverWidth(z)+.22))return null;
 return terrainHeight(x,z);
}
