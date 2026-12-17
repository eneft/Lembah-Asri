import {TERRAIN_PAINT_SIZE as SIZE} from './studioReleaseData.ts';
import type {PaintBounds} from './studioTerrainMask.ts';
/** Persistent atlas indices: append at the next available index, never reorder. */
export const STUDIO_SURFACE_ATLAS='./textures/terrain/studio-surface-atlas-v1.webp';
export const STUDIO_SURFACES=[
 ['Rumput','Meadow Konsep Lama','konsep-lama/meadow.webp'],
 ['Rumput','Rumput Rumah Masa Kecil','terrain/home_unified_meadow.webp'],
 ['Rumput','Rumput musim semi','konsep-lama/spring-turf.webp'],
 ['Rumput','Padang tepian sungai','terrain/creek_meadow.webp'],
 ['Rumput','Rumput desa lukis','terrain/village_grass_painted.webp'],
 ['Rumput','Rumput pinggir jalan','terrain/village_verge_grass.jpg'],
 ['Tanah','Jalan desa Konsep Lama','konsep-lama/lane.webp'],
 ['Tanah','Tanah pekarangan','terrain/home_courtyard.webp'],
 ['Tanah','Jalur bukit hangat','konsep-lama/spring-footpath.webp'],
 ['Tanah','Tanah kebun','terrain/home_garden_soil.webp'],
 ['Tanah','Tanah hand-painted','terrain/soil_handpainted.webp'],
 ['Tebing','Batu berbidang','konsep-lama/outcrop.webp'],
 ['Tebing','Batu terakota','konsep-lama/outcrop-terracotta.webp'],
 ['Tebing','Batu Map Baru','terrain/island_rock_map_baru_02.webp'],
 ['Tepian','Tanah tepian sungai','terrain/creek_bank_painted.webp'],
 ['Tepian','Kerikil sungai','terrain/creek_cobbles.webp'],
] as const;
const NEUTRAL=128; // Matches the existing cropped mask serializer. Zero weight, not material 8.
export function stampStudioSurface(mask:Uint8Array,bounds:PaintBounds,x:number,z:number,brush:{radius:number;strength:number;hardness:number;material:number},before:Uint8Array){
 const {radius:r,hardness,material}=brush;
 const sx=(bounds.maxX-bounds.minX)/SIZE,sz=(bounds.maxZ-bounds.minZ)/SIZE;
 const i0=Math.max(0,Math.floor((x-r-bounds.minX)/sx)),i1=Math.min(SIZE-1,Math.floor((x+r-bounds.minX)/sx));
 const j0=Math.max(0,Math.floor((z-r-bounds.minZ)/sz)),j1=Math.min(SIZE-1,Math.floor((z+r-bounds.minZ)/sz));
 let changed=false;
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const d=Math.hypot(bounds.minX+(i+.5)*sx-x,bounds.minZ+(j+.5)*sz-z)/r;
  if(d>=1)continue;
  const t=Math.max(0,(d-hardness)/(1-hardness)),a=brush.strength*(1-t*t*(3-2*t));
  if(a<=0)continue;
  const k=j*SIZE+i,old=mask[k],start=before[k],w=start&15,id=start>>4;
  let next:number;
  if(material<0){const n=Math.round(w*(1-a));next=n>0?id*16+n:NEUTRAL;if((old&15)<=(next&15))continue;}
  else if(w===0||id===material){const n=Math.round(w+(15-w)*a);if(n===0||((old>>4)===material&&(old&15)>=n))continue;next=material*16+n;}
  else{
   const n=Math.round(15*a);
   if(n<3)continue;
   // Never synthesize a third material by interpolating the indices.
   if((old>>4)===material&&(old&15)>=n)continue;
   next=material*16+n;
  }
  if(old!==next){mask[k]=next;changed=true;}
 }
 return changed;
}
export const studioSurfaceGLSL=`
uniform sampler2D studioSurfaceMask, studioSurfaceAtlas;
vec4 studioSurfaceSample(vec2 cell,vec3 p,float k){
 float raw=floor(texture2D(studioSurfaceMask,(cell+.5)/float(${SIZE})).r*255.+.5);
 float id=floor(raw/16.);
 float amt=mod(raw,16.)/15.;
 if(amt<.01)return vec4(0.);
 vec2 grid=vec2(mod(id,4.),floor(id*.25));
 vec2 xy=mix(p.xz,mix(p.xy,p.zy,k),step(10.5,id)*(1.-step(13.5,id)));
 vec2 uv=(grid*256.+4.+fract(xy*.38)*248.)/1024.;
 return vec4(texture2D(studioSurfaceAtlas,uv).rgb*amt,amt);
}
vec3 studioSurfaceColor(vec3 base,vec3 p,float cliffAxis){
 vec2 q=(p.xz-studioTerrainRect.xy)/studioTerrainRect.zw*float(${SIZE})-.5;
 vec2 cell=floor(q),f=fract(q);
 vec4 a=mix(studioSurfaceSample(cell,p,cliffAxis),studioSurfaceSample(cell+vec2(1.,0.),p,cliffAxis),f.x);
 vec4 b=mix(studioSurfaceSample(cell+vec2(0.,1.),p,cliffAxis),studioSurfaceSample(cell+vec2(1.),p,cliffAxis),f.x);
 vec4 blend=mix(a,b,f.y);
 return base*(1.-blend.a)+blend.rgb*.78;
}`;
