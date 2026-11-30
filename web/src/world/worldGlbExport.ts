import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createWorldExportSnapshot } from './worldExport';
import { makeSpringGrassGeometry } from './springMeadow';

/** Export the actual static world, not a screenshot or the source asset files.
 * Keep reusable GPU instances (EXT_mesh_gpu_instancing) rather than generating
 * tens of thousands of individual nodes. Blender 4.x can import the extension.
 * All spring grass chunks use a consistent medium-detail model and full count,
 * independent of the gameplay camera. No changes to the running world. */
export async function exportWorldGLB(scene: THREE.Scene,
  excluded: ReadonlySet<THREE.Object3D> = new Set()): Promise<ArrayBuffer> {
  const { snapshot } = createWorldExportSnapshot(scene, excluded, true);
  const grass = new Map<number, THREE.BufferGeometry>();
  snapshot.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    if (object instanceof THREE.InstancedMesh &&
        typeof object.userData.springMeadow === 'string' &&
        typeof object.userData.variant === 'number') {
      const variant = object.userData.variant as number;
      let geometry = grass.get(variant);
      if (!geometry) {
        geometry = makeSpringGrassGeometry(variant, 1);
        grass.set(variant, geometry);
      }
      object.geometry = geometry;
      object.userData.lod = 1;
    }
    // The live shader discards flat garden fragments outside cultivated soil.
    // Clip wholly discarded triangles in the export so they don't overlay the
    // unified terrain. Keep the actual sculpted mesh and both UV sets.
    if (!Array.isArray(object.material) &&
        object.material.userData.worldTerrainSurface === 'garden') {
      const paint = object.geometry.getAttribute('gardenPaint');
      const index = object.geometry.getIndex();
      if (paint && index) {
        const geometry = object.geometry.clone();
        const kept: number[] = [];
        for (let i = 0; i < index.count; i += 3) {
          const a = index.getX(i), b = index.getX(i+1), c = index.getX(i+2);
          if (Math.max(paint.getZ(a),paint.getZ(b),paint.getZ(c)) > .00001) kept.push(a,b,c);
        }
        geometry.setIndex(kept);
        object.geometry = geometry;
      }
    }
  });
  snapshot.background = null;
  snapshot.fog = null;
  snapshot.userData = { exportFormat: 'lembah-asri-world-glb-v1',
    notes: 'Static environment; baked terrain atlas; reusable vegetation instances; runtime effects and sky excluded.' };
  snapshot.updateMatrixWorld(true);
  const data = await new GLTFExporter().parseAsync(snapshot, {
    binary: true, onlyVisible: true, trs: true
  });
  if (!(data instanceof ArrayBuffer) || data.byteLength < 20 ||
      new DataView(data).getUint32(0,true) !== 0x46546c67)
    throw new Error('Export GLB tidak valid');
  return data;
}

export function downloadWorldGLB(data: ArrayBuffer): void {
  const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'Lembah-Asri-World.glb';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
