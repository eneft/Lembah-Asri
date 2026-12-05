import {TREES,clamp,smooth} from './masterplanLayout.ts';
import {IMPORTED_TREE_03,importedTreeRadius} from './importedTreeLayout.ts';

/** Soft spring meadow, inspired by the supplied AFTER image. All pigments
 * are linear RGB. No change to paths, UVs, terrain heights or tree positions. */
export const MEADOW_STYLE=Object.freeze({
 revision:'soft-organic-meadow-v2',
 low:[.105,.278,.066] as const,
 high:[.325,.505,.132] as const,
 textureWeight:.12,
 shelterDarken:.24,
});
const canopy=[...TREES.map(([x,z,height])=>({x,z,height,radius:.7})),...IMPORTED_TREE_03.map(p=>({...p,radius:importedTreeRadius(p.height)+.12}))];
export function sampleMeadowStyle(x:number,z:number){
 // Slow, continuous fields, not random per-tile color bands.
 const patch=clamp(.5+.34*Math.sin(x*.19+Math.sin(z*.14)*.9)*Math.cos(z*.17-x*.11)+.23*Math.sin(x*.39-z*.31));
 let shelter=0,fringe=0,clear=true;
 for(const p of canopy){
  const d2=(x-p.x)**2+(z-p.z)**2,r=p.height*.58;
  if(d2>=r*r)continue;
  const d=Math.sqrt(d2);
  if(d<p.radius)clear=false;
  shelter=Math.max(shelter,1-smooth(p.radius,r,d));
  fringe=Math.max(fringe,smooth(p.radius,p.radius+.35,d)*(1-smooth(p.radius+.65,p.radius+1.65,d)));
 }
 return {patch,shelter,fringe,clear};
}
export function meadowBladeProfile(x:number,z:number){
 const s=sampleMeadowStyle(x,z);
 return {...s,height:.58+s.patch*.48+s.fringe*.63,width:.86+s.patch*.16+s.fringe*.38,tint:1-s.shelter*.13};
}
