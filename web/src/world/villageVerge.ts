import { creekCenterX, creekWidth } from './creekCourse.ts';
import { isWorkedGarden } from './gardenLayout.ts';
import { makeFoliageRandom, type LeafPoint } from './homeArtPass.ts';
import { isHomeGroundDetailAllowed } from './homeGroundDetails.ts';
import { homeLandscapeHeight } from './homeLandscape.ts';
import { isGrassAllowed, type GrassPoint } from './lowPolyGrass.ts';
import { HOME_AREA } from './sceneAreas.ts';
import { WORLD_TERRAIN, sampleWorldTerrain } from './worldTerrainMasks.ts';

// Hand-placed pockets in metres. Leave stretches of open lawn between colonies.
type Pocket = readonly [x: number, z: number, radiusX: number, radiusZ: number, colonies: number];
export type VergeFlower = {
  x: number; z: number; groundY: number; scale: number; yaw: number; golden: boolean;
};
export type VillageVerge = {grass: GrassPoint[]; leaves: LeafPoint[]; flowers: VergeFlower[]};
const leafTints = [0x88954d, 0x9aaa56, 0xacad64, 0x829752];
const pockets: readonly Pocket[] = [
  // The house corners, orchard edge and south bamboo fence.
  [-40.8, -7.0, 1.25, 3.0, 10], [-25.0, -5.5, 1.45, 1.5, 9],
  [-39.5, 12.4, 2.0, 1.3, 10], [-28.1, 13.4, 3.1, .85, 15],
  // Two drifts behind the exposed shade-tree roots and along the inside of the gate.
  [-22.0, 12.8, 2.0, 1.05, 15], [-18.6, 13.05, .95, 1.20, 12],
  [-18.7, 5.55, 1.4, .85, 10], [-15.2, 3.7, .95, 2.4, 10],
  // Alternate the two road shoulders, with wider patches on the outside of bends.
  [-14.8, 12.7, 1.4, 1.1, 13], [-11.2, 6.35, 1.9, 1.0, 14],
  [-8.4, 13.2, 2.25, 1.35, 16], [-5.0, 6.8, 1.7, .9, 12],
  [-2.4, 14.7, 2.4, 1.5, 13], [2.5, 8.0, 1.95, 1.0, 13],
  [5.8, 15.4, 1.55, 1.4, 10],
  // Accents inland of the creek shoulders; keep both bridge landings open.
  [-51.8, 2.6, 1.45, 2.2, 11], [-52.6, 14.3, 1.5, 2.0, 12],
  [-40.1, -.2, 1.05, 1.65, 8]
];

function canPlant(x: number, z: number) {
  if (x < WORLD_TERRAIN.minX + .7 || x > WORLD_TERRAIN.maxX - .7 ||
      z < WORLD_TERRAIN.minZ + .7 || z > WORLD_TERRAIN.maxZ - .7) return false;
  const inland = Math.abs(x - creekCenterX(z)) - creekWidth(z) / 2;
  if (inland < 4.3 || (x < -40 && x > -54 && Math.abs(z - 8.6) < 2.6)) return false;
  if (isWorkedGarden(x, z)) return false;
  // The isolated home scene has a scenic road east of its playable boundary.
  // Legacy village plaza exclusions do not describe this part of the hillside.
  const scenicRoad = x >= HOME_AREA.maxX && z > 4 && z < 19;
  if (!scenicRoad && !isHomeGroundDetailAllowed(x, z) && !isGrassAllowed(x, z)) return false;
  const paint = sampleWorldTerrain(x, z);
  return paint.dirt < .20 && paint.roots < .40;
}

export function scatterVillageVerge(seed = 175029): VillageVerge {
  const random = makeFoliageRandom(seed);
  const flowerRandom = makeFoliageRandom(seed ^ 0x369c);
  const grass: GrassPoint[] = [];
  const leaves: LeafPoint[] = [];
  const flowers: VergeFlower[] = [];
  for (const [x, z, radiusX, radiusZ, colonies] of pockets) {
    for (let i = 0; i < colonies; i++) {
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const cx = x + Math.cos(a) * radiusX * r;
      const cz = z + Math.sin(a) * radiusZ * r;
      if (!canPlant(cx, cz)) continue;
      if (random() < .62) {
        const yaw = random() * Math.PI * 2, scale = .56 + random() * .86, hue = random();
        leaves.push({x: cx, z: cz, yaw, scale, hue,
          heightScale: .65 + hue * .32, tint: leafTints[Math.floor(hue * leafTints.length)],
          groundY: homeLandscapeHeight(cx, cz) - .025});
      }
      if (flowerRandom() < .32) {
        const patches = 2 + Math.floor(flowerRandom() * 3);
        const golden = flowerRandom() < .60;
        for (let j = 0; j < patches; j++) {
          const angle = flowerRandom() * Math.PI * 2, spread = .22 + flowerRandom() * .75;
          const px = cx + Math.cos(angle) * spread, pz = cz + Math.sin(angle) * spread;
          if (!canPlant(px, pz)) continue;
          flowers.push({x: px, z: pz, groundY: homeLandscapeHeight(px, pz),
            scale: .90 + flowerRandom() * .68, yaw: flowerRandom() * Math.PI * 2, golden});
        }
      }
      const count = 3 + Math.floor(random() * 4);
      for (let j = 0; j < count; j++) {
        const angle = random() * Math.PI * 2;
        const spread = .12 + random() * .58;
        const px = cx + Math.cos(angle) * spread;
        const pz = cz + Math.sin(angle) * spread;
        if (!canPlant(px, pz)) continue;
        grass.push({x: px, z: pz, angle: random() * Math.PI * 2,
          scale: .69 + random() * .89, kind: random() < .12 ? 1 : 0});
      }
    }
  }
  return {grass, leaves, flowers};
}
