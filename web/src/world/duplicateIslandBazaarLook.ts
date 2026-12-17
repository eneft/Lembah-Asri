import * as T from 'three';

export const ISLAND_BAZAAR_LOOK='island-bazaar-daylight-v1';
export const ISLAND_SUN_SHADE_LOOK='konsep-lama-sun-shade-v2';
/** An original, inexpensive art direction pass, not a reproduction of a proprietary shader.
 * Only the six-area Konsep Lama uses it; retain an exact baseline for comparison. */
export function islandBazaarLook(fullIsland:boolean,look:string|null){return fullIsland&&look!=='classic';}

// Keep a one-click A/B to compare the old soft look with the new default.
export function islandSunShadeLook(fullIsland:boolean,look:string|null){
 return islandBazaarLook(fullIsland,look)&&look!=='soft';
}

export function configureIslandBazaarDaylight(scene:T.Scene,renderer:Pick<T.WebGLRenderer,'toneMappingExposure'>,hemi:T.HemisphereLight,sun:T.DirectionalLight,sunShade=false){
 scene.background=new T.Color('#9fd6f0');
 scene.fog=new T.FogExp2('#bddfe7',.0040);
 renderer.toneMappingExposure=1.03;
 // Warm direct light over a cool sky fill. Lower contrast in deep shadows
 // and keep the same single shadow map rather than adding more lights/passes.
 hemi.color.set('#edf8ff');hemi.groundColor.set('#a8b2a1');hemi.intensity=2.10;
 sun.color.set('#fff5df');sun.intensity=1.97;sun.shadow.intensity=.82;
 if(sunShade){
  // Directional daylight supplies the highlights; cooler, lower bounce leaves
  // shaded porches and cliff faces legible without washing out the terrain.
  renderer.toneMappingExposure=1.055;
  hemi.color.set('#dcecff');hemi.groundColor.set('#80929b');hemi.intensity=1.20;
  sun.color.set('#fff0d2');sun.intensity=2.68;
  sun.shadow.intensity=.96;sun.shadow.normalBias=.024;
 }
}
export const ISLAND_DAYLIGHT_BALANCE='konsep-lama-cahaya-desa-v1';
export function islandBalancedDaylight(sunShade:boolean,lighting:string|null){
 return sunShade&&lighting!=='sebelum';
}

/** Warm key and pale sky bounce. Only updates the existing two lights and exposure. */
export function balanceIslandDaylight(renderer:Pick<T.WebGLRenderer,'toneMappingExposure'>,hemi:T.HemisphereLight,sun:T.DirectionalLight){
 renderer.toneMappingExposure=1.035;
 hemi.color.set('#e9f2fc');
 hemi.groundColor.set('#a2ab9e');
 hemi.intensity=1.75;
 sun.color.set('#fff3df');
 sun.intensity=2.25;
 sun.shadow.intensity=.87;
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
const sunShadeGrade=`
   vec3 shadeRgb = max(gl_FragColor.rgb,vec3(0.));
   float shadeY = dot(shadeRgb,vec3(.2126,.7152,.0722));
   float shadeDark = 1.-smoothstep(.04,.33,shadeY);
   float shadePlant = smoothstep(.012,.19,shadeRgb.g-shadeRgb.r)*smoothstep(.02,.23,shadeRgb.g-shadeRgb.b);
   float sunPlant = shadePlant*smoothstep(.16,.72,shadeY);
   // Keep olive/yellow-green in the light and cool color in the darker greenery.
   shadeRgb *= mix(vec3(1.),vec3(.88,.94,1.04),shadeDark*.64);
   shadeRgb *= mix(vec3(1.),vec3(1.085,1.045,.91),sunPlant*.75);
   gl_FragColor.rgb = shadeRgb;
`;
// Added after the terrain's textured shader. No extra passes or samples; the
// same terrain normal that blends grass and dirt also brings out the slopes.
const slopeGrade=`
   vec3 asriSlopeN=normalize(islandNorm);
   float asriSlope=1.-smoothstep(.44,.94,asriSlopeN.y);
   float asriSlopeAway=smoothstep(-.25,.75,dot(asriSlopeN.xz,vec2(.76,-.65)));
   float asriSlopeShade=asriSlope*asriSlopeAway*smoothstep(.18,1.40,islandWorld.y);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.77,.83,.94),asriSlopeShade*.76);
`;
const waterGrade=`
   vec3 asriWater = max(gl_FragColor.rgb,vec3(0.));
   float asriCyan = smoothstep(.018,.20,asriWater.b-asriWater.r);
   // Keep white falling water, translucent edges, and foam authored.
   gl_FragColor.rgb = mix(asriWater,asriWater*vec3(.99,1.06,1.11)+vec3(.014,.023,.025),.38+.21*asriCyan);
`;
const referenceWaterGrade=`
   vec3 clearWater=max(gl_FragColor.rgb,vec3(0.));
   float waterY=dot(clearWater,vec3(.2126,.7152,.0722));
   float waterColor=max(clearWater.g,clearWater.b)-clearWater.r;
   float tintWater=smoothstep(.015,.17,waterColor)*(1.-smoothstep(.50,.92,waterY));
   // Keep fast water and foam pale, deepen the blue-green of the water beneath.
   vec3 blueBody=clearWater*vec3(.76,.88,1.005)+vec3(.002,.007,.018);
   gl_FragColor.rgb=mix(clearWater,blueBody,tintWater*.72);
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
export function makeIslandBazaarGrade(sunShade=false){
 const changed=new WeakSet<T.Material>();
 const grade=(root:T.Object3D)=>{
  root.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   if(o.name.toLowerCase().includes('shadow blob'))return;
   for(const material of Array.isArray(o.material)?o.material:[o.material]){
    if(material.userData.islandBaseColor===ISLAND_BANANA_BASE||changed.has(material)||!(material instanceof T.MeshBasicMaterial||material instanceof T.MeshStandardMaterial))continue;
    changed.add(material);
    const water=waterName.test(o.name);
    const slope=sunShade&&material.name==='island-map-baru-surface-v1 turf';
    const before=material.onBeforeCompile;
    const baseKey=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer){
     before.call(this,shader,renderer);
     shader.fragmentShader=shader.fragmentShader.replace('#include <tonemapping_fragment>',
      (water?(sunShade?referenceWaterGrade:waterGrade):sunShade?sunShadeGrade:landGrade)+(slope?slopeGrade:'')+'\n#include <tonemapping_fragment>');
    };
    material.customProgramCacheKey=()=>baseKey+'|'+(sunShade?ISLAND_SUN_SHADE_LOOK:ISLAND_BAZAAR_LOOK)+(water?'-water':slope?'-slope':'-land');
    material.needsUpdate=true;
   }
  });
 };
 return grade;
}
