import {PLAN,planHeight,walkForbidden} from './masterplanLayout.ts';
export type ChapterStation={label:string;x:number;z:number;radius:number};
export const MASTERPLAN_STATIONS=Object.freeze({
 terrace:{label:'Teras',x:PLAN.house.x,z:PLAN.house.z+PLAN.house.depth/2+1,radius:3},
 well:{label:'Sumur',x:PLAN.well.x,z:PLAN.well.z,radius:2.8},
 delivery:{label:'Bu Sari · seberang jembatan',x:PLAN.bridge.x,z:PLAN.bridge.z+PLAN.bridge.length/2+4,radius:1.9},
});
export function masterplanStation(x:number,y:number,z:number){
 if(walkForbidden(x,z)||Math.abs(y-planHeight(x,z))>.65)return '';
 return Object.values(MASTERPLAN_STATIONS).find(s=>Math.hypot(x-s.x,z-s.z)<=s.radius)?.label??'';
}
