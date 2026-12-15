import * as T from 'three';
import {batch} from './duplicateConceptDressing.ts';
import {CONCEPT_LANES} from './duplicateConceptLayout.ts';
import {islandLandContains} from './duplicateIslandLayout.ts';
export const ISLAND_VILLAGE_ROAD='konsep-lama-village-road-v1';
const hash=(i:number)=>{const v=Math.sin(i*89.53+12.21)*18330.128;return v-Math.floor(v);};

export function villageRoadSpan(x:number,z:number,width:number){
 // Keep the authored centerline. Broad variation only, not repeated scallops.
 return width*(1.012+.073*Math.sin(x*.69+z*.43)+.045*Math.cos(z*.91-x*.28));
}
export function villageRoadCrown(cross:number){
 const inner=Math.max(0,1-cross*cross);
 return .017*inner*inner;
}
/** A single batch of low, partially embedded stones on the shoulders.
 * None change the walking/collision mesh, wide market squares or bridge deck. */
export function villageRoadChips(){
 const result:{x:number;z:number;y:number;w:number;h:number;d:number;yaw:number;variant:number}[]=[];
 for(const [i,lane] of CONCEPT_LANES.slice(0,-1).entries()){
  if(i===4)continue; // This is the central market apron, not a narrow trail.
  const curve=new T.CatmullRomCurve3(lane.points.map(([x,z])=>new T.Vector3(x,0,z)));
  const length=curve.getLength(),offset=new T.Vector3();
  for(let s=.8,k=0;s<length-.45;k++,s+=.86+hash(i*399+k+79)*.75){
   const n=i*713+k;if(hash(n+54)<.17)continue;
   const t=s/length,c=curve.getPointAt(t),tan=curve.getTangentAt(t);
   const side=hash(n+911)>.51?-1:1,cross=side*(.66+.26*hash(n+419));
   offset.set(-tan.z,0,tan.x);
   c.addScaledVector(offset,cross*villageRoadSpan(c.x,c.z,lane.width));
   if(!islandLandContains(c.x,c.z)||c.x>5.28&&c.x<8.72&&(c.z<9.12&&c.z>1.98))continue;
   const w=.07+.10*hash(n+155),h=.034+.036*hash(n+178);
   result.push({x:c.x,z:c.z,y:(lane.level??.011)+villageRoadCrown(cross)-.012,w,h,d:w*(.54+.44*hash(n+89)),yaw:Math.PI*2*hash(n+613),variant:Math.floor(5*hash(n+880))});
  }
 }
 return result;
}
export function mountVillageRoadChips(scene:T.Scene){
 const s=batch(scene,false),rock=new T.DodecahedronGeometry(.63,0);
 const colors=['#ac9376','#b19d81','#868376','#b3a48f','#977e65'];
 const chips=villageRoadChips();
 for(const [i,p] of chips.entries()){
  s.add(rock,p.x,p.y,p.z,p.w,p.h,p.d,p.yaw,colors[p.variant],.14);
  if(hash(i+470)>.54){
   const x=p.x+Math.cos(p.yaw)*p.w*1.2,z=p.z+Math.sin(p.yaw)*p.w*1.2;
   s.add(rock,x,p.y-.007,z,p.w*.52,p.h*.62,p.d*.7,p.yaw+.55,colors[(p.variant+2)%5],.24);
  }
 }
 if(chips.length)s.flush('Batu kerikil tertanam di bahu jalan desa');
 rock.dispose();
 return chips.length;
}
