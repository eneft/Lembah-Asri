import {PLAN,earthWeight,futureFarm,riverAt,nearest,FENCE_RUNS,TREES,grassZone} from './masterplanLayout.ts';
export const IMPORTED_TREE_03=Object.freeze([
 {x:-39.5,z:13.9,height:4.8,yaw:.8},
 {x:-13.3,z:-19,height:5.4,yaw:2.1}
]);
export type ImportedTreePlacement=typeof IMPORTED_TREE_03[number];
export function importedTreeRadius(height:number){return height*.065}
export function validImportedTree(p:ImportedTreePlacement){
 const r=riverAt(p.x,p.z);
 return grassZone(p.x,p.z)!=='none'&&!futureFarm(p.x,p.z)&&earthWeight(p.x,p.z)<.045&&r.distance>r.half+2.6&&FENCE_RUNS.every(f=>nearest(p.x,p.z,f).distance>1.5)&&TREES.every(([x,z])=>Math.hypot(x-p.x,z-p.z)>4)&&p.x>PLAN.bounds.minX+3&&p.x<PLAN.bounds.maxX-3&&p.z>PLAN.bounds.minZ+3&&p.z<PLAN.bounds.maxZ-3;
}
