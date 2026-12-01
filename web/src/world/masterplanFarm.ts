import {GARDEN,plantingPlaces,gardenHeightAt} from './gardenLayout.ts';
import {PLAN,planHeight} from './masterplanLayout.ts';
export const FARM_OFFSET=Object.freeze({x:PLAN.garden.x-GARDEN.x,z:PLAN.garden.z-GARDEN.z,y:.03});
export function legacyFarmPosition(x:number,y:number,z:number){
 return {x:x-FARM_OFFSET.x,y:y-planHeight(x,z)-FARM_OFFSET.y,z:z-FARM_OFFSET.z};
}
export const masterplanPlots=plantingPlaces.map(p=>({...p,x:p.x+FARM_OFFSET.x,z:p.z+FARM_OFFSET.z,height:p.height+FARM_OFFSET.y+planHeight(p.x+FARM_OFFSET.x,p.z+FARM_OFFSET.z)}));
export function masterplanFarmHeight(x:number,z:number){
 const p=legacyFarmPosition(x,0,z);
 return planHeight(x,z)+gardenHeightAt(p.x,p.z)+(Math.abs(x-PLAN.garden.x)<=PLAN.garden.width/2&&Math.abs(z-PLAN.garden.z)<=PLAN.garden.depth/2?FARM_OFFSET.y:0);
}
