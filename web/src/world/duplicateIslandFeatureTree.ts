import * as T from 'three';
import type {DuplicatePlacement} from './duplicateSceneLayout.ts';
import {FRONT_TREE_SINK} from './frontTreeCanopy.ts';

export const ISLAND_CANOPY_REVISION='konsep-lama-all-big-trees-two-sided-v1';
// The single foreground landmark on the market-side, east of the bamboo bridge.
export const ISLAND_BRIDGE_TREE={x:22,z:-2} as const;
export const ISLAND_TREE_TRUNK={center:[.1125,1.3685,.0358] as [number,number,number],radius:.51,height:2.42};
export function isIslandBridgeTree(p:Pick<DuplicatePlacement,'asset'|'x'|'z'>){
 return p.asset==='Pohon_Besar'&&p.x===ISLAND_BRIDGE_TREE.x&&p.z===ISLAND_BRIDGE_TREE.z;
}
export const isIslandCourtyardTree=(p:Pick<DuplicatePlacement,'asset'>)=>p.asset==='Pohon_Besar';
export function mountIslandBridgeTreeVisual(source:T.Group,old:T.Group,placementScale:number,label='Pohon depan rumah Map Baru',sourceBounds?:T.Box3){
 const from=sourceBounds??new T.Box3().setFromObject(source),to=new T.Box3().setFromObject(old);
 const a=from.getSize(new T.Vector3()),b=to.getSize(new T.Vector3());
 if(Math.min(a.x,a.y,a.z,b.x,b.y,b.z,placementScale)<.01)return;
 // Same uniform fitting strategy as Map Baru; align the root to the existing cylinder, not the lopsided crown.
 const base=Math.min(b.x/a.x,b.y/a.y,b.z/a.z),trunkX=-.039,trunkZ=.016;
 const fit=new T.Group(),copied=source.clone(true);
 copied.scale.multiplyScalar(base);
 copied.position.multiplyScalar(base).add(new T.Vector3(
  ISLAND_TREE_TRUNK.center[0]-trunkX*base,-from.min.y*base-FRONT_TREE_SINK/placementScale,
  ISLAND_TREE_TRUNK.center[2]-trunkZ*base
 ));
 copied.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=false;}});
 copied.name=label;
 fit.name=ISLAND_CANOPY_REVISION;
 fit.add(copied);
 return fit;
}
