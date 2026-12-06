import * as THREE from 'three';
import {mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {TREE_03_MATERIAL} from './importedTree03.ts';

/** Tree 912 has a shared 512px foliage/bark atlas. This rectangle is entirely
 * inside the longitudinal wood grain in its lower-right quadrant, away from
 * the leaves and cutout boundary. Coordinates are in authored image pixels. */
export const BARK_REFERENCE_RECT=Object.freeze({x:315,y:305,width:80,height:170});
const REVISION='courtyard-bark-from-912-v1';

function extractBarkAtlas(reference:THREE.Texture,original:THREE.Texture){
 const image=reference.image, target=original.image;
 if(!image||image.width!==512||image.height!==512||!target?.width||!target?.height)throw Error('Unexpected tree bark atlas dimensions');
 const canvas=document.createElement('canvas');
 canvas.width=target.width;canvas.height=target.height;
 const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Could not create bark transfer canvas');
 const tile=document.createElement('canvas');tile.width=160;tile.height=340;
 const brush=tile.getContext('2d');
 if(!brush)throw Error('Could not create bark tile');
 const {x,y,width,height}=BARK_REFERENCE_RECT;
 // Mirror the source grain on the tile boundaries rather than introducing
 // sharp repeating seams. No pixels from the leaf area enter this map.
 for(let row=0;row<2;row++)for(let col=0;col<2;col++){
  brush.save();
  brush.translate(col*width+(col?width:0),row*height+(row?height:0));
  brush.scale(col?-1:1,row?-1:1);
  brush.drawImage(image,x,y,width,height,0,0,width,height);
  brush.restore();
 }
 // Retain the target UV layout. A long vertical repeat follows the authored
 // bark islands and the existing vertex colors retain trunk/branch shading.
 const tileW=canvas.width/4,tileH=canvas.height/2;
 for(let j=0;j<2;j++)for(let i=0;i<4;i++)ctx.drawImage(tile,i*tileW,j*tileH,tileW,tileH);
 const map=original.clone();
 map.source=new THREE.Source(canvas);
 map.name=REVISION;
 map.colorSpace=THREE.SRGBColorSpace;
 map.anisotropy=4;
 map.needsUpdate=true;
 return map;
}

/** Only the opaque Kulit kayu primitive is touched. The Daun primitive,
 * original canopy alpha, positions, UVs and world collision stay unchanged.
 * Exact/near-exact vertex welding is optional, keeps all attributes and
 * never deletes faces or alters foliage; retain the mesh if no gain. */
export function transferCourtyardBark(target:THREE.Group,reference:THREE.Group){
 let sourceMap:THREE.Texture|undefined;
 reference.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(m instanceof THREE.MeshBasicMaterial&&m.name===TREE_03_MATERIAL&&m.map)sourceMap=m.map;
  }
 });
 if(!sourceMap)throw Error('Missing original 912 bark reference atlas');
 const prepared=new Map<THREE.Material,THREE.Material>();
 let trunks=0;
 target.traverse(o=>{
  if(!(o instanceof THREE.Mesh))return;
  const materials=Array.isArray(o.material)?o.material:[o.material];
  if(!materials.some(m=>m.name==='Kulit kayu'))return;
  const repaint=(m:THREE.Material)=>{
   if(m.name!=='Kulit kayu'||!(m instanceof THREE.MeshBasicMaterial)||!m.map)return m;
   const existing=prepared.get(m);if(existing)return existing;
   const bark=m.clone();
   bark.map=extractBarkAtlas(sourceMap!,m.map);
   bark.toneMapped=false;bark.needsUpdate=true;
   bark.userData={...m.userData,barkReference:'tree_912_stage03',barkRevision:REVISION};
   prepared.set(m,bark);return bark;
  };
  const changed=materials.map(repaint);
  if(!changed.some((m,i)=>m!==materials[i]))return;
  o.material=Array.isArray(o.material)?changed:changed[0];
  // Only weld a dedicated bark mesh. Mixed-material geometry must stay intact.
  if(materials.every(m=>m.name==='Kulit kayu')&&o.geometry.getAttribute('uv')){
   const old=o.geometry,merged=mergeVertices(old,1e-6);
   const before=old.getAttribute('position').count,after=merged.getAttribute('position').count;
   const count=(g:THREE.BufferGeometry)=>g.index?.count??g.getAttribute('position').count;
   if(after<before&&count(merged)===count(old)){
    merged.computeBoundingBox();merged.computeBoundingSphere();o.geometry=merged;
   }else merged.dispose();
   o.userData.barkVerticesBefore=before;
   o.userData.barkVerticesAfter=o.geometry.getAttribute('position').count;
  }
  trunks++;
 });
 target.userData.barkTransfer=REVISION;
 return trunks;
}
