import * as THREE from 'three';

// Additional burial, measured in world metres; collider and X/Z stay fixed.
export const FRONT_TREE_SINK=.25;

/** The uploaded tree has one mesh/material for both wood and leaves.
 * Select only green upper-canopy triangles using the original albedo UVs.
 * Reuse the exact texture and normals; never duplicate the trunk or roots.
 * Called after original placement so the base tree scale is unchanged.
 */
export function thickenFrontTreeCanopy(root:THREE.Object3D):number{
 const meshes:THREE.Mesh[]=[];
 root.traverse(o=>{if(o instanceof THREE.Mesh)meshes.push(o)});
 let added=0;
 for(const mesh of meshes){
  const geo=mesh.geometry as THREE.BufferGeometry;
  const pos=geo.getAttribute('position'),uv=geo.getAttribute('uv'),idx=geo.getIndex();
  const mat=mesh.material;
  if(!pos||!uv||!idx||Array.isArray(mat)||!(mat instanceof THREE.MeshBasicMaterial)||!mat.map||!mat.map.image)continue;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)continue;
  let pixels:Uint8ClampedArray;
  try{ctx.drawImage(mat.map.image as CanvasImageSource,0,0,1024,1024);pixels=ctx.getImageData(0,0,1024,1024).data}
  catch(error){console.warn('Could not sample front tree foliage atlas',error);continue}
  geo.computeBoundingBox();
  const bounds=geo.boundingBox!;
  const height=bounds.max.y-bounds.min.y;
  if(height<=0)continue;
  const minY=bounds.min.y+height*.40;
  const center=bounds.getCenter(new THREE.Vector3());
  center.y=bounds.min.y+height*.71;
  const flipY=mat.map.flipY;
  function green(u:number,v:number){
   const px=Math.min(1023,Math.max(0,Math.floor(u*1024)));
   const py=Math.min(1023,Math.max(0,Math.floor((flipY?1-v:v)*1024)));
   const k=(py*1024+px)*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
   return g>r*1.06&&g>b*1.15;
  }
  const selected:number[]=[];
  for(let i=0;i<idx.count;i+=3){
   const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);
   if(Math.min(pos.getY(a),pos.getY(b),pos.getY(c))<minY)continue;
   const au=uv.getX(a),av=uv.getY(a),bu=uv.getX(b),bv=uv.getY(b),cu=uv.getX(c),cv=uv.getY(c);
   const votes=Number(green((au+bu+cu)/3,(av+bv+cv)/3))
    +Number(green(.6*au+.2*bu+.2*cu,.6*av+.2*bv+.2*cv))
    +Number(green(.2*au+.6*bu+.2*cu,.2*av+.6*bv+.2*cv))
    +Number(green(.2*au+.2*bu+.6*cu,.2*av+.2*bv+.6*cv));
   if(votes>=3)selected.push(a,b,c);
  }
  if(!selected.length)continue;
  const foliage=geo.clone();
  foliage.setIndex(selected);
  foliage.clearGroups();
  // Two compact overlapping layers within the existing crown silhouette.
  // Transform about the crown centre, not the ground origin.
  const layers=[{yaw:.69,sx:.96,sy:.94,sz:1.02,x:.035,z:-.025,y:.018},
                {yaw:-.93,sx:.91,sy:.92,sz:.98,x:-.032,z:.03,y:-.014}];
  for(const [i,cfg] of layers.entries()){
   const layer=new THREE.Mesh(foliage,mat);
   layer.name='Front courtyard tree — supplemental leaves '+(i+1);
   layer.scale.set(cfg.sx,cfg.sy,cfg.sz);
   layer.rotation.y=cfg.yaw;
   const transformed=center.clone().multiply(layer.scale).applyAxisAngle(new THREE.Vector3(0,1,0),cfg.yaw);
   layer.position.copy(center).sub(transformed).add(new THREE.Vector3(cfg.x*height,cfg.y*height,cfg.z*height));
   layer.castShadow=true;
   layer.receiveShadow=false;
   mesh.add(layer);
   added+=selected.length/3;
  }
 }
 return added;
}
