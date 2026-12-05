import {clamp,smooth,nearest,FENCE_RUNS,VILLAGE_PATH,WELL_PATH,GARDEN_PATH,HILL_PATH,curve,grassZone,futureFarm} from './masterplanLayout.ts';
import {meadowBladeProfile} from './masterplanMeadowStyle.ts';

export const MEADOW_STRUCTURE='organic-three-tier-grass-v1';
function hash(x:number,z:number){
 let h=Math.imul(x,374761393)+Math.imul(z,668265263)|0;
 h=Math.imul(h^(h>>>13),1274126177);
 return ((h^(h>>>16))>>>0)/4294967295;
}
function field(x:number,z:number,scale:number){
 const gx=x/scale,gz=z/scale,ix=Math.floor(gx),iz=Math.floor(gz),u=smooth(0,1,gx-ix),v=smooth(0,1,gz-iz);
 const a=hash(ix,iz)*(1-u)+hash(ix+1,iz)*u,b=hash(ix,iz+1)*(1-u)+hash(ix+1,iz+1)*u;
 return a*(1-v)+b*v;
}
const trails=[{points:curve(VILLAGE_PATH),width:1.5},{points:curve(WELL_PATH),width:.85},{points:curve(GARDEN_PATH),width:.85},{points:curve(HILL_PATH),width:1}];
export function meadowCluster(x:number,z:number){
 // Correlated growth patches instead of independent random height at every root.
 return clamp(.68*field(x,z,3.4)+.32*field(x+57,z-19,1.25));
}
export function meadowGrowth(x:number,z:number,randomHeight:number){
 const profile=meadowBladeProfile(x,z),zone=grassZone(x,z),patch=meadowCluster(x,z);
 const fence=FENCE_RUNS.reduce((s,f)=>Math.max(s,1-smooth(.45,2.3,nearest(x,z,f).distance)),0);
 const trail=futureFarm(x,z)?0:trails.reduce((s,p)=>Math.max(s,1-smooth(.20,1.65,Math.max(0,nearest(x,z,p.points).distance-p.width))),0);
 const growth=clamp(.62*patch+.38*randomHeight+.24*profile.fringe+.19*fence+(zone==='reserve'?.11:zone==='yard'?-.13:0)-.36*trail);
 // Low open turf gives way to taller tufts around roots and fences.
 const tuft=clamp(growth+.11*profile.fringe+.06*fence);
 const height=.038+.072*smooth(.24,.55,tuft)+.33*smooth(.56,.90,tuft);
 return {height,width:(.60+.40*smooth(.31,.70,tuft))*(.86+.39*patch)*(.86+.28*randomHeight)*(1+.16*profile.fringe),patch,clear:profile.clear,trail,fence};
}
/** Three distinct lengths must survive even the three-blade far LOD. */
export const BLADE_LENGTHS=[1,.38,.70,.24,.84,.53,.32,.65,.46,.91,.59,.29] as const;
