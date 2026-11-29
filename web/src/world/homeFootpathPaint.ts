import * as THREE from 'three';
import { HOME_FOOTPATH_UV } from './homePathUV.ts';

/**
 * Warm, matte, edge-stitched dirt path painted from the user's accepted
 * top-down concept. The original uploaded artwork is converted to a tiny
 * game-ready WebP; the grass and courtyard source albedos are NOT altered.
 */
export const HOME_FOOTPATH_PAINT = Object.freeze({
  url: './textures/terrain/home_dirt_path_painterly.webp',
  tileMetres: 8,
  revision: 'warm-footpath-painterly-v1',
  soilIntensity: 0.43,
  pathIntensity: 0.88,
  connectorName: 'Worn earth connection from yard to outside gate',
});

let loading: Promise<THREE.Texture | undefined> | undefined;

export function loadHomeFootpathPaint(): Promise<THREE.Texture | undefined> {
  if (loading) return loading;
  loading = new THREE.TextureLoader().loadAsync(HOME_FOOTPATH_PAINT.url)
    .then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = 8;
      texture.name = 'Lembah Asri — earth trail seamless 320px';
      texture.needsUpdate = true;
      return texture as THREE.Texture;
    }).catch(error => {
      console.warn('[LembahAsri] Dirt path asset missing; keeping old earth layers',error);
      return undefined;
    });
  return loading;
}

/**
 * Only change paint on a UV-mapped walking-earth patch. The existing world
 * soil albedo stays on material.map and is still sampled by Three.js, so
 * the dirt surface gently inherits the already-approved courtyard palette.
 *
 * Important: pathUV is a SEPARATE geometry attribute. UV0 remains the alpha
 * edge feather; UV1 remains the legacy shared 20m world soil image; no UV is
 * remapped or reset at the fence, no game physics is touched.
 */
export function applyFootpathPaint(
  material: THREE.MeshBasicMaterial,
  texture: THREE.Texture,
  soil = false
): void {
  if (material.userData.homeFootpathPaint === HOME_FOOTPATH_PAINT.revision) return;
  if (material.userData.terrainSurface !== (soil ? 'soil' : 'path')) {
    throw new Error('Footpath shader requested for incorrect terrain surface');
  }
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  const shared = { value: texture };
  const strength = soil ? HOME_FOOTPATH_PAINT.soilIntensity : HOME_FOOTPATH_PAINT.pathIntensity;
  material.onBeforeCompile = (shader,renderer) => {
    previous.call(material,shader,renderer);
    const begin = '#include <begin_vertex>';
    const map = '#include <map_fragment>';
    if (!shader.vertexShader.includes(begin) || !shader.fragmentShader.includes(map)) {
      throw new Error('Footpath UV sampler hook missing');
    }
    shader.uniforms.uHomeFootpathPaint=shared;
    shader.vertexShader='attribute vec2 pathUV;\nvarying vec2 vHomeFootpathUV;\n'
      + shader.vertexShader.replace(begin,begin+'\nvHomeFootpathUV=pathUV;');
    shader.fragmentShader='uniform sampler2D uHomeFootpathPaint;\n'
      + 'varying vec2 vHomeFootpathUV;\n'
      + shader.fragmentShader.replace(map,[
        map,
        'vec3 homeDirtPigment=texture2D(uHomeFootpathPaint,vHomeFootpathUV).rgb;',
        // Keep the original earth pigment's baked shadow variation. Preserve
        // the actual RGBA feather mask, blended by the standard alphaMap.
        'diffuseColor.rgb=mix(diffuseColor.rgb,homeDirtPigment,'+strength.toFixed(2)+');'
      ].join('\n'));
  };
  material.customProgramCacheKey=()=>
    previousKey()+'|'+HOME_FOOTPATH_PAINT.revision+'|'+(soil?'soil':'path');
  material.userData.homeFootpathPaint=HOME_FOOTPATH_PAINT.revision;
  material.userData.homeFootpathWorldUV=HOME_FOOTPATH_UV.tileMetres;
  material.userData.homeFootpathPaintTexture=HOME_FOOTPATH_PAINT.url;
  material.userData.homeFootpathAlphaFeatherPreserved=true;
  material.needsUpdate=true;
}

/** Apply to current meshes only, after both the legacy soil and new dirt load. */
export function paintHomeWalkingEarth(
  root: THREE.Object3D, texture: THREE.Texture
): number {
  let painted = 0;
  root.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    if (part.userData.footpathUVRevision !== HOME_FOOTPATH_UV.revision) return;
    if (!(part.material instanceof THREE.MeshBasicMaterial)) return;
    if (!part.geometry.getAttribute('pathUV') || !part.material.alphaMap) return;
    const isSoil = part.material.userData.terrainSurface === 'soil';
    applyFootpathPaint(part.material,texture,isSoil);
    // The approved courtyard illustration remains the base layer. Give the
    // actual walked strip a low-opacity overlay instead of repainting the
    // entire garden with an orange rectangle.
    if (part.name === 'House entrance footpath') {
      part.material.opacity = 0.72;
      part.visible = true;
    } else if (part.name === 'Worn central courtyard') {
      part.material.opacity = 0.20;
      part.visible = true;
    } else if (part.name === HOME_FOOTPATH_PAINT.connectorName) {
      part.material.opacity = 0.9;
      part.visible = true;
    }
    painted++;
  });
  return painted;
}
