# Lembah Asri — Unified Home Footpath Dirt + UV (2026-11-29)

**Live:** one matte ochre WebP now samples the staged world-space pathUV. The old painted earth is retained as a base/fallback, with its edge mask unchanged.

## One coordinate system

All walking-earth meshes use **world X/Z (metres)** and the same eight-metre tile:

```
pathUV.u = worldX / 8
pathUV.v = worldZ / 8
```

The shared origin is (0, 0), **not the midpoint of each mesh**. The plane is horizontal, and its local +Y points toward world -Z after the -90° X rotation.

Each affected patch carries three separate UV uses:

- `uv` / UV0: original one-shot edge feather/alpha mask (**unchanged**)
- `uv1` / UV1: existing soil WebP at 20m per repeat (**unchanged and still rendered**)
- `pathUV`: shared eight-metre dirt WebP sampler (**now active on HOME paths**)

No pre-existing mesh vertices, collider, painted courtyard atlas, house mesh, garden geometry, fence, bridge or Rapier physics are altered. Only a tiny optional, non-colliding connector mesh is added between previously separated path rectangles.

## Authored path footprint in world metres

| Mesh | X min/max | Z min/max | Source |
| --- | --- | --- | --- |
| House entrance footpath | -34.4 / -30.6 | -4.0 / 8.8 | Existing painted path |
| Worn central courtyard | -36.5 / -21.5 | -0.8 / 11.2 | Existing worn soil |
| Path from the house gate to the village | -19.5 / -6.5 | 7.35 / 10.65 | Existing feathered gate path (HOME isolated) |
| Worn earth connection from yard to outside gate | -22.4 / -18.6 | 7.4 / 10.6 | New feathered connector; hidden until dirt WebP loads |
| Footpath through the southern gate | -33.7 / -31.8 | 13.5 / 17.7 | Chapter layout only |

The new file `web/public/textures/terrain/home_dirt_path_painterly.webp` is a compact **320×320 WebP** color-graded from the user's authored top-down ochre-dirt painting. Its four edges were softly stitched at the source prior to export (source and 2×2 QA preview are retained as conversation artifacts); it samples with `RepeatWrapping` and a common 8m world coordinate.

## Verified common landmarks

- Outer gate: **(-16.5, 9)** → **(-2.0625, 1.125)**
- Entry approach: **(-32.5, 2.4)** → **(-4.0625, 0.3000)**
- Eight metres along +X or +Z always increases U or V by exactly **1**.

## Connector and blend logic

The original worn-yard rectangle ends at X=-21.5; the original outer gate path starts at X=-19.5. A new **3.8×3.2m visual-only patch centered at (-20.5,9)** overlaps both by 0.9m, eliminating the old two-metre visible strip without adding Rapier geometry.

The original edge alphaMap still feathers each path independently into the **unified green grass image**. The new dirt sampler mixes softly into the legacy baked earth pigment (`0.88` on walked paths, `0.43` on worn soil). To protect the courtyard's painting, its broad worn layer is only `20%` opaque; the narrower entrance strip is `72%` opaque. The connector is invisible if the WebP cannot load. The garden bed paint, bridge surface, original house GLB and all colliders remain untouched.

The active material is attached **only after** the approved `home_courtyard.webp` and original `soil_handpainted.webp` load, so a late old-texture update does not overwrite the new shared dirt shader.

## Automated regression and production-browser QA

```
node --experimental-strip-types --test tests/home-path-uv.test.mjs
node --experimental-strip-types --test tests/home-footpath-paint.test.mjs
```

The Three.js CI now executes both tests. The existing production-browser farming smoke additionally confirms the real dirt WebP was requested, the four `pathUV` meshes have the new shader, the connector is visible after load and rendering causes no WebGL errors.

**Art review:** compare the in-game screenshot around the gate and footpath to the 2×2 seamless texture preview, especially the old 2m join and the color shift between earth and grass.
