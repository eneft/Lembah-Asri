import {meadowCluster,meadowGrowth} from './masterplanMeadowStructure.ts';
import {PLAN,RIVER,planHeight,grassZone,earthWeight,riverAt,futureFarm} from './masterplanLayout.ts';
export const MEADOW=Object.freeze({spacing:.43,chunk:12,near:18,mid:38,hysteresis:3,variants:8,revision:'masterplan-stable-meadow-v5'});
export type MeadowRoot={x:number;z:number;height:number;width:number;yaw:number;tint:number;variant:number;accent:'none'|'flower'|'leaf'};
export function randomMeadow(seed:number){let state=seed>>>0;return()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}}
export function scatterMasterplanMeadow(seed=20261202):MeadowRoot[]{
 const rng=randomMeadow(seed),out:MeadowRoot[]=[],s=MEADOW.spacing,b=PLAN.bounds;
 for(let z=b.minZ+s/2;z<b.maxZ;z+=s)for(let x=b.minX+s/2;x<b.maxX;x+=s){
  const xx=x+(rng()-.5)*s*.72,zz=z+(rng()-.5)*s*.72,zone=grassZone(xx,zz);
  if(xx<=b.minX+.16||xx>=b.maxX-.16||zz<=b.minZ+.16||zz>=b.maxZ-.16||zone==='none'||!bananaRootClear(xx,zz))continue;
  const patch=meadowCluster(xx,zz);
  const density=.94+.06*patch;
  if(rng()>density)continue;
  const tint=rng(),growth=meadowGrowth(xx,zz,rng());
  const r=riverAt(xx,zz),clear=earthWeight(xx,zz)<.045&&r.distance>r.half+1;
  const accentRandom=rng();
  const shelterCluster=growth.fence*.016+Math.max(0,growth.height-.16)*.09;
  const accent=clear&&!futureFarm(xx,zz)?(accentRandom<.019+patch*.026?'flower':accentRandom<.034+patch*.034+shelterCluster?'leaf':'none'):'none';
  const width=growth.width*(.93+rng()*.14),yaw=rng()*Math.PI*2,variant=Math.floor(rng()*MEADOW.variants);
  if(growth.clear)out.push({x:xx,z:zz,height:growth.height,width,yaw,tint,variant,accent});
 }
 // A separate seed preserves existing meadow positions, flowers and paths.
 for(const root of out){
  const r=riverAt(root.x,root.z),gap=r.distance-r.half;
  if(gap>2.8||planHeight(root.x,root.z)<r.water+.055||earthWeight(root.x,root.z)>.04)continue;
  const blend=Math.min(1,(2.8-gap)/1.4);
  root.height+=blend*(.14+.08*root.tint);
  root.width*=1+.24*blend;
 }
 const bank=randomMeadow(seed^0x43baf);
 for(let i=1;i<RIVER.length;i++){
  const [ax,az]=RIVER[i-1],[bx,bz]=RIVER[i];
  const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
  const count=Math.ceil(len/.39);
  for(let j=0;j<count;j++){
   const t=(j+bank())/count,cx=ax+t*dx,cz=az+t*dz;
   const half=riverAt(cx,cz).half;
   for(const side of [-1,1])for(let row=0;row<6;row++){
    const offset=side*(half+.62+(row+bank())*.32);
    const x=cx-dz/len*offset,z=cz+dx/len*offset;
    if(x<b.minX+.2||x>b.maxX-.2||z<b.minZ+.2||z>b.maxZ-.2)continue;
    if(Math.abs(x-PLAN.bridge.x)<1.85&&Math.abs(z-PLAN.bridge.z)<5)continue;
    const r=riverAt(x,z),gap=r.distance-r.half,patch=meadowCluster(x,z);
    if(gap<.6||bank()>(.69+.31*patch)*(1-Math.max(0,gap-1.55)/1.42))continue;
    if(planHeight(x,z)<r.water+.055||grassZone(x,z)==='none'||futureFarm(x,z)||earthWeight(x,z)>.04||!bananaRootClear(x,z))continue;
    const growth=meadowGrowth(x,z,bank());
    if(!growth.clear)continue;
    const height=.16+.21*patch+.18*bank()+.12*growth.height;
    out.push({x,z,height,width:growth.width*(1.08+.34*bank()),yaw:bank()*Math.PI*2,
     tint:bank(),variant:Math.floor(bank()*MEADOW.variants),accent:'none'});
   }
  }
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


