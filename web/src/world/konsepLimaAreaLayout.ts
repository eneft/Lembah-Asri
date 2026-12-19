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
export const LAKE_Y=14.65;
export const FALLS_TOP=-17.4,FALLS_BOTTOM=-14.7;
const RIVER_BENDS=[[-28,13.2],[-21,14.4],[-16,15.2],[-12,17.4],[-6,20.9],[-1,20.1],[5,17.1],[10,16],[15,12.3],[21,12.7],[28,16.8],[35,21.0],[41,20.4],[49,17.4]] as const;
// Smooth the centerline; the ground, visible water and player bounds all sample it.
export function riverX(z:number){
 const i=RIVER_BENDS.findIndex(([k])=>z<k);
 if(i===0)return RIVER_BENDS[0][1];if(i===-1)return RIVER_BENDS.at(-1)![1];
 const [za,a]=RIVER_BENDS[i-1],[zb,b]=RIVER_BENDS[i],p=RIVER_BENDS[Math.max(0,i-2)],q=RIVER_BENDS[Math.min(RIVER_BENDS.length-1,i+1)];
 const u=(z-za)/(zb-za),u2=u*u,u3=u2*u;
 const m0=(b-p[1])*(zb-za)/(zb-p[0]),m1=(q[1]-a)*(zb-za)/(q[0]-za);
 return (2*u3-3*u2+1)*a+(u3-2*u2+u)*m0+(-2*u3+3*u2)*b+(u3-u2)*m1;
}
export const riverWidth=(z:number)=>2.28+.34*Math.cos(z*.23)+s(28,46,z)*1.74;
export const waterY=(z:number)=>z<FALLS_TOP?LAKE_Y:z<FALLS_BOTTOM?LAKE_Y-13.70*s(FALLS_TOP,FALLS_BOTTOM,z):.95-.95*s(FALLS_BOTTOM,45,z);
// The rim path follows a broader curve than the water. Keep the two
// banks separate at the outlet. Angles run from east around the north.
export const rimStart=.97,rimEnd=1.72-2*Math.PI;
function rimScale(a:number){
 return 1+.067*Math.cos(3*a+.5)+.039*Math.sin(5*a-.6)-.026*Math.cos(2*a-1.2);
}
export function rimPoint(a:number,offset=0):Point{
 const k=rimScale(a),v=Math.sin(a)*(10.95*k+offset);
 return [14+Math.cos(a)*(14.2*k+offset)-.18*v,-28+v];
}
export function rimDistance(x:number,z:number){
 const u=(x-14+.18*(z+28))/14.2,v=(z+28)/10.95,a=Math.atan2(v,u);
 return (Math.hypot(u,v)-rimScale(a))*12.4;
}
// Preserve the original grove selection and random sequence outside Area 4.
export function groveRadius(x:number,z:number){
 const u=(x-LAKE[0]+.32*(z-LAKE[1]))/11.8,v=(z-LAKE[1])/8.6,a=Math.atan2(v,u);
 return Math.hypot(u,v)/(1+.05*Math.sin(a*3+.35)+.047*Math.cos(a*5-.2)+.025*Math.sin(a*8));
}
export function lakeRadius(x:number,z:number){
 const u=(x-14+.18*(z+28))/14.2,v=(z+28)/10.95,a=Math.atan2(v,u);
 const coves=.051*Math.sin(4*a+.8)+.036*Math.cos(7*a)+.024*Math.sin(11*a-.5)+.012*Math.cos(17*a);
 return Math.hypot(u,v)/(rimScale(a)-.215+coves);
}

// A single continuous escarpment. Faults lean independently and dissipate
// into the apron. The rounded shoulders between them vary in span and relief.
const faults=[
 [-5,.18,.78],[-1.3,-.36,1.13],[1.1,-.12,.78],[5.4,.58,1.28],
 [8.3,-.31,.93],[10.15,.26,1.21],[13.8,-.23,.88],
 [16.4,.32,1.06],[19.9,-.49,1.27],[22.4,.14,.84],
 [26.6,.56,1.39],[29.8,-.29,.86],[34,.12,.98]
];
export function faultDepth(x:number,z:number){
 if(x< -6||x>33||z< -19||z> -11.8)return 0;
 const rise=1-s(-15.2,-11.9,z);
 let seam=0;
 for(const [at,lean,depth] of faults){
  const d=(x-at-lean*(rise-.88)*1.38-.105*Math.sin(z*2.3+at))/(.09+.34*rise);
  seam+=depth*Math.max(0,1-Math.abs(d)*.49)**1.5;
 }
 return seam*rise;
}
function cliffHeight(x:number,z:number,base:number){
 const influence=s(-6,-1,x)*(1-s(27,33,x))*s(-20,-17.5,z)*(1-s(-12.4,-9.5,z));
 if(!influence)return base;
 const seam=faultDepth(x,z);
 // Separate the upper ledge from the broad, weathered apron. The foot
 // follows the bend of the river and has no continuation of the top cracks.
 const bank=Math.abs(x-riverX(z));
 const ridge=-14.96+.66*Math.cos(.48*x)+.34*Math.sin(.93*x+.6)+.15*Math.sin(x*2.21);
 // Oblique breaks between the rock faces move the contour at different
 // heights. Keep the bevel broad so the tops do not form sharp teeth.
 const bevel=Math.abs(Math.sin(.94*x+.29*z+.4*Math.sin(x*.47)));
 const fracture=z+14.85+.39*Math.sin(.86*x)+.17*Math.sin(2.4*x);
 const ledge=.33*s(-.15,.18,fracture)*(.6+.4*Math.sin(x*.67));
 const plane=z-ridge+seam*1.27+.15*Math.sin(3*x+z)+.48*(bevel-.58)-ledge;

 const crown=15.71+.51*Math.cos(x*1.31)+.28*Math.sin(2.2*x)-1.16*seam;
 const toe=3.45+2.58*s(3.5,10,bank)+.28*Math.sin(x*.78);
 const talus=.63*Math.sin(x*1.45+.52*z)+.37*Math.sin(x*.67-z*.53);
 const erosion=.58*s(-.96,1.12,plane)+.42*s(-.44,3.7,z+14.95+talus);
 const wall=crown-(crown-toe)*erosion;
 return base+(wall-base)*influence;
}
// Regional headlands and coves, then small alternating exposed rock faces.
export function coast(x:number,z:number){
 const u=x/57,v=z/45,a=Math.atan2(v,u);
 const outer=1+.050*Math.sin(a*3+.75)+.048*Math.cos(a*6-.1)+.027*Math.sin(a*9+1.9)+.015*Math.cos(a*18);
 const keepDock=.078*Math.exp(-Math.pow((a-.80)/.21,2));
 const mountainHeadland=.145*Math.exp(-Math.pow((a+1.20)/.40,2));
 const easternHeadland=.103*Math.exp(-Math.pow((a+.54)/.25,2));
 return Math.hypot(u,v)/(outer+keepDock+mountainHeadland+easternHeadland);
}
export function sandyCoast(x:number,z:number){return s(22,32,z)*s(20,36,x)+.43*s(24,40,z)*s(3,9,-x);}
export const ROUTES:{name:string;points:Point[];half:number}[]=[
 {name:'Rumah–Alun-alun',half:1.16,points:[[-35,-15],[-35,-10],[-30,-5],[-28,-1],[-28,6],[-28,11],[-22,12],[-17,12],[-12,10]]},
 {name:'Gerbang pasar',half:1.29,points:[[-12,10],[-8,10],[-5,10],[0,10],[7.6,10],[11.6,10],[20.4,10],[23,10],[26,10]]},
 {name:'Lorong pasar utara',half:1.16,points:[[-5,10],[-5,4],[-2,4],[2,4],[6.9,4],[7.6,10]]},
 {name:'Lorong pasar selatan',half:1.16,points:[[-5,10],[-5,16],[-2,16],[2,16],[6.9,16],[7.6,10]]},
 {name:'Masjid',half:1.03,points:[[-28,11],[-32,14],[-36,14],[-40,12],[-40,10]]},
 {name:'Puskesmas',half:1,points:[[-28,6],[-28,0],[-21,-1],[-16,-1],[-13,-1],[-13,-5]]},
 {name:'Bukit & telaga',half:1.12,points:[[26,10],[27,3],[29,-2],[33,-5],[38,-7],[41,-10],[42,-15],[39,-19],[37,-23],[33,-26],[29,-27],[27,-30]]},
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
const ascentY=[1.42,1.68,2.42,3.93,5.46,6.91,8.43,10.09,11.68,13.23,15.23,15.34];
function ascentProfile(x:number,z:number){
 const points=ROUTES[6].points;let d=Infinity,y=0;
 for(let i=1;i<points.length;i++){
  const [a,b]=[points[i-1],points[i]],u=b[0]-a[0],v=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/(u*u+v*v)));
  const q=Math.hypot(x-a[0]-t*u,z-a[1]-t*v);
  if(q<d){d=q;y=ascentY[i-1]+(ascentY[i]-ascentY[i-1])*t;}
 }
 return {d,y};
}
const mass=(x:number,z:number,cx:number,cz:number,rx:number,rz:number,lo:number,hi:number)=>{
 const u=(x-cx)/rx,v=(z-cz)/rz,a=Math.atan2(v,u);
 return 1-s(lo,hi,Math.hypot(u,v)+.077*Math.sin(a*5)+.038*Math.cos(a*9));
};
// Steepen the middle of each existing shelf, keeping both ends tied to
// the original ground. The shifted midpoint bends each lip in plan view.
function lowerShelf(x:number,z:number,y:number,riverClearance:number,n:number){
 const west=x> -7.5&&x<17&&z> -10.8&&z< -3.45;
 const east=x>25&&x<53&&z> -23&&z<3.3;
 if((!west&&!east)||riverClearance<=0)return y;
 const weight=west
  ?s(-7.5,-4,x)*(1-s(14,17,x))*s(-10.8,-9.25,z)*(1-s(-4.5,-3.45,z))
  :s(25,30,x)*(1-s(49,53,x))*s(-23,-17,z)*(1-s(2,3.3,z))
    *s(1.75,3.1,pathDistance(x,z,ROUTES[6].points))*(1-s(.89,.96,n));
 const lo=west?1.55:y<3.6?1.45:y<6.25?3.6:6.25;
 const hi=west?6.05:y<3.6?3.6:y<6.25?6.25:10.45;
 if(y<=lo||y>=hi||!weight)return y;
 const u=(y-lo)/(hi-lo),a=x+(west ? .11 : .63)*z+.36*Math.sin(x*.78+z*.36);
 const fold=.09*Math.sin(a*1.48)+.04*Math.sin(a*2.59+.4)-.12*Math.pow(Math.abs(Math.cos(a*1.03+.3)),10);
 const strength=west ? .81 : .70-.19*s(6.25,9,y);
 return y+strength*weight*s(0,1.25,riverClearance)*(hi-lo)*(s(.31,.69,u+fold*s(0,.48,u))-u);
}

// The visible western spur crosses the zone seam. Fade out before the
// vegetable beds, the house pad and the meadow below the rock.
export function spurWeight(x:number,z:number){
 if(x<=-25.7||x>=-3||z<=-26||z>=-10)return 0;
 return s(-25.7,-22.5,x)*(1-s(-7,-3,x))*s(-26,-23.6,z)*(1-s(-14,-10,z));
}

function orchardSpur(x:number,z:number,y:number){
 const weight=spurWeight(x,z)*(1-s(-11,-7.5,x));
 if(!weight||y<3.95||y>11.6)return y;
 const upper=y>=7.6,lo=upper?7.6:3.95,hi=upper?11.6:7.6;
 const u=(y-lo)/(hi-lo);
 // Offset the two rims independently. Narrow cuts die out at the foot.
 const a=x+.18*z+.34*Math.sin(.65*x+.27*z)+(upper?1.26:0);
 const groove=Math.pow(Math.abs(Math.cos(a*1.17)),9);
 const bend=.076*Math.sin(a*1.52)+.043*Math.sin(2.74*a)-.115*groove*s(.08,.47,u);
 const face=s(.335,.675,u+bend);
 return y+weight*(hi-lo)*.84*(face-u);
}

export function terrainHeight(x:number,z:number){
 const n=coast(x,z),pond=lakeRadius(x,z),r=Math.abs(x-riverX(z)),w=riverWidth(z);
 // A broad stepped mountain, not one round extrusion. The eastern shoulder
 // makes three walkable shelves; the west falls into an orchard spur and meadow.
 const low=mass(x,z,13.0,-20.0,31.4,16.1,.70,1.09);
 const mid=mass(x,z,11.7,-25.8,24.2,14.4,.705,1.04);
 const rim=mass(x,z,14.0,-30.3,20.1,13.1,.744,1.04);
 const west=2.65*mass(x,z,-13.5,-17.3,20,14.3,.46,1.18)+4.2*mass(x,z,-19,-28,14.1,12.3,.56,1.10)+3.14*mass(x,z,-14.6,-29.6,11.7,9.3,.61,1.0);
 const shelf1=mass(x,z,37.0,-14.6,20.1,16.9,.835,1.015);
 const shelf2=mass(x,z,36.8,-17.6,15.5,13.6,.850,1.009);
 const shelf3=mass(x,z,36.0,-20.9,12.3,10.7,.830,1.012);
 const shoulder=2.62*shelf1+2.84*shelf2+3.78*shelf3+1.95*mass(x,z,33.6,-24.5,10.7,8.1,.58,1.08);
 const uplands=5.04*low+4.90*mid+4.78*rim;
 const northKnoll=3.22*mass(x,z,7.0,-33.8,8.7,6.3,.50,1.02)+2.38*mass(x,z,-6,-29.0,10.5,7.5,.56,1.08);
 const headlands=2.30*mass(x,z,-45,-13,14.7,21,.45,1.12)+2.25*mass(x,z,-27,27,24,13,.48,1.22)+2.12*mass(x,z,48,6,13,18,.40,1.13);
 let y=1.30+.30*Math.sin(.17*x+.6)*Math.cos(.27*z)+Math.max(uplands*(1-.86*s(27.5,39.2,x)),west,shoulder)+headlands+northKnoll;
 const roughness=s(3.0,8.2,y);
 y+=roughness*(.22*Math.sin(.82*x+.37*z)+.13*Math.sin(1.63*x-.74*z)+.23*Math.cos(x*.43-z*.69));
 if(x>24){const {d,y:h}=ascentProfile(x,z);y+=(h-y)*(1-s(1.27,4.5,d));}
 if(x> -7.5&&x<34&&z< -9.4){
  const d=rimDistance(x,z);
  const trail=15.43+.17*Math.sin(.52*x+.28*z)+.15*Math.cos(.75*z);
  const shelf=trail+(.19*Math.sin(1.42*x+.68*z)+.13*Math.sin(.41*x-.9*z))*s(.82,1.7,Math.abs(d));
  y+=(shelf-y)*(1-s(d>0?1.96:1.18,3.95,Math.abs(d)));
  if(d>1.42)y+=(cliffHeight(x,z,y)-y)*s(1.42,2.16,d);
  // A broken stone lip on the outside of the footpath.
  if(d>1.24&&z> -21&&z< -14){
   const scallop=.5+.5*Math.sin(x*1.67+.86*Math.sin(x*.51));
   y+=(scallop*.78-.35)*s(1.24,1.8,d)*(1-s(2,3.35,d))*s(-21,-19,z);
  }

  if(pond<1.15){
   const bank=LAKE_Y-2.18+2.53*s(.58,1.035,pond);
   y+=(bank-y)*(1-s(.94,1.15,pond));
  }
 }
 // Level the house and garden pad before the route descends to the village.
 const yard=Math.hypot((x+34)/7.7,(z+21)/8.0);
 y+=(3.35-y)*(1-s(.65,1.34,yard));
 if(z>-16&&z<-6&&x>-38&&x<-27){
  const d=pathDistance(x,z,ROUTES[0].points),roadY=1.36+(3.35-1.36)*(1-s(-16,-6,z));
  const blend=(1-s(1.03,3.0,d))*s(-16,-15,z)*(1-s(-7.2,-6,z));
  y+=(roadY-y)*blend;
 }
 // Lower the shoulders on either side of the pool so the cascade
 // opens onto a sloping bank instead of a narrow, deep trench.
 const fan=s(-14.65,-13,z)*(1-s(-12,-9.45,z));
 if(fan>0&&r<10){
  const grade=1.26+4.7*s(3.8,9.8,r)+.19*Math.sin(x*1.7+z);
  y+=(Math.min(grade,y)-y)*fan*(1-s(7,10,r));
 }
 // Shelves on the east bank taper toward the water, leaving the original
 // ascent and the boundary of the neighbouring market untouched.
 if(x>20.3&&x<34&&z> -12&&z<3){
  const blend=s(20.3,22.1,x)*(1-s(29,34,x))*s(-12,-9.4,z)*(1-s(-3,3,z));
  const edge=1.17+.42*Math.sin(z*1.04);
  const bench=edge+1.54*s(2.5,4.9,r)+2.18*s(5.6,7.8,r+.54*Math.sin(z));
  y+=(Math.min(y,bench)-y)*blend;
 }
 if(z>=-26&&r<w+2.6){
  const bed=waterY(z)-(z< -13?1.12:.91);
  const lip=s(-23,-20,z)*(1-s(FALLS_BOTTOM,-12.8,z));
  const bank=y+lip*Math.max(0,waterY(z)+.49-y);
  const pool=s(FALLS_BOTTOM-.15,-13.35,z)*(1-s(-13.35,-9.8,z));
  y=bed+(bank-bed)*s(w*(.76-.16*lip)+1.42*pool,w+2.6-2.32*lip,r);
 }
 if(Math.abs(z-10)<2.2&&Math.abs(x-16)>3){
  const foot=(1-s(1.1,2.2,Math.abs(z-10)))*(1-s(4.4,7,Math.abs(x-16)));
  y+=(BRIDGE.y-y)*foot;
 }
 // Near-vertical rocky headlands; just the fishing cove stays a gentle beach.
 const sand=Math.min(1,sandyCoast(x,z)),coastRim=3.2+2.7*mass(x,z,-36,20,22,20,.51,1.10);
 const shoreBlend=z< -29&&x> -7.5&&x<34?s(1.74,3.8,rimDistance(x,z)):1;
 y+=(coastRim-y)*s(.82,.95,n)*(1-sand)*s(1.22,1.42,pond)*shoreBlend;
 y+=(.77-y)*s(.89,.987,n)*sand;
 if(n>.962)y-=(y+2.95)*s(.962,1.023,n)*(1-sand);
 if(n>1)y-=(y+2.95)*s(1,1.09,n)*sand;
 const dockRamp=1-s(.88,1.58,Math.abs(x-DOCK.x));
 if(x>38&&z>29&&z<DOCK.min)y+=(DOCK.y-y)*dockRamp*s(29,DOCK.min,z);
 if(z>33.5&&r<w+1.5)y=Math.min(y,-.56+2.25*s(w*.89,w+1.50,r));
 if(x>24&&n<1&&pond>1.01){const {d,y:h}=ascentProfile(x,z);y+=(h-y)*(1-s(1.05,2.13,d));}
 if(x>23&&x<32&&z< -26&&z> -34){
  const join=1-s(1.1,2.45,Math.hypot(x-27,z+30));
  y+=(15.34-y)*join;
 }
 return lowerShelf(x,z,orchardSpur(x,z,y),r-w-2.6,n);
}
export function walkSurface(x:number,z:number):number|null{
 if(Math.abs(z-BRIDGE.z)<=BRIDGE.halfZ&&Math.abs(x-BRIDGE.x)<=BRIDGE.halfX)return BRIDGE.y;
 if(Math.abs(x-DOCK.x)<.95&&z>=DOCK.min&&z<=DOCK.max)return DOCK.y;
 if(coast(x,z)>1||lakeRadius(x,z)<.98||(z>=-25&&Math.abs(x-riverX(z))<riverWidth(z)+.22))return null;
 const land=terrainHeight(x,z);
 if(z>=FALLS_BOTTOM&&z< -9.45&&Math.abs(x-riverX(z))<riverWidth(z)+2.6&&land<=waterY(z)+.06)return null;
 return land;
}

export type AreaId=1|2|3|4|5;
export function areaAt(x:number,z:number):AreaId{
 if(x>=20.3)return z>16.5?5:z<7.40?4:3;
 if(x< -7.5&&z< -8.1)return 1;
 if(x>=-7.5&&z< -9.4)return 4;
 if(x>= -7.5&&z>= -3.4&&z<=25)return 3;
 return 2;
}
type Gate={from:AreaId;to:AreaId;at:Point;insideFrom:Point;insideTo:Point};
export const AREA_GATES:readonly Gate[]=[
 {from:1,to:2,at:[-33.1,-8.1],insideFrom:[-33.75,-8.85],insideTo:[-32.3,-7.3]},
 {from:2,to:3,at:[-7.5,10],insideFrom:[-8.5,10],insideTo:[-6.42,10]},
 {from:3,to:4,at:[26.37,7.40],insideFrom:[26.22,8.43],insideTo:[26.52,6.34]},
 {from:3,to:5,at:[26.25,16.5],insideFrom:[26.08,15.48],insideTo:[26.40,17.42]},
];
export function nearbyGate(area:AreaId,x:number,z:number):Gate|undefined{
 return AREA_GATES.find(g=>(g.from===area||g.to===area)&&Math.hypot(x-g.at[0],z-g.at[1])<=2.15);
}
export function requestAreaEntry(area:AreaId,x:number,z:number,pressed:boolean){
 if(!pressed)return;
 const gate=nearbyGate(area,x,z);
 if(!gate)return;
 return {area:gate.from===area?gate.to:gate.from,point:gate.from===area?gate.insideTo:gate.insideFrom};
}
