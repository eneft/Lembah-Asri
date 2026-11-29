import * as THREE from 'three';
import { ensureWarmGrassGLSL } from './grassPalette.ts';

/**
 * One authored hand-painted grass image, shared by the real courtyard grass
 * and the exterior sculpted ground. This is the edited and edge-stitched
 * texture approved for Lembah Asri, not a substitute for the garden's soil
 * atlas, house GLB skirt, dirt paths or the creek's wet-bank shader.
 *
 * Both surfaces sample exactly the same WORLD X/Z and macro variation;
 * the bamboo fence has no independent grass texture boundary.
 */
export const HOME_UNIFIED_GRASS = Object.freeze({
  url: './textures/terrain/home_unified_meadow.webp',
  uvTileMetres: 8,
  revision: 'one-painterly-grass-world-uv-v2-soft-hills',
  originalCourtyardSoilProtected: true,
  exteriorSculptedGeometryProtected: true,
});

let loading: Promise<THREE.Texture | undefined> | undefined;

/** A failed download leaves the old known-working courtyard/exterior intact. */
export function loadUnifiedHomeGrass(): Promise<THREE.Texture | undefined> {
  if (loading) return loading;
  loading = new THREE.TextureLoader().loadAsync(HOME_UNIFIED_GRASS.url).then(texture => {
    texture.name = 'Lembah Asri unified in/out grass — stitched painterly albedo';
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture as THREE.Texture;
  }).catch(error => {
    console.warn('[LembahAsri] Unified grass unavailable; keeping old painted terrain',error);
    return undefined;
  });
  return loading;
}

// The world-space sampling expression MUST remain identical for both
// courtyard and exterior; neither mesh's separately authored UV0 is reused.
const SAMPLE_GRASS = [
  'vec2 homeGrassWorld=vUnifiedGrassWorldXZ;',
  'vec2 homeGrassWobble=.042*vec2(',
  ' sin(homeGrassWorld.y*.092+homeGrassWorld.x*.034),',
  ' sin(homeGrassWorld.x*.078-homeGrassWorld.y*.041));',
  'vec2 homeGrassUV=homeGrassWorld*.125+homeGrassWobble;',
  'vec2 homeGrassUVWide=mat2(.73,-.31,.31,.73)*homeGrassUV+vec2(.19,.43);',
  'vec3 homeGrassFine=texture2D(uUnifiedHomeGrass,homeGrassUV).rgb;',
  'vec3 homeGrassBroad=texture2D(uUnifiedHomeGrass,homeGrassUVWide).rgb;',
  'vec3 homeGrassPaint=lembahWarmGrass(mix(homeGrassFine,homeGrassBroad,.19));',
  // The original 8m shared grass UV remains identical on BOTH sides of the
  // fence. Only the far RAISED hill gets a gentle tonal glaze so repeated
  // diagonal brush grain cannot read as yellow ribbons on steep slopes.
  'float homeHillBlend=smoothstep(.35,2.9,vUnifiedGrassWorldY);',
  'float homeHillValue=dot(homeGrassPaint,vec3(.26,.65,.09));',
  'vec3 homeHillOlive=homeHillValue*vec3(.88,1.04,.68);',
  'homeGrassPaint=mix(homeGrassPaint,homeHillOlive,homeHillBlend*.43);',
].join('\n');

function attachSharedGrassShader(material: THREE.MeshBasicMaterial, texture: THREE.Texture,
  target: string, replacement: string, surface: 'courtyard' | 'exterior'): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  const shared = {value:texture};
  material.onBeforeCompile = (shader,renderer) => {
    previous.call(material,shader,renderer);
    if (!shader.fragmentShader.includes(target)) {
      throw new Error('Unified grass target missing in '+surface+' shader');
    }
    shader.uniforms.uUnifiedHomeGrass=shared;
    shader.vertexShader='varying vec2 vUnifiedGrassWorldXZ;\n'
      + 'varying float vUnifiedGrassWorldY;\n'
      + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'
        + 'vUnifiedGrassWorldXZ=(modelMatrix*vec4(transformed,1.0)).xz;\n'
        + 'vUnifiedGrassWorldY=(modelMatrix*vec4(transformed,1.0)).y;');
    shader.fragmentShader=ensureWarmGrassGLSL(
      'uniform sampler2D uUnifiedHomeGrass;\n'+
      'varying vec2 vUnifiedGrassWorldXZ;\n'
      + 'varying float vUnifiedGrassWorldY;\n'+
      shader.fragmentShader.replace(target,SAMPLE_GRASS+'\n'+replacement)
    );
  };
  material.customProgramCacheKey=()=>
    previousKey()+'|'+HOME_UNIFIED_GRASS.revision+'|'+surface;
  material.userData.unifiedHomeGrass=true;
  material.userData.unifiedHomeGrassSource=HOME_UNIFIED_GRASS.url;
  material.userData.unifiedHomeGrassWorldUV=HOME_UNIFIED_GRASS.uvTileMetres;
  material.userData.homeHillOliveGlaze='height-only-no-uv-remap';
  material.userData.unifiedHomeGrassSurface=surface;
  material.needsUpdate=true;
}

/**
 * Overrides only the grass pigment in the isolated HOME world ground.
 * Existing anti-tile, green grading, riverside wear, creek masks and terrain
 * mesh stay attached; original ground atlas still provides a safe fallback.
 */
export function applyUnifiedExteriorGrass(
  material: THREE.MeshBasicMaterial, texture: THREE.Texture
): void {
  if (material.userData.unifiedHomeGrass) return;
  if (!material.userData.meadowAntiTile || !material.userData.homeCourtyardUVMetres) {
    throw new Error('Unified exterior grass requires the isolated HOME ground');
  }
  attachSharedGrassShader(material,texture,
    'diffuseColor.rgb*=clamp(paintedMeadow*vec3(1.10,1.0,.84),0.,1.);',
    'diffuseColor.rgb*=homeGrassPaint;', 'exterior');
}

/**
 * After the courtyard's author-painted atlas has loaded, replace ONLY green
 * strokes. Brown worn earth, paths and GardenSurface farm soil continue to
 * read the original home_courtyard.webp and update as before.
 */
export function applyUnifiedCourtyardGrass(
  material: THREE.MeshBasicMaterial, texture: THREE.Texture
): void {
  if (material.userData.unifiedHomeGrass) return;
  attachSharedGrassShader(material,texture,
    'diffuseColor.rgb=lembahWarmGrass(diffuseColor.rgb);',
    [
      'float homeGrassMask=smoothstep(-.055,.085,diffuseColor.g-diffuseColor.r)',
      '*smoothstep(.025,.15,diffuseColor.g-diffuseColor.b);',
      'diffuseColor.rgb=mix(diffuseColor.rgb,homeGrassPaint,homeGrassMask);',
    ].join('\n'),'courtyard');
}
