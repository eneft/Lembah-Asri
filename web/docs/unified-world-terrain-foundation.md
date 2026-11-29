# Unified world terrain — Mode B (draft)

## Goal
A single continuous 88 × 94 m terrain system from childhood home through the bamboo gate to the scenic village road and hills. One global UV domain, not separate courtyard/path/outer-meadow mesh textures. The existing local scene remains the spatial baseline; no new open world.

## Delivered modules
- `worldTerrainMasks.ts`: absolute 0–1 UV transform from world X/Z, continuous road centerline (door, yard, gate, scenic continuation), branches to well and bridge, normalized RGBA ground weights and raster mask.
- `worldTerrainMaterial.ts`: one opaque ground material, two shared existing albedo sources and one control map; all fine and broad detail derived from the same UV frame. Dry grass and root soil use variations of these source pigments.
- `worldTerrain.ts`: true 3D mesh factory using the existing height function and creek cutout; asynchronous texture loading and shared ground-cover mask filter.
- `world-terrain-foundation.test.mjs`: UV, uninterrupted gate path, deterministic normalized mask, terrain height, material and creek regressions.

The draft uses the current 88 × 94 m scene bounds X [-79, 9], Z [-48, 46]. Gate stays at (-16.5, 9). Proposed scenic road bends beyond the existing playable boundary, but the boundary and collision are untouched.

## Meaning of a single UV
The control map covers the entire local terrain exactly once. Source grass and soil textures still repeat as fine-detail layers, all derived from that same absolute UV. This is a unified layered material, NOT a single baked full-scene albedo image. A final painted atlas can be baked later, without changing this UV domain.

## Prototype invocation
```ts
import {loadUnifiedWorldTerrain} from './world/worldTerrain';
const terrain = await loadUnifiedWorldTerrain();
if (terrain) scene.add(terrain);
```
Use in an isolated review scene first; do not add over the existing ground in Game.ts.

## Migration gate — NOT active in production
1. Review actual rendered terrain, mask and road layout in scene with the house and fence; refine source textures to 1024px+ where appropriate.
2. Reconcile the old painted courtyard with the global material. Keep gardenPaint/state, detailed cultivated ridge geometry and matching Rapier collision. Remove old path and worn-yard overlays ONLY once the new material is ready.
3. Match the specialized creek shoulders and bank material to the global palette/UV. Preserve the riverbed, water, creek cutout, bridge and shore geometry. Check the GLB house soil skirt and shadows.
4. Combine `worldTerrainGrassAllowed` with the existing vegetation protection function. Add ground cover to the same shared mask, not an independent road layout.
5. Screenshot compare at gate and tree on mobile, WebGL shader QA, farming, collision, Jump and FPS; merge only after validation.

This branch is deliberately a working code foundation, not a completed live scene migration. Existing production Game.ts and assets are untouched. Current grass/dirt images are reused for the prototype; no claim of final Ghibli visual fidelity.
