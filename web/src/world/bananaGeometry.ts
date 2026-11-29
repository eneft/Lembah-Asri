import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Hand-painted banana clump with a curved, layered pseudostem and two
 * offset suckers. All UV/color attributes share the existing courtyard
 * foliage atlas; one geometry is instanced for both plants.
 */
export function createBananaGeometry(
  makeYoungLeaves: () => THREE.BufferGeometry
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];

  function stem(
    height: number, radiusBase: number, radiusTop: number,
    x: number, z: number, bendX: number, bendZ: number, phase: number
  ) {
    const geometry = new THREE.CylinderGeometry(
      radiusTop, radiusBase, height, 9, 12, true
    ).toNonIndexed();
    const pos = geometry.getAttribute('position');
    const dry = new THREE.Color('#897d56');
    const fresh = new THREE.Color('#a4b177');
    const pigment = new THREE.Color();
    const color: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const t = THREE.MathUtils.clamp((pos.getY(i) + height / 2) / height, 0, 1);
      const angle = Math.atan2(pos.getZ(i), pos.getX(i));
      // Asymmetric ridges suggest overlapping banana leaf sheaths.
      const rib = 1 + .047 * Math.sin(angle * 6 + phase + t * 1.8)
        + .026 * Math.sin(t * 43 + angle * 2.2 + phase);
      pos.setXYZ(i,
        x + bendX * t * t + .029 * Math.sin(t * 6.2 + phase) * t
          + pos.getX(i) * rib,
        height * t,
        z + bendZ * t * t + .020 * Math.sin(t * 5.1 - phase) * t
          + pos.getZ(i) * rib
      );
      const shade = .90 + .085 * Math.sin(angle * 5 + phase)
        - .045 * Math.cos(t * 36 + phase);
      pigment.copy(dry).lerp(fresh, t * .84).multiplyScalar(shade);
      color.push(pigment.r, pigment.g, pigment.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.computeVertexNormals();
    parts.push(geometry);
  }

  // A gently leaning adult plus independently leaning younger growth.
  stem(1.57, .165, .085, 0, 0, .205, -.115, .35);
  stem(.94, .09, .045, .36, -.21, .155, -.085, 1.8);
  stem(.73, .076, .035, -.28, .19, -.115, .095, 3.4);

  // Existing arching broad leaf blades are retained, just attached to
  // the adult's now offset crown rather than a perfectly straight pole.
  for (let leaf = 0; leaf < 9; leaf++) {
    const blade = new THREE.PlaneGeometry(1, 1, 2, 12).toNonIndexed();
    const pos = blade.attributes.position;
    const uv = blade.attributes.uv;
    const colors: number[] = [];
    const inner = leaf / 8;
    const angle = leaf * 2.4;
    for (let i = 0; i < pos.count; i++) {
      const side = uv.getX(i) * 2 - 1;
      const t = uv.getY(i);
      const bladeT = Math.max(0, (t - .19) / .81);
      const breadth = .014 + (.28 - inner * .09)
        * Math.pow(Math.sin(Math.PI * bladeT), .72);
      const strip = Math.floor(i / 12);
      const split = t > .5 && t < .95 && strip % 4 === leaf % 4 && side !== 0;
      const reach = (1.78 - inner * 1.22) * t + (split ? .09 : 0);
      const lateral = side * breadth * (split ? .7 : 1)
        + .12 * Math.sin(Math.PI * t) * Math.sin(leaf);
      const y = 1.40 + inner * .17 + (.64 + inner * .94) * t
        + (.75 - inner * .35) * Math.sin(Math.PI * t)
        - (1 - inner) * .85 * t * t - Math.abs(side) * breadth * .38;
      pos.setXYZ(i,
        .21 + Math.cos(angle) * reach - Math.sin(angle) * lateral,
        y,
        -.11 + Math.sin(angle) * reach + Math.cos(angle) * lateral
      );
      const shade = .66 + inner * .15 + t * .12
        + (side === 0 ? .10 : side * .035);
      colors.push(shade, shade, shade * .92);
    }
    blade.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    blade.computeVertexNormals();
    parts.push(blade);
  }

  // Low broadleaf fans at the two sucker tips give differing silhouettes.
  for (const shoot of [
    { x: .48, z: -.28, y: .77, width: .57, height: .64 },
    { x: -.37, z: .28, y: .60, width: .43, height: .52 }
  ]) {
    const leaves = makeYoungLeaves();
    leaves.scale(shoot.width, shoot.height, shoot.width);
    leaves.translate(shoot.x, shoot.y, shoot.z);
    parts.push(leaves);
  }

  const banana = mergeGeometries(parts);
  if (!banana) throw new Error('Banana mesh must preserve UV and painted-color attributes');
  parts.forEach(part => part.dispose());
  banana.computeBoundingSphere();
  return banana;
}
