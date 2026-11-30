/** Scene-wide terrain authoring coordinates, in metres. One UV atlas domain.
 * These bounds are the current HOME_LANDSCAPE (88 x 94m), not a new map.
 * All weights, texture detail and vegetation read this SAME coordinate frame.
 */
export const WORLD_TERRAIN = Object.freeze({
  minX: -79, maxX: 9, minZ: -48, maxZ: 46,
  width: 88, depth: 94, maskSize: 512, revision: 'world-terrain-coordinate-mask-v2'
});
export type TerrainWeights = { grass:number; dirt:number; dry:number; roots:number };
type Waypoint = readonly [x:number,z:number,halfWidth:number];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const smooth=(lo:number,hi:number,x:number)=>{
  const t=clamp((x-lo)/(hi-lo)); return t*t*(3-2*t);
};
/** Absolute atlas UV; never normalize to an individual fence, patch or chunk. */
export function worldTerrainUV(x:number,z:number){
  return {u:(x-WORLD_TERRAIN.minX)/WORLD_TERRAIN.width,
    v:(z-WORLD_TERRAIN.minZ)/WORLD_TERRAIN.depth};
}
export function worldTerrainXZ(u:number,v:number){
  return {x:WORLD_TERRAIN.minX+u*WORLD_TERRAIN.width,
    z:WORLD_TERRAIN.minZ+v*WORLD_TERRAIN.depth};
}
// Authoring proposal based on existing house, gate and road coordinates.
// Keep the existing actual gate at (-16.5,9). No road crosses the garden.
export const HOME_TO_VILLAGE:readonly Waypoint[]= [
  [-32.5,-2.4,1.55],[-32.3,1.5,1.75],[-31.6,4.9,1.85],
  [-28.8,7.6,1.75],[-24.1,8.7,1.45],[-20.5,9.0,1.25],
  [-16.5,9,1.15],[-12,9,1.25],[-7,9.2,1.4],
  [-3,9.7,1.45],[1,10.5,1.55],[9,12.1,1.55]
];
const BRIDGE_TO_YARD:readonly Waypoint[]=[
  [-43.4,8.6,1.0],[-40.4,9.5,1.05],[-36.5,9.4,1.20],[-32.5,7.8,1.45],[-28.8,7.6,1.45]
];
const WELL_TO_YARD:readonly Waypoint[]=[
  [-39,4,.9],[-37.2,5.8,1.0],[-34.2,7.4,1.1],[-32.5,7.8,1.25]
];
function trail(x:number,z:number,points:readonly Waypoint[]):number {
  let cover=0;
  // A path widens and narrows over metres. Small notches fray only its shoulders.
  const widthScale = 1 + .12*Math.sin(x*.96+z*.37) + .07*Math.cos(z*1.30-x*.56);
  const fray = .14*Math.sin(x*2.6+z*3.7)*Math.sin(z*1.9-x*1.3);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz));
    const d=Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);
    const w=(a[2]+(b[2]-a[2])*t)*widthScale;
    // Low-amplitude frayed path margins, never parallel yellow stripes.
    cover=Math.max(cover,1-smooth(w*.48,w+.61,d+fray));
  }
  return cover;
}
export const MEADOW_EDGE=Object.freeze({
  revision:'defined-earth-fringe-v1',grassDirtLimit:.25,fringeStart:.035,fringeEnd:.25
});
export function definedEarthCoverage(raw:number){
  return smooth(.12,.82,raw);
}
export function meadowFringeWeight(dirt:number){
  return smooth(MEADOW_EDGE.fringeStart,.10,dirt)*(1-smooth(.17,MEADOW_EDGE.fringeEnd,dirt));
}
/** All channels are mutually exclusive and add to one. No hard fence mask. */
export function sampleWorldTerrain(x:number,z:number):TerrainWeights{
  const route=Math.max(trail(x,z,HOME_TO_VILLAGE),
    trail(x,z,BRIDGE_TO_YARD)*.96,trail(x,z,WELL_TO_YARD)*.90);
  // Broader, worn playable apron between the actual house front, well and
  // gate. Do not paint through the cultivated plot to its east or the fence.
  const gardenGuard=1-smooth(-28,-26.4,x)*(1-smooth(3.6,5.1,z));
  const yardWear=(1-smooth(.48,1,Math.hypot((x+30.3)/8.3,(z-5.8)/5.8)))*.88*gardenGuard;
  // House front wall is at z=-2.45; the entrance and apron share its axis.
  const apron=(1-smooth(4.6,6.1,Math.abs(x+32.5)))*
    smooth(-2.9,-2.1,z)*(1-smooth(.4,2.2,z))*.80;
  // Regrade only material coverage, preserving every surveyed path and
  // footprint. A compacted centre is clean earth; only the outer shoulder
  // blends into meadow. Root/grass scatter and atlas use this same value.
  const dirt=definedEarthCoverage(Math.max(route,yardWear,apron));
  const rootWear=(1-smooth(.55,2.5,Math.hypot(x+19.5,z-10.8)))*.65;
  const roots=(1-dirt)*rootWear;
  const dryPatch=.5+.23*Math.sin(x*.19+z*.13)*Math.cos(z*.23-x*.08)
    +.19*Math.sin(x*.37-z*.31)*Math.sin(z*.34+x*.11);
  const dry=(1-dirt-roots)*smooth(.48,.9,dryPatch)*.28;
  return {grass:1-dirt-roots-dry,dirt,dry,roots};
}
/** RGBA = grass, worn earth, dry meadow, root soil. No alpha transparency.
 * Row 0 is v=0, matching Three.js DataTexture with flipY=false.
 */
export function makeWorldTerrainMask(size:number=WORLD_TERRAIN.maskSize):Uint8Array{
  if(!Number.isInteger(size)||size<16||size>2048)throw new Error('Invalid world mask size');
  const data=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const {x,z}=worldTerrainXZ((i+.5)/size,(j+.5)/size);
    const w=sampleWorldTerrain(x,z);
    // Quantize with exact 255 total, preserving blend normalization.
    const r=Math.floor(w.grass*255),g=Math.floor(w.dirt*255),b=Math.floor(w.dry*255);
    const p=(j*size+i)*4;
    data[p]=r;data[p+1]=g;data[p+2]=b;data[p+3]=255-r-g-b;
  }
  return data;
}
