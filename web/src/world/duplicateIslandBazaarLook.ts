import * as T from 'three';

export const ISLAND_BAZAAR_LOOK='island-bazaar-daylight-v1';
/** An original, inexpensive art direction pass, not a reproduction of a proprietary shader.
 * Only the six-area Konsep Lama uses it; retain an exact baseline for comparison. */
export function islandBazaarLook(fullIsland:boolean,look:string|null){return fullIsland&&look!=='classic';}

export function configureIslandBazaarDaylight(scene:T.Scene,renderer:Pick<T.WebGLRenderer,'toneMappingExposure'>,hemi:T.HemisphereLight,sun:T.DirectionalLight){
 scene.background=new T.Color('#9fd6f0');
 scene.fog=new T.FogExp2('#bddfe7',.0040);
 renderer.toneMappingExposure=1.03;
 // Warm direct light over a cool sky fill. Lower contrast in deep shadows
 // and keep the same single shadow map rather than adding more lights/passes.
 hemi.color.set('#edf8ff');hemi.groundColor.set('#a8b2a1');hemi.intensity=2.10;
 sun.color.set('#fff5df');sun.intensity=1.97;sun.shadow.intensity=.82;
}
const landGrade=`
   vec3 asriDay = max(gl_FragColor.rgb,vec3(0.));
   float asriValue = dot(asriDay,vec3(.2126,.7152,.0722));
   float asriShade = 1.-smoothstep(.025,.52,asriValue);
   asriDay += vec3(.010,.016,.022)*asriShade;
   float asriLeaf = smoothstep(.007,.16,asriDay.g-asriDay.r)*smoothstep(.022,.20,asriDay.g-asriDay.b);
   // Spring greens pick up a little more brightness and blue, not synthetic neon.
   asriDay = mix(asriDay,asriDay*vec3(.915,1.11,1.105)+vec3(.002,.007,.004),asriLeaf*.74);
   asriDay = mix(asriDay,vec3(asriValue)+vec3(.019,.016,.012),.032);
   gl_FragColor.rgb = max(asriDay,vec3(0.));
`;
const waterGrade=`
   vec3 asriWater = max(gl_FragColor.rgb,vec3(0.));
   float asriCyan = smoothstep(.018,.20,asriWater.b-asriWater.r);
   // Keep white falling water, translucent edges, and foam authored.
   gl_FragColor.rgb = mix(asriWater,asriWater*vec3(.99,1.06,1.11)+vec3(.014,.023,.025),.38+.21*asriCyan);
`;
const waterName=/Laut sekitar pulau|Hulu, air terjun, sungai dan muara|Danau Bukit|Telaga Bukit|Permukaan_Air/i;

export const ISLAND_BANANA_BASE='pisang-base-color-v1';
/** Keep the uploaded atlas, UVs, silhouette and light response, without extra tint or surface maps. */
export function applyIslandBananaBase(root:T.Object3D){
 const seen=new Set<T.Material>();
 root.traverse(node=>{
  if(!(node instanceof T.Mesh))return;
  for(const mat of Array.isArray(node.material)?node.material:[node.material]){
   if(!(mat instanceof T.MeshStandardMaterial)||!mat.map||seen.has(mat))continue;
   seen.add(mat);
   mat.userData.islandBaseColor=ISLAND_BANANA_BASE;
   mat.color.set(0xffffff);
   mat.metalness=0;mat.roughness=1;
   mat.normalMap=mat.bumpMap=mat.aoMap=mat.roughnessMap=mat.metalnessMap=mat.emissiveMap=null;
   mat.emissive.set(0x000000);
   mat.needsUpdate=true;
  }
 });
 return seen.size;
}
export function makeIslandBazaarGrade(){
 const changed=new WeakSet<T.Material>();
 const grade=(root:T.Object3D)=>{
  root.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name.toLowerCase().includes('shadow blob'))return;
   for(const material of Array.isArray(o.material)?o.material:[o.material]){
    if(material.userData.islandBaseColor===ISLAND_BANANA_BASE||changed.has(material)||!(material instanceof T.MeshBasicMaterial||material instanceof T.MeshStandardMaterial))continue;
    changed.add(material);
    const water=waterName.test(o.name);
    const before=material.onBeforeCompile;
    const baseKey=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
     before.call(this,shader,renderer);
     shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
      (water?waterGrade:landGrade)+'\n#include <tonemapping_fragment>');
    };
    material.customProgramCacheKey=()=>baseKey+'|'+ISLAND_BAZAAR_LOOK+(water?'-water':'-land');
    material.needsUpdate=true;
   }
  });
 };
 return grade;
}
