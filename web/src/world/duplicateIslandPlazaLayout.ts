type Point=[number,number];
export const ISLAND_PLAZA_REVISION='konsep-lama-alun-alun-v2';
export const ISLAND_PLAZA={x:4.8,z:-31.0,halfX:8.3,halfZ:6.45} as const;
export const ISLAND_PLAZA_SPAWN={x:5.0,z:-24.2} as const;
export const ISLAND_CLINIC_REVISION='konsep-lama-puskesmas-v1';
export const ISLAND_CLINIC={x:6.3,z:-42.26} as const;
export const ISLAND_CLINIC_TARGET=[6.3,1.3,-40.2] as const;
export const ISLAND_CLINIC_SPAWN={x:6.3,z:-38.67} as const;
export const ISLAND_CLINIC_TRAIL:Point[]=[[8.15,-37.45],[8.05,-38.40],[7.05,-39.00],[6.30,-39.35],[6.30,-40.19]];
// Keep the commons open; all three public approaches meet the perimeter, not the lawn.
export const VILLAGE_ENTRIES=[
 {x:5,z:-24.55,r:1.50},{x:12.15,z:-24.55,r:1.18},{x:13.10,z:-29.90,r:1.30},{x:8.15,z:-37.45,r:1.24},
] as const;
export const VILLAGE_EAST_LINK:Point[]=[[11.55,-22.04],[12.08,-22.75],[12.23,-23.47],[12.15,-24.55]];
export const ISLAND_HEAD_HOUSE={x:17.25,z:-35.7} as const;
export const ISLAND_PLAZA_TARGET=[9.0,1.15,-31.8] as const;
export const ISLAND_PLAZA_COAST:Point[]=[[-5.30,-37.65],[-3.60,-42.1],[1.9,-44.7],[7.6,-46.7],[14.5,-46.45],[20.1,-44.15],[24.3,-40.15],[26.2,-35.6]];
const {x,z,halfX,halfZ}=ISLAND_PLAZA;
// Thin pedestrian ring, not a road through the field. Long and short sides meet with clipped corners.
export const ISLAND_PLAZA_RING:Point[]=[
 [x-halfX+.95,z-halfZ],[x+halfX-.95,z-halfZ],[x+halfX,z-halfZ+.95],
 [x+halfX,z+halfZ-.95],[x+halfX-.95,z+halfZ],[x-halfX+.95,z+halfZ],
 [x-halfX,z+halfZ-.95],[x-halfX,z-halfZ+.95],[x-halfX+.95,z-halfZ],
];
export const ISLAND_PLAZA_TRAILS:{points:Point[];width:number}[]=[
 {points:[[7,-9.94],[5.35,-10.43],[3.53,-11.58],[3.43,-15.65],[3.88,-17.78],[4.54,-19.45],[4.87,-21.08],[5,-22.10],[5,-24.55]],width:1.10},
 {points:ISLAND_PLAZA_RING,width:.87},
 {points:[[13.1,-29.9],[14.2,-29.35],[15.9,-29.40],[17.25,-30.2],[17.25,-31.93]],width:1.03},
 {points:ISLAND_CLINIC_TRAIL,width:1.02},
 {points:VILLAGE_EAST_LINK,width:.87},
];
export const ISLAND_HEAD_HOUSE_FORCOURT={x:17.25,z:-32.05,hx:3.8,hz:1.25} as const;
const d=(x:number,z:number,a:Point,b:Point)=>{
 const dx=b[0]-a[0],dz=b[1]-a[1],u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-a[0]-u*dx,z-a[1]-u*dz);
};
export function inVillagePlazaHardscape(x:number,z:number){
 const h=ISLAND_HEAD_HOUSE,f=ISLAND_HEAD_HOUSE_FORCOURT;
 if(Math.abs(x-ISLAND_CLINIC.x)<3.65&&Math.abs(z-ISLAND_CLINIC.z-.2)<2.65)return true;
 if(Math.abs(x-h.x)<4.75&&Math.abs(z-h.z)<3.85||Math.abs(x-f.x)<f.hx&&Math.abs(z-f.z)<f.hz)return true;
 return ISLAND_PLAZA_TRAILS.some(t=>t.points.slice(1).some((b,i)=>d(x,z,t.points[i],b)<t.width+.17));
}
