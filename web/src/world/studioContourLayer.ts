import * as THREE from 'three';
import {TERRAIN_SCULPT_SIZE,type ReleaseTerrainPaint} from './studioReleaseData.ts';
import {TERRAIN_NEUTRAL,packTerrainMask,readTerrainMask} from './studioTerrainMask.ts';
import {CONTOUR_MAX_UNITS,CONTOUR_METRES_PER_UNIT,contourBounds,contourWeight,sampleContourRaw,stampContour,type SculptMode} from './studioContourData.ts';
import {triangleHeight} from './masterplanMeadowLayout.ts';

export function createStudioContourLayer(g:THREE.BufferGeometry){
 const {minX,minZ,maxX,maxZ}=contourBounds,w=(maxX-minX)*2+1,h=(maxZ-minZ)*2+1;
 const position=g.getAttribute('position'),base=new Float32Array(position.count),protection=new Float32Array(position.count);
 if(position.count!==w*h)throw Error('Unexpected sculpt terrain grid');
 const bytes=new Uint8Array(w*h).fill(TERRAIN_NEUTRAL);
 const data=readTerrainMask(null,TERRAIN_SCULPT_SIZE);
 for(let i=0;i<position.count;i++){
  base[i]=position.getY(i);protection[i]=contourWeight(position.getX(i),position.getZ(i));
 }
 const tex=new THREE.DataTexture(bytes,w,h,THREE.RedFormat,THREE.UnsignedByteType);
 tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
 const uniforms={studioContourMap:{value:tex},studioContourFrames:{value:new THREE.Vector4(minX,minZ,w,h)}};
 let pending=0,revision=0;
 function flush(){
  if(!pending)return;
  cancelAnimationFrame(pending);pending=0;
  for(let i=0;i<position.count;i++){
   const units=Math.max(-CONTOUR_MAX_UNITS,Math.min(CONTOUR_MAX_UNITS,sampleContourRaw(data,position.getX(i),position.getZ(i))));
   const code=Math.round(units*protection[i]);bytes[i]=TERRAIN_NEUTRAL+code;
   position.setY(i,base[i]+code*CONTOUR_METRES_PER_UNIT);
  }
  position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();tex.needsUpdate=true;revision++;
 }
 function queue(){if(!pending)pending=requestAnimationFrame(flush);}
 function deltaAt(x:number,z:number){
  const gx=THREE.MathUtils.clamp((x-minX)*2,0,w-1),gz=THREE.MathUtils.clamp((z-minZ)*2,0,h-1);
  const i=Math.min(w-2,Math.floor(gx)),j=Math.min(h-2,Math.floor(gz)),at=j*w+i;
  return (triangleHeight(bytes[at],bytes[at+1],bytes[at+w],bytes[at+w+1],gx-i,gz-j)-TERRAIN_NEUTRAL)*CONTOUR_METRES_PER_UNIT;
 }
 return {uniforms,deltaAt,flush,get revision(){return revision},snapshot:()=>data.slice(),
  replace(value:Uint8Array){data.set(value);queue();},restore(contour:ReleaseTerrainPaint|null){data.set(readTerrainMask(contour,TERRAIN_SCULPT_SIZE));queue();},
  encode:()=>packTerrainMask(data,TERRAIN_SCULPT_SIZE),stamp(before:Uint8Array,x:number,z:number,r:number,strength:number,mode:SculptMode){
   const changed=stampContour(data,before,x,z,r,strength,mode);if(changed)queue();return changed;
  }};
}
export type StudioContourLayer=ReturnType<typeof createStudioContourLayer>;

/** Move roots of instanced grass/flowers with the actual grid, not just the terrain mesh. */
export function attachMeadowContour(material:THREE.MeshBasicMaterial,layer:StudioContourLayer){
 const previous=material.onBeforeCompile,base=material.customProgramCacheKey();
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer);
  Object.assign(shader.uniforms,layer.uniforms);
  shader.vertexShader=`uniform sampler2D studioContourMap;uniform vec4 studioContourFrames;\n`+shader.vertexShader.replace('#include <project_vertex>',`
  vec2 contourRoot=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;
  vec2 contourUV=((contourRoot-studioContourFrames.xy)*2.+.5)/studioContourFrames.zw;
  transformed.y+=(texture2D(studioContourMap,contourUV).r*255.-128.)*${CONTOUR_METRES_PER_UNIT}/max(.001,length(instanceMatrix[1].xyz));
  #include <project_vertex>
  `);
 };
 material.customProgramCacheKey=()=>base+'-studio-contour';
}
