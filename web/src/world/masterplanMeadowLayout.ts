import {meadowBladeProfile} from './masterplanMeadowStyle.ts';
import {PLAN,grassZone,earthWeight,riverAt,futureFarm} from './masterplanLayout.ts';
export const MEADOW=Object.freeze({spacing:.53,chunk:12,near:18,mid:38,hysteresis:3,variants:8,revision:'masterplan-stable-meadow-v2'});
export type MeadowRoot={x:number;z:number;height:number;width:number;yaw:number;tint:number;variant:number;accent:'none'|'flower'|'leaf'};
export function randomMeadow(seed:number){let state=seed>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}}
export function scatterMasterplanMeadow(seed=20261202):MeadowRoot[]{
 const rng=randomMeadow(seed),out:MeadowRoot[]=[],s=MEADOW.spacing,b=PLAN.bounds;
 for(let z=b.minZ+s/2;z<b.maxZ;z+=s)for(let x=b.minX+s/2;x<b.maxX;x+=s){
  const xx=x+(rng()-.5)*s*.92,zz=z+(rng()-.5)*s*.92,zone=grassZone(xx,zz);
  if(xx<=b.minX+.16||xx>=b.maxX-.16||zz<=b.minZ+.16||zz>=b.maxZ-.16||zone==='none'||!bananaRootClear(xx,zz))continue;
  const patch=.5+.25*Math.sin(xx*.42+zz*.27)*Math.cos(zz*.35-xx*.19)+.2*Math.sin(xx*.12-zz*.29);
  const density=zone==='reserve'?.98:zone==='yard'?.71+.18*patch:.77+.20*patch;
  if(rng()>density)continue;
  const tint=rng(),height=(zone==='yard'?.085:zone==='reserve'?.19:.14)+(zone==='yard'?.075:.16)*(.4*patch+.6*rng());
  const r=riverAt(xx,zz),clear=earthWeight(xx,zz)<.045&&r.distance>r.half+1;
  const accentRandom=rng();
  const accent=clear&&!futureFarm(xx,zz)?(accentRandom<.022+patch*.015?'flower':accentRandom<.037+patch*.025?'leaf':'none'):'none';
  const profile=meadowBladeProfile(xx,zz),width=(.82+patch*.22+rng()*.18)*profile.width,yaw=rng()*Math.PI*2,variant=Math.floor(rng()*MEADOW.variants);
  if(profile.clear)out.push({x:xx,z:zz,height:height*profile.height,width,yaw,tint,variant,accent});
 }
 return out;
}
/** Same NW/SW/NE split as the actual Three.js terrain plane, 0.5m grid. */
export function triangleHeight(h00:number,h10:number,h01:number,h11:number,u:number,v:number){
 return u+v<=1?h00+(h10-h00)*u+(h01-h00)*v:h11+(h01-h11)*(1-u)+(h10-h11)*(1-v);
}
export function meadowLOD(distance:number,previous:0|1|2):0|1|2{
 const near=MEADOW.near+(previous===0?MEADOW.hysteresis:-MEADOW.hysteresis);
 const mid=MEADOW.mid+(previous<=1?MEADOW.hysteresis:-MEADOW.hysteresis);
 return distance<near?0:distance<mid?1:2;
}

/** Existing assets only. Keep the original front-yard sentinel and all
 * approved tree coordinates/trunk colliders; vary silhouettes elsewhere. */
export function masterplanTreeKind(index:number):'courtyard'|'shade'|'orchard'{
 return index===0||index===1?'courtyard':index%3===0||index%3===2?'shade':'orchard';
}

/** Reuse the existing hand-painted banana clump asset. Proposed placements
 * keep the house side clear, avoid the growing beds and leave reserve open. */
export const MASTERPLAN_BANANAS=Object.freeze([
 {x:-23.55,z:-10.25,scale:1.18,yaw:.38},
 {x:-41.7,z:-8.1,scale:1.12,yaw:1.8},
 {x:-41.4,z:-3.7,scale:.90,yaw:2.4},
 {x:-13.8,z:-5.9,scale:1.03,yaw:3.5}
]);
export function bananaRootClear(x:number,z:number){return MASTERPLAN_BANANAS.every(p=>Math.hypot(p.x-x,p.z-z)>.48*p.scale)}
