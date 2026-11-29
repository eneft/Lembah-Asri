import * as THREE from 'three';
import { ensureWarmGrassGLSL, WARM_GRASS_STYLE } from './grassPalette.ts';

/**
 * Large-scale meadow anti-tiling, mobile-first.
 *
 * Earlier the same small painted grass tile repeated every 3.5m across a
 * 160x160m flat world, making highly visible grid bands in the horizon.
 * This changes only the main GRASS shader:
 *   - de-phase/distort world-UV gently (no square-aligned seams);
 *   - blend with one differently oriented/larger sample;
 *   - subtle low-frequency wash with NO dark decals.
 *
 * No image generation, extra plane meshes, additional texture downloads,
 * collision mutations or painting over the image source.
 */
export const MEADOW_ANTI_TILE=Object.freeze({
  worldTileMetres:3.5,
  macroScale:.53,
  imageSamples:2,
  tonalAmplitude:.022,
  version:'meadow-broken-tiling-v3'
});

const FRAGMENT=[
  '#ifdef USE_MAP',
  'vec2 pMeadow=vMeadowWorldXZ;',
  // Smooth warping at 12–27m wavelength means a painted tile never repeats
  // along a straight pixel-perfect grid line across the entire world.
  'vec2 waveMeadow=vec2(',
  ' .20*sin(pMeadow.y*.079+pMeadow.x*.033)',
  ' +.11*sin(pMeadow.y*.183-pMeadow.x*.062),',
  ' .17*sin(pMeadow.x*.094-pMeadow.y*.027)',
  ' +.10*sin(pMeadow.x*.145+pMeadow.y*.075));',
  'vec2 uvFine=vMapUv+waveMeadow;',
  'vec2 uvWide=vec2(',
  ' uvFine.x*.52-uvFine.y*.27+1.23,',
  ' uvFine.x*.27+uvFine.y*.52+.79);',
  'vec3 grassFine=texture2D(map,uvFine).rgb;',
  'vec3 grassBroad=texture2D(map,uvWide).rgb;',
  // Constant two-tap blend is stable and cannot form a hard cell boundary.
  'vec3 paintedMeadow=mix(grassFine,grassBroad,.41);',
  'float colorWash=sin(pMeadow.x*.044+pMeadow.y*.031)',
  ' *sin(pMeadow.y*.063-pMeadow.x*.022);',
  // No splattered dark macro patches — max 2.2 percent variation.
  'paintedMeadow*=1.0+.022*colorWash;',
  'paintedMeadow=lembahWarmGrass(paintedMeadow);',
  'diffuseColor.rgb*=paintedMeadow;',
  '#endif'
].join('\n');

export function applyMeadowAntiTileShader(
  material:THREE.MeshBasicMaterial,
  matchHomeCourtyard = false
):THREE.MeshBasicMaterial{
  if(material.userData.meadowAntiTile)return material;
  if(material.userData.terrainSurface!=='grass' ||
     material.userData.worldUV!==true){
    throw new Error('Anti-tile shader is only for the world-aligned painted meadow');
  }
  // Match the courtyard's 1248px atlas across 32 x 29m using the existing
  // 1024px grass-only atlas (about 26.25 x 23.79m per repeat). No dirt is tiled.
  const fragment = matchHomeCourtyard ? FRAGMENT
    .replace('vec2 uvFine=vMapUv+waveMeadow;', 'vec2 uvFine=vMapUv*vec2(.133333,.14709)+waveMeadow*.18;')
    .replace('mix(grassFine,grassBroad,.41)', 'mix(grassFine,grassBroad,.18)')
    .replace('diffuseColor.rgb*=paintedMeadow;', 'diffuseColor.rgb*=clamp(paintedMeadow*vec3(1.10,1.0,.84),0.,1.);')
    : FRAGMENT;
  const previous=material.onBeforeCompile;
  material.onBeforeCompile=(shader,renderer)=>{
    previous.call(material,shader,renderer);
    shader.vertexShader='varying vec2 vMeadowWorldXZ;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'+
        'vMeadowWorldXZ=(modelMatrix*vec4(transformed,1.0)).xz;');
    shader.fragmentShader=ensureWarmGrassGLSL('varying vec2 vMeadowWorldXZ;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',fragment));
  };
  const oldKey=material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey=()=>oldKey()+'|'+MEADOW_ANTI_TILE.version+(matchHomeCourtyard?'|home-courtyard-uv-v1':'');
  material.userData.meadowAntiTile=true;
  if(matchHomeCourtyard) material.userData.homeCourtyardUVMetres=[26.25,23.79];
  material.userData.warmGrassStyle=WARM_GRASS_STYLE.version;
  material.userData.meadowImageSamples=MEADOW_ANTI_TILE.imageSamples;
  material.needsUpdate=true;
  return material;
}


/**
 * The childhood-home courtyard is hand-painted once across 32 x 29 metres.
 * Reuse THAT exact accepted pigment at the outer grass boundary, rather than
 * switching abruptly to a separately colored 3.5-m village tile at the fence.
 * The transparent courtyard itself, its crop soil and its UVs remain intact.
 */
export const HOME_GRASS_CONTINUITY = Object.freeze({
  centerX: -29, centerZ: 0.4, width: 32, depth: 29,
  featherMetres: 8,
  revision: 'same-courtyard-albedo-exterior-v1'
});

/**
 * Applies only to the HOME scene's large world grass mesh. The main grass
 * sample remains the existing low-cost, anti-tiled painterly meadow. Near
 * the 32x29m clearing (including its 2-3m transparent perimeter), share the
 * exact same approved courtyard brush pigment, projected with WORLD X/Z UVs.
 * Gradually release to the regular meadow over eight exterior metres.
 *
 * Protect the authored bare-earth path, garden and worn soil: only genuinely
 * green pixels from the courtyard are inherited. This adds no geometry or
 * duplicate texture fetch, and it keeps the accepted old textures untouched.
 */
export function applyHomeCourtyardContinuity(
  material: THREE.MeshBasicMaterial,
  courtyardAlbedo: THREE.Texture
): THREE.MeshBasicMaterial {
  if (material.userData.homeGrassContinuity === HOME_GRASS_CONTINUITY.revision) return material;
  if (!material.userData.meadowAntiTile || material.userData.homeCourtyardUVMetres === undefined) {
    throw new Error('Home grass continuity requires the isolated home meadow material');
  }
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  const uniform = { value: courtyardAlbedo };
  const rect = { value: new THREE.Vector4(
    HOME_GRASS_CONTINUITY.centerX, HOME_GRASS_CONTINUITY.centerZ,
    HOME_GRASS_CONTINUITY.width, HOME_GRASS_CONTINUITY.depth
  ) };
  const target = 'diffuseColor.rgb*=clamp(paintedMeadow*vec3(1.10,1.0,.84),0.,1.);';
  const injection = [
    'vec3 unifiedMeadow=clamp(paintedMeadow*vec3(1.10,1.0,.84),0.,1.);',
    'vec2 homeWorldDelta=max(abs(pMeadow-uHomeCourtyardRect.xy)-uHomeCourtyardRect.zw*.5,vec2(0.));',
    'float homeOutsideMetres=length(homeWorldDelta);',
    'float homeContinuity=1.-smoothstep(0.,8.,homeOutsideMetres);',
    'if(homeContinuity>.001){',
    ' vec2 homeUV=vec2(.5+(pMeadow.x-uHomeCourtyardRect.x)/uHomeCourtyardRect.z,',
    ' .5-(pMeadow.y-uHomeCourtyardRect.y)/uHomeCourtyardRect.w);',
    // Clamp just inside the border, preventing texture-edge smear while
    // keeping the original real-world painting aligned on both sides.
    ' vec3 homePigment=texture2D(uHomeCourtyardAlbedo,clamp(homeUV,vec2(.025),vec2(.975))).rgb;',
    ' float grassOnly=smoothstep(-.055,.085,homePigment.g-homePigment.r)',
    ' *smoothstep(.025,.15,homePigment.g-homePigment.b);',
    ' vec3 homeGreen=lembahWarmGrass(homePigment);',
    ' unifiedMeadow=mix(unifiedMeadow,homeGreen,homeContinuity*grassOnly*.92);',
    '}',
    'diffuseColor.rgb*=unifiedMeadow;'
  ].join('\n');
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    if (!shader.fragmentShader.includes(target)) {
      throw new Error('Home meadow continuity cannot find anti-tile pigment hook');
    }
    shader.uniforms.uHomeCourtyardAlbedo = uniform;
    shader.uniforms.uHomeCourtyardRect = rect;
    shader.fragmentShader = 'uniform sampler2D uHomeCourtyardAlbedo;\n'
      + 'uniform vec4 uHomeCourtyardRect;\n'
      + shader.fragmentShader.replace(target, injection);
  };
  material.customProgramCacheKey = () => previousKey() + '|' + HOME_GRASS_CONTINUITY.revision;
  material.userData.homeGrassContinuity = HOME_GRASS_CONTINUITY.revision;
  material.userData.homeGrassTextureShared = true;
  material.userData.homeGrassFeatherMetres = HOME_GRASS_CONTINUITY.featherMetres;
  material.needsUpdate = true;
  return material;
}
