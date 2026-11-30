// Node 22: node --experimental-strip-types scripts/export-world-terrain-layout.mjs
// A survey-style top-down diagram derived from actual mask and scene positions.
import {mkdirSync,writeFileSync} from 'node:fs';
import {WORLD_TERRAIN as W,sampleWorldTerrain,HOME_TO_VILLAGE} from '../src/world/worldTerrainMasks.ts';
import {creekCenterX,creekWidth} from '../src/world/creekCourse.ts';
import {GARDEN} from '../src/world/gardenLayout.ts';
import {HOME} from '../src/world/homeStage.ts';
import {homeBoundaryTrees} from '../src/world/homeLandscape.ts';
const S=8,ox=40,oy=40;
const X=x=>ox+(x-W.minX)*S,Y=z=>oy+(W.maxZ-z)*S;
const svg=['<svg xmlns="http://www.w3.org/2000/svg" width="850" height="850" viewBox="0 0 850 850">','<rect width="850" height="850" fill="#f7f3e8"/>','<g>'];
for(let z=W.minZ;z<W.maxZ;z++)for(let x=W.minX;x<W.maxX;x++){
  const w=sampleWorldTerrain(x+.5,z+.5);
  const rgb=[139+49*w.dirt+12*w.dry,168-7*w.dirt-9*w.roots,94+25*w.dirt-12*w.roots].map(Math.round);
  svg.push('<rect x="'+X(x)+'" y="'+Y(z+1)+'" width="8.2" height="8.2" fill="rgb('+rgb.join(',')+')"/>');
}
const edge=(side)=>Array.from({length:95},(_,i)=>{const z=W.minZ+i;return X(creekCenterX(z)+side*creekWidth(z)/2)+','+Y(z)});
svg.push('<polygon fill="#76aeb4" points="'+[...edge(-1),...edge(1).reverse()].join(' ')+'"/>');
const rect=(x,z,w,d,fill)=>svg.push('<rect x="'+X(x-w/2)+'" y="'+Y(z+d/2)+'" width="'+w*S+'" height="'+d*S+'" rx="2" fill="'+fill+'" stroke="#534f3d"/>');
rect(HOME.house.x,HOME.house.z,HOME.house.width,HOME.house.depth,'#bd765c');
rect(GARDEN.x,GARDEN.z,GARDEN.width,GARDEN.depth,'#99794e');
rect(-22,-10.4,4.5,3.5,'#9c7555');
rect(-45.5,8.6,7,2.7,'#b48a5f');
const runs=[[-30.5,-16.5,27,'x'],[-31,15,26,'x'],[-16.8,-6.2,19,'z'],[-16.8,13.7,2.6,'z'],[-43.8,-11.6,9.3,'z'],[-43.8,13.7,2.6,'z']];
for(const [x,z,len,axis] of runs){const dx=axis==='x'?len/2:0,dz=axis==='z'?len/2:0;svg.push('<line x1="'+X(x-dx)+'" y1="'+Y(z-dz)+'" x2="'+X(x+dx)+'" y2="'+Y(z+dz)+'" stroke="#63553c" stroke-width="3"/>')}
for(const p of homeBoundaryTrees())svg.push('<circle cx="'+X(p.x)+'" cy="'+Y(p.z)+'" r="9" fill="#557e44" stroke="#385d36"/>');
svg.push('<polyline points="'+HOME_TO_VILLAGE.map(([x,z])=>X(x)+','+Y(z)).join(' ')+'" fill="none" stroke="#8a613c" stroke-dasharray="4 4" stroke-width="1.5"/>');
for(const [name,x,z] of [['Rumah',HOME.house.x,HOME.house.z],['Kebun',GARDEN.x,GARDEN.z],['Gudang',-22,-10.4],['Sumur',HOME.well.x,HOME.well.z],['Jembatan',-45.5,8.6],['Gerbang',HOME.gate.x,HOME.gate.z],['Jalan desa',3,11]]){
  svg.push('<circle cx="'+X(x)+'" cy="'+Y(z)+'" r="3" fill="#38362c"/><text x="'+(X(x)+5)+'" y="'+(Y(z)-5)+'" font-size="11" font-family="sans-serif" fill="#2b2b23" stroke="#fff8e8" stroke-width="2" paint-order="stroke">'+name+'</text>');
}
svg.push('</g><text x="40" y="24" font-size="16" font-family="sans-serif" fill="#38362c">Lembah Asri · 88 × 94 m · World X/Z survey</text><text x="40" y="820" font-size="12" font-family="sans-serif" fill="#38362c">Green: meadow · Beige: coordinate dirt mask · Blue: creek · dashed: actual path centerline</text></svg>');
mkdirSync('artifacts/terrain-layout',{recursive:true});
writeFileSync('artifacts/terrain-layout/world-layout.svg',svg.join('\n'));
console.log('Coordinate terrain layout saved to artifacts/terrain-layout/world-layout.svg');
