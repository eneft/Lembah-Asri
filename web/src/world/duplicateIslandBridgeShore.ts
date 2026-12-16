import * as T from 'three';
import {CONCEPT_BRIDGE_X,usesNaturalVillageBank} from './duplicateConceptLayout.ts';

export const BRIDGE_SHORE_ART='konsep-lama-bridge-shore-v1';
// [x, z, width, height]; shared with the water material so foam hugs real rocks.
export const BRIDGE_SHORE_ROCKS=[
 [2.22,3.11,1.23,.72],[11.12,3.22,1.36,.82],[3.77,7.91,1.18,.69],[13.90,7.82,1.27,.77],
] as const;
// COBBLES sit below the waterline, beyond the largest bank rocks.
export const BRIDGE_SHORE_COBBLES=[
 [1.55,3.78,.56,.21],[2.54,3.92,.43,.15],[11.51,3.96,.51,.19],
 [3.28,7.19,.63,.20],[4.33,7.13,.53,.17],[13.63,7.12,.66,.19],[14.47,7.20,.46,.16],
] as const;
const rng=(seed:number)=>{const x=Math.sin(seed*78.337+.159)*43758.5453;return x-Math.floor(x);};
const root=new T.Color('#526b27');
const tints=['#81913c','#8eab43','#9aab40','#b3b758','#577a33','#698b39'].map(c=>new T.Color(c));

/** One mesh for both sides, anchored on the landward shoulder, never in the bridge approach. */
export function bridgeShorePlants(){
 const positions:number[]=[],colors:number[]=[];
 const v=(x:number,y:number,z:number,c:T.Color)=>{positions.push(x,y,z);colors.push(c.r,c.g,c.b);};
 for(const side of [-1,1]){
  const edge=side<0?2.5:8.5;
  for(let i=0;i<57;i++){
   const s=i+side*83;
   const x=-2.8+i*.355+rng(s)*.29;
   if(!usesNaturalVillageBank(x,edge)||Math.abs(x-CONCEPT_BRIDGE_X)<2.04||rng(s+4)<.20)continue;
   const habitat=.5+.5*Math.sin(x*1.19+side*2.3);
   const tall=habitat>.66 && rng(s+9)>.32;
   const z=edge+side*(.08+rng(s+11)*(tall?.28:.84));
   for(let j=0;j<(tall?12:7);j++){
    const a=s*29+j;
    const px=x+(rng(a+111)-.5)*(tall?.61:.51),pz=z+side*rng(a+29)*.25;
    const angle=rng(a+5)*Math.PI*2,dx=Math.cos(angle),dz=Math.sin(angle);
    const lean=tall?.14+rng(a+17)*.20:.04+rng(a+17)*.11;
    const h=tall?.25+rng(a+22)*.36:.09+rng(a+22)*.13;
    const width=(tall&&j%4===0?.060:.014)+rng(a+41)*(tall?.035:.016);
    const c=tints[Math.floor(rng(a+6)*tints.length)];
    const tip=c.clone().lerp(tints[3],.24);
    const y=-.022;
    const bx=px+dx*lean*.32,bz=pz+dz*lean*.32;
    // Kink near 60% height gives a bent blade, not a row of straight spikes.
    v(px-dz*width*.42,y,pz+dx*width*.42,root);v(px+dz*width*.42,y,pz-dx*width*.42,root);
    v(bx+dz*width*.60,y+h*.63,bz-dx*width*.60,c);
    v(px-dz*width*.42,y,pz+dx*width*.42,root);v(bx+dz*width*.60,y+h*.63,bz-dx*width*.60,c);
    v(bx-dz*width*.60,y+h*.63,bz+dx*width*.60,c);
    v(bx-dz*width*.60,y+h*.63,bz+dx*width*.60,c);v(bx+dz*width*.60,y+h*.63,bz-dx*width*.60,c);
    v(px+dx*lean,y+h,pz+dz*lean,tip);
   }
   if(!tall&&rng(s+50)>.63)for(let j=0;j<4;j++){
    const px=x+(rng(s+j*3)-.5)*.36,pz=z+side*(.18+rng(s+j*8)*.23),y=.14+rng(s+j*6)*.09;
    const stem=tints[4];
    v(px-.007,-.022,pz,root);v(px+.007,-.022,pz,root);v(px,y,pz,stem);
    v(px,-.022,pz-.007,root);v(px,-.022,pz+.007,root);v(px,y,pz,stem);
    const petals=new T.Color(rng(s+87)>.66?'#e7c661':'#deddb4');
    for(let p=0;p<4;p++){
     const a=p*Math.PI/2+j,dx=Math.cos(a),dz=Math.sin(a);
     v(px,y,pz,petals);v(px+dx*.035-dz*.017,y+.016,pz+dz*.035+dx*.017,petals);
     v(px+dx*.035+dz*.017,y+.008,pz+dz*.035-dx*.017,petals);
    }
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));
 mesh.name=BRIDGE_SHORE_ART;mesh.receiveShadow=true;
 return mesh;
}
