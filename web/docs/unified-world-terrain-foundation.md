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

## Integrated opt-in preview (stage 2)
Use `?terrain=unified` on a build of this branch. The default URL and the story chapter remain unchanged; if texture loading or required scene nodes fail, keep the established terrain. Wait until `data-world-terrain="unified-ready"`.

- Main ground, detailed farm surface, both sculpted creek shoulders and both upper banks sample one identical world X/Z coordinate domain and shared paint textures. Wet bank pigment, bridge, riverbed and flowing water remain protected.
- Retire the four old road/yard patches, the house footing dirt overlay, and the redundant courtyard base once the unified surface is prepared. Existing garden geometry, planting coordinates, farm state, shadow receiver, house GLB, fence and Rapier colliders are unchanged.
- The existing global instanced grass scatter now additionally reads the same paint mask, while the original exclusions still guard water, beds, buildings and roads.
- CI checks the default game separately and runs the same jump, farming, persistence and WebGL checks with the preview active. Screenshots are stored in the unified-terrain-preview workflow artifact.

## Remaining acceptance gates
This is a layered **runtime** material, not yet a single authored/baked atlas. Preview export explicitly reports that atlas export is unavailable; the default game's export remains unchanged. Before removing the preview guard or switching the default, bake a high-resolution portable albedo atlas, review actual screenshots against the agreed art reference, and verify mobile frame rate and visual fit at the house skirt, bridge, garden and gate. The current scene bounds and playable collision remain unchanged.

## Stage 3 — baked global albedo
The preview now bakes its original shared grass/dirt pigments and normalized RGBA mask into a single sRGB albedo on the existing GPU. 4096² on desktop, 2048² on coarse-pointer devices, capped by device texture capabilities. One native map is used by the main terrain; the sculpted bank shoulders and garden share its pixel source via channel 1 while retaining local alpha UV0. The wet-bank shader blends the same atlas onto its upper lip. Garden state remains dynamic.

Use **Export Terrain Atlas PNG** in the unified preview to save the actual atlas pixels (not a screenshot). CI also publishes that PNG with preview screenshots after validating dimensions, alpha and distinct road/meadow samples. For a standard Three.js TextureLoader use flipY=true; the exported PNG is vertically flipped from the runtime DataTexture readback so its UV remains identical.

Full World JSON export for this preview is intentionally guarded: the creek discard, wet-bank blend and live crop state still require a geometry/portable-material export pass. Default mode export remains unchanged. Atlas baking reuses existing hand-painted source artwork; higher texel density does not create new authored brush detail. Visual acceptance and default-mode migration remain separate gates.

## Stage 4 — Ground cover continuity
Courtyard and exterior instanced blades now conform to the exact same baked albedo value field and global path/root mask. The original seeded positions, blades, stones, and protected crop/building areas are retained. Walking routes do not collect stray tufts from the previous local courtyard scatter. No additional draw calls or collision geometry. The default scene remains untouched.

## Review after first rendered atlas (29 November)
The actual CI PNG (2048x2048 on its emulated mobile pointer) was inspected at full resolution. Grass was approximately sRGB 156/149/38 across the world: too saturated toward yellow ochre, matching the reported hill/yard mismatch. The next iteration adjusts ONLY the grass pigment in **linear space** before the one atlas is baked. Warm brown paths, field beds, painted house texture, bridge and water remain unchanged. This is not a second color overlay or a new local UV. Final visual evaluation is based on screenshots from the big shade tree, gate and backyard after the revised bake.
